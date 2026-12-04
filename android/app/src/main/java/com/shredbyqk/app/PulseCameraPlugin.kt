// Shred by QK · native fingertip pulse camera for Android (Capacitor plugin "PulseCamera").
// Why native: the torch stays on, the fastest frame rate the phone offers is used, and auto-exposure / white balance
// are locked once the fingertip settles. It streams average colours to js/vitals.js, which runs the same tested maths
// as the web app (js/hr.js). Same JS interface as native/ios/PulseCameraPlugin.swift:
//   PulseCamera.start({ fps }) → { fps, mode }; events "samples" { t: [s], r, g, b }; PulseCamera.stop().
//
// Two ways to read the camera, the second like the iPhone's 120-240 fps:
//  • normal: an ImageReader at the fastest ordinary rate the phone allows (usually 30, sometimes 60 fps).
//  • high-speed (HRV, when the phone has Android's "constrained high-speed video", as most Galaxy S/A phones do):
//    120 or 240 fps. That mode only feeds video surfaces, not an ImageReader, so frames go into a SurfaceTexture and
//    the GPU shrinks the centre of each frame to 16×16 pixels, which are read back and averaged (cheap at 240 fps).
//    Some phones ignore the torch in this mode; if the frames stay dark for 2.5 s the plugin switches to normal mode
//    by itself. js/hr.js measures the real frame rate from the timestamps either way, so HRV is never over-trusted.
package com.shredbyqk.app

import android.Manifest
import android.annotation.SuppressLint
import android.content.Context
import android.graphics.ImageFormat
import android.graphics.SurfaceTexture
import android.hardware.camera2.*
import android.media.Image
import android.media.ImageReader
import android.opengl.*
import android.os.Handler
import android.os.HandlerThread
import android.os.SystemClock
import android.util.Range
import android.util.Size
import android.view.Surface
import com.getcapacitor.*
import com.getcapacitor.annotation.CapacitorPlugin
import com.getcapacitor.annotation.Permission
import com.getcapacitor.annotation.PermissionCallback
import java.nio.ByteBuffer
import java.nio.ByteOrder
import java.nio.FloatBuffer

@CapacitorPlugin(name = "PulseCamera", permissions = [Permission(strings = [Manifest.permission.CAMERA], alias = "camera")])
class PulseCameraPlugin : Plugin() {
    private var thread: HandlerThread? = null
    private var handler: Handler? = null
    private var camera: CameraDevice? = null
    private var session: CameraCaptureSession? = null
    private var reader: ImageReader? = null
    private var gl: GlAverager? = null
    private var gen = 0 // bumped on every open/close, so callbacks from an old camera are ignored
    // Batched and sent to JavaScript every ~100 ms.
    private val bt = ArrayList<Double>(); private val br = ArrayList<Double>()
    private val bg = ArrayList<Double>(); private val bb = ArrayList<Double>()
    private var lastEmit = 0L
    private var brightFrames = 0
    private var torchSeen = 0      // capture results saying the torch is on
    private var torchKnown = false // the phone reports the flash state at all

    @PluginMethod
    fun start(call: PluginCall) {
        if (getPermissionState("camera") != PermissionState.GRANTED) {
            requestPermissionForAlias("camera", call, "cameraPermsCallback"); return
        }
        open(call)
    }

    @PermissionCallback
    private fun cameraPermsCallback(call: PluginCall) {
        if (getPermissionState("camera") == PermissionState.GRANTED) open(call) else call.reject("Camera permission denied")
    }

    @PluginMethod
    fun stop(call: PluginCall) { close(); call.resolve() }

    private fun backCamera(mgr: CameraManager) =
        mgr.cameraIdList.firstOrNull { mgr.getCameraCharacteristics(it).get(CameraCharacteristics.LENS_FACING) == CameraCharacteristics.LENS_FACING_BACK }

