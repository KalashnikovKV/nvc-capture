package expo.modules.nvccapture

import android.content.Context
import android.Manifest
import android.content.pm.PackageManager
import androidx.core.content.ContextCompat
import android.media.MediaCodec
import android.media.MediaCodecInfo
import android.media.MediaFormat
import android.media.MediaMuxer
import android.opengl.GLES20
import android.opengl.GLSurfaceView
import android.os.Build
import android.util.Log
import com.google.ar.core.ArCoreApk
import com.google.ar.core.Camera
import com.google.ar.core.Config
import com.google.ar.core.Frame
import com.google.ar.core.Session
import com.google.ar.core.TrackingFailureReason
import com.google.ar.core.TrackingState
import com.google.ar.core.exceptions.CameraNotAvailableException
import com.google.ar.core.exceptions.NotYetAvailableException
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.nio.ByteBuffer
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.TimeZone
import javax.microedition.khronos.egl.EGLConfig
import javax.microedition.khronos.opengles.GL10

class ARCaptureManager private constructor(private val appContext: Context) {
  data class PoseSample(val timestampSec: Double, val transform: Array<DoubleArray>)

  var onStatusUpdate: ((Map<String, Any?>) -> Unit)? = null

  private var session: Session? = null
  private var isRecording = false
  private var safetySquareEnabled = true
  private var invisibleWallsEnabled = true
  private var recordingStartTimestampNs: Long = 0
  private val poseSamples = mutableListOf<PoseSample>()
  private var lastPoseTimestamp = -1.0
  private var trackingState = "notAvailable"
  private var trackingReason = ""
  private var trackingReasonCode = "unavailable"
  private var captureDirectory: File? = null
  private var captureId = ""
  private var videoWidth = 0
  private var videoHeight = 0
  private var cameraIntrinsics: JSONObject? = null

  private var mediaCodec: MediaCodec? = null
  private var mediaMuxer: MediaMuxer? = null
  private var videoTrackIndex = -1
  private var muxerStarted = false
  private var videoOutputFile: File? = null

  private val sessionLock = Any()

  fun isSupported(): Boolean {
    return when (ArCoreApk.getInstance().checkAvailability(appContext)) {
      ArCoreApk.Availability.SUPPORTED_INSTALLED,
      ArCoreApk.Availability.SUPPORTED_APK_TOO_OLD,
      ArCoreApk.Availability.SUPPORTED_NOT_INSTALLED -> true
      else -> false
    }
  }

  fun startSession() {
    synchronized(sessionLock) {
      if (session != null) {
        return
      }

      val newSession = Session(appContext)
      val config = Config(newSession).apply {
        focusMode = Config.FocusMode.AUTO
        updateMode = Config.UpdateMode.LATEST_CAMERA_IMAGE
        planeFindingMode = Config.PlaneFindingMode.HORIZONTAL_AND_VERTICAL
      }
      newSession.configure(config)
      session = newSession
      trackingState = "limited"
      trackingReason = "Initializing tracking"
      trackingReasonCode = "initializing"
      emitStatus(0.0)
    }
  }

  fun stopSession() {
    synchronized(sessionLock) {
      if (isRecording) {
        runCatching { stopRecording() }
      }
      session?.close()
      session = null
      trackingState = "notAvailable"
      trackingReason = "Session stopped"
      trackingReasonCode = "session_stopped"
      emitStatus(0.0)
    }
  }

  fun resumeSessionIfNeeded() {
    resumeSession()
  }

  fun resumeSession() {
    synchronized(sessionLock) {
      try {
        session?.resume()
      } catch (error: CameraNotAvailableException) {
        Log.e(TAG, "Failed to resume ARCore session", error)
      }
    }
  }

  fun pauseSession() {
    synchronized(sessionLock) {
      session?.pause()
    }
  }

