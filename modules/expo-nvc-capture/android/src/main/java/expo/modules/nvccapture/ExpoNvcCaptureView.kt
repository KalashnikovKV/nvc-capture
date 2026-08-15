package expo.modules.nvccapture

import android.content.Context
import android.opengl.GLSurfaceView
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.views.ExpoView

class ExpoNvcCaptureView(context: Context, appContext: AppContext) : ExpoView(context, appContext) {
  private val captureManager = ARCaptureManager.getInstance(context)
  private val glSurfaceView = GLSurfaceView(context).apply {
    preserveEGLContextOnPause = true
    setEGLContextClientVersion(2)
    setRenderer(ARCaptureRenderer(captureManager))
    renderMode = GLSurfaceView.RENDERMODE_CONTINUOUSLY
  }

  init {
    addView(
      glSurfaceView,
      LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT),
    )
  }

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    captureManager.resumeSession()
  }

  override fun onDetachedFromWindow() {
    captureManager.pauseSession()
    super.onDetachedFromWindow()
  }
}
