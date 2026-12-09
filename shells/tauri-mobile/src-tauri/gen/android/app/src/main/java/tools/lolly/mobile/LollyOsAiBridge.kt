// SPDX-License-Identifier: MPL-2.0
package tools.lolly.mobile

import android.content.Context
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Rect
import android.os.Build
import android.util.Base64
import android.webkit.JavascriptInterface
import org.json.JSONArray
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.io.Closeable
import java.nio.ByteBuffer
import java.nio.FloatBuffer
import java.util.concurrent.Future
import java.util.concurrent.TimeUnit

/**
 * WebView JavaScript bridge (`window.LollyOsAi`) for zero-byte on-device Android AI
 * fast paths matching `AndroidOsAiBridge` in `shells/web/src/lib/os-ai-fastpath.ts`.
 *
 * Uses safe runtime reflection for optional Google ML Kit and Android AICore classes
 * so standard, offline, and F-Droid builds compile with zero proprietary Maven
 * dependencies and report unavailable capabilities cleanly (falling back to Lolly's
 * pinned ONNX workers), while builds with ML Kit or AICore active accelerate
 * rewording, summarization, intent routing, OCR, and foreground subject lift on NPU/TPU.
 */
class LollyOsAiBridge(context: Context) {
  private val appContext: Context = context.applicationContext

  private val aiCoreInstalled: Boolean by lazy {
    Build.VERSION.SDK_INT >= 34 && hasSystemPackage("com.google.android.aicore")
  }

  private val hasGmsTasks: Boolean by lazy {
    hasClass("com.google.android.gms.tasks.Tasks")
  }

  private val hasMlKitRewriter: Boolean by lazy {
    aiCoreInstalled &&
      hasClass("com.google.mlkit.genai.rewriting.Rewriting") &&
      hasClass("com.google.mlkit.genai.rewriting.RewriterOptions") &&
      hasClass("com.google.mlkit.genai.common.FeatureStatus")
  }

  private val hasMlKitSummarizer: Boolean by lazy {
    aiCoreInstalled &&
      hasClass("com.google.mlkit.genai.summarization.Summarization") &&
      hasClass("com.google.mlkit.genai.summarization.SummarizerOptions") &&
      hasClass("com.google.mlkit.genai.common.FeatureStatus")
  }

  private val hasMlKitPrompt: Boolean by lazy {
    aiCoreInstalled &&
      hasClass("com.google.mlkit.genai.prompt.Generation") &&
      hasClass("com.google.mlkit.genai.common.FeatureStatus")
  }

  private val hasMlKitOcr: Boolean by lazy {
    hasGmsTasks &&
      hasClass("com.google.mlkit.vision.common.InputImage") &&
      hasClass("com.google.mlkit.vision.text.TextRecognition") &&
      hasClass("com.google.mlkit.vision.text.latin.TextRecognizerOptions")
  }

  private val hasMlKitMatte: Boolean by lazy {
    hasGmsTasks &&
      hasClass("com.google.mlkit.vision.common.InputImage") &&
      hasClass("com.google.mlkit.vision.segmentation.subject.SubjectSegmentation") &&
      hasClass("com.google.mlkit.vision.segmentation.subject.SubjectSegmenterOptions")
  }

  @JavascriptInterface
  fun capabilities(): String {
    return JSONObject()
      .put("reword", hasMlKitRewriter || hasMlKitPrompt)
      .put("summarize", hasMlKitSummarizer || hasMlKitPrompt)
      .put("routeIntent", hasMlKitPrompt)
      .put("matte", hasMlKitMatte)
      .put("ocr", hasMlKitOcr)
      .toString()
  }

  @JavascriptInterface
  fun reword(text: String): String? = reword(text, 1)

