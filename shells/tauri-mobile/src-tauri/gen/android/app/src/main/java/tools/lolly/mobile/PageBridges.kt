// SPDX-License-Identifier: MPL-2.0
package tools.lolly.mobile

import android.util.Base64
import android.webkit.JavascriptInterface
import android.webkit.WebView
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import org.json.JSONArray
import org.json.JSONObject
import java.security.SecureRandom

/**
 * Gives the native bridges to the app's own page and to nothing else in the WebView.
 *
 * `addJavascriptInterface` puts an object in every frame, a web page shown inside the app
 * included. So this door is the only object added that way, and it hands out a bridge only
 * for the token made when the WebView starts. The token is in a script that the WebView runs
 * ahead of the page's own scripts, for the app's origin alone, and that does its work only
 * in the top frame. The page finds each bridge under its usual name (`window.LollyShare`).
 *
 * A WebView without document start scripts gets no bridges. Every WebView with WebGPU,
 * which the app needs, has them.
 */
class PageBridges(private val bridges: Map<String, Any>) {
  private val token = Base64.encodeToString(
    ByteArray(32).also { SecureRandom().nextBytes(it) },
    Base64.NO_WRAP
  )

  @JavascriptInterface
  fun take(given: String?, name: String?): Any? = if (given == token) bridges[name] else null

  fun attach(webView: WebView) {
    if (!WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)) return
    webView.addJavascriptInterface(this, DOOR)
    // `tauri android dev` serves the page from a development address on the local network.
    val origins = if (BuildConfig.DEBUG) setOf("*") else APP_ORIGINS
    WebViewCompat.addDocumentStartJavaScript(webView, script(), origins)
  }

  private fun script(): String =
    "($START_SCRIPT)(${JSONObject.quote(token)}, ${JSONArray(bridges.keys)});"

  companion object {
    private const val DOOR = "LollyBridges"
    private val APP_ORIGINS = setOf("http://tauri.localhost", "https://tauri.localhost")

    // tests/tauri-mobile-bridges.test.ts runs this script as written here.
    private const val START_SCRIPT = """function (token, names) {
      if (window !== window.top) return;
      for (const name of names) {
        const bridge = window.LollyBridges.take(token, name);
        if (bridge) Object.defineProperty(window, name, { value: bridge });
      }
    }"""
  }
}
