// Copy to android/app/src/main/java/com/shredbyqk/app/MainActivity.kt after `npx cap add android`.
// NOT YET COMPILED.
package com.shredbyqk.app

import android.os.Bundle
import com.getcapacitor.BridgeActivity

class MainActivity : BridgeActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        registerPlugin(PulseCameraPlugin::class.java)
        registerPlugin(StepsPlugin::class.java)
        registerPlugin(HealthPlugin::class.java)
        super.onCreate(savedInstanceState)
    }
}
