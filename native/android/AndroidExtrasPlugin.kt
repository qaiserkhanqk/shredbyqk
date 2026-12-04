// What the Android WebView lacks but the iPhone's web view has, so js/android.js can fill the gaps without the rest of
// the app knowing: the share sheet (navigator.share), notifications (new Notification), keeping the screen on
// (navigator.wakeLock) and reading aloud (speechSynthesis). Android's WebView has none of the four, or not reliably.
// Also the screen-edge insets: Android 15 draws the app under the status bar and the gesture bar, and the WebView
// reports the gesture bar as env(safe-area-inset-bottom) = 0, so tabs and sheet buttons sat under it. The real sizes go
// to js/android.js, which sets the CSS variables --sat / --sab that css/styles.css uses before env().
// JS (through js/android.js only):
//   share({ text, title }) → {}                    notify({ title, body, tag }) → {}
//   notifyPermission() → { granted }                notifyState() → { granted }
//   keepAwake({ on }) → {}
//   voices() → { voices: [{ name, lang }] }         speak({ id, text, lang, voice, rate, pitch }) → {}   stopSpeaking() → {}
//   insets() → { top, bottom } in CSS pixels
//   events "tts" { id, event: "start" | "end" | "error" }, "voices" {} (once the phone's speech engine is ready),
//          "insets" { top, bottom } (rotation, switching gesture / 3-button navigation)
package com.shredbyqk.app

import android.Manifest
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.Bundle
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import android.view.WindowManager
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import com.getcapacitor.JSArray
import com.getcapacitor.JSObject
import com.getcapacitor.PermissionState
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import com.getcapacitor.annotation.Permission
import com.getcapacitor.annotation.PermissionCallback
import java.util.Locale

@CapacitorPlugin(
    name = "AndroidExtras",
    permissions = [Permission(strings = [Manifest.permission.POST_NOTIFICATIONS], alias = "notifications")]
)
class AndroidExtrasPlugin : Plugin() {
    private var tts: TextToSpeech? = null
    private var ttsReady = false
    private val channel = "shred"
    private var insetTop = 0f
    private var insetBottom = 0f

