import AppKit
import WebKit
import AVFoundation
import UniformTypeIdentifiers

let app = NSApplication.shared
let root = Bundle.main.resourceURL!
let prefs = UserDefaults.standard
let agentID = "studio.epoch.gushiye.login"
let agentURL = FileManager.default.homeDirectoryForCurrentUser
    .appendingPathComponent("Library/LaunchAgents/\(agentID).plist")
typealias Fields = [String:Any]
func json(_ value:Any) -> String {
    let data = try! JSONSerialization.data(withJSONObject:value, options:[.fragmentsAllowed])
    return String(decoding:data,as:UTF8.self)
}

// Only the selected apps' bundle identifiers are stored. No paths are sent to the page.
func labels(_ ids:[String]) -> [String] {
    ids.map { id in
        guard !id.isEmpty, let url = NSWorkspace.shared.urlForApplication(withBundleIdentifier:id) else { return "" }
        let name = FileManager.default.displayName(atPath:url.path)
        return name.hasSuffix(".app") ? String(name.dropLast(4)) : name
    }
}
struct Options {
    var theme:String
    var player:String
    var planet:String
    var login:Bool
    var unlock:Bool
    var immersive:Bool
    var mute:Bool
    var ids:[String]
    init(_ data:Fields = prefs.dictionary(forKey:"Settings") ?? [:]) {
        theme = data["theme"] as? String == "Orbit" ? "Orbit" : "Infinite"
        func name(_ key:String, _ length:Int) -> String {
            let value = (data[key] as? String ?? "").trimmingCharacters(in:.whitespacesAndNewlines)
            return String(value.prefix(length))
        }
        player = name("player",6)
        planet = name("planet",8)
        login = data["login"] as? Bool ?? false
        immersive = hasWallpapers && data["immersive"] as? Bool == true
        unlock = immersive || data["unlock"] as? Bool == true
        mute = data["mute"] as? Bool ?? false
        let saved = data["ids"] as? [String] ?? []
        ids = saved.count == 3 ? saved : ["","",""]
    }
    var values:Fields {
        ["theme":theme,"player":player,"planet":planet,"login":login,"unlock":unlock,"mute":mute,"immersive":immersive]
    }
    func persist() {
        var data = values
        data["ids"] = ids
        prefs.set(data,forKey:"Settings")
    }
    func save() throws {
        let files = FileManager.default
        // This optional per-user agent starts on the next login. No shell or elevated privileges.
        if login || unlock {
            let target = Bundle.main.executableURL!
            let plist:Fields = ["Label":agentID,"ProgramArguments":[target.path,"--login"],
                                "RunAtLoad":true,"LimitLoadToSessionType":"Aqua"]
            try files.createDirectory(at:agentURL.deletingLastPathComponent(),withIntermediateDirectories:true)
            try PropertyListSerialization.data(fromPropertyList:plist,format:.xml,options:0).write(to:agentURL,options:.atomic)
        } else if files.fileExists(atPath:agentURL.path) {
            try files.removeItem(at:agentURL)
        }
        persist()
    }
}
func componentStatus() -> [String:String] {
    let components = ["Finder":"finder","Dock":"dock","ControlCenter":"controlcenter",
                      "SystemUIServer":"systemuiserver","WindowManager":"WindowManager",
                      "NotificationCenter":"notificationcenterui"]
    return components.mapValues {
        NSRunningApplication.runningApplications(withBundleIdentifier:"com.apple."+$0).isEmpty ? "—" : "ONLINE"
    }
}
final class Curtain:NSWindow {
    override var canBecomeKey:Bool { true }
    override var canBecomeMain:Bool { true }
}
final class Page:WKWebView {
    override func acceptsFirstMouse(for event:NSEvent?) -> Bool { true }
    override func performKeyEquivalent(with e:NSEvent) -> Bool {
        if e.modifierFlags.intersection(.deviceIndependentFlagsMask) == .command {
            let actions = ["v":"paste:","x":"cut:","c":"copy:","a":"selectAll:"]
            if let key = e.charactersIgnoringModifiers, let action = actions[key] {
                return app.sendAction(Selector(action),to:nil,from:self)
            }
        }
        return super.performKeyEquivalent(with:e)
    }
}
final class Epoch:NSObject, NSApplicationDelegate, WKScriptMessageHandler, WKNavigationDelegate {
    var settings:NSWindow?
    var panel:Page? { settings?.contentView as? Page }
    var overlay:Curtain?
    var scene:Page? { overlay?.contentView as? Page }
    var item:NSStatusItem?
    var saved = Options()
    var draft = Options().ids
    var current = Options()
    var preview = false
    var fading = false
    let backdrop = BackdropBridge()
    let music = LockMusic()
    var drift:Drift?
    var dark = false
    var began:TimeInterval?
    var soundtrack:AVAudioPlayer?
    var gain:Float = 1
    var previous:NSRunningApplication?
    var locked:Bool {
        (CGSessionCopyCurrentDictionary() as? Fields)?["CGSSessionScreenIsLocked"] as? Bool == true
    }
    func applicationDidFinishLaunching(_ notification:Notification) {
        let menu = NSMenu()
        menu.addItem(withTitle:"时序设置…",action:#selector(configure),keyEquivalent:",").target = self
        menu.addItem(withTitle:"播放已保存的篇章",action:#selector(playSaved),keyEquivalent:"p").target = self
        menu.addItem(.separator())
        menu.addItem(withTitle:"退出时序",action:#selector(NSApplication.terminate(_:)),keyEquivalent:"q")
        item = NSStatusBar.system.statusItem(withLength:NSStatusItem.variableLength)
        item?.button?.image = NSImage(systemSymbolName:"sparkles",accessibilityDescription:"时序")
        item?.button?.toolTip = "时序 · 顾时夜"
        item?.menu = menu
        NSEvent.addLocalMonitorForEvents(matching:.keyDown) { [weak self] event in
            if event.modifierFlags.contains(.command) {
                switch event.charactersIgnoringModifiers {
                case "q": app.terminate(nil); return nil
                case "w": app.keyWindow?.performClose(nil); return nil
                default: break
                }
            }
            if event.keyCode == 53, self?.overlay != nil { self?.finish(); return nil }
            return event
        }
        let center = DistributedNotificationCenter.default()
        center.addObserver(self,selector:#selector(onLock),name:.init("com.apple.screenIsLocked"),object:nil,suspensionBehavior:.deliverImmediately)
        center.addObserver(self,selector:#selector(onUnlock),name:.init("com.apple.screenIsUnlocked"),object:nil,suspensionBehavior:.deliverImmediately)
        let workspace = NSWorkspace.shared.notificationCenter
        workspace.addObserver(self,selector:#selector(sleep),name:NSWorkspace.screensDidSleepNotification,object:nil)
        workspace.addObserver(self,selector:#selector(wake),name:NSWorkspace.screensDidWakeNotification,object:nil)
        for event in [NSWorkspace.didActivateApplicationNotification,NSWorkspace.activeSpaceDidChangeNotification] {
            workspace.addObserver(self,selector:#selector(updateDesktop),name:event,object:nil)
        }
        updateDesktop()
        if CommandLine.arguments.contains("--login") {
            if saved.login { playSaved() }
        } else { configure() }
    }
    @objc func updateDesktop() {
        guard !locked else { return }
        let orbit = saved.theme == "Orbit"
        guard saved.isCurrentWallpaper else {
            drift?.hide()
            drift = nil
            return
        }
        if drift?.orbit != orbit {
            drift?.hide()
            drift = Drift(picture:saved.folder.appendingPathComponent(orbit ? "cloud.jpg" : "door.jpg"),orbit:orbit)
            drift?.observe()
        }
    }
    @objc func sleep() {
        dark = true
        music.stop()
    }
    @objc func wake() {
        dark = false
        if locked && saved.isCurrentWallpaper { startLockMusic() }
    }
    func startLockMusic() {
        guard !dark, !music.active else { return }
        let first = began == nil
        if first { began = ProcessInfo.processInfo.systemUptime }
        music.play(in:saved.folder,intro:first,muted:saved.mute)
    }
    @objc func onLock() {
        if overlay != nil { finish(immediate:true) }
        guard locked, saved.isCurrentWallpaper else { return }
        backdrop.stage(saved.folder.appendingPathComponent("mark.jpg"))
        startLockMusic()
    }
    @objc func onUnlock() {
        guard saved.unlock else { return }
        // The session dictionary may update just after the unlock notification.
        if locked {
            DispatchQueue.main.asyncAfter(deadline:.now()+0.1) { [weak self] in
                guard self?.locked == false else { return }
                self?.resume()
            }
        } else { resume() }
    }
    func resume() {
        guard overlay == nil, !locked else { return }
        updateDesktop()
        let joined = saved.isCurrentWallpaper
        if joined {
            if !music.active { music.play(in:saved.folder,intro:false,muted:saved.mute) }
        } else {
            music.stop()
            backdrop.clear()
        }
        let elapsed = began.map { ProcessInfo.processInfo.systemUptime - $0 } ?? 0
        began = nil
        let position = 12.36 + max(0,elapsed-12.36).truncatingRemainder(dividingBy:15.44)
        if joined && saved.theme == "Orbit" {
            let frame = Int((position-12.36)*2)
            backdrop.stage(saved.folder.appendingPathComponent("Hands/\(frame).jpg"))
        }
        play(saved,previewing:false,waitingAt:joined ? position : nil)
    }
    func applicationShouldHandleReopen(_ sender:NSApplication,hasVisibleWindows flag:Bool) -> Bool {
        configure()
        return true
    }
    func applicationDidResignActive(_ note:Notification) {
        if overlay?.isVisible == true && !fading { finish(immediate:true) }
    }
    func applicationDidChangeScreenParameters(_ note:Notification) {
        updateDesktop()
        if let screen = NSScreen.main {
            overlay?.setFrame(screen.frame,display:true)
            scene?.evaluateJavaScript("document.documentElement.style.setProperty('--safe','\(screen.safeAreaInsets.top)px')")
        }
    }
    func page(_ file:String,_ bounds:NSRect,_ options:Options,waitingAt:Double? = nil) -> Page {
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .nonPersistent()
        config.mediaTypesRequiringUserActionForPlayback = []
        let bridge = config.userContentController
        var data = options.values
        data["wallpapers"] = hasWallpapers
        if let waitingAt { data["waitingAt"] = waitingAt }
        data["labels"] = labels(options.ids)
        data["top"] = NSScreen.main?.safeAreaInsets.top ?? 0
        if file == "Infinite/index.html" {
            data["components"] = componentStatus()
            data["nativeMusic"] = true
        }
        bridge.addUserScript(WKUserScript(source:"window.epoch="+json(data),injectionTime:.atDocumentStart,forMainFrameOnly:true))
        bridge.add(self,name:"surface")
        let view = Page(frame:bounds,configuration:config)
        view.navigationDelegate = self
        view.autoresizingMask = [.width,.height]
        view.loadFileURL(root.appendingPathComponent(file),allowingReadAccessTo:root)
        return view
    }
    func webView(_ webView:WKWebView,decidePolicyFor action:WKNavigationAction,decisionHandler:@escaping(WKNavigationActionPolicy)->Void) {
        guard let url = action.request.url, url.isFileURL, url.standardizedFileURL.path.hasPrefix(root.standardizedFileURL.path+"/"),
              action.targetFrame?.isMainFrame == true else { decisionHandler(.cancel); return }
        decisionHandler(.allow)
    }
    @objc func configure() {
        guard overlay == nil else { return }
        if settings == nil {
            let bounds = NSScreen.main?.visibleFrame ?? NSRect(x:0,y:0,width:860,height:720)
            let w = NSWindow(contentRect:NSRect(x:0,y:0,width:min(852,bounds.width-12),height:min(hasWallpapers ? 712 : 652,bounds.height-50)),
                             styleMask:[.titled,.closable,.miniaturizable,.resizable],backing:.buffered,defer:false)
            w.title = "时序 · 顾时夜"
            w.isReleasedWhenClosed = false
            w.contentMinSize = NSSize(width:min(680,bounds.width-12),height:480)
            w.center()
            settings = w
        }
        if panel == nil {
            draft = saved.ids
            settings?.contentView = page("index.html",settings!.contentView!.bounds,saved)
        }
        settings?.makeKeyAndOrderFront(nil)
        app.activate(ignoringOtherApps:true)
        settings?.makeFirstResponder(panel)
    }
    @objc func playSaved(){ play(saved,previewing:false) }
    func play(_ options:Options,previewing:Bool,waitingAt:Double? = nil) {
        guard overlay == nil, !locked, let screen = NSScreen.main else { return }
        preview = previewing
        previous = NSWorkspace.shared.frontmostApplication
        current = options
        let w = Curtain(contentRect:screen.frame,styleMask:.borderless,backing:.buffered,defer:false)
        w.backgroundColor = .black
        w.isReleasedWhenClosed = false
        w.collectionBehavior = [.canJoinAllSpaces,.fullScreenAuxiliary,.ignoresCycle]
        w.level = NSWindow.Level(rawValue:NSWindow.Level.statusBar.rawValue+2)
        w.setFrame(screen.frame,display:false)
        overlay = w
        w.contentView = page(options.theme+"/index.html",w.contentView!.bounds,options,waitingAt:waitingAt)
    }
    func finish(_ destination:String = "exit",immediate:Bool=false) {
        guard let window = overlay, !fading else { return }
        fading = true
        music.stop()
        backdrop.clear()
        scene?.configuration.userContentController.removeScriptMessageHandler(forName:"surface")
        scene?.pauseAllMediaPlayback()
        soundtrack?.stop()
        soundtrack = nil
        let close = { [self] in
            window.orderOut(nil)
            window.contentView = nil
            window.close()
            overlay = nil
            app.presentationOptions = []
            fading = false
            if let i = Int(destination), current.ids.indices.contains(i), !current.ids[i].isEmpty,
               let target = NSWorkspace.shared.urlForApplication(withBundleIdentifier:current.ids[i]) {
                NSWorkspace.shared.openApplication(at:target,configuration:.init())
            } else if preview && !immediate { configure() }
            else if !immediate && previous?.processIdentifier != ProcessInfo.processInfo.processIdentifier {
                previous?.activate(options:[])
            }
            previous = nil
        }
        if immediate || NSWorkspace.shared.accessibilityDisplayShouldReduceMotion { close();return }
        let start = ProcessInfo.processInfo.systemUptime
        Timer.scheduledTimer(withTimeInterval:1.0/60,repeats:true) { timer in
            let t = min(1,(ProcessInfo.processInfo.systemUptime-start)/0.32)
            window.alphaValue = 1-t*t*(3-2*t)
            if t >= 1 { timer.invalidate();close() }
        }
    }
    func pick(_ i:Int) {
        guard draft.indices.contains(i),let parent = settings else { return }
        let picker = NSOpenPanel()
        picker.allowedContentTypes = [.applicationBundle]
        picker.canChooseDirectories = false
        picker.allowsMultipleSelection = false
        picker.directoryURL = URL(fileURLWithPath:"/Applications")
        picker.prompt = "选择应用"
        picker.beginSheetModal(for:parent) { [self] result in
            guard result == .OK, let url = picker.url else { return }
            guard url.isFileURL, url.pathExtension == "app",
                  let id = Bundle(url:url)?.bundleIdentifier, id != Bundle.main.bundleIdentifier,
                  NSWorkspace.shared.urlForApplication(withBundleIdentifier:id) != nil else {
                panel?.evaluateJavaScript("notify('请选择已安装的其他 Mac 应用。')")
                return
            }
            draft[i] = id
            updateLabels()
        }
    }
    func updateLabels() { panel?.evaluateJavaScript("setSlots("+json(labels(draft))+");changed()") }
    func edit(_ action:Fields) {
        if let i = action["pick"] as? Int { pick(i); return }
        if let i = action["clear"] as? Int,draft.indices.contains(i) { draft[i]=""; updateLabels();return }
        if action["reset"] != nil { draft = ["","",""];return }
        guard let fields = (action["preview"] ?? action["save"]) as? Fields else { return }
        var next = Options(fields)
        next.ids = draft
        if action["preview"] != nil { play(next,previewing:true);return }
        do {
            try next.save()
            let choose = next.immersive
            let restore = !next.immersive && saved.isCurrentWallpaper
            saved = next
            updateDesktop()
            panel?.evaluateJavaScript("saved()")
            if choose || restore, let url = URL(string:"x-apple.systempreferences:com.apple.Wallpaper-Settings.extension") {
                if !NSWorkspace.shared.open(url) {
                    panel?.evaluateJavaScript("notify('请打开「系统设置」里的「墙纸」。')")
                }
            }
        } catch { panel?.evaluateJavaScript("notify('未能更新登录项，请检查用户目录权限。')") }
    }
    func userContentController(_ controller:WKUserContentController,didReceive message:WKScriptMessage) {
        guard message.frameInfo.isMainFrame else { return }
        if message.webView === panel, let command = message.body as? Fields { edit(command);return }
        guard message.webView === scene, let s = message.body as? String else { return }
        switch s {
        case "ready":
            guard !locked else { finish(immediate:true);return }
            app.unhide(nil)
            app.presentationOptions = [.hideDock,.hideMenuBar]
            overlay?.makeKeyAndOrderFront(nil)
            app.activate(ignoringOtherApps:true)
            overlay?.makeFirstResponder(scene)
            if current.theme == "Orbit" {
                scene?.evaluateJavaScript("if(!start) openScene(cfg.waitingAt)")
            }
            backdrop.reveal(after:scene)
        case "bedEnd": music.stop(fade:true)
        case "mute","sound":
            music.mute(s == "mute")
            current.mute = s == "mute"
            soundtrack?.volume = current.mute ? 0 : gain
        case "opening","piano","mountain":
            guard current.theme == "Infinite" else { return }
            music.stop(fade:true)
            soundtrack?.stop()
            gain = s == "opening" ? 1 : 0.68
            soundtrack = try? AVAudioPlayer(contentsOf:root.appendingPathComponent("Infinite/"+s+".m4a"))
            soundtrack?.volume = current.mute ? 0 : gain
            if soundtrack?.play() != true { scene?.evaluateJavaScript("musicFallback('"+s+"')") }
        case "soft":
            gain = 0.14
            if !current.mute { soundtrack?.setVolume(gain,fadeDuration:0.16) }
        case "holdMusic": soundtrack?.pause()
        case "resumeMusic": soundtrack?.play()
        case "stopMusic": music.stop(fade:true);soundtrack?.stop();soundtrack = nil
        case "exit","0","1","2":finish(s)
        default:break
        }
    }
    func webViewWebContentProcessDidTerminate(_ webView:WKWebView) {
        if webView === scene { finish(immediate:true) }
        else if webView === panel { webView.reload() }
    }
    func webView(_ webView:WKWebView,didFail navigation:WKNavigation!,withError error:Error) {
        if webView === scene { finish(immediate:true) }
    }
}
app.setActivationPolicy(.accessory)
let delegate = Epoch()
app.delegate = delegate
app.run()