    /** The phone's best high-speed setting up to `wanted` fps: the smallest size offering the fastest fixed rate. */
    private fun highSpeed(chars: CameraCharacteristics, wanted: Int): Pair<Size, Range<Int>>? {
        val caps = chars.get(CameraCharacteristics.REQUEST_AVAILABLE_CAPABILITIES) ?: return null
        if (!caps.contains(CameraCharacteristics.REQUEST_AVAILABLE_CAPABILITIES_CONSTRAINED_HIGH_SPEED_VIDEO)) return null
        val map = chars.get(CameraCharacteristics.SCALER_STREAM_CONFIGURATION_MAP) ?: return null
        var best: Pair<Size, Range<Int>>? = null
        for (s in map.highSpeedVideoSizes) for (r in map.getHighSpeedVideoFpsRangesFor(s)) {
            if (r.lower != r.upper || r.upper <= 60 || r.upper > wanted) continue // fixed ranges keep the timing even
            val b = best
            if (b == null || r.upper > b.second.upper || (r.upper == b.second.upper && s.width * s.height < b.first.width * b.first.height)) best = s to r
        }
        return best
    }

    @SuppressLint("MissingPermission") // checked in start()
    private fun open(call: PluginCall) {
        close()
        val wanted = call.getInt("fps", 60) ?: 60
        try {
            val mgr = context.getSystemService(Context.CAMERA_SERVICE) as CameraManager
            val id = backCamera(mgr) ?: return call.reject("No back camera")
            val chars = mgr.getCameraCharacteristics(id)
            val hs = if (wanted > 60) highSpeed(chars, wanted) else null
            thread = HandlerThread("pulse-camera").also { it.start() }
            handler = Handler(thread!!.looper)
            val my = ++gen
            if (hs != null) openHighSpeed(mgr, id, hs, my, call, chars) else openNormal(mgr, id, chars, wanted, my, call)
        } catch (e: Exception) {
            call.reject("Camera setup failed: ${e.message}")
        }
    }

    /* ---------- Normal mode: ImageReader at the fastest ordinary rate ---------- */
    @SuppressLint("MissingPermission")
    private fun openNormal(mgr: CameraManager, id: String, chars: CameraCharacteristics, wanted: Int, my: Int, call: PluginCall?) {
        // The fastest steady frame-rate range up to `wanted` (a fixed range like 60-60 keeps timing even).
        val ranges = chars.get(CameraCharacteristics.CONTROL_AE_AVAILABLE_TARGET_FPS_RANGES) ?: arrayOf()
        val range: Range<Int> = ranges.filter { it.upper <= wanted }.maxWithOrNull(compareBy<Range<Int>>({ it.upper }, { it.lower })) ?: Range(30, 30)
        // The smallest YUV size this camera offers that is at least 320x240 (a size it doesn't offer fails to start,
        // e.g. on some Galaxy phones). Only the average colour is used, so small is best.
        val sizes = chars.get(CameraCharacteristics.SCALER_STREAM_CONFIGURATION_MAP)?.getOutputSizes(ImageFormat.YUV_420_888) ?: arrayOf()
        val size = sizes.filter { it.width >= 320 && it.height >= 240 }.minByOrNull { it.width * it.height } ?: sizes.minByOrNull { it.width * it.height }
            ?: Size(320, 240)
        reader = ImageReader.newInstance(size.width, size.height, ImageFormat.YUV_420_888, 4).apply {
            setOnImageAvailableListener({ r -> r.acquireLatestImage()?.let { img -> if (my == gen) onImage(img); img.close() } }, handler)
        }
        mgr.openCamera(id, object : CameraDevice.StateCallback() {
            override fun onOpened(cam: CameraDevice) {
                if (my != gen) { cam.close(); return }
                camera = cam
                @Suppress("DEPRECATION")
                cam.createCaptureSession(listOf(reader!!.surface), object : CameraCaptureSession.StateCallback() {
                    override fun onConfigured(s: CameraCaptureSession) {
                        if (my != gen) { s.close(); return }
                        session = s
                        val req = cam.createCaptureRequest(CameraDevice.TEMPLATE_PREVIEW).apply {
                            addTarget(reader!!.surface)
                            set(CaptureRequest.CONTROL_AE_TARGET_FPS_RANGE, range)
                            set(CaptureRequest.FLASH_MODE, CaptureRequest.FLASH_MODE_TORCH)
                        }
                        s.setRepeatingRequest(req.build(), null, handler)
                        lockAfterSettle(my) { req.set(CaptureRequest.CONTROL_AE_LOCK, true); req.set(CaptureRequest.CONTROL_AWB_LOCK, true); session?.setRepeatingRequest(req.build(), null, handler) }
                        call?.resolve(JSObject().put("fps", range.upper).put("mode", "normal"))
                    }
                    override fun onConfigureFailed(s: CameraCaptureSession) { call?.reject("Camera setup failed") }
                }, handler)
            }
            override fun onDisconnected(cam: CameraDevice) { cam.close() }
            override fun onError(cam: CameraDevice, error: Int) { cam.close(); call?.reject("Camera error $error") }
        }, handler)
    }

