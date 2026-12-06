// SPDX-License-Identifier: MPL-2.0
package tools.lolly.mobile.surfaces

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.widget.RemoteViews
import tools.lolly.mobile.R

class QuickCreateWidgetProvider : AppWidgetProvider() {
  override fun onUpdate(
    context: Context,
    appWidgetManager: AppWidgetManager,
    appWidgetIds: IntArray,
  ) {
    renderWidgets(context, appWidgetManager, appWidgetIds)
  }

  companion object {
    private const val REQUEST_CODE_BASE = 4200
    private val BUTTON_IDS = intArrayOf(
      R.id.widget_qc_btn_1,
      R.id.widget_qc_btn_2,
      R.id.widget_qc_btn_3,
      R.id.widget_qc_btn_4,
    )

    fun updateAll(context: Context) {
      val manager = AppWidgetManager.getInstance(context)
      val ids = manager.getAppWidgetIds(ComponentName(context, QuickCreateWidgetProvider::class.java))
      if (ids.isNotEmpty()) {
        renderWidgets(context, manager, ids)
      }
    }

    private fun renderWidgets(
      context: Context,
      manager: AppWidgetManager,
      ids: IntArray,
    ) {
      val state = SurfacesStore.loadState(context)
      val items = SurfacesStore.effectiveQuickCreate(state)
      val stickersIntent = Intent(context, StickerDrawerActivity::class.java).apply {
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP)
      }
      val stickersPending = PendingIntent.getActivity(
        context,
        REQUEST_CODE_BASE + 99,
        stickersIntent,
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
      )

      for (widgetId in ids) {
        val views = RemoteViews(context.packageName, R.layout.widget_quick_create)
        views.setOnClickPendingIntent(R.id.widget_qc_stickers, stickersPending)
        for (i in BUTTON_IDS.indices) {
          val item = items.getOrNull(i) ?: SurfacesStore.defaultQuickCreate[i % SurfacesStore.defaultQuickCreate.size]
          val label = if (item.favourite) "★ ${item.label}" else item.label
          views.setTextViewText(BUTTON_IDS[i], label)
          val intent = SurfacesStore.safeDeepLinkIntent(context, item.deepLink)
          val pending = PendingIntent.getActivity(
            context,
            REQUEST_CODE_BASE + i,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
          )
          views.setOnClickPendingIntent(BUTTON_IDS[i], pending)
        }
        manager.updateAppWidget(widgetId, views)
      }
    }
  }
}
