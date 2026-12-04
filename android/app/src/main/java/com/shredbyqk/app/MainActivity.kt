// Source for android/app/src/main/java/com/shredbyqk/app/MainActivity.kt (tests/native-sync.test.mjs keeps them equal).
// Registers the app's own plugins, the Android twins of the ones native/ios/MainViewController.swift registers.
package com.shredbyqk.app

import android.content.Intent
import android.os.Bundle
import com.getcapacitor.BridgeActivity

class MainActivity : BridgeActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        registerPlugin(PulseCameraPlugin::class.java)
        registerPlugin(StepsPlugin::class.java)
        registerPlugin(HealthPlugin::class.java)
        registerPlugin(SpeechPlugin::class.java)
        registerPlugin(BarcodePlugin::class.java)
        registerPlugin(TextScanPlugin::class.java)
        registerPlugin(AndroidExtrasPlugin::class.java)
        super.onCreate(savedInstanceState)
        showHealthIfAsked(intent)
    }

    override fun onNewIntent(intent: Intent) { super.onNewIntent(intent); showHealthIfAsked(intent) }

    // Opened from Health Connect's "why does this app need access?" link (the intent filters in the manifest):
    // show the Health Connect card in Me, which says what is read and that it stays on the phone.
    private fun showHealthIfAsked(i: Intent?) {
        if (i?.action != "androidx.health.ACTION_SHOW_PERMISSIONS_RATIONALE" && i?.action != "android.intent.action.VIEW_PERMISSION_USAGE") return
        bridge?.webView?.postDelayed({ bridge?.eval("globalThis.__shredShowHealth && globalThis.__shredShowHealth()") {} }, 1500)
    }
}
