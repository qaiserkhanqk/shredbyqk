// Copy to ios/App/App/MainViewController.swift after `npx cap add ios`, add it to the App target, and set the
// Bridge View Controller's Custom Class to MainViewController in Main.storyboard. NOT YET COMPILED.
import Capacitor

class MainViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(PulseCameraPlugin())
        bridge?.registerPluginInstance(StepsPlugin())
        bridge?.registerPluginInstance(HealthPlugin())
        bridge?.registerPluginInstance(SpeechPlugin())
        bridge?.registerPluginInstance(BarcodePlugin())
        bridge?.registerPluginInstance(TextScanPlugin())
        bridge?.registerPluginInstance(Body3DPlugin())
        bridge?.registerPluginInstance(RestActivityPlugin())
        bridge?.registerPluginInstance(ARBodyLivePlugin())
        bridge?.registerPluginInstance(TwoPhonePlugin())
        bridge?.registerPluginInstance(FastCameraPlugin())
        bridge?.registerPluginInstance(FoodDepthPlugin())
        bridge?.registerPluginInstance(RunLocationPlugin())
    }
}
