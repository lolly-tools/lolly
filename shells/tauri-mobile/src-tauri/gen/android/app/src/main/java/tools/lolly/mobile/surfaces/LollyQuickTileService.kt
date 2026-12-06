// SPDX-License-Identifier: MPL-2.0
package tools.lolly.mobile.surfaces

import android.app.PendingIntent
import android.os.Build
import android.service.quicksettings.Tile
import android.service.quicksettings.TileService
import androidx.annotation.RequiresApi
import tools.lolly.mobile.R

@RequiresApi(Build.VERSION_CODES.N)
class LollyQuickTileService : TileService() {
  override fun onStartListening() {
    super.onStartListening()
    val tile = qsTile ?: return
    val state = SurfacesStore.loadState(this)
    val pinned = state.pinnedCard
    if (pinned != null) {
      tile.state = Tile.STATE_ACTIVE
      tile.label = pinned.title.take(28)
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
        tile.subtitle = pinned.subtitle?.take(28) ?: "Pinned card"
      }
    } else {
      tile.state = Tile.STATE_INACTIVE
      tile.label = getString(R.string.qs_tile_label)
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
        tile.subtitle = getString(R.string.shortcut_new_design_short)
      }
    }
    tile.updateTile()
  }

  override fun onClick() {
    super.onClick()
    val state = SurfacesStore.loadState(this)
    val targetDeepLink = state.pinnedCard?.deepLink ?: "lolly://design"
    val intent = SurfacesStore.safeDeepLinkIntent(this, targetDeepLink, "lolly://design")
    if (Build.VERSION.SDK_INT >= 34) {
      val pending = PendingIntent.getActivity(
        this,
        4401,
        intent,
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
      )
      startActivityAndCollapse(pending)
    } else {
      @Suppress("DEPRECATION")
      startActivityAndCollapse(intent)
    }
  }
}