  fun startRecording(safetySquare: Boolean = true, invisibleWalls: Boolean = true) {
    if (!isSupported()) {
      throw IllegalStateException("ARCore is not supported on this device.")
    }
    if (session == null) {
      throw IllegalStateException("Start AR session before recording.")
    }
    if (isRecording) {
      throw IllegalStateException("Recording is already in progress.")
    }

    val formatter = SimpleDateFormat("yyyy-MM-dd_HHmmss", Locale.US)
    captureId = "capture_${formatter.format(Date())}"
    val directory = File(appContext.filesDir, "captures/$captureId").apply { mkdirs() }
    captureDirectory = directory
    videoOutputFile = File(directory, "video.mp4")

    poseSamples.clear()
    lastPoseTimestamp = -1.0
    cameraIntrinsics = null
    recordingStartTimestampNs = 0
    isRecording = true
    safetySquareEnabled = safetySquare
    invisibleWallsEnabled = invisibleWalls
    releaseEncoder()
    emitStatus(0.0)
  }

  fun stopRecording(): Map<String, Any> {
    if (!isRecording) {
      throw IllegalStateException("No active recording session.")
    }

    isRecording = false
    finishEncoder()

    val directory = captureDirectory ?: throw IllegalStateException("Capture directory is missing.")
    val videoFile = videoOutputFile ?: throw IllegalStateException("Video file is missing.")

    if (poseSamples.size < 2) {
      throw IllegalStateException("Need at least 2 pose frames. Move slowly and retry.")
    }

    val durationSec = poseSamples.last().timestampSec
    if (durationSec < 5) {
      throw IllegalStateException("Recording must be at least 5 seconds.")
    }

    if (!videoFile.exists() || videoFile.length() == 0L) {
      throw IllegalStateException("Video file was not created. Retry capture on a physical device.")
    }

    val posesFile = File(directory, "poses.json")
    posesFile.writeText(buildPosesJson().toString(2))

    val metadataFile = File(directory, "metadata.json")
    metadataFile.writeText(buildMetadataJson(durationSec).toString(2))

    emitStatus(durationSec)

    return mapOf(
      "captureId" to captureId,
      "directory" to directory.absolutePath,
      "videoPath" to videoFile.absolutePath,
      "posesPath" to posesFile.absolutePath,
      "metadataPath" to metadataFile.absolutePath,
      "durationSec" to durationSec,
      "poseCount" to poseSamples.size,
      "depthFrameCount" to 0,
      "floorDetected" to false,
    )
  }

  fun getSession(): Session? = session

  fun getCameraPermissionStatus(): String {
    return if (
      ContextCompat.checkSelfPermission(appContext, Manifest.permission.CAMERA) ==
      PackageManager.PERMISSION_GRANTED
    ) {
      "granted"
    } else {
      "denied"
    }
  }

  fun onDrawFrame() {
    val currentSession = session ?: return
    onDrawFrame(currentSession)
  }

  fun onDrawFrame(session: Session) {
    synchronized(sessionLock) {
      val frame = try {
        session.update()
      } catch (error: Exception) {
        Log.e(TAG, "Failed to update ARCore frame", error)
        return
      }

      updateTrackingState(frame.camera)
      if (!isRecording) {
        emitStatus(0.0)
        return
      }

      if (recordingStartTimestampNs == 0L) {
        recordingStartTimestampNs = frame.timestamp
      }

      val timestampSec = ((frame.timestamp - recordingStartTimestampNs) / 1_000_000_000.0).coerceAtLeast(0.0)
      val transform = poseToRowMajor(frame.camera.pose)

      if (lastPoseTimestamp >= 0 && timestampSec <= lastPoseTimestamp) {
        return
      }

      lastPoseTimestamp = timestampSec
      poseSamples.add(PoseSample(timestampSec, transform))

      if (cameraIntrinsics == null) {
        cameraIntrinsics = buildIntrinsicsJson(frame.camera)
      }

      try {
        appendVideoFrame(frame)
      } catch (error: Exception) {
        Log.e(TAG, "Failed to append video frame", error)
      }

      emitStatus(timestampSec)
    }
  }

