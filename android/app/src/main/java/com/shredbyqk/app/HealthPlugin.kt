// Overnight data from Health Connect: resting heart rate, HRV (RMSSD, Health Connect's measure), breathing rate,
// sleep sessions and skin temperature. Oura, Fitbit, Samsung Health, Garmin and WHOOP (through their apps) write
// these to Health Connect. Same JS interface as ios/App/App/HealthPlugin.swift; js/health.js does the checking and
// keeps only nightly and daily summaries on the phone. This plugin only READS.
// NOT YET COMPILED: android/ exists now but this Mac has no Android SDK (docs/ANDROID.md).
// Needs androidx.health.connect:connect-client 1.1.0 or newer (SkinTemperatureRecord), the READ_* permissions in
// native/android/AndroidManifest-health.xml, and Google Play's health-data declaration before release.
package com.shredbyqk.app

import androidx.activity.result.ActivityResultLauncher
import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.PermissionController
import androidx.health.connect.client.permission.HealthPermission
import androidx.health.connect.client.records.HeartRateVariabilityRmssdRecord
import androidx.health.connect.client.records.Record
import androidx.health.connect.client.records.RespiratoryRateRecord
import androidx.health.connect.client.records.RestingHeartRateRecord
import androidx.health.connect.client.records.SkinTemperatureRecord
import androidx.health.connect.client.records.SleepSessionRecord
import androidx.health.connect.client.records.metadata.Metadata
import androidx.health.connect.client.request.ReadRecordsRequest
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
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import java.time.ZoneOffset
import kotlin.reflect.KClass

@CapacitorPlugin(name = "Health")
class HealthPlugin : Plugin() {
    private val types: Map<String, KClass<out Record>> = mapOf(
        "resting_hr" to RestingHeartRateRecord::class,
        "hrv_rmssd" to HeartRateVariabilityRmssdRecord::class,
        "breathing_rate" to RespiratoryRateRecord::class,
        "sleep" to SleepSessionRecord::class,
        "skin_temp" to SkinTemperatureRecord::class,
    )
    private var launcher: ActivityResultLauncher<Set<String>>? = null
    private var pending: PluginCall? = null

    override fun load() {
        launcher = activity.registerForActivityResult(PermissionController.createRequestPermissionResultContract()) { granted ->
            pending?.resolve(JSObject().put("granted", grantedNames(granted))); pending = null
        }
    }
    private fun perm(name: String) = HealthPermission.getReadPermission(types.getValue(name))
    private fun grantedNames(granted: Set<String>) = JSArray(types.keys.filter { granted.contains(perm(it)) })
    private fun client(call: PluginCall): HealthConnectClient? {
        if (HealthConnectClient.getSdkStatus(context) != HealthConnectClient.SDK_AVAILABLE) { call.reject("Health Connect unavailable"); return null }
        return HealthConnectClient.getOrCreate(context)
    }

    @PluginMethod
    fun isAvailable(call: PluginCall) { call.resolve(JSObject().put("available", HealthConnectClient.getSdkStatus(context) == HealthConnectClient.SDK_AVAILABLE)) }

    /** { types: [...] } → { granted: [...] }. Health Connect's own screen, one switch per type. */
    @PluginMethod
    fun requestAuthorization(call: PluginCall) {
        val c = client(call) ?: return
        val want = (call.getArray("types")?.toList<String>() ?: emptyList()).filter { types.containsKey(it) }.map { perm(it) }.toSet()
        CoroutineScope(Dispatchers.Main).launch {
            val have = c.permissionController.getGrantedPermissions()
            if (have.containsAll(want)) { call.resolve(JSObject().put("granted", grantedNames(have))); return@launch }
            pending = call; launcher?.launch(want) ?: call.reject("permission")
        }
    }

    // Health Connect names the app that wrote a reading only by its package; show people the app's name.
    private val appNames = mapOf(
        "com.sec.android.app.shealth" to "Samsung Health", "com.google.android.apps.fitness" to "Google Fit",
        "com.fitbit.FitbitMobile" to "Fitbit", "com.ouraring.oura" to "Oura", "com.garmin.android.apps.connectmobile" to "Garmin Connect",
        "com.whoop.android" to "WHOOP", "com.withings.wiscale2" to "Withings", "com.google.android.apps.healthdata" to "Health Connect",
    )
    private fun source(m: Metadata): JSObject = JSObject()
        .put("name", appNames[m.dataOrigin.packageName] ?: m.dataOrigin.packageName).put("bundleId", m.dataOrigin.packageName)
        .put("model", m.device?.model ?: JSObject.NULL).put("firmware", JSObject.NULL)
    private fun row(type: String, start: Instant, end: Instant, offset: ZoneOffset?, m: Metadata): JSObject {
        // The device's UTC offset when recorded, as Health Connect stores it; otherwise this phone's rules for that moment.
        val off = offset ?: ZoneId.systemDefault().rules.getOffset(start)
        return JSObject().put("type", type).put("start", start.toEpochMilli()).put("end", end.toEpochMilli())
            .put("tzOffsetMin", off.totalSeconds / 60).put("source", source(m))
    }

