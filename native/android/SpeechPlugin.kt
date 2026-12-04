// Speech to text with the phone's own recogniser (Google's, or Samsung's on Galaxy phones), for food voice logging and
// talking to Muhammad. Android's WebView has no working web speech recognition, so js/listen.js uses this instead,
// exactly as it uses native/ios/SpeechPlugin.swift on iPhone. Same JS interface:
//   Speech.listen({ lang, interim, pauseMs, dual }) → resolves { lang, langs } once listening has started;
//   events "partial" { text }, "final" { text, alts, lang }, "end" {}, "error" { code }.
//   Speech.stop() keeps the words so far. Speech.locales() → { locales: [] } (Android can't list them quickly).
// Two languages at once (QK, 2026-11-30: "yaar Muhammad, maine aaj ye kiya" and "yaar Muhammad, I did this" must both
// be understood). iPhone runs an English and a Hindi recogniser side by side. Android 14+ does the same job inside one
// recogniser: language detection plus language switching between the two allowed languages, so a sentence that moves
// from Urdu to English mid-way is followed. `final.lang` is the language it heard most; the recogniser's other guesses
// go in `alts`, which the food page uses to pick the one naming more dishes. Android 13 and older: one language.
// Android ends a recognition by itself after a short pause; with pauseMs <= 0 (tap to stop) it is restarted and the
// words carried on.
package com.shredbyqk.app

import android.Manifest
import android.content.Intent
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import com.getcapacitor.JSArray
import com.getcapacitor.JSObject
import com.getcapacitor.PermissionState
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import com.getcapacitor.annotation.Permission
import com.getcapacitor.annotation.PermissionCallback

@CapacitorPlugin(name = "Speech", permissions = [Permission(strings = [Manifest.permission.RECORD_AUDIO], alias = "microphone")])
class SpeechPlugin : Plugin() {
    private val main = Handler(Looper.getMainLooper())
    private var rec: SpeechRecognizer? = null
    private var lang = "en-US"
    private var second: String? = null // the other language when listening in two
    private var heardLang: String? = null
    private var interim = true
    private var manual = false
    private var committed = ""       // words from earlier recognitions in this listen (tap-to-stop mode)
    private var latest = ""
    private var alts: List<String> = emptyList()
    private var running = false
    private var stopping = false
    private val quietLimit = Runnable { if (running) { sendFinal(); finish() } } // tap-to-stop still closes after 3 minutes of silence

    @PluginMethod
    fun locales(call: PluginCall) { call.resolve(JSObject().put("locales", JSArray())) }

    @PluginMethod
    fun stop(call: PluginCall) {
        main.post {
            if (running) { stopping = true; rec?.stopListening() } // onResults then sends the last words and "end"
            main.postDelayed({ if (running) { sendFinal(); finish() } }, 1200)
        }
        call.resolve()
    }

    @PluginMethod
    fun listen(call: PluginCall) {
        if (getPermissionState("microphone") != PermissionState.GRANTED) { requestPermissionForAlias("microphone", call, "micCallback"); return }
        start(call)
    }

    @PermissionCallback
    private fun micCallback(call: PluginCall) {
        if (getPermissionState("microphone") == PermissionState.GRANTED) start(call) else call.reject("not-allowed")
    }

    private fun start(call: PluginCall) {
        // "hi-IN-translit" is an iPhone-side idea (Hindi heard, English letters out); Android gets plain Hindi.
        lang = (call.getString("lang") ?: "en-US").removeSuffix("-translit")
        interim = call.getBoolean("interim", true) ?: true
        manual = (call.getInt("pauseMs") ?: 1500) <= 0
        // The same pair as the iPhone: Hindi (hears spoken Urdu) with English (India), or English with Hindi.
        second = if (call.getBoolean("dual", true) != false && android.os.Build.VERSION.SDK_INT >= 34)
            (if (lang.startsWith("en")) "hi-IN" else if (lang.startsWith("hi") || lang.startsWith("ur")) "en-IN" else null) else null
        heardLang = null
        main.post {
            if (!SpeechRecognizer.isRecognitionAvailable(context)) { call.reject("unavailable"); return@post }
            finish(silent = true)
            committed = ""; latest = ""; alts = emptyList(); running = true; stopping = false
            try { begin() } catch (e: Exception) { running = false; call.reject("start-failed"); return@post }
            call.resolve(JSObject().put("lang", lang).put("langs", JSArray(listOfNotNull(lang, second))))
        }
    }