  @JavascriptInterface
  fun reword(text: String, count: Int): String? {
    val clean = text.trim()
    if (clean.isEmpty()) return null
    val clamped = count.coerceIn(1, 8)
    if (hasMlKitRewriter) {
      runMlKitRewrite(clean, clamped)?.let { return it }
    }
    if (hasMlKitPrompt) {
      val prompt = "Rewrite the following passage concisely in plain text without adding facts:\n\n$clean"
      val single = runMlKitPrompt(prompt)?.trim()?.takeIf { it.isNotEmpty() }
      if (single != null) {
        return JSONArray().put(single).toString()
      }
    }
    return null
  }

  @JavascriptInterface
  fun summarize(text: String): String? {
    val clean = text.trim()
    if (clean.isEmpty()) return null
    if (hasMlKitSummarizer) {
      runMlKitSummarize(clean)?.let { return it }
    }
    if (hasMlKitPrompt) {
      val prompt = "Summarize the following passage concisely in plain text without adding new facts:\n\n$clean"
      return runMlKitPrompt(prompt)?.trim()?.takeIf { it.isNotEmpty() }
    }
    return null
  }

  @JavascriptInterface
  fun routeIntent(prompt: String, schemaJson: String): String? {
    val clean = prompt.trim()
    if (clean.isEmpty() || !hasMlKitPrompt) return null
    val fullPrompt =
      "Reply only with a valid JSON object matching this JSON Schema:\n$schemaJson\n\nRequest:\n$clean"
    val raw = runMlKitPrompt(fullPrompt)?.trim() ?: return null
    val stripped = raw
      .replace(Regex("^```(?:json)?\\s*", RegexOption.IGNORE_CASE), "")
      .replace(Regex("\\s*```$"), "")
      .trim()
    return try {
      JSONObject(stripped).toString()
    } catch (_: Exception) {
      null
    }
  }

  @JavascriptInterface
  fun ocr(imageBase64: String): String? = ocr(imageBase64, 0, 0)

  @JavascriptInterface
  fun ocr(imageBase64: String, width: Int, height: Int): String? {
    if (!hasMlKitOcr || imageBase64.isBlank()) return null
    val decoded = decodeInputBitmap(imageBase64, width, height) ?: return null
    var recognizer: Any? = null
    return try {
      val inputImageCls = Class.forName("com.google.mlkit.vision.common.InputImage")
      val fromBitmap = inputImageCls.getMethod("fromBitmap", Bitmap::class.java, Int::class.javaPrimitiveType)
      val inputImage = fromBitmap.invoke(null, decoded.bitmap, 0) ?: return null

      val optionsCls = Class.forName("com.google.mlkit.vision.text.latin.TextRecognizerOptions")
      val defaultOptions = optionsCls.getField("DEFAULT_OPTIONS").get(null)
      val recognizerInterface = Class.forName("com.google.mlkit.vision.text.TextRecognizerOptionsInterface")
      val recognitionCls = Class.forName("com.google.mlkit.vision.text.TextRecognition")
      recognizer = recognitionCls.getMethod("getClient", recognizerInterface).invoke(null, defaultOptions)
        ?: return null

      val processTask = recognizer.javaClass.getMethod("process", inputImageCls).invoke(recognizer, inputImage)
        ?: return null
      val visionText = awaitGmsTask(processTask, 10L) ?: return null

      val fullText = (visionText.javaClass.getMethod("getText").invoke(visionText) as? String)?.trim() ?: ""
      val blocks = visionText.javaClass.getMethod("getTextBlocks").invoke(visionText) as? List<*> ?: emptyList<Any>()
      val linesJson = JSONArray()

      for (block in blocks) {
        if (block == null) continue
        val lines = block.javaClass.getMethod("getLines").invoke(block) as? List<*> ?: continue
        for (line in lines) {
          if (line == null) continue
          val lineText = (line.javaClass.getMethod("getText").invoke(line) as? String)?.trim() ?: continue
          if (lineText.isEmpty()) continue
          val rect = line.javaClass.getMethod("getBoundingBox").invoke(line) as? Rect
          val conf = try {
            (line.javaClass.getMethod("getConfidence").invoke(line) as? Number)?.toDouble() ?: 1.0
          } catch (_: Exception) {
            1.0
          }
          val boxX = (rect?.left ?: 0).coerceAtLeast(0)
          val boxY = (rect?.top ?: 0).coerceAtLeast(0)
          val boxW = (rect?.width() ?: 0).coerceAtLeast(0)
          val boxH = (rect?.height() ?: 0).coerceAtLeast(0)
          val boxObj = JSONObject()
            .put("x", boxX)
            .put("y", boxY)
            .put("w", boxW)
            .put("h", boxH)
            .put("width", boxW)
            .put("height", boxH)
          linesJson.put(
            JSONObject()
              .put("text", lineText)
              .put("confidence", conf)
              .put("box", boxObj)
          )
        }
      }

      JSONObject()
        .put("text", fullText)
        .put("lang", "en")
        .put("lines", linesJson)
        .toString()
    } catch (_: Throwable) {
      null
    } finally {
      closeQuietly(recognizer)
      decoded.bitmap.recycle()
    }
  }

