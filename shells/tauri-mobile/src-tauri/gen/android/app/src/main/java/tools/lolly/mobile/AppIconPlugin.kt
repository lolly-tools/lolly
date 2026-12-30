// SPDX-License-Identifier: MPL-2.0
package tools.lolly.mobile

import android.app.Activity
import android.content.ComponentName
import android.content.pm.PackageManager
import android.os.Build
import app.tauri.annotation.Command
import app.tauri.annotation.InvokeArg
import app.tauri.annotation.TauriPlugin
import app.tauri.plugin.Invoke
import app.tauri.plugin.JSObject
import app.tauri.plugin.Plugin

@InvokeArg
class AppIconArgs { var choice: Int = -1 }

@TauriPlugin
class AppIconPlugin(private val activity: Activity) : Plugin(activity) {
    private val names = listOf("Spearmint", "Spring", "Beach").map {
        ComponentName(activity.packageName, activity.packageName + ".Launcher" + it)
    }

    @Command
    @Synchronized
    fun appIcon(invoke: Invoke) {
        val wanted = invoke.parseArgs(AppIconArgs::class.java).choice
        val pm = activity.packageManager
        fun current() = names.indices.filter { i ->
            when (pm.getComponentEnabledSetting(names[i])) {
                PackageManager.COMPONENT_ENABLED_STATE_DEFAULT -> i == 0
                PackageManager.COMPONENT_ENABLED_STATE_ENABLED -> true
                else -> false
            }
        }
        try {
            if (wanted != -1) {
                if (wanted !in names.indices) {
                    invoke.reject("Unknown icon")
                    return
                }
                val flags = PackageManager.DONT_KILL_APP
                fun state(i: Int) = if (i == wanted) PackageManager.COMPONENT_ENABLED_STATE_ENABLED
                    else PackageManager.COMPONENT_ENABLED_STATE_DISABLED
                if (Build.VERSION.SDK_INT >= 33) {
                    pm.setComponentEnabledSettings(names.indices.map { i ->
                        PackageManager.ComponentEnabledSetting(names[i], state(i), flags)
                    })
                } else {
                    // Keep a working launcher through every step on older devices.
                    pm.setComponentEnabledSetting(names[wanted], state(wanted), flags)
                    for (i in names.indices) if (i != wanted) {
                        pm.setComponentEnabledSetting(names[i], state(i), flags)
                    }
                }
            }
            val response = JSObject()
            response.put("choice", current().firstOrNull() ?: -1)
            invoke.resolve(response)
        } catch (_: RuntimeException) {
            invoke.reject("Cannot change the launcher icon")
        }
    }
}
