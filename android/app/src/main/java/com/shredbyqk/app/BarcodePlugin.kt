// Barcode scanning for food logging, the Android twin of native/ios/BarcodePlugin.swift. Uses Google's code scanner
// (Play services): a full-screen camera that reads EAN-13 / EAN-8 / UPC-A / UPC-E / Code 128 by itself. It needs no
// camera permission (Google's scanner owns the camera) and nothing is uploaded. Galaxy phones sold with Google Play
// have it; on a phone without Play services it rejects "unavailable" and the app offers typing the number.
// JS: Barcode.scan() → { code } | rejects "cancelled" / "unavailable". Barcode.available() → { ok }.
// NOT YET COMPILED (no Android SDK on the Mac this was written on): see docs/ANDROID.md.
package com.shredbyqk.app

import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import com.google.android.gms.common.ConnectionResult
import com.google.android.gms.common.GoogleApiAvailability
import com.google.mlkit.vision.barcode.common.Barcode
import com.google.mlkit.vision.codescanner.GmsBarcodeScannerOptions
import com.google.mlkit.vision.codescanner.GmsBarcodeScanning

@CapacitorPlugin(name = "Barcode")
class BarcodePlugin : Plugin() {
    private fun playServices() = GoogleApiAvailability.getInstance().isGooglePlayServicesAvailable(context) == ConnectionResult.SUCCESS

    @PluginMethod
    fun available(call: PluginCall) { call.resolve(JSObject().put("ok", playServices())) }

    @PluginMethod
    fun scan(call: PluginCall) {
        if (!playServices()) { call.reject("unavailable"); return }
        val opts = GmsBarcodeScannerOptions.Builder()
            .setBarcodeFormats(Barcode.FORMAT_EAN_13, Barcode.FORMAT_EAN_8, Barcode.FORMAT_UPC_A, Barcode.FORMAT_UPC_E, Barcode.FORMAT_CODE_128)
            .enableAutoZoom()
            .build()
        GmsBarcodeScanning.getClient(activity, opts).startScan()
            .addOnSuccessListener { b -> val code = b.rawValue; if (code.isNullOrBlank()) call.reject("cancelled") else call.resolve(JSObject().put("code", code)) }
            .addOnCanceledListener { call.reject("cancelled") }
            .addOnFailureListener { e -> call.reject("unavailable: ${e.message}") }
    }
}