  fun currentStatus(): Map<String, Any?> {
    val payload = mutableMapOf<String, Any?>(
      "isRecording" to isRecording,
      "durationSec" to if (isRecording) lastPoseTimestamp.coerceAtLeast(0.0) else 0.0,
      "poseCount" to poseSamples.size,
      "trackingState" to trackingState,
      "trackingReason" to trackingReason,
      "trackingReasonCode" to trackingReasonCode,
      "depthSupported" to false,
      "depthFrameCount" to 0,
      "floorDetected" to false,
      "zoneLocked" to false,
      "zonePlaced" to false,
    )
    zonePayload()?.let { payload["zone"] = it }
    return payload
  }

  private fun zonePayload(): Map<String, Any>? {
    if (!isRecording || poseSamples.size < 2) {
      return null
    }
    return CaptureZoneAnalyzer.payload(CaptureZoneAnalyzer.analyze(poseSamples))
  }

  private fun updateTrackingState(camera: Camera) {
    when (camera.trackingState) {
      TrackingState.TRACKING -> {
        trackingState = "normal"
        trackingReason = ""
        trackingReasonCode = ""
      }
      TrackingState.PAUSED -> {
        trackingState = "limited"
        trackingReasonCode = trackingFailureCode(camera.trackingFailureReason)
        trackingReason = trackingFailureLabel(trackingReasonCode)
      }
      TrackingState.STOPPED -> {
        trackingState = "notAvailable"
        trackingReasonCode = "tracking_stopped"
        trackingReason = "Tracking stopped"
      }
    }
  }

  private fun trackingFailureCode(reason: TrackingFailureReason): String {
    return when (reason) {
      TrackingFailureReason.NONE -> "tracking_paused"
      TrackingFailureReason.BAD_STATE -> "bad_state"
      TrackingFailureReason.INSUFFICIENT_LIGHT -> "insufficient_light"
      TrackingFailureReason.EXCESSIVE_MOTION -> "excessive_motion"
      TrackingFailureReason.INSUFFICIENT_FEATURES -> "insufficient_features"
      TrackingFailureReason.CAMERA_UNAVAILABLE -> "unavailable"
      else -> "tracking_paused"
    }
  }

  private fun trackingFailureLabel(code: String): String {
    return when (code) {
      "excessive_motion" -> "Move slower"
      "insufficient_features" -> "Point camera at textured surfaces"
      "insufficient_light" -> "More light needed"
      "bad_state" -> "Tracking paused"
      "unavailable" -> "Camera unavailable"
      else -> "Tracking paused"
    }
  }

  private fun appendVideoFrame(frame: Frame) {
    val image = try {
      frame.acquireCameraImage()
    } catch (_: NotYetAvailableException) {
      return
    }

    try {
      if (mediaCodec == null) {
        setupEncoder(image.width, image.height, videoOutputFile ?: return)
        videoWidth = image.width
        videoHeight = image.height
      }

      val codec = mediaCodec ?: return
      val inputIndex = codec.dequeueInputBuffer(TIMEOUT_US)
      if (inputIndex >= 0) {
        val inputBuffer = codec.getInputBuffer(inputIndex) ?: return
        inputBuffer.clear()
        val yBuffer = image.planes[0].buffer
        val uBuffer = image.planes[1].buffer
        val vBuffer = image.planes[2].buffer

        val ySize = yBuffer.remaining()
        val uSize = uBuffer.remaining()
        val vSize = vBuffer.remaining()

        if (inputBuffer.remaining() >= ySize + uSize + vSize) {
          inputBuffer.put(yBuffer)
          inputBuffer.put(uBuffer)
          inputBuffer.put(vBuffer)
          val presentationTimeUs = ((frame.timestamp - recordingStartTimestampNs) / 1000L).coerceAtLeast(0L)
          codec.queueInputBuffer(inputIndex, 0, ySize + uSize + vSize, presentationTimeUs, 0)
        }
      }

      drainEncoder(false)
    } finally {
      image.close()
    }
  }

