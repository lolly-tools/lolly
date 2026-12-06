// SPDX-License-Identifier: MPL-2.0
package tools.lolly.mobile.surfaces

import android.app.Activity
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.net.Uri
import android.os.Bundle
import android.text.TextUtils
import android.util.TypedValue
import android.view.Gravity
import android.view.ViewGroup
import android.widget.Button
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import android.widget.Toast
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import androidx.core.content.FileProvider
import tools.lolly.mobile.R
import java.io.File

class StickerDrawerActivity : AppCompatActivity() {

  private data class DrawerEntry(
    val id: String,
    val label: String,
    val subtitle: String,
    val file: File,
    val mime: String,
    val maxBytes: Int,
    val imageFile: String,
  )

  private var pickerMode = false

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    val action = intent?.action
    pickerMode = action == Intent.ACTION_PICK || action == Intent.ACTION_GET_CONTENT
    title = getString(R.string.sticker_drawer_title)
    renderContent()
  }

  private fun dp(value: Int): Int =
    TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, value.toFloat(), resources.displayMetrics).toInt()

  private fun loadEntries(): List<DrawerEntry> {
    val state = SurfacesStore.loadState(this)
    val out = ArrayList<DrawerEntry>()
    state.pinnedCard?.let { pinned ->
      val file = SurfacesStore.verifiedImageFile(this, pinned.imageFile, SurfacesStore.MAX_PINNED_CARD_BYTES)
      if (file != null) {
        out.add(DrawerEntry(
          id = "pinned",
          label = pinned.title,
          subtitle = pinned.subtitle ?: "Pinned card",
          file = file,
          mime = if (pinned.imageFile.endsWith(".webp")) "image/webp" else "image/png",
          maxBytes = SurfacesStore.MAX_PINNED_CARD_BYTES,
          imageFile = pinned.imageFile,
        ))
      }
    }
    for (sticker in state.stickers) {
      val file = SurfacesStore.verifiedImageFile(this, sticker.imageFile, SurfacesStore.MAX_STICKER_BYTES) ?: continue
      out.add(DrawerEntry(
        id = sticker.id,
        label = sticker.label,
        subtitle = "Sticker · Tap to copy for keyboard paste",
        file = file,
        mime = if (sticker.imageFile.endsWith(".webp")) "image/webp" else "image/png",
        maxBytes = SurfacesStore.MAX_STICKER_BYTES,
        imageFile = sticker.imageFile,
      ))
    }
    return out
  }

  private fun fileProviderUri(file: File): Uri? {
    return try {
      FileProvider.getUriForFile(this, "$packageName.fileprovider", file)
    } catch (_: Exception) {
      null
    }
  }

  private fun handlePrimaryTap(entry: DrawerEntry) {
    val uri = fileProviderUri(entry.file) ?: return
    if (pickerMode) {
      val result = Intent().apply {
        data = uri
        clipData = ClipData.newRawUri(entry.label, uri)
        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
      }
      setResult(Activity.RESULT_OK, result)
      finish()
      return
    }
    // Standalone tap: place the content:// FileProvider URI on ClipboardManager via
    // ClipData.newUri so Gboard and Samsung Keyboard surface 1-tap IME Rich Content
    // image insertion directly in Messages, WhatsApp, Signal, Slack and Discord.
    val clipboard = getSystemService(Context.CLIPBOARD_SERVICE) as? ClipboardManager
    if (clipboard != null) {
      val clip = ClipData.newUri(contentResolver, entry.label, uri)
      clipboard.setPrimaryClip(clip)
      Toast.makeText(
        this,
        "Copied \"${entry.label}\" to clipboard - tap paste in your keyboard to send!",
        Toast.LENGTH_SHORT,
      ).show()
    }
  }

  private fun shareEntry(entry: DrawerEntry) {
    val uri = fileProviderUri(entry.file) ?: return
    val send = Intent(Intent.ACTION_SEND).apply {
      type = entry.mime
      putExtra(Intent.EXTRA_STREAM, uri)
      clipData = ClipData.newRawUri(entry.label, uri)
      addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
    }
    startActivity(Intent.createChooser(send, entry.label))
  }

  private fun renderContent() {
    val bgColor = ContextCompat.getColor(this, R.color.lolly_surface_bg)
    val cardColor = ContextCompat.getColor(this, R.color.lolly_surface_card)
    val strokeColor = ContextCompat.getColor(this, R.color.lolly_surface_stroke)
    val primaryText = ContextCompat.getColor(this, R.color.lolly_text_primary)
    val secondaryText = ContextCompat.getColor(this, R.color.lolly_text_secondary)
    val accentColor = ContextCompat.getColor(this, R.color.lolly_accent)

    val scroll = ScrollView(this).apply {
      setBackgroundColor(bgColor)
      layoutParams = ViewGroup.LayoutParams(
        ViewGroup.LayoutParams.MATCH_PARENT,
        ViewGroup.LayoutParams.MATCH_PARENT,
      )
    }

    val container = LinearLayout(this).apply {
      orientation = LinearLayout.VERTICAL
      setPadding(dp(16), dp(20), dp(16), dp(24))
    }

    val header = TextView(this).apply {
      text = getString(R.string.sticker_drawer_title)
      setTextColor(primaryText)
      textSize = 20f
      setTypeface(typeface, Typeface.BOLD)
    }
    val subheader = TextView(this).apply {
      text = if (pickerMode) {
        "Choose a Lolly sticker or pinned card to attach."
      } else {
        "Tap any sticker or card to copy as a rich image for Gboard / Samsung Keyboard paste, or tap Share."
      }
      setTextColor(secondaryText)
      textSize = 13f
      setPadding(0, dp(4), 0, dp(16))
    }
    container.addView(header)
    container.addView(subheader)

    val entries = loadEntries()
    if (entries.isEmpty()) {
      val emptyBox = LinearLayout(this).apply {
        orientation = LinearLayout.VERTICAL
        gravity = Gravity.CENTER
        setPadding(dp(20), dp(32), dp(20), dp(32))
        background = GradientDrawable().apply {
          shape = GradientDrawable.RECTANGLE
          cornerRadius = dp(16).toFloat()
          setColor(cardColor)
          setStroke(dp(1), strokeColor)
        }
      }
      val emptyMsg = TextView(this).apply {
        text = "No stickers or pinned cards saved yet.\nOpen any tool or asset in Lolly and tap \"Add to stickers\" or \"Pin to widget\"."
        setTextColor(secondaryText)
        textSize = 14f
        gravity = Gravity.CENTER
      }
      val openBtn = Button(this).apply {
        text = "Open Lolly"
        isAllCaps = false
        setTextColor(Color.WHITE)
        background = GradientDrawable().apply {
          cornerRadius = dp(999).toFloat()
          setColor(accentColor)
        }
        val lp = LinearLayout.LayoutParams(
          LinearLayout.LayoutParams.WRAP_CONTENT,
          LinearLayout.LayoutParams.WRAP_CONTENT,
        ).apply { topMargin = dp(16) }
        layoutParams = lp
        setOnClickListener {
          startActivity(SurfacesStore.safeDeepLinkIntent(this@StickerDrawerActivity, "lolly://design"))
          finish()
        }
      }
      emptyBox.addView(emptyMsg)
      emptyBox.addView(openBtn)
      container.addView(emptyBox)
    } else {
      for (entry in entries) {
        val row = LinearLayout(this).apply {
          orientation = LinearLayout.HORIZONTAL
          gravity = Gravity.CENTER_VERTICAL
          setPadding(dp(12), dp(12), dp(12), dp(12))
          background = GradientDrawable().apply {
            shape = GradientDrawable.RECTANGLE
            cornerRadius = dp(14).toFloat()
            setColor(cardColor)
            setStroke(dp(1), strokeColor)
          }
          layoutParams = LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.WRAP_CONTENT,
          ).apply { bottomMargin = dp(10) }
          isClickable = true
          isFocusable = true
          setOnClickListener { handlePrimaryTap(entry) }
        }

        val thumb = ImageView(this).apply {
          layoutParams = LinearLayout.LayoutParams(dp(64), dp(64)).apply {
            rightMargin = dp(12)
          }
          scaleType = ImageView.ScaleType.FIT_CENTER
          contentDescription = entry.label
          val bmp = SurfacesStore.loadDownsampledBitmap(
            this@StickerDrawerActivity,
            entry.imageFile,
            entry.maxBytes,
            maxSide = 256,
          )
          if (bmp != null) setImageBitmap(bmp)
        }

        val metaCol = LinearLayout(this).apply {
          orientation = LinearLayout.VERTICAL
          layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
        }
        val titleTv = TextView(this).apply {
          text = entry.label
          setTextColor(primaryText)
          textSize = 15f
          maxLines = 1
          ellipsize = TextUtils.TruncateAt.END
          setTypeface(typeface, Typeface.BOLD)
        }
        val subTv = TextView(this).apply {
          text = if (pickerMode) "Tap to select" else entry.subtitle
          setTextColor(secondaryText)
          textSize = 12f
          maxLines = 2
          ellipsize = TextUtils.TruncateAt.END
        }
        metaCol.addView(titleTv)
        metaCol.addView(subTv)

        row.addView(thumb)
        row.addView(metaCol)

        if (!pickerMode) {
          val shareBtn = Button(this).apply {
            text = "Share"
            isAllCaps = false
            setTextColor(accentColor)
            background = GradientDrawable().apply {
              cornerRadius = dp(999).toFloat()
              setColor(ContextCompat.getColor(this@StickerDrawerActivity, R.color.lolly_accent_soft))
            }
            layoutParams = LinearLayout.LayoutParams(
              LinearLayout.LayoutParams.WRAP_CONTENT,
              dp(36),
            ).apply { leftMargin = dp(8) }
            setPadding(dp(14), 0, dp(14), 0)
            setOnClickListener { shareEntry(entry) }
          }
          row.addView(shareBtn)
        }

        container.addView(row)
      }
    }

    scroll.addView(container)
    setContentView(scroll)
  }
}
