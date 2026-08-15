package expo.modules.nvccapture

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

    AsyncFunction("startSession") {
      captureManager.startSession()
    }

    AsyncFunction("stopSession") {
      captureManager.stopSession()
    }

    AsyncFunction("startRecording") {
      captureManager.startRecording()
    }

    AsyncFunction("stopRecording") {
      captureManager.stopRecording()
    }

    Function("getStatus") {
      captureManager.currentStatus()
    }
  }
}