  private fun setupEncoder(width: Int, height: Int, outputFile: File) {
    val format = MediaFormat.createVideoFormat(MediaFormat.MIMETYPE_VIDEO_AVC, width, height).apply {
      setInteger(MediaFormat.KEY_COLOR_FORMAT, MediaCodecInfo.CodecCapabilities.COLOR_FormatYUV420Flexible)
      setInteger(MediaFormat.KEY_BIT_RATE, 6_000_000)
      setInteger(MediaFormat.KEY_FRAME_RATE, 30)
      setInteger(MediaFormat.KEY_I_FRAME_INTERVAL, 1)
    }

    val codec = MediaCodec.createEncoderByType(MediaFormat.MIMETYPE_VIDEO_AVC)
    codec.configure(format, null, null, MediaCodec.CONFIGURE_FLAG_ENCODE)
    codec.start()

    val muxer = MediaMuxer(outputFile.absolutePath, MediaMuxer.OutputFormat.MUXER_OUTPUT_MPEG_4)

    mediaCodec = codec
    mediaMuxer = muxer
    videoTrackIndex = -1
    muxerStarted = false
  }

  private fun drainEncoder(endOfStream: Boolean) {
    val codec = mediaCodec ?: return
    val muxer = mediaMuxer ?: return

    if (endOfStream) {
      val inputIndex = codec.dequeueInputBuffer(TIMEOUT_US)
      if (inputIndex >= 0) {
        codec.queueInputBuffer(inputIndex, 0, 0, 0, MediaCodec.BUFFER_FLAG_END_OF_STREAM)
      }
    }

    val bufferInfo = MediaCodec.BufferInfo()
    while (true) {
      val outputIndex = codec.dequeueOutputBuffer(bufferInfo, TIMEOUT_US)
      when {
        outputIndex == MediaCodec.INFO_TRY_AGAIN_LATER -> return
        outputIndex == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED -> {
          if (muxerStarted) {
            throw IllegalStateException("Muxer format changed twice.")
          }
          videoTrackIndex = muxer.addTrack(codec.outputFormat)
          muxer.start()
          muxerStarted = true
        }
        outputIndex >= 0 -> {
          val encodedData: ByteBuffer? = codec.getOutputBuffer(outputIndex)
          if (encodedData != null && bufferInfo.size > 0 && muxerStarted) {
            encodedData.position(bufferInfo.offset)
            encodedData.limit(bufferInfo.offset + bufferInfo.size)
            muxer.writeSampleData(videoTrackIndex, encodedData, bufferInfo)
          }
          codec.releaseOutputBuffer(outputIndex, false)
          if (bufferInfo.flags and MediaCodec.BUFFER_FLAG_END_OF_STREAM != 0) {
            return
          }
        }
      }
    }
  }

  private fun finishEncoder() {
    runCatching { drainEncoder(true) }
    runCatching { mediaCodec?.stop() }
    runCatching { mediaCodec?.release() }
    runCatching {
      if (muxerStarted) {
        mediaMuxer?.stop()
      }
    }
    runCatching { mediaMuxer?.release() }
    mediaCodec = null
    mediaMuxer = null
    videoTrackIndex = -1
    muxerStarted = false
  }

  private fun releaseEncoder() {
    finishEncoder()
  }

  private fun buildPosesJson(): JSONObject {
    val frames = JSONArray()
    poseSamples.forEach { sample ->
      val transform = JSONArray()
      sample.transform.forEach { row ->
        val rowArray = JSONArray()
        row.forEach { value -> rowArray.put(value) }
        transform.put(rowArray)
      }
      frames.put(
        JSONObject()
          .put("timestamp_sec", sample.timestampSec)
          .put("transform", transform),
      )
    }

    return JSONObject()
      .put("schema_version", "1.0.0")
      .put(
        "coordinate_system",
        JSONObject()
          .put("up_axis", "Y")
          .put("units", "meters")
          .put("convention", "camera_to_world"),
      )
      .put("source", "arcore")
      .put("frames", frames)
  }