    /* ---------- High-speed mode: 120-240 fps through the GPU ---------- */
    @SuppressLint("MissingPermission")
    private fun openHighSpeed(mgr: CameraManager, id: String, hs: Pair<Size, Range<Int>>, my: Int, call: PluginCall, chars: CameraCharacteristics) {
        val (size, range) = hs
        var answered = false
        val fallBack = { why: String ->
            // Torch ignored, setup refused, or no frames: carry on in normal mode, answering the call if not yet answered.
            android.util.Log.i("PulseCamera", "high-speed off ($why), normal mode")
            handler?.post {
                if (my != gen) return@post
                try { session?.close() } catch (_: Exception) {}
                try { camera?.close() } catch (_: Exception) {}
                gl?.release(); gl = null; session = null; camera = null
                val again = ++gen
                try { openNormal(mgr, id, chars, 60, again, if (answered) null else call) } catch (e: Exception) { if (!answered) call.reject("Camera setup failed: ${e.message}") }
                answered = true
            }
        }
        val avg = GlAverager(size, handler!!) { tNs, r, g, b -> if (my == gen) addSample(tNs, r, g, b) }
        gl = avg
        mgr.openCamera(id, object : CameraDevice.StateCallback() {
            override fun onOpened(cam: CameraDevice) {
                if (my != gen) { cam.close(); return }
                camera = cam
                try {
                    @Suppress("DEPRECATION")
                    cam.createConstrainedHighSpeedCaptureSession(listOf(avg.surface), object : CameraCaptureSession.StateCallback() {
                        override fun onConfigured(s: CameraCaptureSession) {
                            if (my != gen) { s.close(); return }
                            session = s
                            try {
                                val hsS = s as CameraConstrainedHighSpeedCaptureSession
                                val b = cam.createCaptureRequest(CameraDevice.TEMPLATE_RECORD).apply {
                                    addTarget(avg.surface)
                                    set(CaptureRequest.CONTROL_AE_TARGET_FPS_RANGE, range)
                                    set(CaptureRequest.FLASH_MODE, CaptureRequest.FLASH_MODE_TORCH)
                                }
                                val torch = object : CameraCaptureSession.CaptureCallback() {
                                    override fun onCaptureCompleted(ss: CameraCaptureSession, rq: CaptureRequest, res: TotalCaptureResult) {
                                        val f = res.get(CaptureResult.FLASH_STATE) ?: return
                                        torchKnown = true; if (f == CaptureResult.FLASH_STATE_FIRED) torchSeen++
                                    }
                                }
                                s.setRepeatingBurst(hsS.createHighSpeedRequestList(b.build()), torch, handler)
                                lockAfterSettle(my) { b.set(CaptureRequest.CONTROL_AE_LOCK, true); b.set(CaptureRequest.CONTROL_AWB_LOCK, true); s.setRepeatingBurst(hsS.createHighSpeedRequestList(b.build()), torch, handler) }
                                brightFrames = 0; torchSeen = 0; torchKnown = false
                                // Some phones ignore the torch in high-speed mode. The camera says so (flash state), or, where it
                                // doesn't report it, no red-lit frames came in: switch to normal mode, where the torch works.
                                handler?.postDelayed({ if (my == gen && (if (torchKnown) torchSeen == 0 else brightFrames < 30)) fallBack("torch off") }, 2500)
                                answered = true
                                call.resolve(JSObject().put("fps", range.upper).put("mode", "high-speed"))
                            } catch (e: Exception) { fallBack("request: ${e.message}") }
                        }
                        override fun onConfigureFailed(s: CameraCaptureSession) { fallBack("configure") }
                    }, handler)
                } catch (e: Exception) { fallBack("session: ${e.message}") }
            }
            override fun onDisconnected(cam: CameraDevice) { cam.close() }
            override fun onError(cam: CameraDevice, error: Int) { cam.close(); fallBack("error $error") }
        }, handler)
    }

