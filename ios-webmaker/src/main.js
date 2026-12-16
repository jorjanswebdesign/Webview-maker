import JSZip from "jszip";
import "./style.css";

const state = { icon: null, iconName: "", accent: "#7165f5" };
const app = document.querySelector("#app");
app.innerHTML = `
  <header class="topbar">
    <a class="brand" href="#"><span class="brand-mark">W</span><span>WebView<span class="brand-light">Maker</span><small>FOR iOS</small></span></a>
    <div class="top-actions"><span class="status"><i></i> iOS project builder</span><a class="android-link" href="https://webview-maker-two.vercel.app/" target="_blank" rel="noreferrer">Android WebMaker ↗</a></div>
  </header>
  <main>
    <section class="hero">
      <div class="eyebrow"><span></span> NATIVE iOS PROJECT GENERATOR</div>
      <h1>Your website.<br><em>Now an iPhone app.</em></h1>
      <p>Configure your app, preview its identity, and export a ready-to-open Xcode project. No Mac or iPhone needed to create the project.</p>
      <div class="hero-meta"><span>✦ SwiftUI + WKWebView</span><span>·</span><span>iOS 16+</span><span>·</span><span>Project ZIP export</span></div>
    </section>
    <div class="workspace">
      <section class="panel form-panel">
        <div class="panel-head"><div><div class="step-label">01 / CONFIGURATION</div><h2>App details</h2></div><span class="pill">Your project</span></div>
        <form id="builder">
          <label>App name <span class="hint">Shown below the icon</span><input id="appName" maxlength="30" value="My Website App" required /></label>
          <label>Bundle identifier <span class="hint">Unique reverse-domain ID</span><input id="bundleId" value="com.example.mywebsiteapp" required /><small class="field-note">Example: com.yourcompany.yourapp — use lowercase letters, numbers, and dots.</small></label>
          <label>Website URL <span class="hint">The page your app opens</span><input id="startUrl" type="url" value="https://example.com" placeholder="https://yourwebsite.com" required /></label>
          <div class="two-col">
            <label>Accent color<div class="color-wrap"><input id="accent" type="color" value="#7165f5" /><span id="colorValue">#7165F5</span></div></label>
            <label>App icon <span class="hint">PNG recommended · 1024×1024</span><label class="upload" for="iconFile"><span class="upload-icon">↑</span><span id="iconLabel">Choose icon image</span></label><input id="iconFile" type="file" accept="image/png,image/jpeg,image/webp" hidden /></label>
          </div>
          <div class="features">
            <div class="feature-title">Included in your app</div>
            <div class="feature-grid"><span>✓ Native status bar</span><span>✓ Loading indicator</span><span>✓ Pull-to-refresh style reload</span><span>✓ Back navigation</span><span>✓ External links in Safari</span><span>✓ Network error retry</span></div>
          </div>
          <div class="form-error" id="error" role="alert"></div>
          <button class="generate" type="submit"><span>Generate iOS project</span><b>↗</b></button>
          <p class="privacy-note">Your settings and icon are processed in this browser. No account required.</p>
        </form>
      </section>
      <aside class="preview-column">
        <div class="preview-card">
          <div class="panel-head"><div><div class="step-label">02 / LIVE PREVIEW</div><h2>App identity</h2></div><span class="live-dot">LIVE</span></div>
          <div class="phone-stage">
            <div class="phone">
              <div class="phone-island"></div><div class="phone-screen">
                <div class="phone-status"><span>9:41</span><span>▮ ▮ ▰</span></div>
                <div class="screen-browser"><span>‹</span><div> <i></i> <span id="previewHost">example.com</span></div><span>↻</span></div>
                <div class="screen-content"><div class="screen-glow"></div><div class="preview-icon" id="previewIcon">W</div><strong id="previewName">My Website App</strong><small id="previewBundle">com.example.mywebsiteapp</small><div class="preview-lines"><i></i><i></i><i></i></div><div class="preview-button" id="previewButton">Open website</div></div>
                <div class="home-indicator"></div>
              </div>
            </div>
          </div>
          <div class="preview-caption"><span class="tiny-check">✓</span> Your app details update as you type</div>
        </div>
        <div class="info-card"><div class="info-icon">⌘</div><div><strong>What you get</strong><p>A standalone <b>.xcodeproj</b> folder with Swift source, app settings, and your icon. Open it on a Mac with Xcode to build.</p></div></div>
      </aside>
    </div>
    <section class="result" id="result" hidden>
      <div class="result-check">✓</div><div class="result-copy"><div class="step-label">PROJECT GENERATED</div><h2>Your iOS project is ready</h2><p id="resultText">Download the ZIP and open the project in Xcode on a Mac.</p></div>
      <button id="download" class="download">↓ <span>Download Xcode project</span></button>
    </section>
    <section class="steps">
      <div class="step-label">03 / NEXT STEPS</div><h2>From project to iPhone</h2>
      <div class="steps-grid"><article><span>01</span><h3>Download</h3><p>Export your generated Xcode project ZIP to your computer.</p></article><article><span>02</span><h3>Open in Xcode</h3><p>On a Mac, extract the ZIP and open the .xcodeproj file.</p></article><article><span>03</span><h3>Build & test</h3><p>Choose an iPhone simulator or connect a device, then press Run.</p></article></div>
    </section>
    <footer><span>WebViewMaker for iOS</span><span>Separate iOS project · Android builder unchanged</span></footer>
  </main>`;

