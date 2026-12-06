// SPDX-License-Identifier: MPL-2.0
package tools.lolly.mobile.surfaces

import android.content.Context
import android.content.Intent
import androidx.core.content.pm.ShortcutInfoCompat
import androidx.core.content.pm.ShortcutManagerCompat
import androidx.core.graphics.drawable.IconCompat
import tools.lolly.mobile.MainActivity
import tools.lolly.mobile.R

object DirectSharePublisher {
  const val DIRECT_SHARE_CATEGORY = "tools.lolly.mobile.category.DIRECT_SHARE_TARGET"
  private const val DYNAMIC_PREFIX = "lolly_dyn_"
  private const val MAX_DYNAMIC = 4

  fun publish(context: Context) {
    val state = SurfacesStore.loadState(context)
    val shortcuts = ArrayList<ShortcutInfoCompat>()

    // 1. Direct Share conversation target so inbound files/images offer 1-tap share into Lolly.
    val shareIcon = IconCompat.createWithResource(context, R.drawable.ic_qs_lolly)
    val directShareIntent = Intent(Intent.ACTION_SEND, null, context, MainActivity::class.java).apply {
      type = "image/*"
    }
    shortcuts.add(
      ShortcutInfoCompat.Builder(context, "${DYNAMIC_PREFIX}share_intake")
        .setShortLabel("Open in Lolly")
        .setLongLabel("Import or verify in Lolly")
        .setIcon(shareIcon)
        .setIntent(directShareIntent)
        .setLongLived(true)
        .setCategories(setOf(DIRECT_SHARE_CATEGORY))
        .setRank(0)
        .build()
    )

    // 2. Pinned card shortcut (if present) with downsampled adaptive bitmap icon.
    state.pinnedCard?.let { card ->
      val bmp = SurfacesStore.loadDownsampledBitmap(
        context,
        card.imageFile,
        SurfacesStore.MAX_PINNED_CARD_BYTES,
        maxSide = 192,
      )
      val icon = if (bmp != null) IconCompat.createWithBitmap(bmp) else shareIcon
      shortcuts.add(
        ShortcutInfoCompat.Builder(context, "${DYNAMIC_PREFIX}pinned")
          .setShortLabel(card.title.take(24))
          .setLongLabel(card.title.take(48))
          .setIcon(icon)
          .setIntent(SurfacesStore.safeDeepLinkIntent(context, card.deepLink))
          .setLongLived(true)
          .setCategories(setOf(DIRECT_SHARE_CATEGORY))
          .setRank(1)
          .build()
      )
    }

    // 3. Starred favourites from Quick Create up to MAX_DYNAMIC total dynamic shortcuts.
    for (fav in state.quickCreate.filter { it.favourite }) {
      if (shortcuts.size >= MAX_DYNAMIC) break
      val safeId = fav.id.replace(Regex("[^A-Za-z0-9_-]"), "_").take(32)
      shortcuts.add(
        ShortcutInfoCompat.Builder(context, "${DYNAMIC_PREFIX}fav_$safeId")
          .setShortLabel(fav.label.take(24))
          .setLongLabel(fav.label.take(48))
          .setIcon(shareIcon)
          .setIntent(SurfacesStore.safeDeepLinkIntent(context, fav.deepLink))
          .setLongLived(true)
          .setCategories(setOf(DIRECT_SHARE_CATEGORY))
          .setRank(shortcuts.size)
          .build()
      )
    }

    val existingIds = ShortcutManagerCompat.getDynamicShortcuts(context)
      .map { it.id }
      .filter { it.startsWith(DYNAMIC_PREFIX) }
    val nextIds = shortcuts.map { it.id }.toSet()
    val stale = existingIds.filter { it !in nextIds }
    if (stale.isNotEmpty()) {
      ShortcutManagerCompat.removeDynamicShortcuts(context, stale)
    }
    ShortcutManagerCompat.pushDynamicShortcut(context, shortcuts.first())
    for (s in shortcuts.drop(1)) {
      ShortcutManagerCompat.pushDynamicShortcut(context, s)
    }
  }
}
