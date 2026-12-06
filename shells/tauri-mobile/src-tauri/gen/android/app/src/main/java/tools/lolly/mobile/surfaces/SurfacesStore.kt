// SPDX-License-Identifier: MPL-2.0
package tools.lolly.mobile.surfaces

import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.net.Uri
import android.os.Build
import android.service.quicksettings.TileService
import org.json.JSONArray
import org.json.JSONObject
import tools.lolly.mobile.MainActivity
import java.io.File
import java.io.FileInputStream
import java.io.FileOutputStream

data class PinnedCardV1(
  val title: String,
  val subtitle: String?,
  val imageFile: String,
  val deepLink: String,
  val webUrl: String?,
  val toolId: String?,
  val pinnedAt: Long,
)

data class QuickCreateItemV1(
  val id: String,
  val label: String,
  val subtitle: String?,
  val icon: String?,
  val deepLink: String,
  val favourite: Boolean,
)

data class ScheduleItemV1(
  val id: String,
  val title: String,
  val toolId: String?,
  val channel: String,
  val locale: String?,
  val publishAt: String,
  val format: String?,
  val size: String?,
  val hasWarning: Boolean,
  val warningText: String?,
  val deepLink: String,
)

data class StickerItemV1(
  val id: String,
  val label: String,
  val imageFile: String,
  val deepLink: String?,
  val webUrl: String?,
  val addedAt: Long,
)

data class SurfacesStateV1(
  val schema: String = SurfacesStore.EXPECTED_SCHEMA,
  val version: Int = SurfacesStore.EXPECTED_VERSION,
  val updatedAt: Long = 0L,
  val pinnedCard: PinnedCardV1? = null,
  val quickCreate: List<QuickCreateItemV1> = emptyList(),
  val schedule: List<ScheduleItemV1> = emptyList(),
  val stickers: List<StickerItemV1> = emptyList(),
)

object SurfacesStore {
  const val EXPECTED_SCHEMA = "lolly/mobile-surfaces-v1"
  const val EXPECTED_VERSION = 1
  const val MAX_STATE_BYTES = 128 * 1024
  const val MAX_PINNED_CARD_BYTES = 2 * 1024 * 1024
  const val MAX_STICKER_BYTES = 500 * 1024
  const val MAX_BITMAP_SIDE = 800

  val defaultQuickCreate: List<QuickCreateItemV1> = listOf(
    QuickCreateItemV1("new-design", "New Design", "Canvas & slides", "design", "lolly://design", false),
    QuickCreateItemV1("qr-code", "QR Code", "Links & passes", "qr-code", "lolly://tool/qr-code", false),
    QuickCreateItemV1("verify", "Verify", "Provenance check", "verify", "lolly://verify", false),
    QuickCreateItemV1("batch", "Batch", "Content calendar", "batch", "lolly://batch", false),
  )

  fun surfacesDir(context: Context): File = File(context.filesDir, "surfaces")

  fun isSafeBasename(name: String): Boolean {
    if (name.isEmpty() || name.length > 96) return false
    if (name.startsWith(".") || name.endsWith(".tmp")) return false
    if (name.contains("/") || name.contains("\\") || name.contains(":") || name.contains("..")) return false
    return name.endsWith(".png") || name.endsWith(".webp")
  }

  fun safeDeepLinkUri(raw: String?): Uri? {
    val trimmed = raw?.trim()?.takeIf { it.isNotEmpty() && it.length <= 4096 } ?: return null
    if (trimmed.any { it.isWhitespace() || it.code < 32 }) return null
    val parsed = try { Uri.parse(trimmed) } catch (_: Exception) { return null }
    if (parsed.scheme?.lowercase() != "lolly") return null
    val hasRoute = !parsed.host.isNullOrEmpty() || !parsed.path?.trim('/').isNullOrEmpty()
    return if (hasRoute) parsed else null
  }

