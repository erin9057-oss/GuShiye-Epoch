import AppKit
import QuartzCore
import CoreImage

// The system keeps the still. Only the current desktop gets motion.
final class BackdropWindow: NSWindow {
    override var canBecomeKey: Bool { false }
    override var canBecomeMain: Bool { false }
}
final class Drift: NSObject, NSWindowDelegate {
    let desktop: BackdropWindow
    let field = CALayer()
    let orbit: Bool
    let original: CGImage
    var sleeping = false
    var locked = false
    var running = false
    var reveal: DispatchWorkItem?
    let space = NSWorkspace.shared
    var quiet: Bool {
        space.accessibilityDisplayShouldReduceMotion || ProcessInfo.processInfo.isLowPowerModeEnabled || ProcessInfo.processInfo.thermalState.rawValue >= 2
    }
    static func isLocked() -> Bool {
        let session = CGSessionCopyCurrentDictionary() as? [String:Any]
        return session?["CGSSessionScreenIsLocked"] as? Bool ?? false
    }
    init?(picture:URL, orbit:Bool) {
        guard let screen = NSScreen.screens.first, let src = CGImageSourceCreateWithURL(picture as CFURL,nil),
              let image = CGImageSourceCreateImageAtIndex(src,0,nil) else { return nil }
        self.orbit = orbit
        original = image
        let win = BackdropWindow(contentRect:screen.frame, styleMask:.borderless,backing:.buffered,defer:false)
        desktop = win
        super.init()
        win.isReleasedWhenClosed = false
        win.ignoresMouseEvents = true
        win.hasShadow = false
        win.isOpaque = true
        win.backgroundColor = .black
        win.isExcludedFromWindowsMenu = true
        win.level = NSWindow.Level(rawValue:Int(CGWindowLevelForKey(.desktopIconWindow))-1)
        win.collectionBehavior = [.canJoinAllSpaces,.stationary,.ignoresCycle]
        win.setFrame(screen.frame,display:false)
        let view = NSView(frame:CGRect(origin:.zero,size:screen.frame.size))
        let base = CALayer()
        base.frame = view.bounds
        base.isOpaque = true
        base.masksToBounds = true
        base.contentsScale = screen.backingScaleFactor
        base.contents = Self.render(image,screen,orbit)
        base.contentsGravity = .resizeAspectFill
        view.layer = base
        view.wantsLayer = true
        win.contentView = view
        let ratio = CGFloat(image.width)/CGFloat(image.height)
        let height = max(screen.frame.height,screen.frame.width/ratio)
        field.frame = CGRect(x:(screen.frame.width-height*ratio)/2, y:(screen.frame.height-height)/2,width:height*ratio,height:height)
        base.addSublayer(field)
        win.delegate = self
        locked = Self.isLocked()
    }
    // Rasterize once at the destination resolution. No per-frame image processing.
    static func render(_ image:CGImage,_ screen:NSScreen,_ orbit:Bool)->CGImage {
        autoreleasepool {
            let scale = min(1,screen.backingScaleFactor * max(screen.frame.width/CGFloat(image.width),screen.frame.height/CGFloat(image.height)))
            let input = CIImage(cgImage:image)
            var pixels = input
            if scale < 0.998 {
                pixels = input.applyingFilter("CILanczosScaleTransform",parameters:["inputScale":scale,"inputAspectRatio":1.0])
            }
            let edge = pixels.clampedToExtent().applyingFilter("CIUnsharpMask",parameters:[kCIInputRadiusKey:orbit ? 1.25:1.6,kCIInputIntensityKey:orbit ? 0.25:0.55])
            let fine = edge
            let context=CIContext(options:[.cacheIntermediates:false,.useSoftwareRenderer:true,.workingColorSpace:CGColorSpace(name:CGColorSpace.sRGB)!])
            return context.createCGImage(fine,from:pixels.extent.integral) ?? image
        }
    }
    func observe() {
        let bus = DistributedNotificationCenter.default()
        bus.addObserver(self,selector:#selector(lock),name:.init("com.apple.screenIsLocked"),object:nil,suspensionBehavior:.deliverImmediately)
        bus.addObserver(self,selector:#selector(unlock),name:.init("com.apple.screenIsUnlocked"),object:nil,suspensionBehavior:.deliverImmediately)
        let wc=space.notificationCenter
        for n in [NSWorkspace.screensDidSleepNotification,NSWorkspace.willSleepNotification,NSWorkspace.sessionDidResignActiveNotification] {
            wc.addObserver(self,selector:#selector(sleepNow),name:n,object:nil)
        }
        for n in [NSWorkspace.screensDidWakeNotification,NSWorkspace.didWakeNotification,NSWorkspace.sessionDidBecomeActiveNotification] {
            wc.addObserver(self,selector:#selector(wake),name:n,object:nil)
        }
        wc.addObserver(self,selector:#selector(update),name:NSWorkspace.accessibilityDisplayOptionsDidChangeNotification,object:nil)
        for n in [Notification.Name.NSProcessInfoPowerStateDidChange,ProcessInfo.thermalStateDidChangeNotification] {
            NotificationCenter.default.addObserver(self,selector:#selector(update),name:n,object:nil)
        }
        NotificationCenter.default.addObserver(self,selector:#selector(layout),name:NSApplication.didChangeScreenParametersNotification,object:nil)
        show()
    }
    @objc func layout() {
        guard let screen=NSScreen.screens.first else { return }
        guard screen.frame != desktop.frame || desktop.contentView?.layer?.contentsScale != screen.backingScaleFactor else { return }
        stop()
        let r = field.bounds.width / field.bounds.height
        let h = max(screen.frame.height,screen.frame.width/r)
        desktop.setFrame(screen.frame,display:false)
        CATransaction.begin();CATransaction.setDisableActions(true)
        desktop.contentView?.layer?.contentsScale = screen.backingScaleFactor
        desktop.contentView?.layer?.contents = Self.render(original,screen,orbit)
        field.frame=CGRect(x:(screen.frame.width-h*r)/2,y:(screen.frame.height-h)/2,width:h*r,height:h)
        CATransaction.commit()
        update()
    }
    @objc func sleepNow(){sleeping=true;hide()}
    @objc func wake(){sleeping=false;locked=Self.isLocked();show()}
    @objc func lock(){locked=true;hide()}
    @objc func unlock(){locked=false;sleeping=false;show()}
    func hide(){reveal?.cancel();stop();desktop.orderOut(nil)}
    func show(){
        reveal?.cancel()
        guard !locked && !sleeping else { return }
        let work=DispatchWorkItem{[weak self] in
            guard let self=self,!self.locked,!self.sleeping,!Self.isLocked() else{return}
            self.desktop.orderFrontRegardless()
            self.update()
        }
        reveal=work
        DispatchQueue.main.asyncAfter(deadline:.now()+1.6,execute:work)
    }
    func windowDidChangeOcclusionState(_ notification:Notification){update()}
    func stop(){
        if !running {return}
        CATransaction.begin();CATransaction.setDisableActions(true)
        field.sublayers?.forEach{$0.removeAllAnimations();$0.removeFromSuperlayer()}
        CATransaction.commit()
        running=false
    }
    @objc func update(){
        guard !locked && !sleeping && !quiet && desktop.isVisible && desktop.occlusionState.contains(.visible) else {stop();return}
        start()
    }
    func start(){
        if running {return}
        running=true
        CATransaction.begin();CATransaction.setDisableActions(true)
        let w=field.bounds.width,h=field.bounds.height
        let epoch=CACurrentMediaTime()
        func light(_ x:Double, _ y:Double, _ width:Double,_ height:Double, _ opacity:Double,_ period:Double,_ phase:Double,
                   _ dx:Double=0,_ dy:Double=0, _ warm:Bool=false){
            let layer=CAGradientLayer()
            layer.type = .radial
            layer.startPoint=CGPoint(x:0.5,y:0.5);layer.endPoint=CGPoint(x:1,y:1)
            let color=warm ? NSColor(srgbRed:1,green:0.84,blue:0.56,alpha:1) : NSColor(srgbRed:0.81,green:0.92,blue:1,alpha:1)
            layer.colors=[color.cgColor,color.withAlphaComponent(0.48).cgColor,color.withAlphaComponent(0).cgColor]
            layer.locations=[0,0.32,1]
            let flake = dy > 0.25
            if flake {
                layer.colors = [NSColor.white.cgColor,NSColor.white.withAlphaComponent(0.86).cgColor,color.withAlphaComponent(0).cgColor]
                layer.locations = [0,0.42,1]
            }
            layer.bounds=CGRect(x:0,y:0,width:width*h,height:height*h)
            let origin=CGPoint(x:x*w,y:(1-y)*h)
            layer.position=origin
            layer.opacity=0
            field.addSublayer(layer)
            let pulse=CAKeyframeAnimation(keyPath:"opacity")
            pulse.values=[0,opacity*0.67,opacity,opacity*0.52,0]
            pulse.keyTimes=[0,0.24,0.54,0.82,1];pulse.calculationMode = .cubic
            pulse.duration=period
            let group=CAAnimationGroup()
            group.animations=[pulse]
            if dx != 0 || dy != 0 {
                let move=CAKeyframeAnimation(keyPath:"position")
                let arc = CGMutablePath()
                arc.move(to:origin)
                let end = CGPoint(x:origin.x+w*dx,y:origin.y-h*dy)
                let drift = flake ? sin(phase*57)*h*0.032 : 0
                arc.addCurve(to:end,control1:CGPoint(x:origin.x+w*dx*0.33+drift,y:origin.y-h*dy*0.33),
                          control2:CGPoint(x:origin.x+w*dx*0.67-drift,y:origin.y-h*dy*0.67))
                move.path=arc
                move.calculationMode = .paced
                move.duration=period
                group.animations?.append(move)
            }
            group.duration=period
            group.beginTime=epoch-period*phase
            group.repeatCount = .infinity
            group.preferredFrameRateRange=CAFrameRateRange(minimum:8,maximum:15,preferred:12)
            layer.add(group,forKey:"drift")
        }
        if orbit {
            light(0.503,0.258,0.14,0.14,0.19,18,0.24,0,0,true)
            light(0.503,0.258,0.33,0.004,0.28,18,0.24,0,0,true)
            light(0.714,0.537,0.12,0.12,0.16,21,0.64)
            light(0.573,0.693,0.012,0.012,0.64,34,0.4,0.2,-0.104)
            light(0.573,0.693,0.038,0.038,0.16,34,0.4,0.2,-0.104)
            for (i,p) in [(0.186,0.19),(0.327,0.067),(0.764,0.092),(0.086,0.825),(0.33,0.858),(0.907,0.721),(0.634,0.486),(0.697,0.383),(0.711,0.626),(0.51,0.532),(0.665,0.696)].enumerated(){
                light(p.0,p.1,0.006,0.006,0.52,7+Double(i%5)*1.6,Double(i*47%100)/100)
            }
        } else {
            // Three translucent shafts pivot about the gap between the peaks.
            for (i,angle) in [0.92,0.72,1.075].enumerated(){
                let beam = CAGradientLayer()
                let length = h * [0.94,0.74,0.68][i]
                let breadth = h * [0.29,0.082,0.115][i]
                beam.bounds=CGRect(x:0,y:0,width:breadth,height:length)
                beam.anchorPoint=CGPoint(x:0.5,y:1)
                beam.position=CGPoint(x:0.709*w,y:0.778*h)
                let tint=NSColor(srgbRed:1,green:0.86,blue:0.59,alpha:1)
                beam.colors=[0.0,0.15,0.68,0.95,0.67,0.18,0.0].map{tint.withAlphaComponent($0).cgColor}
                beam.locations=[0,0.19,0.38,0.48,0.59,0.72,1]
                beam.startPoint=CGPoint(x:0,y:0.5);beam.endPoint=CGPoint(x:1,y:0.5)
                let fade=CAGradientLayer()
                fade.frame=beam.bounds
                fade.startPoint=CGPoint(x:0.5,y:0);fade.endPoint=CGPoint(x:0.5,y:1)
                fade.colors=[0.0,0.46,0.89,1.0,0.0].map{NSColor.white.withAlphaComponent($0).cgColor}
                fade.locations=[0,0.22,0.58,0.87,1]
                beam.mask=fade
                beam.opacity=0
                field.addSublayer(beam)
                let pivot=CABasicAnimation(keyPath:"transform.rotation.z")
                pivot.fromValue = -angle-0.116
                pivot.toValue = -angle+0.136
                pivot.timingFunction=CAMediaTimingFunction(name:.easeInEaseOut)
                let strength=CAKeyframeAnimation(keyPath:"opacity")
                let power = [0.48,0.35,0.25][i]
                strength.values=[0.09,power*0.64,power,power*0.78,0.13]
                strength.calculationMode = .cubic
                let sweep=CAAnimationGroup()
                sweep.duration=[8.8,9.6,10.5][i]
                pivot.duration=sweep.duration;strength.duration=sweep.duration
                sweep.animations=[pivot,strength];sweep.autoreverses=true;sweep.repeatCount = .infinity
                sweep.beginTime=epoch-Double(i+1)*1.7
                sweep.preferredFrameRateRange=CAFrameRateRange(minimum:8,maximum:15,preferred:12)
                beam.add(sweep,forKey:"drift")
            }
            light(0.707,0.223,0.50,0.50,0.24,16,0.28,0,0,true)
            light(0.668,0.412,0.41,0.118,0.19,19,0.67,-0.16,0.004,true)
            light(0.413,0.56,0.47,0.06,0.15,21,0.13,0.17,-0.015,true)
            for x in [0.311,0.74] {
                light(x,0.481,0.072,0.066,0.44,13,x,0,0,true)
                light(x,0.481,0.019,0.024,0.90,13,x,0,0,true)
            }
            for i in 0..<62 {
                let near = i%5 == 0
                let phase = Double(i*47%97)/97
                let r = near ? 0.012 : 0.004+0.001*Double(i%4)
                let x = 0.21+Double((i*37)%72)/100
                let y = -0.14+Double(i*41%55)/100
                light(x,y,r,r,near ? 0.86:0.74,(near ? 8:12)+Double(i%6),phase,near ? -0.09:-0.045,near ? 0.78:0.50)
            }
        }
        CATransaction.commit()
    }
}
