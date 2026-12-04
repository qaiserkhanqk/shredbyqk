// Daily step counts from Health Connect (where Google Fit, Samsung Health, Fitbit and most Android watches put their
// steps), for the food targets, the Activity score and QK's weekly report.
// NOT YET COMPILED: android/ exists now but this Mac has no Android SDK (docs/ANDROID.md).
// Needs androidx.health.connect:connect-client, the READ_STEPS permission and the privacy-policy activity in
// AndroidManifest.xml (native/android/AndroidManifest-health.xml shows the lines).
package com.shredbyqk.app

import androidx.activity.result.ActivityResultLauncher
import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.PermissionController
import androidx.health.connect.client.permission.HealthPermission
import androidx.health.connect.client.records.StepsRecord
import androidx.health.connect.client.request.AggregateRequest
import androidx.health.connect.client.time.TimeRangeFilter
import com.getcapacitor.JSArray
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import java.time.LocalDate
import java.time.ZoneId

@CapacitorPlugin(name = "Steps")
class StepsPlugin : Plugin() {
    private val needed = setOf(HealthPermission.getReadPermission(StepsRecord::class))
    private var launcher: ActivityResultLauncher<Set<String>>? = null
    private var pending: PluginCall? = null

    override fun load() {
        // The Health Connect permission screen, opened by requestPermission().
        launcher = activity.registerForActivityResult(PermissionController.createRequestPermissionResultContract()) { granted ->
            pending?.resolve(JSObject().put("granted", granted.containsAll(needed))); pending = null
        }
    }

    private fun client(call: PluginCall): HealthConnectClient? {
        if (HealthConnectClient.getSdkStatus(context) != HealthConnectClient.SDK_AVAILABLE) { call.reject("Health Connect unavailable"); return null }
        return HealthConnectClient.getOrCreate(context)
    }

    /** {} → { granted: true|false }. Shows Health Connect's own permission screen once; after that it answers at once. */
    @PluginMethod
    fun requestPermission(call: PluginCall) {
        val c = client(call) ?: return
        CoroutineScope(Dispatchers.Main).launch {
            if (c.permissionController.getGrantedPermissions().containsAll(needed)) { call.resolve(JSObject().put("granted", true)); return@launch }
            pending = call; launcher?.launch(needed) ?: call.reject("permission")
        }
    }

    /** { days: 7 } → { days: [{ date: "2026-11-20", steps: 8421 }, …] }, oldest first. Rejects "permission" until allowed. */
    @PluginMethod
    fun dailySteps(call: PluginCall) {
        val days = (call.getInt("days") ?: 7).coerceIn(1, 60)
        val c = client(call) ?: return
        CoroutineScope(Dispatchers.IO).launch {
            try {
                if (!c.permissionController.getGrantedPermissions().containsAll(needed)) { call.reject("permission"); return@launch }
                val zone = ZoneId.systemDefault(); val today = LocalDate.now(); val out = JSArray()
                for (i in days - 1 downTo 0) {
                    val d = today.minusDays(i.toLong())
                    // Health Connect's aggregate removes double counting when a phone and a watch both record steps.
                    val r = c.aggregate(AggregateRequest(setOf(StepsRecord.COUNT_TOTAL),
                        TimeRangeFilter.between(d.atStartOfDay(zone).toInstant(), d.plusDays(1).atStartOfDay(zone).toInstant())))
                    out.put(JSObject().put("date", d.toString()).put("steps", r[StepsRecord.COUNT_TOTAL] ?: 0L))
                }
                call.resolve(JSObject().put("days", out))
            } catch (e: Exception) { call.reject(e.message) }
        }
    }
}