    /** { from, to, types } → { samples: [...] } in the same shape as the iPhone plugin. Types not allowed are skipped. */
    @PluginMethod
    fun read(call: PluginCall) {
        val c = client(call) ?: return
        val zone = ZoneId.systemDefault()
        val from = LocalDate.parse(call.getString("from")).atStartOfDay(zone).toInstant()
        val to = LocalDate.parse(call.getString("to")).plusDays(1).atStartOfDay(zone).toInstant()
        val names = (call.getArray("types")?.toList<String>() ?: emptyList()).filter { types.containsKey(it) }
        CoroutineScope(Dispatchers.IO).launch {
            try {
                val granted = c.permissionController.getGrantedPermissions()
                val out = JSArray(); val range = TimeRangeFilter.between(from, to)
                for (name in names.filter { granted.contains(perm(it)) }) {
                    when (name) {
                        "resting_hr" -> c.readRecords(ReadRecordsRequest(RestingHeartRateRecord::class, range)).records.forEach {
                            out.put(row(name, it.time, it.time, it.zoneOffset, it.metadata).put("value", it.beatsPerMinute).put("unit", "bpm")) }
                        "hrv_rmssd" -> c.readRecords(ReadRecordsRequest(HeartRateVariabilityRmssdRecord::class, range)).records.forEach {
                            out.put(row(name, it.time, it.time, it.zoneOffset, it.metadata).put("value", it.heartRateVariabilityMillis).put("unit", "ms")) }
                        "breathing_rate" -> c.readRecords(ReadRecordsRequest(RespiratoryRateRecord::class, range)).records.forEach {
                            out.put(row(name, it.time, it.time, it.zoneOffset, it.metadata).put("value", it.rate).put("unit", "brpm")) }
                        "sleep" -> c.readRecords(ReadRecordsRequest(SleepSessionRecord::class, range)).records.forEach { s ->
                            val id = s.metadata.id
                            if (s.stages.isEmpty()) out.put(row(name, s.startTime, s.endTime, s.startZoneOffset, s.metadata).put("stage", "asleep").put("sessionId", id))
                            s.stages.forEach { st ->
                                val stage = when (st.stage) {
                                    SleepSessionRecord.STAGE_TYPE_AWAKE, SleepSessionRecord.STAGE_TYPE_AWAKE_IN_BED, SleepSessionRecord.STAGE_TYPE_OUT_OF_BED -> "awake"
                                    SleepSessionRecord.STAGE_TYPE_LIGHT -> "core"; SleepSessionRecord.STAGE_TYPE_DEEP -> "deep"; SleepSessionRecord.STAGE_TYPE_REM -> "rem"
                                    else -> "asleep"
                                }
                                out.put(row(name, st.startTime, st.endTime, s.startZoneOffset, s.metadata).put("stage", stage).put("sessionId", id))
                            }
                        }
                        // Oura, Fitbit and others store a night's skin temperature as a baseline plus changes from it. With a baseline the
                        // night's value is baseline + mean change (absolute); without one it is only a change, which js/health.js rejects.
                        "skin_temp" -> c.readRecords(ReadRecordsRequest(SkinTemperatureRecord::class, range)).records.forEach { t ->
                            val deltas = t.deltas.map { it.delta.inCelsius }
                            if (deltas.isEmpty()) return@forEach
                            val meanDelta = deltas.average(); val base = t.baseline?.inCelsius
                            out.put(row(name, t.startTime, t.endTime, t.startZoneOffset, t.metadata)
                                .put("value", if (base != null) base + meanDelta else meanDelta).put("unit", "degC")
                                .put("tempKind", if (base != null) "absolute" else "deviation"))
                        }
                    }
                }
                call.resolve(JSObject().put("samples", out))
            } catch (e: Exception) { call.reject(e.message) }
        }
    }
}
