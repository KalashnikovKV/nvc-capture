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

    AsyncFunction("startSession") {
      try ARCaptureManager.shared.requestSessionStart()
    }

    AsyncFunction("stopSession") {
      ARCaptureManager.shared.stopSession()
    }

    Function("resumeSessionIfNeeded") {
      ARCaptureManager.shared.resumeSessionIfNeeded()
    }

    AsyncFunction("startRecording") { (safetySquare: Bool) in
      try ARCaptureManager.shared.startRecording(safetySquare: safetySquare)
    }

    AsyncFunction("stopRecording") { () -> [String: Any] in
      return try ARCaptureManager.shared.stopRecording()
    }

    Function("getStatus") { () -> [String: Any] in
      return ARCaptureManager.shared.currentStatus()
    }
  }
}
