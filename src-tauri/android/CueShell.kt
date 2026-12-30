package mini.worlld.cuemasters

import android.app.Activity
import android.content.pm.ActivityInfo
import android.os.Build
import android.view.View
import android.view.ViewTreeObserver
import android.webkit.JavascriptInterface
import android.webkit.WebView
import androidx.annotation.Keep
import androidx.core.graphics.Insets
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.webkit.WebViewCompat

/**
 * What the web page cannot do by itself inside an Android app: full screen, holding the screen upright or sideways, and
 * keeping clear of the status and navigation bars. The page calls it as `CueShell` (src/native-shell.ts).
 * This file is copied into the generated Android project by scripts/prepare-native.mjs, which also attaches it.
 */
@Keep
class CueShell private constructor(private val activity: Activity) {
  /** Read by the page on a thread of its own. */
  @Volatile private var fullscreen = false

  @JavascriptInterface
  fun isFullscreen(): Boolean = fullscreen

  @JavascriptInterface
  fun setFullscreen(on: Boolean) {
    fullscreen = on
    activity.runOnUiThread { showBars() }
  }

  /** "portrait", "landscape", or anything else for as the device is held. False where Android turns the screen as it likes. */
  @JavascriptInterface
  fun lockOrientation(choice: String): Boolean {
    val wanted = when (choice) {
      "portrait" -> ActivityInfo.SCREEN_ORIENTATION_SENSOR_PORTRAIT
      "landscape" -> ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE
      else -> ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED
    }
    activity.runOnUiThread { activity.requestedOrientation = wanted }
    // Since Android 16 a tablet or an unfolded phone takes no orders about this.
    val free = Build.VERSION.SDK_INT >= 36 && activity.resources.configuration.smallestScreenWidthDp >= 600
    return wanted != ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED && !free
  }

  private fun showBars() {
    val bars = WindowCompat.getInsetsController(activity.window, activity.window.decorView)
    bars.systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
    if (fullscreen) bars.hide(WindowInsetsCompat.Type.systemBars()) else bars.show(WindowInsetsCompat.Type.systemBars())
  }

  companion object {
    /** The first WebView that tells the page about the system bars (env(safe-area-inset-*)) wherever it is shown. */
    private const val KNOWS_BARS = 144

    @JvmStatic
    fun attach(activity: Activity, webView: WebView) {
      val shell = CueShell(activity)
      webView.addJavascriptInterface(shell, "CueShell")
      // The bars may be back after another app or a payment page was in front.
      webView.viewTreeObserver.addOnWindowFocusChangeListener(
        ViewTreeObserver.OnWindowFocusChangeListener { focused -> if (focused && shell.fullscreen) shell.showBars() }
      )
      if (version(activity) < KNOWS_BARS) keepClear(activity)
    }

    private fun version(activity: Activity): Int = try {
      WebViewCompat.getCurrentWebViewPackage(activity)?.versionName?.substringBefore('.')?.toIntOrNull() ?: 0
    } catch (_: RuntimeException) {
      0
    }

    /**
     * An older WebView draws the page under the bars and does not say so: the buttons at the edges cannot be pressed.
     * There the whole page is set between the bars, and is told that nothing is left to avoid.
     */
    private fun keepClear(activity: Activity) {
      val content = activity.findViewById<View>(android.R.id.content) ?: return
      ViewCompat.setOnApplyWindowInsetsListener(content) { view, insets ->
        val taken = WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout()
        val edge = insets.getInsets(taken)
        view.setPadding(edge.left, edge.top, edge.right, edge.bottom)
        WindowInsetsCompat.Builder(insets).setInsets(taken, Insets.NONE).setDisplayCutout(null).build()
      }
      ViewCompat.requestApplyInsets(content)
    }
  }
}
