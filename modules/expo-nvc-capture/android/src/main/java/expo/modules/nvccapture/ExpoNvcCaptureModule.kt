package expo.modules.nvccapture

import android.Manifest
import expo.modules.interfaces.permissions.Permissions
import expo.modules.interfaces.permissions.PermissionsResponse
import expo.modules.interfaces.permissions.PermissionsStatus
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class ExpoNvcCaptureModule : Module() {
  private val captureManager by lazy {
    ARCaptureManager.getInstance(appContext.reactContext ?: throw IllegalStateException("React context unavailable"))
  }

  override fun definition() = ModuleDefinition {
    Name("ExpoNvcCapture")

    Events("onStatusUpdate")

    View(ExpoNvcCaptureView::class) {}

    OnCreate {
      captureManager.onStatusUpdate = { payload ->
        sendEvent("onStatusUpdate", payload)
      }
    }

    Function("isSupported") {
      captureManager.isSupported()
    }

    Function("getCameraPermissionStatus") {
      captureManager.getCameraPermissionStatus()
    }

    AsyncFunction("requestCameraPermission") { promise: Promise ->
      Permissions.askForPermissionsWithPermissionsManager(
        appContext.permissions,
        object : expo.modules.core.Promise {
          override fun resolve(value: Any?) {
            val responses = value as? Map<*, *>
            val camera = responses?.get(Manifest.permission.CAMERA) as? PermissionsResponse
            val status = if (camera?.status == PermissionsStatus.GRANTED) "granted" else "denied"
            promise.resolve(status)
          }

          override fun reject(code: String, message: String?, cause: Throwable?) {
            promise.reject(code, message ?: "Permission request failed", cause)
          }
        },
        Manifest.permission.CAMERA,
      )
    }

    AsyncFunction("startSession") {
      captureManager.startSession()
    }

    AsyncFunction("stopSession") {
      captureManager.stopSession()
    }

    Function("resumeSessionIfNeeded") {
      captureManager.resumeSessionIfNeeded()
    }

    AsyncFunction("startRecording") { safetySquare: Boolean, invisibleWalls: Boolean ->
      captureManager.startRecording(safetySquare, invisibleWalls)
    }

    AsyncFunction("stopRecording") {
      captureManager.stopRecording()
    }

    Function("getStatus") {
      captureManager.currentStatus()
    }
  }
}