const $ = (id) => document.getElementById(id);
const fields = ["appName", "bundleId", "startUrl"];
function updatePreview() {
  const name = $("appName").value || "Your App";
  const bundle = $("bundleId").value || "com.example.app";
  let host = "yourwebsite.com";
  try { host = new URL($("startUrl").value).hostname || host; } catch {}
  $("previewName").textContent = name;
  $("previewBundle").textContent = bundle;
  $("previewHost").textContent = host;
  $("previewButton").style.background = $("accent").value;
  $("colorValue").textContent = $("accent").value.toUpperCase();
  $("previewIcon").style.background = $("accent").value;
  $("previewIcon").innerHTML = state.icon ? '<img alt="" src="' + state.icon + '">' : "W";
}
fields.forEach(id => $(id).addEventListener("input", updatePreview));
$("accent").addEventListener("input", updatePreview);
$("iconFile").addEventListener("change", async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  if (file.size > 8 * 1024 * 1024) { $("error").textContent = "Please choose an icon smaller than 8 MB."; e.target.value = ""; return; }
  try {
    state.icon = await fileToPngDataUrl(file);
    state.iconName = file.name;
    $("iconLabel").textContent = file.name;
    $("error").textContent = "";
    updatePreview();
  } catch { $("error").textContent = "Could not read that image. Please try a PNG or JPG."; }
});
function fileToPngDataUrl(file) {
  return new Promise((resolve, reject) => {
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => {
      const c = document.createElement("canvas"); c.width = c.height = 1024;
      const ctx = c.getContext("2d");
      const scale = Math.max(1024 / img.width, 1024 / img.height);
      const w = img.width * scale, h = img.height * scale;
      ctx.drawImage(img, (1024-w)/2, (1024-h)/2, w, h);
      URL.revokeObjectURL(url); resolve(c.toDataURL("image/png").split(",")[1]);
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("Invalid image")); };
    img.src = url;
  });
}
function safeBundle(value) {
  return /^[a-zA-Z][a-zA-Z0-9]*(\.[a-zA-Z][a-zA-Z0-9]*){1,}$/.test(value);
}
function swiftString(value) { return JSON.stringify(value).replace(/\\u([0-9a-f]{4})/gi, "\\u{$1}"); }
function projectFiles(config) {
  const displayName = config.name.replace(/&/g, "&amp;").replace(/</g, "&lt;");
  const appSwift = `import SwiftUI

@main
struct GeneratedWebViewApp: App {
    var body: some Scene {
        WindowGroup {
            ContentView()
                .tint(Color(hex: "${config.accent}"))
        }
    }
}
`;
  const contentSwift = `import SwiftUI
import WebKit

struct ContentView: View {
    @State private var isLoading = false
    @State private var canGoBack = false
    @State private var webView: WKWebView?
    @State private var loadFailed = false

    var body: some View {
        VStack(spacing: 0) {
            if isLoading { ProgressView().progressViewStyle(.linear) }
            WebContent(url: URL(string: ${swiftString(config.url)})!, webView: $webView,
                       isLoading: $isLoading, canGoBack: $canGoBack, loadFailed: $loadFailed)
                .ignoresSafeArea(edges: .bottom)
            if loadFailed {
                Button("Try again") { webView?.reload(); loadFailed = false }
                    .padding()
            }
        }
        .background(Color(.systemBackground))
    }
}

private struct WebContent: UIViewRepresentable {
    let url: URL
    @Binding var webView: WKWebView?
    @Binding var isLoading: Bool
    @Binding var canGoBack: Bool
    @Binding var loadFailed: Bool

    func makeCoordinator() -> Coordinator { Coordinator(self) }
    func makeUIView(context: Context) -> WKWebView {
        let view = WKWebView(frame: .zero)
        view.navigationDelegate = context.coordinator
        view.allowsBackForwardNavigationGestures = true
        view.scrollView.refreshControl = UIRefreshControl()
        view.scrollView.refreshControl?.addTarget(context.coordinator, action: #selector(Coordinator.refresh), for: .valueChanged)
        webView = view
        view.load(URLRequest(url: url))
        return view
    }
    func updateUIView(_ uiView: WKWebView, context: Context) {}
    class Coordinator: NSObject, WKNavigationDelegate {
        let parent: WebContent
        init(_ parent: WebContent) { self.parent = parent }
        @objc func refresh() { parent.webView?.reload() }
        func webView(_ webView: WKWebView, didStartProvisionalNavigation navigation: WKNavigation!) {
            parent.isLoading = true; parent.loadFailed = false
        }
        func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
            parent.isLoading = false; parent.canGoBack = webView.canGoBack
            webView.scrollView.refreshControl?.endRefreshing()
        }
        func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) { failed(webView) }
        func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) { failed(webView) }
        private func failed(_ webView: WKWebView) {
            parent.isLoading = false; parent.loadFailed = true
            webView.scrollView.refreshControl?.endRefreshing()
        }
        func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction,
                     decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
            guard let target = navigationAction.request.url else { decisionHandler(.cancel); return }
            if navigationAction.navigationType == .linkActivated,
               target.host != parent.url.host,
               UIApplication.shared.canOpenURL(target) {
                UIApplication.shared.open(target); decisionHandler(.cancel); return
            }
            decisionHandler(.allow)
        }
    }
}

private extension Color {
    init(hex: String) {
        let value = UInt64(hex.trimmingCharacters(in: CharacterSet.alphanumerics.inverted), radix: 16) ?? 0
        self.init(.sRGB, red: Double((value >> 16) & 0xff) / 255,
                  green: Double((value >> 8) & 0xff) / 255, blue: Double(value & 0xff) / 255, opacity: 1)
    }
}
`;
  const info = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>CFBundleDisplayName</key><string>${displayName}</string>
<key>CFBundleIdentifier</key><string>${config.bundle}</string>
<key>CFBundleName</key><string>${displayName}</string>
<key>CFBundlePackageType</key><string>APPL</string>
<key>CFBundleShortVersionString</key><string>1.0</string>
<key>CFBundleVersion</key><string>1</string>
<key>UILaunchScreen</key><dict/>
<key>UISupportedInterfaceOrientations</key><array><string>UIInterfaceOrientationPortrait</string><string>UIInterfaceOrientationLandscapeLeft</string><string>UIInterfaceOrientationLandscapeRight</string></array>
<key>UIApplicationSupportsIndirectInputEvents</key><true/>
</dict></plist>`;
  const project = `// !$*UTF8*$!
{
 archiveVersion = 1;
 classes = {};
 objectVersion = 56;
 objects = {
  A10000000000000000000001 = {isa = PBXBuildFile; fileRef = A10000000000000000000011; };
  A10000000000000000000002 = {isa = PBXBuildFile; fileRef = A10000000000000000000012; };
  A10000000000000000000011 = {isa = PBXFileReference; lastKnownFileType = sourcecode.swift; path = GeneratedWebViewApp.swift; sourceTree = "<group>"; };
  A10000000000000000000012 = {isa = PBXFileReference; lastKnownFileType = sourcecode.swift; path = ContentView.swift; sourceTree = "<group>"; };
  A10000000000000000000013 = {isa = PBXFileReference; lastKnownFileType = text.plist.xml; path = Info.plist; sourceTree = "<group>"; };
  A10000000000000000000014 = {isa = PBXFileReference; lastKnownFileType = wrapper.application; path = ${config.slug}.app; sourceTree = BUILT_PRODUCTS_DIR; };
  A10000000000000000000021 = {isa = PBXGroup; children = (A10000000000000000000011, A10000000000000000000012, A10000000000000000000013,); path = ${config.slug}; sourceTree = "<group>"; };
  A10000000000000000000022 = {isa = PBXGroup; children = (A10000000000000000000021, A10000000000000000000023,); sourceTree = "<group>"; };
  A10000000000000000000023 = {isa = PBXGroup; children = (A10000000000000000000014,); name = Products; sourceTree = "<group>"; };
  A10000000000000000000031 = {isa = PBXNativeTarget; buildConfigurationList = A10000000000000000000051; buildPhases = (A10000000000000000000041, A10000000000000000000042,); buildRules = (); dependencies = (); name = ${config.slug}; productName = ${config.slug}; productReference = A10000000000000000000014; productType = "com.apple.product-type.application"; };
  A10000000000000000000041 = {isa = PBXSourcesBuildPhase; buildActionMask = 2147483647; files = (A10000000000000000000001, A10000000000000000000002,); runOnlyForDeploymentPostprocessing = 0; };
  A10000000000000000000042 = {isa = PBXFrameworksBuildPhase; buildActionMask = 2147483647; files = (); runOnlyForDeploymentPostprocessing = 0; };
  A10000000000000000000061 = {isa = PBXProject; attributes = { LastUpgradeCheck = 1600; TargetAttributes = {A10000000000000000000031 = {CreatedOnToolsVersion = 16.0; }; }; }; buildConfigurationList = A10000000000000000000052; compatibilityVersion = "Xcode 14.0"; developmentRegion = en; hasScannedForEncodings = 0; knownRegions = (en, Base); mainGroup = A10000000000000000000022; productRefGroup = A10000000000000000000023; projectDirPath = ""; projectRoot = ""; targets = (A10000000000000000000031,); };
  A10000000000000000000071 = {isa = XCBuildConfiguration; buildSettings = {ASSETCATALOG_COMPILER_APPICON_NAME = AppIcon; CODE_SIGN_STYLE = Automatic; CURRENT_PROJECT_VERSION = 1; GENERATE_INFOPLIST_FILE = NO; INFOPLIST_FILE = ${config.slug}/Info.plist; IPHONEOS_DEPLOYMENT_TARGET = 16.0; MARKETING_VERSION = 1.0; PRODUCT_BUNDLE_IDENTIFIER = ${config.bundle}; PRODUCT_NAME = "$(TARGET_NAME)"; SWIFT_VERSION = 5.0; TARGETED_DEVICE_FAMILY = "1,2"; }; name = Debug; };
  A10000000000000000000072 = {isa = XCBuildConfiguration; buildSettings = {ASSETCATALOG_COMPILER_APPICON_NAME = AppIcon; CODE_SIGN_STYLE = Automatic; CURRENT_PROJECT_VERSION = 1; GENERATE_INFOPLIST_FILE = NO; INFOPLIST_FILE = ${config.slug}/Info.plist; IPHONEOS_DEPLOYMENT_TARGET = 16.0; MARKETING_VERSION = 1.0; PRODUCT_BUNDLE_IDENTIFIER = ${config.bundle}; PRODUCT_NAME = "$(TARGET_NAME)"; SWIFT_VERSION = 5.0; TARGETED_DEVICE_FAMILY = "1,2"; }; name = Release; };
  A10000000000000000000081 = {isa = XCConfigurationList; buildConfigurations = (A10000000000000000000071, A10000000000000000000072,); defaultConfigurationIsVisible = 0; defaultConfigurationName = Release; };
  A10000000000000000000051 = {isa = XCConfigurationList; buildConfigurations = (A10000000000000000000071, A10000000000000000000072,); defaultConfigurationIsVisible = 0; defaultConfigurationName = Release; };
  A10000000000000000000052 = {isa = XCConfigurationList; buildConfigurations = (A10000000000000000000081,); defaultConfigurationIsVisible = 0; defaultConfigurationName = Release; };
 };
 rootObject = A10000000000000000000061;
}`;
  const readme = `# ${config.name} — iOS project

Generated by iOS WebView Maker.

## Open and build
1. Extract this ZIP on a Mac with Xcode installed.
2. Open ${config.slug}.xcodeproj.
3. Select an iPhone simulator or your connected iPhone.
4. Select your Apple development team under Signing & Capabilities if building to a physical device.
5. Press Run.

- Bundle ID: ${config.bundle}
- Start URL: ${config.url}
- Minimum iOS: 16.0

This is an Xcode source project, not a signed IPA. App Store or device distribution requires Apple signing and the appropriate developer account.
`;
  const files = {};
  files[`${config.slug}.xcodeproj/project.pbxproj`] = project;
  files[`${config.slug}/GeneratedWebViewApp.swift`] = appSwift;
  files[`${config.slug}/ContentView.swift`] = contentSwift;
  files[`${config.slug}/Info.plist`] = info;
  files[`${config.slug}/Assets.xcassets/Contents.json`] = JSON.stringify({info:{author:"xcode",version:1}}, null, 2);
  files[`${config.slug}/Assets.xcassets/AppIcon.appiconset/Contents.json`] = JSON.stringify({images:[{filename:"AppIcon.png",idiom:"universal",platform:"ios",size:"1024x1024"}],info:{author:"xcode",version:1}}, null, 2);
  files["README.md"] = readme;
  return files;
}

$("builder").addEventListener("submit", async (event) => {
  event.preventDefault();
  $("error").textContent = "";
  $("result").hidden = true;
  const name = $("appName").value.trim();
  const bundle = $("bundleId").value.trim();
  let url;
  try { url = new URL($("startUrl").value.trim()); } catch { $("error").textContent = "Enter a valid website URL."; return; }
  if (!["https:", "http:"].includes(url.protocol)) { $("error").textContent = "Website URL must start with http:// or https://."; return; }
  if (!safeBundle(bundle)) { $("error").textContent = "Bundle ID must have at least two dot-separated segments and use letters or numbers in each segment."; return; }
  if (!name || name.length > 30) { $("error").textContent = "App name must be between 1 and 30 characters."; return; }
  const slug = name.normalize("NFKD").replace(/[^a-zA-Z0-9]+/g, "").replace(/^[^a-zA-Z]+/, "") || "MyWebApp";
  const config = {name, bundle, url: url.href, accent: $("accent").value, slug};
  const button = document.querySelector(".generate");
  button.disabled = true; button.innerHTML = '<span>Building your project…</span><b>◌</b>';
  try {
    const zip = new JSZip();
    const files = projectFiles(config);
    Object.entries(files).forEach(([path, content]) => zip.file(path, content));
    if (state.icon) zip.file(`${slug}/Assets.xcassets/AppIcon.appiconset/AppIcon.png`, state.icon, {base64:true});
    else {
      const icon = await createDefaultIcon(config.accent);
      zip.file(`${slug}/Assets.xcassets/AppIcon.appiconset/AppIcon.png`, icon, {base64:true});
    }
    const blob = await zip.generateAsync({type:"blob", compression:"DEFLATE"});
    state.download = {blob, filename: slug + "-iOS-Xcode-Project.zip"};
    $("resultText").textContent = name + " is configured for " + url.hostname + ". Download the ZIP and open the .xcodeproj on a Mac.";
    $("result").hidden = false;
    $("result").scrollIntoView({behavior:"smooth", block:"center"});
  } catch (error) { $("error").textContent = "Project generation failed. Please try again."; console.error(error); }
  finally { button.disabled = false; button.innerHTML = '<span>Generate iOS project</span><b>↗</b>'; }
});
function createDefaultIcon(hex) {
  const c = document.createElement("canvas"); c.width = c.height = 1024;
  const ctx = c.getContext("2d");
  ctx.fillStyle = hex; ctx.fillRect(0,0,1024,1024);
  ctx.fillStyle = "#ffffff"; ctx.font = "bold 580px Arial"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("W",512,535);
  return c.toDataURL("image/png").split(",")[1];
}
$("download").addEventListener("click", () => {
  if (!state.download) return;
  const url = URL.createObjectURL(state.download.blob);
  const a = document.createElement("a"); a.href = url; a.download = state.download.filename; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
});
updatePreview();
