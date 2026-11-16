import Compression
import Foundation
import zlib

/// Writes the zip of a capture that Build map uploads and Share sends, straight from the files on
/// disk.
///
/// The video is streamed in chunks, so a take of hundreds of megabytes never sits in memory. It
/// is stored as it is: H.264 does not get smaller in a zip. The other files are small and are
/// deflated. Every entry has the same fixed date and the entries keep the given order, so the
/// same capture always gives the same bytes and the service finds the job it already built.
enum CaptureZipWriter {
  private struct Entry {
    let name: String
    let method: UInt16
    let crc: UInt32
    let compressedSize: UInt32
    let size: UInt32
    let offset: UInt32
  }

  private static let stored: UInt16 = 0
  private static let deflated: UInt16 = 8
  private static let streamedNames: Set<String> = ["video.mp4"]
  private static let chunkSize = 1 << 20
  /// 1 January 2026, 00:00, in the DOS format of zip headers.
  private static let dosDate: UInt16 = (46 << 9) | (1 << 5) | 1
  private static let dosTime: UInt16 = 0
  /// Where the CRC-32 sits in a local file header.
  private static let crcOffsetInHeader: UInt64 = 14

  /// Zips the listed files of the capture folder (paths relative to it) into zipURL. A listed
  /// file that does not exist is left out; a path that could leave the folder is refused.
  static func write(files: [String], from directory: URL, to zipURL: URL) throws {
    let fileManager = FileManager.default
    try fileManager.createDirectory(
      at: zipURL.deletingLastPathComponent(),
      withIntermediateDirectories: true
    )
    guard fileManager.createFile(atPath: zipURL.path, contents: nil) else {
      throw ARCaptureError.exportFailed("The capture file could not be created.")
    }

    do {
      let output = try FileHandle(forWritingTo: zipURL)
      defer { try? output.close() }

      var entries: [Entry] = []
      for name in files {
        // Each file's buffers are released before the next one is read.
        try autoreleasepool {
          let source = try fileURL(name, in: directory)
          guard fileManager.fileExists(atPath: source.path) else {
            return
          }
          let offset = try output.offset()
          entries.append(
            streamedNames.contains(name)
              ? try writeStreamed(name, from: source, at: offset, to: output)
              : try writeDeflated(name, from: source, at: offset, to: output)
          )
        }
      }
      try writeCentralDirectory(entries, to: output)
    } catch {
      try? fileManager.removeItem(at: zipURL)
      throw error
    }
  }

  /// A location as the app passes it: a file:// URI or a plain path.
  static func url(from location: String) -> URL {
    if location.hasPrefix("file://"), let url = URL(string: location) {
      return url
    }
    return URL(fileURLWithPath: location)
  }

  private static func fileURL(_ name: String, in directory: URL) throws -> URL {
    let parts = name.split(separator: "/", omittingEmptySubsequences: false)
    let isInside = !name.isEmpty && !name.hasPrefix("/") && !name.contains("\\")
      && parts.allSatisfy { !$0.isEmpty && $0 != "." && $0 != ".." }
    guard isInside else {
      throw ARCaptureError.exportFailed("Refused a file outside the capture: \(name)")
    }
    return directory.appendingPathComponent(name)
  }

  /// Copies a large file in chunks without compression. Its CRC-32 is known only at the end and
  /// is then written back into the local header.
  private static func writeStreamed(
    _ name: String,
    from source: URL,
    at offset: UInt64,
    to output: FileHandle
  ) throws -> Entry {
    let attributes = try FileManager.default.attributesOfItem(atPath: source.path)
    let size = try zip32((attributes[.size] as? NSNumber)?.uint64Value ?? 0)
    try output.write(
      contentsOf: localHeader(name, method: stored, crc: 0, compressedSize: size, size: size)
    )

    let input = try FileHandle(forReadingFrom: source)
    defer { try? input.close() }
    var crc: uLong = 0
    var copied: UInt64 = 0
    var isFinished = false
    while !isFinished {
      try autoreleasepool {
        guard let chunk = try input.read(upToCount: chunkSize), !chunk.isEmpty else {
          isFinished = true
          return
        }
        crc = checksum(chunk, continuing: crc)
        try output.write(contentsOf: chunk)
        copied += UInt64(chunk.count)
      }
    }
    guard copied == UInt64(size) else {
      throw ARCaptureError.exportFailed("\(name) changed while the capture was packed.")
    }

    let end = try output.offset()
    try output.seek(toOffset: offset + crcOffsetInHeader)
    try output.write(contentsOf: littleEndian(UInt32(crc)))
    try output.seek(toOffset: end)
    return Entry(
      name: name,
      method: stored,
      crc: UInt32(crc),
      compressedSize: size,
      size: size,
      offset: try zip32(offset)
    )
  }