  @JavascriptInterface
  fun matte(imageBase64: String): String? = matte(imageBase64, 0, 0)

  @JavascriptInterface
  fun matte(imageBase64: String, width: Int, height: Int): String? {
    if (!hasMlKitMatte || imageBase64.isBlank()) return null
    val decoded = decodeInputBitmap(imageBase64, width, height) ?: return null
    var segmenter: Any? = null
    return try {
      val inputImageCls = Class.forName("com.google.mlkit.vision.common.InputImage")
      val fromBitmap = inputImageCls.getMethod("fromBitmap", Bitmap::class.java, Int::class.javaPrimitiveType)
      val inputImage = fromBitmap.invoke(null, decoded.bitmap, 0) ?: return null

      val builderCls = Class.forName(
        "com.google.mlkit.vision.segmentation.subject.SubjectSegmenterOptions\$Builder"
      )
      val builder = builderCls.getDeclaredConstructor().newInstance()
      if (decoded.fromRawRgba) {
        builderCls.getMethod("enableForegroundConfidenceMask").invoke(builder)
      } else {
        builderCls.getMethod("enableForegroundBitmap").invoke(builder)
      }
      val options = builderCls.getMethod("build").invoke(builder)
      val optionsCls = Class.forName("com.google.mlkit.vision.segmentation.subject.SubjectSegmenterOptions")
      val segCls = Class.forName("com.google.mlkit.vision.segmentation.subject.SubjectSegmentation")
      segmenter = segCls.getMethod("getClient", optionsCls).invoke(null, options) ?: return null

      val processTask = segmenter.javaClass.getMethod("process", inputImageCls).invoke(segmenter, inputImage)
        ?: return null
      val result = awaitGmsTask(processTask, 12L) ?: return null

      if (decoded.fromRawRgba) {
        val maskBuf = result.javaClass.getMethod("getForegroundConfidenceMask").invoke(result) as? FloatBuffer
          ?: return null
        val pixelCount = decoded.bitmap.width * decoded.bitmap.height
        if (maskBuf.remaining() < pixelCount) return null
        val alphaBytes = ByteArray(pixelCount)
        maskBuf.rewind()
        for (i in 0 until pixelCount) {
          val v = maskBuf.get().coerceIn(0f, 1f)
          alphaBytes[i] = (v * 255f + 0.5f).toInt().coerceIn(0, 255).toByte()
        }
        Base64.encodeToString(alphaBytes, Base64.NO_WRAP)
      } else {
        val fgBitmap = result.javaClass.getMethod("getForegroundBitmap").invoke(result) as? Bitmap
          ?: return null
        try {
          val out = ByteArrayOutputStream()
          if (!fgBitmap.compress(Bitmap.CompressFormat.PNG, 100, out)) return null
          Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP)
        } finally {
          if (fgBitmap !== decoded.bitmap) {
            fgBitmap.recycle()
          }
        }
      }
    } catch (_: Throwable) {
      null
    } finally {
      closeQuietly(segmenter)
      decoded.bitmap.recycle()
    }
  }

  // --- Reflection helpers for AICore / ML Kit GenAI ---

  private fun runMlKitRewrite(text: String, count: Int): String? {
    var client: Any? = null
    return try {
      val builderCls = Class.forName("com.google.mlkit.genai.rewriting.RewriterOptions\$Builder")
      val builder = builderCls.getDeclaredConstructor(Context::class.java).newInstance(appContext)
      val options = builderCls.getMethod("build").invoke(builder)
      val optionsCls = Class.forName("com.google.mlkit.genai.rewriting.RewriterOptions")
      val rewritingCls = Class.forName("com.google.mlkit.genai.rewriting.Rewriting")
      client = rewritingCls.getMethod("getClient", optionsCls).invoke(null, options) ?: return null

      if (!isGenAiFeatureAvailable(client)) return null

      val reqBuilderCls = Class.forName("com.google.mlkit.genai.rewriting.RewritingRequest\$Builder")
      val reqBuilder = reqBuilderCls.getDeclaredConstructor(String::class.java).newInstance(text)
      val request = reqBuilderCls.getMethod("build").invoke(reqBuilder)
      val reqCls = Class.forName("com.google.mlkit.genai.rewriting.RewritingRequest")
      val futureOrTask = client.javaClass.getMethod("runInference", reqCls).invoke(client, request) ?: return null
      val response = awaitFutureOrTask(futureOrTask, 12L) ?: return null
      val results = response.javaClass.getMethod("getResults").invoke(response) as? List<*> ?: return null

      val out = JSONArray()
      for (item in results) {
        if (item == null || out.length() >= count) break
        val candidate = (item.javaClass.getMethod("getText").invoke(item) as? String)?.trim() ?: continue
        if (candidate.isNotEmpty()) out.put(candidate)
      }
      if (out.length() > 0) out.toString() else null
    } catch (_: Throwable) {
      null
    } finally {
      closeQuietly(client)
    }
  }

  private fun runMlKitSummarize(text: String): String? {
    var client: Any? = null
    return try {
      val builderCls = Class.forName("com.google.mlkit.genai.summarization.SummarizerOptions\$Builder")
      val builder = builderCls.getDeclaredConstructor(Context::class.java).newInstance(appContext)
      val options = builderCls.getMethod("build").invoke(builder)
      val optionsCls = Class.forName("com.google.mlkit.genai.summarization.SummarizerOptions")
      val sumCls = Class.forName("com.google.mlkit.genai.summarization.Summarization")
      client = sumCls.getMethod("getClient", optionsCls).invoke(null, options) ?: return null

      if (!isGenAiFeatureAvailable(client)) return null

      val reqBuilderCls = Class.forName("com.google.mlkit.genai.summarization.SummarizationRequest\$Builder")
      val reqBuilder = reqBuilderCls.getDeclaredConstructor(String::class.java).newInstance(text)
      val request = reqBuilderCls.getMethod("build").invoke(reqBuilder)
      val reqCls = Class.forName("com.google.mlkit.genai.summarization.SummarizationRequest")
      val futureOrTask = client.javaClass.getMethod("runInference", reqCls).invoke(client, request) ?: return null
      val response = awaitFutureOrTask(futureOrTask, 12L) ?: return null
      (response.javaClass.getMethod("getSummary").invoke(response) as? String)?.trim()?.takeIf { it.isNotEmpty() }
    } catch (_: Throwable) {
      null
    } finally {
      closeQuietly(client)
    }
  }

  private fun runMlKitPrompt(prompt: String): String? {
    var model: Any? = null
    return try {
      val genCls = Class.forName("com.google.mlkit.genai.prompt.Generation")
      model = try {
        genCls.getMethod("getClient").invoke(null)
      } catch (_: NoSuchMethodException) {
        genCls.getMethod("getClient", Context::class.java).invoke(null, appContext)
      } ?: return null

      if (!isGenAiFeatureAvailable(model)) return null

      val futureOrTask = model.javaClass.getMethod("generateContent", String::class.java).invoke(model, prompt)
        ?: return null
      val response = awaitFutureOrTask(futureOrTask, 15L) ?: return null
      val candidates = response.javaClass.getMethod("getCandidates").invoke(response) as? List<*>
      val first = candidates?.firstOrNull() ?: return null
      (first.javaClass.getMethod("getText").invoke(first) as? String)?.trim()
    } catch (_: Throwable) {
      null
    } finally {
      closeQuietly(model)
    }
  }

  /** Verify AICore already holds the model on device (`FeatureStatus.AVAILABLE`), never triggering downloads. */
  private fun isGenAiFeatureAvailable(client: Any): Boolean {
    return try {
      val statusClass = Class.forName("com.google.mlkit.genai.common.FeatureStatus")
      val availableCode = statusClass.getField("AVAILABLE").getInt(null)
      val checkResult = client.javaClass.getMethod("checkFeatureStatus").invoke(client) ?: return false
      val code = (awaitFutureOrTask(checkResult, 3L) as? Number)?.toInt() ?: return false
      code == availableCode
    } catch (_: Throwable) {
      false
    }
  }

  private fun awaitFutureOrTask(handle: Any, timeoutSec: Long): Any? {
    if (handle is Future<*>) {
      return handle.get(timeoutSec, TimeUnit.SECONDS)
    }
    return awaitGmsTask(handle, timeoutSec)
  }

  private fun awaitGmsTask(task: Any, timeoutSec: Long): Any? {
    val tasksCls = Class.forName("com.google.android.gms.tasks.Tasks")
    val taskCls = Class.forName("com.google.android.gms.tasks.Task")
    val awaitMethod = tasksCls.getMethod("await", taskCls, Long::class.javaPrimitiveType, TimeUnit::class.java)
    return awaitMethod.invoke(null, task, timeoutSec, TimeUnit.SECONDS)
  }

  private class DecodedBitmap(val bitmap: Bitmap, val fromRawRgba: Boolean)

  private fun decodeInputBitmap(imageBase64: String, width: Int, height: Int): DecodedBitmap? {
    if (imageBase64.length > MAX_IMAGE_BASE64_CHARS) return null
    val clean = imageBase64.replace(Regex("^data:[^,]+,"), "")
    val bytes = try {
      Base64.decode(clean, Base64.DEFAULT)
    } catch (_: IllegalArgumentException) {
      return null
    }
    if (bytes.isEmpty()) return null

    if (width > 0 && height > 0 && width <= MAX_DIMENSION && height <= MAX_DIMENSION) {
      val expected = width.toLong() * height.toLong() * 4L
      if (bytes.size.toLong() == expected) {
        val bmp = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
        bmp.copyPixelsFromBuffer(ByteBuffer.wrap(bytes))
        return DecodedBitmap(bmp, true)
      }
    }

    val bmp = BitmapFactory.decodeByteArray(bytes, 0, bytes.size) ?: return null
    return DecodedBitmap(bmp, false)
  }

  private fun hasClass(fqcn: String): Boolean {
    return try {
      Class.forName(fqcn, false, javaClass.classLoader)
      true
    } catch (_: Throwable) {
      false
    }
  }

  private fun hasSystemPackage(packageName: String): Boolean {
    return try {
      if (Build.VERSION.SDK_INT >= 33) {
        appContext.packageManager.getPackageInfo(
          packageName,
          PackageManager.PackageInfoFlags.of(0L)
        )
      } else {
        @Suppress("DEPRECATION")
        appContext.packageManager.getPackageInfo(packageName, 0)
      }
      true
    } catch (_: Throwable) {
      false
    }
  }

  private fun closeQuietly(target: Any?) {
    try {
      if (target is Closeable) {
        target.close()
        return
      }
      target?.javaClass?.getMethod("close")?.invoke(target)
    } catch (_: Throwable) {
      // Ignore cleanup exceptions on reflected clients.
    }
  }

  companion object {
    private const val MAX_DIMENSION = 8192
    private const val MAX_IMAGE_BASE64_CHARS = 64 * 1024 * 1024
  }
}
