// Read the text of a lab report, the Android twin of native/ios/TextScanPlugin.swift. The person takes a photo, picks
// one from their photos, or picks a PDF; Google's on-phone text reader (ML Kit, through Play services) returns the lines
// in reading order, with pieces on the same row joined. Nothing leaves the phone.
// JS: TextScan.scan() → { lines: [string], pages } | rejects "cancelled" / "no-text".
// NOT YET COMPILED (no Android SDK on the Mac this was written on): see docs/ANDROID.md.
package com.shredbyqk.app

import android.app.AlertDialog
import android.graphics.Bitmap
import android.graphics.Color
import android.graphics.ImageDecoder
import android.graphics.pdf.PdfRenderer
import android.net.Uri
import android.os.Build
import android.provider.MediaStore
import androidx.activity.result.ActivityResultLauncher
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.content.FileProvider
import com.getcapacitor.JSArray
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import com.google.android.gms.tasks.Tasks
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.Text
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import java.io.File
import kotlin.math.abs

@CapacitorPlugin(name = "TextScan")
class TextScanPlugin : Plugin() {
    private var pending: PluginCall? = null
    private var photoUri: Uri? = null
    private lateinit var takePhoto: ActivityResultLauncher<Uri>
    private lateinit var pickPhoto: ActivityResultLauncher<PickVisualMediaRequest>
    private lateinit var pickDoc: ActivityResultLauncher<Array<String>>

    override fun load() {
        takePhoto = activity.registerForActivityResult(ActivityResultContracts.TakePicture()) { ok -> if (ok) photoUri?.let { readImage(it) } ?: finish() else finish() }
        pickPhoto = activity.registerForActivityResult(ActivityResultContracts.PickVisualMedia()) { uri -> if (uri != null) readImage(uri) else finish() }
        pickDoc = activity.registerForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
            when {
                uri == null -> finish()
                context.contentResolver.getType(uri) == "application/pdf" -> readPdf(uri)
                else -> readImage(uri)
            }
        }
    }

    @PluginMethod
    fun scan(call: PluginCall) {
        pending = call
        activity.runOnUiThread {
            // The camera option only where the phone can take photos (TakePicture uses the camera app, no permission needed).
            val camera = context.packageManager.hasSystemFeature(android.content.pm.PackageManager.FEATURE_CAMERA_ANY)
            val labels = (if (camera) listOf("Take a photo") else emptyList()) + listOf("Choose from photos", "Choose a PDF")
            AlertDialog.Builder(activity)
                .setTitle("Your lab report")
                .setItems(labels.toTypedArray()) { _, i ->
                    when (labels[i]) {
                        "Take a photo" -> {
                            val f = File(context.cacheDir, "report-${System.currentTimeMillis()}.jpg")
                            photoUri = FileProvider.getUriForFile(context, "${context.packageName}.fileprovider", f)
                            takePhoto.launch(photoUri!!)
                        }
                        "Choose from photos" -> pickPhoto.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly))
                        else -> pickDoc.launch(arrayOf("application/pdf", "image/*"))
                    }
                }
                .setNegativeButton("Cancel") { _, _ -> finish() }
                .setOnCancelListener { finish() }
                .show()
        }
    }

    private fun bitmap(uri: Uri): Bitmap? = try {
        if (Build.VERSION.SDK_INT >= 28) ImageDecoder.decodeBitmap(ImageDecoder.createSource(context.contentResolver, uri)) { d, _, _ -> d.allocator = ImageDecoder.ALLOCATOR_SOFTWARE }
        else @Suppress("DEPRECATION") MediaStore.Images.Media.getBitmap(context.contentResolver, uri)
    } catch (_: Exception) { null }

    private fun readImage(uri: Uri) { val b = bitmap(uri); if (b == null) finish() else read(listOf(b)) }

    /** Each page drawn at about 2.5× on white so small table text is sharp enough to read. Up to 6 pages. */
    private fun readPdf(uri: Uri) {
        try {
            val pages = ArrayList<Bitmap>()
            context.contentResolver.openFileDescriptor(uri, "r")?.use { fd ->
                PdfRenderer(fd).use { pdf ->
                    for (i in 0 until minOf(pdf.pageCount, 6)) pdf.openPage(i).use { p ->
                        val bmp = Bitmap.createBitmap((p.width * 2.5).toInt(), (p.height * 2.5).toInt(), Bitmap.Config.ARGB_8888)
                        bmp.eraseColor(Color.WHITE)
                        p.render(bmp, null, null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY)
                        pages.add(bmp)
                    }
                }
            }
            if (pages.isEmpty()) finish() else read(pages)
        } catch (_: Exception) { finish() }
    }

    private fun read(images: List<Bitmap>) {
        Thread {
            val recogniser = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)
            val lines = ArrayList<String>()
            for (bmp in images) {
                val text: Text = try { Tasks.await(recogniser.process(InputImage.fromBitmap(bmp, 0))) } catch (_: Exception) { continue }
                // Reading order: top to bottom, then left to right; pieces on the same row joined, so
                // "HbA1c   5.9   %   4.0 - 5.6" comes back as one line, as on iPhone.
                val all = text.textBlocks.flatMap { it.lines }.filter { it.boundingBox != null }
                    .sortedWith(compareBy({ it.boundingBox!!.centerY() }, { it.boundingBox!!.left }))
                val tol = bmp.height * 0.008f
                var row = ArrayList<Text.Line>()
                fun flush() { if (row.isNotEmpty()) { lines.add(row.sortedBy { it.boundingBox!!.left }.joinToString("  ") { it.text }); row = ArrayList() } }
                for (l in all) { val last = row.lastOrNull(); if (last != null && abs(last.boundingBox!!.centerY() - l.boundingBox!!.centerY()) >= tol) flush(); row.add(l) }
                flush()
            }
            recogniser.close()
            android.util.Log.i("textscan", "${lines.size} lines from ${images.size} page(s)")
            activity.runOnUiThread {
                if (lines.isEmpty()) pending?.reject("no-text") else pending?.resolve(JSObject().put("lines", JSArray(lines)).put("pages", images.size))
                pending = null
            }
        }.start()
    }

    private fun finish() { pending?.reject("cancelled"); pending = null }
}