    // Let exposure settle on the lit fingertip, then lock it: re-adjustments look like pulse waves.
    private fun lockAfterSettle(my: Int, lock: () -> Unit) { handler?.postDelayed({ if (my == gen) try { lock() } catch (_: Exception) {} }, 1500) }

    private fun close() {
        gen++
        try { session?.close() } catch (_: Exception) {}
        try { camera?.close() } catch (_: Exception) {}
        try { reader?.close() } catch (_: Exception) {}
        val g = gl; val h = handler
        if (g != null && h != null) h.post { g.release() } // GL objects belong to the camera thread
        thread?.quitSafely()
        session = null; camera = null; reader = null; thread = null; handler = null; gl = null
        bt.clear(); br.clear(); bg.clear(); bb.clear()
    }

    // Mean of a plane over the centre half of the frame, respecting row and pixel strides.
    private fun planeMean(img: Image, i: Int, sub: Int): Double {
        val p = img.planes[i]; val buf = p.buffer
        val w = img.width / sub; val h = img.height / sub
        var sum = 0.0; var n = 0
        val step = maxOf(1, minOf(w, h) / 48)
        var y = h / 4
        while (y < h * 3 / 4) {
            var x = w / 4
            while (x < w * 3 / 4) {
                val idx = y * p.rowStride + x * p.pixelStride
                if (idx < buf.limit()) { sum += (buf.get(idx).toInt() and 0xFF); n++ }
                x += step
            }
            y += step
        }
        return if (n > 0) sum / n else 0.0
    }

    // Average colour of each frame (from YUV), timed by the sensor timestamp.
    private fun onImage(img: Image) {
        val y = planeMean(img, 0, 1); val u = planeMean(img, 1, 2) - 128; val v = planeMean(img, 2, 2) - 128
        addSample(img.timestamp, y + 1.402 * v, y - 0.344 * u - 0.714 * v, y + 1.772 * u)
    }

    private fun addSample(tNs: Long, r: Double, g: Double, b: Double) {
        if (r > 60 && r > 1.5 * b) brightFrames++ // red-lit fingertip, not a bright room
        bt.add(tNs / 1e9); br.add(r); bg.add(g); bb.add(b)
        val now = SystemClock.elapsedRealtime()
        if (now - lastEmit > 100) {
            val data = JSObject()
            data.put("t", JSArray(bt)); data.put("r", JSArray(br)); data.put("g", JSArray(bg)); data.put("b", JSArray(bb))
            notifyListeners("samples", data)
            bt.clear(); br.clear(); bg.clear(); bb.clear()
            lastEmit = now
        }
    }
}

