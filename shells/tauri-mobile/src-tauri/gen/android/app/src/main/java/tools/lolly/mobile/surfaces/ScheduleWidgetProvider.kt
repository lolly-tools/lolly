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

class ScheduleWidgetProvider : AppWidgetProvider() {
  override fun onUpdate(
    context: Context,
    appWidgetManager: AppWidgetManager,
    appWidgetIds: IntArray,
  ) {
    renderWidgets(context, appWidgetManager, appWidgetIds)
  }

  companion object {
    private const val REQUEST_CODE_SCHEDULE = 4300
    private val ROW_IDS = intArrayOf(
      R.id.widget_schedule_row_1,
      R.id.widget_schedule_row_2,
      R.id.widget_schedule_row_3,
    )
    private val WARN_IDS = intArrayOf(
      R.id.widget_schedule_warn_1,
      R.id.widget_schedule_warn_2,
      R.id.widget_schedule_warn_3,
    )
    private val TITLE_IDS = intArrayOf(
      R.id.widget_schedule_title_1,
      R.id.widget_schedule_title_2,
      R.id.widget_schedule_title_3,
    )
    private val META_IDS = intArrayOf(
      R.id.widget_schedule_meta_1,
      R.id.widget_schedule_meta_2,
      R.id.widget_schedule_meta_3,
    )

    fun updateAll(context: Context) {
      val manager = AppWidgetManager.getInstance(context)
      val ids = manager.getAppWidgetIds(ComponentName(context, ScheduleWidgetProvider::class.java))
      if (ids.isNotEmpty()) {
        renderWidgets(context, manager, ids)
      }
    }

    private fun shortTimestamp(iso: String): String {
      return if (iso.length >= 16) {
        "${iso.substring(0, 10)} ${iso.substring(11, 16)}"
      } else {
        iso.take(10)
      }
    }

    private fun renderWidgets(
      context: Context,
      manager: AppWidgetManager,
      ids: IntArray,
    ) {
      val state = SurfacesStore.loadState(context)
      val items = state.schedule
      val rootPending = PendingIntent.getActivity(
        context,
        REQUEST_CODE_SCHEDULE,
        SurfacesStore.safeDeepLinkIntent(context, "lolly://batch", "lolly://batch"),
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
      )

      for (widgetId in ids) {
        val views = RemoteViews(context.packageName, R.layout.widget_schedule)
        views.setOnClickPendingIntent(R.id.widget_schedule_root, rootPending)
        views.setTextViewText(
          R.id.widget_schedule_count,
          if (items.isEmpty()) "" else "${items.size} scheduled",
        )
        views.setViewVisibility(
          R.id.widget_schedule_empty,
          if (items.isEmpty()) View.VISIBLE else View.GONE,
        )
        for (i in ROW_IDS.indices) {
          val item = items.getOrNull(i)
          if (item == null) {
            views.setViewVisibility(ROW_IDS[i], View.GONE)
          } else {
            views.setViewVisibility(ROW_IDS[i], View.VISIBLE)
            views.setViewVisibility(WARN_IDS[i], if (item.hasWarning) View.VISIBLE else View.GONE)
            views.setTextViewText(TITLE_IDS[i], item.title)
            views.setTextViewText(META_IDS[i], "${item.channel.uppercase()} · ${shortTimestamp(item.publishAt)}")
            val itemPending = PendingIntent.getActivity(
              context,
              REQUEST_CODE_SCHEDULE + 1 + i,
              SurfacesStore.safeDeepLinkIntent(context, item.deepLink, "lolly://batch"),
              PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
            )
            views.setOnClickPendingIntent(ROW_IDS[i], itemPending)
          }
        }
        manager.updateAppWidget(widgetId, views)
      }
    }
  }
}
