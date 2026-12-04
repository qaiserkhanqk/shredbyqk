// Barcode scanning for food logging, the Android twin of native/ios/BarcodePlugin.swift.
//  • scan(): Google's full-screen code scanner (Play services): reads EAN-13 / EAN-8 / UPC-A / UPC-E / Code 128 by
//    itself and needs no camera permission. On a phone without Google Play (e.g. Huawei) it takes a photo with the
//    camera app instead and reads that.
//  • photo(): read a barcode from a photo, taken now or picked from the gallery, like the iPhone scanner's Photo button.
// Photos are read by ML Kit's barcode model bundled inside the app, so it works with or without Google Play. Nothing is
// uploaded.
// JS: Barcode.scan() / Barcode.photo() → { code } | rejects "cancelled" / "no-code". Barcode.available() → { ok }.
package com.shredbyqk.app

import android.app.AlertDialog
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.graphics.ImageDecoder
import android.net.Uri
import android.os.Build
import android.provider.MediaStore
import androidx.activity.result.ActivityResultLauncher
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.content.FileProvider
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import com.google.android.gms.common.ConnectionResult
import com.google.android.gms.common.GoogleApiAvailability
import com.google.mlkit.vision.barcode.BarcodeScannerOptions
import com.google.mlkit.vision.barcode.BarcodeScanning
import com.google.mlkit.vision.barcode.common.Barcode
import com.google.mlkit.vision.codescanner.GmsBarcodeScannerOptions
import com.google.mlkit.vision.codescanner.GmsBarcodeScanning
import com.google.mlkit.vision.common.InputImage
import java.io.File

@CapacitorPlugin(name = "Barcode")
class BarcodePlugin : Plugin() {
    private val formats = intArrayOf(Barcode.FORMAT_EAN_8, Barcode.FORMAT_UPC_A, Barcode.FORMAT_UPC_E, Barcode.FORMAT_CODE_128)
    private var pending: PluginCall? = null
    private var photoUri: Uri? = null
    private lateinit var takePhoto: ActivityResultLauncher<Uri>
    private lateinit var pickPhoto: ActivityResultLauncher<PickVisualMediaRequest>

    override fun load() {
        takePhoto = activity.registerForActivityResult(ActivityResultContracts.TakePicture()) { ok -> val u = photoUri; if (ok && u != null) read(u) else done(null) }
        pickPhoto = activity.registerForActivityResult(ActivityResultContracts.PickVisualMedia()) { uri -> if (uri != null) read(uri) else done(null) }
    }

    private fun playServices() = try { GoogleApiAvailability.getInstance().isGooglePlayServicesAvailable(context) == ConnectionResult.SUCCESS } catch (_: Exception) { false }

    @PluginMethod
    fun available(call: PluginCall) { call.resolve(JSObject().put("ok", true)) }

    @PluginMethod
    fun scan(call: PluginCall) {
        if (!playServices()) { pending = call; activity.runOnUiThread { camera() }; return }
        val opts = GmsBarcodeScannerOptions.Builder().setBarcodeFormats(Barcode.FORMAT_EAN_13, *formats).enableAutoZoom().build()
        GmsBarcodeScanning.getClient(activity, opts).startScan()
            .addOnSuccessListener { b -> val code = b.rawValue; if (code.isNullOrBlank()) call.reject("cancelled") else call.resolve(JSObject().put("code", code)) }
            .addOnCanceledListener { call.reject("cancelled") }
            // Google's scanner couldn't start (e.g. its module isn't downloaded yet): fall back to a photo.
            .addOnFailureListener { pending = call; activity.runOnUiThread { camera() } }
    }

    /** A photo of the barcode: take one now or pick one from the gallery. */
    @PluginMethod
    fun photo(call: PluginCall) {
        pending = call
        activity.runOnUiThread {
            val hasCamera = context.packageManager.hasSystemFeature(PackageManager.FEATURE_CAMERA_ANY)
            val labels = (if (hasCamera) listOf("Take a photo") else emptyList()) + listOf("Choose from photos")
            AlertDialog.Builder(activity).setTitle("Read the barcode from a photo")
                .setItems(labels.toTypedArray()) { _, i -> if (labels[i] == "Take a photo") camera() else pickPhoto.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)) }
                .setNegativeButton("Cancel") { _, _ -> done(null) }
                .setOnCancelListener { done(null) }
                .show()
        }
    }

    private fun camera() {
        val f = File(context.cacheDir, "barcode-${System.currentTimeMillis()}.jpg")
        photoUri = FileProvider.getUriForFile(context, "${context.packageName}.fileprovider", f)
        try { takePhoto.launch(photoUri!!) } catch (_: Exception) { pickPhoto.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)) }
    }

    private fun bitmap(uri: Uri): Bitmap? = try {
        if (Build.VERSION.SDK_INT >= 28) ImageDecoder.decodeBitmap(ImageDecoder.createSource(context.contentResolver, uri)) { d, _, _ -> d.allocator = ImageDecoder.ALLOCATOR_SOFTWARE }
        else @Suppress("DEPRECATION") MediaStore.Images.Media.getBitmap(context.contentResolver, uri)
    } catch (_: Exception) { null }

    private fun read(uri: Uri) {
        val bmp = bitmap(uri) ?: return done(null)
        val scanner = BarcodeScanning.getClient(BarcodeScannerOptions.Builder().setBarcodeFormats(Barcode.FORMAT_EAN_13, *formats).build())
        scanner.process(InputImage.fromBitmap(bmp, 0))
            .addOnSuccessListener { list -> val code = list.firstOrNull { !it.rawValue.isNullOrBlank() }?.rawValue; if (code != null) done(code) else fail("no-code") }
            .addOnFailureListener { fail("no-code") }
            .addOnCompleteListener { scanner.close() }
    }

    private fun done(code: String?) { val c = pending ?: return; pending = null; if (code != null) c.resolve(JSObject().put("code", code)) else c.reject("cancelled") }
    private fun fail(why: String) { pending?.reject(why); pending = null }
}