  private fun buildIntrinsicsJson(camera: Camera): JSONObject {
    val intrinsics = camera.imageIntrinsics
    val focalLength = intrinsics.focalLength
    val principalPoint = intrinsics.principalPoint
    val dimensions = intrinsics.imageDimensions

    return JSONObject()
      .put("fx", focalLength[0].toDouble())
      .put("fy", focalLength[1].toDouble())
      .put("cx", principalPoint[0].toDouble())
      .put("cy", principalPoint[1].toDouble())
      .put("width", dimensions[0])
      .put("height", dimensions[1])
  }

  private fun buildMetadataJson(durationSec: Double): JSONObject {
    val intrinsics = cameraIntrinsics
    val fx = intrinsics?.optDouble("fx") ?: 0.0
    val width = intrinsics?.optInt("width") ?: videoWidth
    val horizontalFovDeg = if (fx > 0 && width > 0) {
      Math.toDegrees(2 * Math.atan(width / (2 * fx)))
    } else {
      62.0
    }
    val videoFps = if (durationSec > 0) poseSamples.size / durationSec else 0.0

    val metadata = JSONObject()
      .put("capture_mode", "map_zone")
      .put("device_model", Build.MODEL ?: "Android")
      .put("os_version", "Android ${Build.VERSION.RELEASE}")
      .put("video_fps", videoFps)
      .put("video_width", videoWidth)
      .put("video_height", videoHeight)
      .put("duration_sec", durationSec)
      .put("horizontal_fov_deg", horizontalFovDeg)
      .put("safety_square", safetySquareEnabled)
      .put("invisible_walls", invisibleWallsEnabled)
      .put("depth", JSONObject().put("available", false))
      .put(
        "recorded_at",
        // 'Z' marks UTC, so the time is formatted in UTC rather than the phone's zone.
        SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss'Z'", Locale.US)
          .apply { timeZone = TimeZone.getTimeZone("UTC") }
          .format(Date()),
      )

    intrinsics?.let { metadata.put("camera_intrinsics", it) }

    return metadata
  }

  private fun emitStatus(durationSec: Double) {
    val payload = mutableMapOf<String, Any?>(
      "isRecording" to isRecording,
      "durationSec" to durationSec,
      "poseCount" to poseSamples.size,
      "trackingState" to trackingState,
      "trackingReason" to trackingReason,
      "trackingReasonCode" to trackingReasonCode,
      "depthSupported" to false,
      "depthFrameCount" to 0,
      "floorDetected" to false,
      "zoneLocked" to false,
      "zonePlaced" to false,
    )
    zonePayload()?.let { payload["zone"] = it }
    onStatusUpdate?.invoke(payload)
  }

  private fun poseToRowMajor(pose: com.google.ar.core.Pose): Array<DoubleArray> {
    val matrix = FloatArray(16)
    pose.toMatrix(matrix, 0)
    return Array(4) { row ->
      DoubleArray(4) { col ->
        matrix[col * 4 + row].toDouble()
      }
    }
  }

  companion object {
    private const val TAG = "ARCaptureManager"
    private const val TIMEOUT_US = 10_000L

    @Volatile
    private var instance: ARCaptureManager? = null

    fun getInstance(context: Context): ARCaptureManager {
      return instance ?: synchronized(this) {
        instance ?: ARCaptureManager(context.applicationContext).also { instance = it }
      }
    }
  }
}

class ARCaptureRenderer(private val manager: ARCaptureManager) : GLSurfaceView.Renderer {
  override fun onSurfaceCreated(gl: GL10?, config: EGLConfig?) {
    GLES20.glClearColor(0f, 0f, 0f, 1f)
  }

  override fun onSurfaceChanged(gl: GL10?, width: Int, height: Int) {
    GLES20.glViewport(0, 0, width, height)
  }

  override fun onDrawFrame(gl: GL10?) {
    GLES20.glClear(GLES20.GL_COLOR_BUFFER_BIT or GLES20.GL_DEPTH_BUFFER_BIT)
    manager.onDrawFrame()
  }
}