  /// Reads a small file whole and deflates it; a file that would not get smaller is stored.
  private static func writeDeflated(
    _ name: String,
    from source: URL,
    at offset: UInt64,
    to output: FileHandle
  ) throws -> Entry {
    let data = try Data(contentsOf: source)
    let size = try zip32(UInt64(data.count))
    let crc = UInt32(checksum(data))
    let packed = deflate(data)
    let method = packed == nil ? stored : deflated
    let payload = packed ?? data
    let compressedSize = try zip32(UInt64(payload.count))
    try output.write(
      contentsOf: localHeader(name, method: method, crc: crc, compressedSize: compressedSize, size: size)
    )
    try output.write(contentsOf: payload)
    return Entry(
      name: name,
      method: method,
      crc: crc,
      compressedSize: compressedSize,
      size: size,
      offset: try zip32(offset)
    )
  }

  /// Raw DEFLATE (RFC 1951), as zip method 8 holds it; nil when it would not save space.
  private static func deflate(_ data: Data) -> Data? {
    guard !data.isEmpty else {
      return nil
    }
    var packed = Data(count: data.count)
    let packedSize = packed.withUnsafeMutableBytes { destination in
      data.withUnsafeBytes { source in
        compression_encode_buffer(
          destination.bindMemory(to: UInt8.self).baseAddress!,
          data.count,
          source.bindMemory(to: UInt8.self).baseAddress!,
          data.count,
          nil,
          COMPRESSION_ZLIB
        )
      }
    }
    guard packedSize > 0, packedSize < data.count else {
      return nil
    }
    packed.count = packedSize
    return packed
  }

  private static func checksum(_ data: Data, continuing crc: uLong = 0) -> uLong {
    data.withUnsafeBytes { buffer in
      crc32(crc, buffer.bindMemory(to: Bytef.self).baseAddress, uInt(buffer.count))
    }
  }

  private static func localHeader(
    _ name: String,
    method: UInt16,
    crc: UInt32,
    compressedSize: UInt32,
    size: UInt32
  ) -> Data {
    let nameBytes = Data(name.utf8)
    var header = Data()
    header.append(littleEndian(UInt32(0x0403_4B50)))
    header.append(littleEndian(UInt16(20)))  // version needed to extract: 2.0
    header.append(littleEndian(UInt16(0)))  // flags
    header.append(littleEndian(method))
    header.append(littleEndian(dosTime))
    header.append(littleEndian(dosDate))
    header.append(littleEndian(crc))
    header.append(littleEndian(compressedSize))
    header.append(littleEndian(size))
    header.append(littleEndian(UInt16(nameBytes.count)))
    header.append(littleEndian(UInt16(0)))  // extra field length
    header.append(nameBytes)
    return header
  }

  private static func writeCentralDirectory(_ entries: [Entry], to output: FileHandle) throws {
    guard let count = UInt16(exactly: entries.count) else {
      throw ARCaptureError.exportFailed("The capture has too many files to pack.")
    }
    let start = try zip32(try output.offset())
    var directory = Data()
    for entry in entries {
      let nameBytes = Data(entry.name.utf8)
      directory.append(littleEndian(UInt32(0x0201_4B50)))
      directory.append(littleEndian(UInt16(20)))  // made by: 2.0
      directory.append(littleEndian(UInt16(20)))  // version needed to extract: 2.0
      directory.append(littleEndian(UInt16(0)))  // flags
      directory.append(littleEndian(entry.method))
      directory.append(littleEndian(dosTime))
      directory.append(littleEndian(dosDate))
      directory.append(littleEndian(entry.crc))
      directory.append(littleEndian(entry.compressedSize))
      directory.append(littleEndian(entry.size))
      directory.append(littleEndian(UInt16(nameBytes.count)))
      directory.append(littleEndian(UInt16(0)))  // extra field length
      directory.append(littleEndian(UInt16(0)))  // comment length
      directory.append(littleEndian(UInt16(0)))  // disk number
      directory.append(littleEndian(UInt16(0)))  // internal attributes
      directory.append(littleEndian(UInt32(0)))  // external attributes
      directory.append(littleEndian(entry.offset))
      directory.append(nameBytes)
    }
    try output.write(contentsOf: directory)

    var end = Data()
    end.append(littleEndian(UInt32(0x0605_4B50)))
    end.append(littleEndian(UInt16(0)))  // this disk
    end.append(littleEndian(UInt16(0)))  // disk with the central directory
    end.append(littleEndian(count))
    end.append(littleEndian(count))
    end.append(littleEndian(try zip32(UInt64(directory.count))))
    end.append(littleEndian(start))
    end.append(littleEndian(UInt16(0)))  // comment length
    try output.write(contentsOf: end)
  }

  /// Sizes and offsets of a plain zip are 32-bit; a capture stays far below 4 GB.
  private static func zip32(_ value: UInt64) throws -> UInt32 {
    guard let value = UInt32(exactly: value) else {
      throw ARCaptureError.exportFailed("The capture is too large to pack.")
    }
    return value
  }

  private static func littleEndian<T: FixedWidthInteger>(_ value: T) -> Data {
    withUnsafeBytes(of: value.littleEndian) { Data($0) }
  }
}