/**
 * Receives camera frames on a SurfaceTexture and returns each frame's average colour over the centre half, using the
 * GPU: the frame is drawn into a 16×16 texture and those 256 pixels are read back. Runs on the camera handler thread.
 */
private class GlAverager(size: Size, private val handler: Handler, private val onFrame: (Long, Double, Double, Double) -> Unit) {
    private val n = 16
    private var display = EGL14.EGL_NO_DISPLAY
    private var ctx = EGL14.EGL_NO_CONTEXT
    private var eglSurface = EGL14.EGL_NO_SURFACE
    private val tex: Int
    private val fbo: Int
    private val program: Int
    private val st: SurfaceTexture
    val surface: Surface
    private val px = ByteBuffer.allocateDirect(16 * 16 * 4).order(ByteOrder.nativeOrder())
    private val mtx = FloatArray(16)
    private val quad: FloatBuffer = ByteBuffer.allocateDirect(8 * 4).order(ByteOrder.nativeOrder()).asFloatBuffer().apply { put(floatArrayOf(-1f, -1f, 1f, -1f, -1f, 1f, 1f, 1f)); position(0) }

    init {
        display = EGL14.eglGetDisplay(EGL14.EGL_DEFAULT_DISPLAY)
        val v = IntArray(2); EGL14.eglInitialize(display, v, 0, v, 1)
        val cfg = arrayOfNulls<EGLConfig>(1); val num = IntArray(1)
        EGL14.eglChooseConfig(display, intArrayOf(EGL14.EGL_RENDERABLE_TYPE, EGL14.EGL_OPENGL_ES2_BIT, EGL14.EGL_SURFACE_TYPE, EGL14.EGL_PBUFFER_BIT,
            EGL14.EGL_RED_SIZE, 8, EGL14.EGL_GREEN_SIZE, 8, EGL14.EGL_BLUE_SIZE, 8, EGL14.EGL_ALPHA_SIZE, 8, EGL14.EGL_NONE), 0, cfg, 0, 1, num, 0)
        ctx = EGL14.eglCreateContext(display, cfg[0], EGL14.EGL_NO_CONTEXT, intArrayOf(EGL14.EGL_CONTEXT_CLIENT_VERSION, 2, EGL14.EGL_NONE), 0)
        eglSurface = EGL14.eglCreatePbufferSurface(display, cfg[0], intArrayOf(EGL14.EGL_WIDTH, 1, EGL14.EGL_HEIGHT, 1, EGL14.EGL_NONE), 0)
        EGL14.eglMakeCurrent(display, eglSurface, eglSurface, ctx)

        val t = IntArray(2); GLES20.glGenTextures(2, t, 0); tex = t[0]
        GLES20.glBindTexture(GLES11Ext.GL_TEXTURE_EXTERNAL_OES, tex)
        GLES20.glTexParameteri(GLES11Ext.GL_TEXTURE_EXTERNAL_OES, GLES20.GL_TEXTURE_MIN_FILTER, GLES20.GL_LINEAR)
        GLES20.glTexParameteri(GLES11Ext.GL_TEXTURE_EXTERNAL_OES, GLES20.GL_TEXTURE_MAG_FILTER, GLES20.GL_LINEAR)
        // The 16×16 target the frame is shrunk into.
        GLES20.glBindTexture(GLES20.GL_TEXTURE_2D, t[1])
        GLES20.glTexImage2D(GLES20.GL_TEXTURE_2D, 0, GLES20.GL_RGBA, n, n, 0, GLES20.GL_RGBA, GLES20.GL_UNSIGNED_BYTE, null)
        val f = IntArray(1); GLES20.glGenFramebuffers(1, f, 0); fbo = f[0]
        GLES20.glBindFramebuffer(GLES20.GL_FRAMEBUFFER, fbo)
        GLES20.glFramebufferTexture2D(GLES20.GL_FRAMEBUFFER, GLES20.GL_COLOR_ATTACHMENT0, GLES20.GL_TEXTURE_2D, t[1], 0)
        program = link(
            "attribute vec2 p; uniform mat4 m; varying vec2 uv; void main(){ vec2 c = p * 0.25 + 0.5; uv = (m * vec4(c, 0.0, 1.0)).xy; gl_Position = vec4(p, 0.0, 1.0); }",
            "#extension GL_OES_EGL_image_external : require\nprecision mediump float; uniform samplerExternalOES s; varying vec2 uv; void main(){ gl_FragColor = texture2D(s, uv); }")
        st = SurfaceTexture(tex).apply {
            setDefaultBufferSize(size.width, size.height)
            setOnFrameAvailableListener({ frame() }, handler)
        }
        surface = Surface(st)
        // Created on the plugin's thread, used on the camera thread: let go of the context so frame() can take it.
        EGL14.eglMakeCurrent(display, EGL14.EGL_NO_SURFACE, EGL14.EGL_NO_SURFACE, EGL14.EGL_NO_CONTEXT)
    }

