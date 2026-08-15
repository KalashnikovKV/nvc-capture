import ARKit
import ExpoModulesCore
import UIKit

public final class ExpoNvcCaptureView: ExpoView, ARSCNViewDelegate {
  private let sceneView = ARSCNView(frame: .zero)

  public required init(appContext: AppContext? = nil) {
    super.init(appContext: appContext)
    clipsToBounds = true
    backgroundColor = .clear
    sceneView.autoresizingMask = [.flexibleWidth, .flexibleHeight]
    sceneView.automaticallyUpdatesLighting = true
    sceneView.autoenablesDefaultLighting = true
    sceneView.contentMode = .scaleAspectFill
    sceneView.delegate = self
    addSubview(sceneView)
  }

  public override func layoutSubviews() {
    super.layoutSubviews()
    sceneView.frame = bounds
    ARCaptureManager.shared.handleViewLayout()
  }

  public override func didMoveToWindow() {
    super.didMoveToWindow()

    if window != nil {
      ARCaptureManager.shared.bindRenderingView(sceneView)
    } else {
      ARCaptureManager.shared.unbindRenderingView(sceneView)
    }
  }

  public func session(_ session: ARSession, didUpdate frame: ARFrame) {
    ARCaptureManager.shared.processFrame(frame)
  }

  public func renderer(_ renderer: SCNSceneRenderer, updateAtTime time: TimeInterval) {
    guard let frame = sceneView.session.currentFrame else {
      return
    }
    ARCaptureManager.shared.processFrame(frame)
  }
}