    private fun intent() = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
        putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
        putExtra(RecognizerIntent.EXTRA_LANGUAGE, lang)
        putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, lang)
        putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, interim)
        putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 5)
        putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, context.packageName)
        second?.let { two ->
            val both = arrayListOf(lang, two)
            putExtra(RecognizerIntent.EXTRA_ENABLE_LANGUAGE_DETECTION, true)
            putExtra(RecognizerIntent.EXTRA_LANGUAGE_DETECTION_ALLOWED_LANGUAGES, both)
            putExtra(RecognizerIntent.EXTRA_ENABLE_LANGUAGE_SWITCH, RecognizerIntent.LANGUAGE_SWITCH_BALANCED)
            putExtra(RecognizerIntent.EXTRA_LANGUAGE_SWITCH_ALLOWED_LANGUAGES, both)
        }
    }

    private fun begin() {
        rec?.destroy()
        rec = SpeechRecognizer.createSpeechRecognizer(context).apply { setRecognitionListener(listener); startListening(intent()) }
        if (manual) { main.removeCallbacks(quietLimit); main.postDelayed(quietLimit, 180_000) }
    }

    private fun join(a: String, b: String) = listOf(a, b).filter { it.isNotBlank() }.joinToString(" ").trim()

    private val listener = object : RecognitionListener {
        override fun onReadyForSpeech(p: Bundle?) {}
        override fun onBeginningOfSpeech() { if (manual) { main.removeCallbacks(quietLimit); main.postDelayed(quietLimit, 180_000) } }
        override fun onRmsChanged(v: Float) {}
        override fun onBufferReceived(b: ByteArray?) {}
        override fun onEndOfSpeech() {}
        override fun onEvent(t: Int, p: Bundle?) {}
        override fun onLanguageDetection(b: Bundle) {
            b.getString(SpeechRecognizer.DETECTED_LANGUAGE)?.let { if (it.isNotBlank()) heardLang = it }
        }
        override fun onPartialResults(b: Bundle?) {
            val words = b?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)?.firstOrNull() ?: return
            if (words.isBlank()) return
            latest = join(committed, words)
            if (interim) notifyListeners("partial", JSObject().put("text", latest))
        }
        override fun onResults(b: Bundle?) {
            val all = b?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION).orEmpty().filter { it.isNotBlank() }
            if (all.isNotEmpty()) { latest = join(committed, all[0]); alts = all.drop(1).map { join(committed, it) } }
            if (manual && !stopping && running) {
                // Tap-to-stop: Android stopped after a pause; keep the words and listen on.
                committed = latest
                if (interim && latest.isNotBlank()) notifyListeners("partial", JSObject().put("text", latest))
                try { begin() } catch (_: Exception) { sendFinal(); finish() }
                return
            }
            sendFinal(); finish()
        }
        override fun onError(error: Int) {
            val code = when (error) {
                SpeechRecognizer.ERROR_NO_MATCH, SpeechRecognizer.ERROR_SPEECH_TIMEOUT -> "no-speech"
                SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS -> "not-allowed"
                SpeechRecognizer.ERROR_NETWORK, SpeechRecognizer.ERROR_NETWORK_TIMEOUT, SpeechRecognizer.ERROR_SERVER -> "network"
                SpeechRecognizer.ERROR_CLIENT -> "aborted"
                12, 13 -> "language-not-supported" // ERROR_LANGUAGE_NOT_SUPPORTED / _UNAVAILABLE (Android 12+)
                else -> "error-$error"
            }
            // Tap-to-stop: silence is not the end; carry on listening.
            if (manual && !stopping && running && code == "no-speech") { try { begin(); return } catch (_: Exception) {} }
            if (latest.isNotBlank()) sendFinal() else if (code != "aborted") notifyListeners("error", JSObject().put("code", code))
            finish()
        }
    }

    private fun sendFinal() {
        if (latest.isBlank()) return
        notifyListeners("final", JSObject().put("text", latest).put("alts", JSArray(listOf(latest) + alts)).put("lang", heardLang ?: lang))
        latest = ""
    }

    private fun finish(silent: Boolean = false) {
        main.removeCallbacks(quietLimit)
        val was = running
        running = false; stopping = false
        try { rec?.destroy() } catch (_: Exception) {}
        rec = null
        if (was && !silent) notifyListeners("end", JSObject())
    }

    override fun handleOnDestroy() { finish(silent = true) }
}