    override fun load() {
        tts = TextToSpeech(context) { status ->
            ttsReady = status == TextToSpeech.SUCCESS
            if (ttsReady) notifyListeners("voices", JSObject())
        }
        tts?.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
            override fun onStart(id: String) { emit(id, "start") }
            override fun onDone(id: String) { emit(id, "end") }
            @Deprecated("Deprecated in Java") override fun onError(id: String) { emit(id, "error") }
            override fun onStop(id: String, interrupted: Boolean) { emit(id, "end") }
        })
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            nm.createNotificationChannel(NotificationChannel(channel, "Reminders", NotificationManager.IMPORTANCE_DEFAULT))
        }
        // The insets that actually reach the WebView: 0 when Android already keeps the app clear of the bars (Android 14
        // and older), the bar heights when the app is drawn under them (Android 15+). The WebView's own handling still runs.
        val wv = bridge.webView
        ViewCompat.setOnApplyWindowInsetsListener(wv) { v, ins ->
            val bars = ins.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout())
            val d = v.resources.displayMetrics.density
            val top = bars.top / d; val bottom = bars.bottom / d
            if (top != insetTop || bottom != insetBottom) { insetTop = top; insetBottom = bottom; notifyListeners("insets", insetsObj()) }
            ViewCompat.onApplyWindowInsets(v, ins)
        }
        wv.post { ViewCompat.requestApplyInsets(wv) }
    }

    private fun insetsObj() = JSObject().put("top", insetTop.toDouble()).put("bottom", insetBottom.toDouble())

    @PluginMethod
    fun insets(call: PluginCall) { call.resolve(insetsObj()) }

    override fun handleOnDestroy() { tts?.shutdown(); tts = null }

    private fun emit(id: String, event: String) = notifyListeners("tts", JSObject().put("id", id).put("event", event))

    /* ---------- Share sheet ---------- */
    @PluginMethod
    fun share(call: PluginCall) {
        val text = call.getString("text") ?: ""
        val send = Intent(Intent.ACTION_SEND).apply {
            type = "text/plain"; putExtra(Intent.EXTRA_TEXT, text)
            call.getString("title")?.let { putExtra(Intent.EXTRA_SUBJECT, it) }
        }
        activity.runOnUiThread {
            try { activity.startActivity(Intent.createChooser(send, call.getString("title") ?: "Share")); call.resolve() }
            catch (e: Exception) { call.reject("share-failed") }
        }
    }

    /* ---------- Notifications (shown now; the app shows them when it is open, as on the website) ---------- */
    private fun allowed() = NotificationManagerCompat.from(context).areNotificationsEnabled() &&
        (Build.VERSION.SDK_INT < 33 || getPermissionState("notifications") == PermissionState.GRANTED)

    @PluginMethod
    fun notifyState(call: PluginCall) { call.resolve(JSObject().put("granted", allowed())) }

    @PluginMethod
    fun notifyPermission(call: PluginCall) {
        if (Build.VERSION.SDK_INT >= 33 && getPermissionState("notifications") != PermissionState.GRANTED) {
            requestPermissionForAlias("notifications", call, "notifyPermsCallback"); return
        }
        call.resolve(JSObject().put("granted", allowed()))
    }

    @PermissionCallback
    private fun notifyPermsCallback(call: PluginCall) { call.resolve(JSObject().put("granted", allowed())) }

    @PluginMethod
    fun notify(call: PluginCall) {
        if (!allowed()) { call.reject("not-allowed"); return }
        val open = context.packageManager.getLaunchIntentForPackage(context.packageName)
        val tap = PendingIntent.getActivity(context, 0, open, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        val n = NotificationCompat.Builder(context, channel)
            .setSmallIcon(context.applicationInfo.icon)
            .setContentTitle(call.getString("title") ?: "")
            .setContentText(call.getString("body") ?: "")
            .setStyle(NotificationCompat.BigTextStyle().bigText(call.getString("body") ?: ""))
            .setContentIntent(tap).setAutoCancel(true).build()
        try {
            // The same tag replaces the earlier notification, as the web's Notification tag does.
            NotificationManagerCompat.from(context).notify(call.getString("tag") ?: "shred", 1, n)
            call.resolve()
        } catch (e: SecurityException) { call.reject("not-allowed") }
    }

    /* ---------- Keep the screen on (camera form check, breathing, workout timer) ---------- */
    @PluginMethod
    fun keepAwake(call: PluginCall) {
        val on = call.getBoolean("on", true) ?: true
        activity.runOnUiThread {
            if (on) activity.window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
            else activity.window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
            call.resolve()
        }
    }

    /* ---------- Reading aloud with the phone's own voice (Google or Samsung speech engine) ---------- */
    @PluginMethod
    fun voices(call: PluginCall) {
        val out = JSArray()
        if (ttsReady) try {
            // Voices whose data is not downloaded can't speak offline; leave them out.
            tts?.voices?.filter { it.features?.contains(TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED) != true }
                ?.sortedBy { it.name }?.forEach { out.put(JSObject().put("name", it.name).put("lang", it.locale.toLanguageTag())) }
        } catch (_: Exception) {}
        call.resolve(JSObject().put("voices", out).put("ready", ttsReady))
    }

    @PluginMethod
    fun speak(call: PluginCall) {
        val t = tts
        if (t == null || !ttsReady) { call.reject("tts-unavailable"); return }
        val id = call.getString("id") ?: System.nanoTime().toString()
        val voice = call.getString("voice")?.let { name -> t.voices?.firstOrNull { it.name == name } }
        if (voice != null) t.voice = voice
        else call.getString("lang")?.let { t.language = Locale.forLanguageTag(it) }
        t.setSpeechRate((call.getFloat("rate") ?: 1f).coerceIn(0.1f, 4f))
        t.setPitch((call.getFloat("pitch") ?: 1f).coerceIn(0.1f, 4f))
        // QUEUE_ADD: speechSynthesis.speak() queues; cancel() (stopSpeaking) clears the queue.
        val r = t.speak(call.getString("text") ?: "", TextToSpeech.QUEUE_ADD, Bundle(), id)
        if (r == TextToSpeech.SUCCESS) call.resolve() else { emit(id, "error"); call.reject("tts-failed") }
    }

    @PluginMethod
    fun stopSpeaking(call: PluginCall) { tts?.stop(); call.resolve() }
}