    private fun shader(type: Int, src: String) = GLES20.glCreateShader(type).also { GLES20.glShaderSource(it, src); GLES20.glCompileShader(it) }
    private fun link(vs: String, fs: String) = GLES20.glCreateProgram().also {
        GLES20.glAttachShader(it, shader(GLES20.GL_VERTEX_SHADER, vs)); GLES20.glAttachShader(it, shader(GLES20.GL_FRAGMENT_SHADER, fs)); GLES20.glLinkProgram(it)
    }

    private var current = false
    private fun frame() {
        if (ctx == EGL14.EGL_NO_CONTEXT) return
        if (!current) current = EGL14.eglMakeCurrent(display, eglSurface, eglSurface, ctx)
        st.updateTexImage(); st.getTransformMatrix(mtx)
        GLES20.glBindFramebuffer(GLES20.GL_FRAMEBUFFER, fbo); GLES20.glViewport(0, 0, n, n)
        GLES20.glUseProgram(program)
        GLES20.glActiveTexture(GLES20.GL_TEXTURE0); GLES20.glBindTexture(GLES11Ext.GL_TEXTURE_EXTERNAL_OES, tex)
        GLES20.glUniform1i(GLES20.glGetUniformLocation(program, "s"), 0)
        GLES20.glUniformMatrix4fv(GLES20.glGetUniformLocation(program, "m"), 1, false, mtx, 0)
        val p = GLES20.glGetAttribLocation(program, "p")
        GLES20.glEnableVertexAttribArray(p); GLES20.glVertexAttribPointer(p, 2, GLES20.GL_FLOAT, false, 0, quad)
        GLES20.glDrawArrays(GLES20.GL_TRIANGLE_STRIP, 0, 4)
        px.position(0); GLES20.glReadPixels(0, 0, n, n, GLES20.GL_RGBA, GLES20.GL_UNSIGNED_BYTE, px)
        var r = 0.0; var g = 0.0; var b = 0.0
        for (i in 0 until n * n) { r += px.get(i * 4).toInt() and 0xFF; g += px.get(i * 4 + 1).toInt() and 0xFF; b += px.get(i * 4 + 2).toInt() and 0xFF }
        val k = (n * n).toDouble()
        onFrame(st.timestamp, r / k, g / k, b / k)
    }

    fun release() {
        try { surface.release(); st.release() } catch (_: Exception) {}
        if (ctx != EGL14.EGL_NO_CONTEXT) {
            current = false
            EGL14.eglMakeCurrent(display, EGL14.EGL_NO_SURFACE, EGL14.EGL_NO_SURFACE, EGL14.EGL_NO_CONTEXT)
            EGL14.eglDestroySurface(display, eglSurface); EGL14.eglDestroyContext(display, ctx); EGL14.eglTerminate(display)
            ctx = EGL14.EGL_NO_CONTEXT
        }
    }
}
