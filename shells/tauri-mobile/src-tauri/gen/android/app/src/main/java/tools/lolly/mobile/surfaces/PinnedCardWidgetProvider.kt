// SPDX-License-Identifier: MPL-2.0
package tools.lolly.mobile.surfaces

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.view.View
import android.widget.RemoteViews
import tools.lolly.mobile.R

class PinnedCardWidgetProvider : AppWidgetProvider() {
  override fun onUpdate(
    context: Context,
    appWidgetManager: AppWidgetManager,
    appWidgetIds: IntArray,
  ) {
    renderWidgets(context, appWidgetManager, appWidgetIds)
  }

  companion object {
    private const val REQUEST_CODE_PINNED = 4101

    fun updateAll(context: Context) {
      val manager = AppWidgetManager.getInstance(context)
      val ids = manager.getAppWidgetIds(ComponentName(context, PinnedCardWidgetProvider::class.java))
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
      val card = state.pinnedCard
      val bitmap = card?.let {
        SurfacesStore.loadDownsampledBitmap(
          context,
          it.imageFile,
          SurfacesStore.MAX_PINNED_CARD_BYTES,
          maxSide = 720,
        )
      }
      val launchIntent = SurfacesStore.safeDeepLinkIntent(context, card?.deepLink, "lolly://design")
      val pending = PendingIntent.getActivity(
        context,
        REQUEST_CODE_PINNED,
        launchIntent,
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
      )

      for (widgetId in ids) {
        val views = RemoteViews(context.packageName, R.layout.widget_pinned_card)
        views.setOnClickPendingIntent(R.id.widget_pinned_root, pending)
        if (card != null && bitmap != null) {
          views.setViewVisibility(R.id.widget_pinned_empty, View.GONE)
          views.setViewVisibility(R.id.widget_pinned_image, View.VISIBLE)
          views.setImageViewBitmap(R.id.widget_pinned_image, bitmap)
          views.setViewVisibility(R.id.widget_pinned_title, View.VISIBLE)
          views.setTextViewText(R.id.widget_pinned_title, card.title)
          if (!card.subtitle.isNullOrBlank()) {
            views.setViewVisibility(R.id.widget_pinned_subtitle, View.VISIBLE)
            views.setTextViewText(R.id.widget_pinned_subtitle, card.subtitle)
          } else {
            views.setViewVisibility(R.id.widget_pinned_subtitle, View.GONE)
          }
        } else {
          views.setViewVisibility(R.id.widget_pinned_image, View.GONE)
          views.setViewVisibility(R.id.widget_pinned_title, View.GONE)
          views.setViewVisibility(R.id.widget_pinned_subtitle, View.GONE)
          views.setViewVisibility(R.id.widget_pinned_empty, View.VISIBLE)
        }
        manager.updateAppWidget(widgetId, views)
      }
    }
  }
}
