import ARKit
import ExpoModulesCore

public class ExpoNvcCaptureModule: Module {
  public func definition() -> ModuleDefinition {
    Name("ExpoNvcCapture")

    Events("onStatusUpdate")

    View(ExpoNvcCaptureView.self) {
      ViewName("ExpoNvcCaptureView")
    }

    OnCreate {
      ARCaptureManager.shared.onStatusUpdate = { [weak self] payload in
        self?.sendEvent("onStatusUpdate", payload)
      }
    }

    Function("isSupported") {
      return ARWorldTrackingConfiguration.isSupported
    }

    Function("getCameraPermissionStatus") {
      return ARCaptureManager.shared.cameraPermissionStatus()
    }

    AsyncFunction("requestCameraPermission") { (promise: Promise) in
      ARCaptureManager.shared.requestCameraPermission { status in
        promise.resolve(status)
      }
    }

    Function("resumeSessionIfNeeded") {
      ARCaptureManager.shared.resumeSessionIfNeeded()
    }

    AsyncFunction("startRecording") { (safetySquare: Bool, invisibleWalls: Bool) in
      try ARCaptureManager.shared.startRecording(
        safetySquare: safetySquare, invisibleWalls: invisibleWalls)
    }

    AsyncFunction("stopRecording") { () -> [String: Any] in
      return try ARCaptureManager.shared.stopRecording()
    }

    Function("getStatus") { () -> [String: Any] in
      return ARCaptureManager.shared.currentStatus()
    }

    // Packing a capture takes a moment: off the module queue, so recording calls stay quick.
    AsyncFunction("writeCaptureZip") { (captureDirectory: String, files: [String], zipUri: String) in
      try CaptureZipWriter.write(
        files: files,
        from: CaptureZipWriter.url(from: captureDirectory),
        to: CaptureZipWriter.url(from: zipUri)
      )
    }.runOnQueue(DispatchQueue.global(qos: .utility))
  }
}