  fun safeDeepLinkIntent(context: Context, raw: String?, fallback: String = "lolly://design"): Intent {
    val uri = safeDeepLinkUri(raw) ?: Uri.parse(fallback)
    return Intent(Intent.ACTION_VIEW, uri, context, MainActivity::class.java).apply {
      addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP)
    }
  }

  fun loadState(context: Context): SurfacesStateV1 {
    return try {
      val root = surfacesDir(context).canonicalFile
      val stateFile = File(root, "state.json").canonicalFile
      if (!stateFile.path.startsWith(root.path + File.separator) || !stateFile.isFile) {
        return SurfacesStateV1()
      }
      val len = stateFile.length()
      if (len <= 0L || len > MAX_STATE_BYTES) return SurfacesStateV1()
      val jsonText = stateFile.readText(Charsets.UTF_8)
      if (jsonText.toByteArray(Charsets.UTF_8).size > MAX_STATE_BYTES) return SurfacesStateV1()
      val obj = JSONObject(jsonText)
      if (obj.optString("schema") != EXPECTED_SCHEMA || obj.optInt("version") != EXPECTED_VERSION) {
        return SurfacesStateV1()
      }
      val pinned = obj.optJSONObject("pinnedCard")?.let { p ->
        val img = p.optString("imageFile", "")
        val dl = p.optString("deepLink", "")
        val title = p.optString("title", "").trim()
        if (!isSafeBasename(img) || safeDeepLinkUri(dl) == null || title.isEmpty()) null
        else PinnedCardV1(
          title = title.take(120),
          subtitle = p.optString("subtitle", "").trim().takeIf { it.isNotEmpty() }?.take(160),
          imageFile = img,
          deepLink = dl,
          webUrl = p.optString("webUrl", "").trim().takeIf { it.startsWith("https://lolly.tools") },
          toolId = p.optString("toolId", "").trim().takeIf { it.isNotEmpty() },
          pinnedAt = p.optLong("pinnedAt", 0L),
        )
      }
      val qcList = parseQuickCreate(obj.optJSONArray("quickCreate"))
      val schedList = parseSchedule(obj.optJSONArray("schedule"))
      val stickerList = parseStickers(obj.optJSONArray("stickers"))
      SurfacesStateV1(
        schema = EXPECTED_SCHEMA,
        version = EXPECTED_VERSION,
        updatedAt = obj.optLong("updatedAt", 0L),
        pinnedCard = pinned,
        quickCreate = qcList,
        schedule = schedList,
        stickers = stickerList,
      )
    } catch (_: Exception) {
      SurfacesStateV1()
    }
  }

  @Synchronized
  fun writeState(context: Context, state: SurfacesStateV1): Boolean {
    return try {
      val dir = surfacesDir(context)
      if (!dir.exists() && !dir.mkdirs()) return false
      val obj = JSONObject()
        .put("schema", EXPECTED_SCHEMA)
        .put("version", EXPECTED_VERSION)
        .put("updatedAt", System.currentTimeMillis())
      state.pinnedCard?.let { p ->
        obj.put("pinnedCard", JSONObject().apply {
          put("title", p.title)
          p.subtitle?.let { put("subtitle", it) }
          put("imageFile", p.imageFile)
          put("deepLink", p.deepLink)
          p.webUrl?.let { put("webUrl", it) }
          p.toolId?.let { put("toolId", it) }
          put("pinnedAt", p.pinnedAt)
        })
      } ?: obj.put("pinnedCard", JSONObject.NULL)
      obj.put("quickCreate", JSONArray().apply {
        state.quickCreate.take(8).forEach { q ->
          put(JSONObject().apply {
            put("id", q.id)
            put("label", q.label)
            q.subtitle?.let { put("subtitle", it) }
            q.icon?.let { put("icon", it) }
            put("deepLink", q.deepLink)
            put("favourite", q.favourite)
          })
        }
      })
      obj.put("schedule", JSONArray().apply {
        state.schedule.take(12).forEach { s ->
          put(JSONObject().apply {
            put("id", s.id)
            put("title", s.title)
            s.toolId?.let { put("toolId", it) }
            put("channel", s.channel)
            s.locale?.let { put("locale", it) }
            put("publishAt", s.publishAt)
            s.format?.let { put("format", it) }
            s.size?.let { put("size", it) }
            put("hasWarning", s.hasWarning)
            s.warningText?.let { put("warningText", it) }
            put("deepLink", s.deepLink)
          })
        }
      })
      obj.put("stickers", JSONArray().apply {
        state.stickers.take(24).forEach { st ->
          put(JSONObject().apply {
            put("id", st.id)
            put("label", st.label)
            put("imageFile", st.imageFile)
            st.deepLink?.let { put("deepLink", it) }
            st.webUrl?.let { put("webUrl", it) }
            put("addedAt", st.addedAt)
          })
        }
      })
      val bytes = obj.toString(2).toByteArray(Charsets.UTF_8)
      if (bytes.size > MAX_STATE_BYTES) return false
      val temp = File(dir, "state.json.${System.nanoTime()}.tmp")
      FileOutputStream(temp).use { out ->
        out.write(bytes)
        out.fd.sync()
      }
      val dest = File(dir, "state.json")
      if (!temp.renameTo(dest)) {
        temp.delete()
        return false
      }
      true
    } catch (_: Exception) {
      false
    }
  }

  fun effectiveQuickCreate(state: SurfacesStateV1): List<QuickCreateItemV1> {
    if (state.quickCreate.isEmpty()) return defaultQuickCreate
    val combined = ArrayList<QuickCreateItemV1>(state.quickCreate)
    for (fallback in defaultQuickCreate) {
      if (combined.size >= 4) break
      if (combined.none { it.deepLink == fallback.deepLink }) {
        combined.add(fallback)
      }
    }
    return combined
  }

  fun verifiedImageFile(context: Context, filename: String, maxBytes: Int): File? {
    if (!isSafeBasename(filename)) return null
    return try {
      val imagesRoot = File(surfacesDir(context), "images").canonicalFile
      val target = File(imagesRoot, filename).canonicalFile
      if (!target.path.startsWith(imagesRoot.path + File.separator) || !target.isFile) return null
      val size = target.length()
      if (size <= 16L || size > maxBytes.toLong()) return null
      val header = ByteArray(16)
      val read = FileInputStream(target).use { it.read(header) }
      if (read < 16) return null
      val isPng = header[0] == 0x89.toByte() && header[1] == 0x50.toByte() &&
        header[2] == 0x4E.toByte() && header[3] == 0x47.toByte() &&
        header[4] == 0x0D.toByte() && header[5] == 0x0A.toByte() &&
        header[6] == 0x1A.toByte() && header[7] == 0x0A.toByte()
      val isWebp = header[0] == 'R'.code.toByte() && header[1] == 'I'.code.toByte() &&
        header[2] == 'F'.code.toByte() && header[3] == 'F'.code.toByte() &&
        header[8] == 'W'.code.toByte() && header[9] == 'E'.code.toByte() &&
        header[10] == 'B'.code.toByte() && header[11] == 'P'.code.toByte()
      if (isPng || isWebp) target else null
    } catch (_: Exception) {
      null
    }
  }

  fun loadDownsampledBitmap(
    context: Context,
    filename: String,
    maxBytes: Int,
    maxSide: Int = MAX_BITMAP_SIDE,
  ): Bitmap? {
    val file = verifiedImageFile(context, filename, maxBytes) ?: return null
    return try {
      val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
      BitmapFactory.decodeFile(file.path, bounds)
      if (bounds.outWidth <= 0 || bounds.outHeight <= 0) return null
      val safeCap = maxSide.coerceIn(64, MAX_BITMAP_SIDE)
      var sample = 1
      while (bounds.outWidth / sample > safeCap * 2 || bounds.outHeight / sample > safeCap * 2) {
        sample *= 2
      }
      val decodeOpts = BitmapFactory.Options().apply {
        inSampleSize = sample
        inPreferredConfig = Bitmap.Config.ARGB_8888
      }
      val decoded = BitmapFactory.decodeFile(file.path, decodeOpts) ?: return null
      if (decoded.width <= safeCap && decoded.height <= safeCap) {
        decoded
      } else {
        val ratio = minOf(safeCap.toFloat() / decoded.width, safeCap.toFloat() / decoded.height)
        val w = (decoded.width * ratio).toInt().coerceAtLeast(1)
        val h = (decoded.height * ratio).toInt().coerceAtLeast(1)
        val scaled = Bitmap.createScaledBitmap(decoded, w, h, true)
        if (scaled !== decoded) decoded.recycle()
        scaled
      }
    } catch (_: Exception) {
      null
    }
  }

  fun refreshAll(context: Context) {
    val appCtx = context.applicationContext
    try { PinnedCardWidgetProvider.updateAll(appCtx) } catch (_: Exception) {}
    try { QuickCreateWidgetProvider.updateAll(appCtx) } catch (_: Exception) {}
    try { ScheduleWidgetProvider.updateAll(appCtx) } catch (_: Exception) {}
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
      try {
        TileService.requestListeningState(appCtx, ComponentName(appCtx, LollyQuickTileService::class.java))
      } catch (_: Exception) {}
    }
    try { DirectSharePublisher.publish(appCtx) } catch (_: Exception) {}
  }

  private fun parseQuickCreate(arr: JSONArray?): List<QuickCreateItemV1> {
    if (arr == null) return emptyList()
    val out = ArrayList<QuickCreateItemV1>()
    for (i in 0 until minOf(arr.length(), 8)) {
      val o = arr.optJSONObject(i) ?: continue
      val id = o.optString("id", "").trim()
      val label = o.optString("label", "").trim()
      val dl = o.optString("deepLink", "").trim()
      if (id.isEmpty() || label.isEmpty() || safeDeepLinkUri(dl) == null) continue
      out.add(QuickCreateItemV1(
        id = id.take(64),
        label = label.take(80),
        subtitle = o.optString("subtitle", "").trim().takeIf { it.isNotEmpty() }?.take(120),
        icon = o.optString("icon", "").trim().takeIf { it.isNotEmpty() },
        deepLink = dl,
        favourite = o.optBoolean("favourite", false),
      ))
    }
    return out
  }

  private fun parseSchedule(arr: JSONArray?): List<ScheduleItemV1> {
    if (arr == null) return emptyList()
    val out = ArrayList<ScheduleItemV1>()
    for (i in 0 until minOf(arr.length(), 12)) {
      val o = arr.optJSONObject(i) ?: continue
      val id = o.optString("id", "").trim()
      val title = o.optString("title", "").trim()
      val channel = o.optString("channel", "general").trim().ifEmpty { "general" }
      val publishAt = o.optString("publishAt", "").trim()
      val dl = o.optString("deepLink", "lolly://batch").trim()
      if (id.isEmpty() || title.isEmpty() || publishAt.length < 10 || safeDeepLinkUri(dl) == null) continue
      out.add(ScheduleItemV1(
        id = id.take(80),
        title = title.take(120),
        toolId = o.optString("toolId", "").trim().takeIf { it.isNotEmpty() },
        channel = channel.take(48),
        locale = o.optString("locale", "").trim().takeIf { it.isNotEmpty() },
        publishAt = publishAt.take(40),
        format = o.optString("format", "").trim().takeIf { it.isNotEmpty() },
        size = o.optString("size", "").trim().takeIf { it.isNotEmpty() },
        hasWarning = o.optBoolean("hasWarning", false),
        warningText = o.optString("warningText", "").trim().takeIf { it.isNotEmpty() },
        deepLink = dl,
      ))
    }
    return out
  }

  private fun parseStickers(arr: JSONArray?): List<StickerItemV1> {
    if (arr == null) return emptyList()
    val out = ArrayList<StickerItemV1>()
    for (i in 0 until minOf(arr.length(), 24)) {
      val o = arr.optJSONObject(i) ?: continue
      val id = o.optString("id", "").trim()
      val label = o.optString("label", "").trim()
      val img = o.optString("imageFile", "").trim()
      if (id.isEmpty() || label.isEmpty() || !isSafeBasename(img)) continue
      out.add(StickerItemV1(
        id = id.take(48),
        label = label.take(80),
        imageFile = img,
        deepLink = o.optString("deepLink", "").trim().takeIf { safeDeepLinkUri(it) != null },
        webUrl = o.optString("webUrl", "").trim().takeIf { it.startsWith("https://lolly.tools") },
        addedAt = o.optLong("addedAt", 0L),
      ))
    }
    return out
  }
}
