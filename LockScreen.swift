import AppKit
import WebKit
import AVFoundation

let hasWallpapers: Bool = {
    #if arch(arm64)
    if #available(macOS 27.0, *) {
        let ext = Bundle.main.bundleURL.appendingPathComponent("Contents/Extensions/EpochWallpaper.appex")
        return FileManager.default.fileExists(atPath: ext.path)
    }
    #endif
    return false
}()

extension Options {
    var folder: URL { root.appendingPathComponent(theme) }
    var isCurrentWallpaper: Bool {
        guard immersive, let display = NSScreen.screens.first else { return false }
        let name = theme == "Orbit" ? "时序-星球意识.mp4" : "时序-银非集团.mp4"
        return NSWorkspace.shared.desktopImageURL(for: display)?.lastPathComponent == name
    }
}

// A passive still in the user session, behind the system lock screen.
final class BackdropBridge {
    private var still: NSWindow?
    func stage(_ url: URL) {
        guard let screen = NSScreen.main else { return }
        if let still {
            if let image=NSImage(contentsOf:url), let frame=image.cgImage(forProposedRect:nil,context:nil,hints:nil) {
                CATransaction.begin();CATransaction.setDisableActions(true)
                still.contentView?.layer?.contents=frame
                CATransaction.commit()
            }
            still.setFrame(screen.frame, display: true)
            return
        }
        guard let image = NSImage(contentsOf: url),
              let frame = image.cgImage(forProposedRect: nil, context: nil, hints: nil) else { return }
        let w = NSWindow(contentRect: screen.frame, styleMask: .borderless, backing: .buffered, defer: false)
        w.isReleasedWhenClosed = false
        w.ignoresMouseEvents = true
        w.hasShadow = false
        w.isOpaque = false
        w.alphaValue = 0.999
        w.animationBehavior = .none
        w.collectionBehavior = [.canJoinAllSpaces, .fullScreenAuxiliary, .ignoresCycle, .stationary]
        w.level = .init(rawValue: NSWindow.Level.statusBar.rawValue + 3)
        let layer = CALayer()
        layer.contents = frame
        layer.contentsGravity = .resizeAspectFill
        layer.masksToBounds = true
        w.contentView?.layer = layer
        w.contentView?.wantsLayer = true
        w.setFrame(screen.frame, display: true)
        w.orderFrontRegardless()
        still = w
    }
    func reveal(after page:WKWebView?) {
        guard let page,let w=still else{return}
        // Wait for the visible page to composite. Never blend against a hidden window.
        page.callAsyncJavaScript("await new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok()))));return true",arguments:[:],in:nil,in:.page) { [weak self,weak w] _ in
            guard let self,self.still === w else{return}
            self.clear()
        }
    }
    func clear() {
        let old = still
        still = nil
        old?.orderOut(nil)
        old?.close()
    }
}
final class LockMusic {
    private var first: AVAudioPlayer?
    private var loop: AVAudioPlayer?
    var active: Bool { first?.isPlaying == true || loop?.isPlaying == true }
    func play(in base:URL, intro:Bool, muted:Bool) {
        stop()
        do {
            let tail=try AVAudioPlayer(contentsOf:base.appendingPathComponent("Echo.wav"))
            tail.numberOfLoops = -1
            tail.volume = muted ? 0 : 1
            tail.prepareToPlay()
            loop=tail
            if intro {
                let p=try AVAudioPlayer(contentsOf:base.appendingPathComponent("Prelude.wav"))
                first=p
                p.volume=tail.volume
                p.prepareToPlay()
                let begin=p.deviceCurrentTime+0.055
                guard p.play(atTime:begin),tail.play(atTime:begin+p.duration) else {stop();return}
            } else if !tail.play() {stop();return}
        } catch { stop() }
    }
    func mute(_ muted:Bool) {
        first?.volume = muted ? 0:1
        loop?.volume = muted ? 0:1
    }
    func stop(fade:Bool=false){
        for player in [first,loop].compactMap({$0}) {
            if fade && player.isPlaying {
                player.setVolume(0,fadeDuration:0.21)
                DispatchQueue.main.asyncAfter(deadline:.now()+0.23){player.stop()}
            }else{player.stop()}
        }
        first=nil;loop=nil
    }
}
