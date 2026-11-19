import Cocoa

let control = CGEventFlags.maskControl.rawValue
let command = CGEventFlags.maskCommand.rawValue
let option = CGEventFlags.maskAlternate.rawValue
let shift = CGEventFlags.maskShift.rawValue

let rightOptionKey: Int64 = 61

var shiftPrev = false
var lastShiftDown = 0.0
var dictating = false

func emit(_ s: String) {
    print(s)
    fflush(stdout)
}

func onlyShift(_ flags: UInt64) -> Bool {
    let hasShift = (flags & shift) != 0
    let hasOther = (flags & control) != 0 || (flags & command) != 0 || (flags & option) != 0
    return hasShift && !hasOther
}

let callback: CGEventTapCallBack = { _, type, event, _ in
    let flags = event.flags.rawValue
    if type == .flagsChanged {
        let keycode = event.getIntegerValueField(.keyboardEventKeycode)
        if keycode == rightOptionKey {
            let optionDown = (flags & option) != 0
            if optionDown && !dictating { dictating = true; emit("DICTATE_DOWN") }
            else if !optionDown && dictating { dictating = false; emit("DICTATE_UP") }
        }
        let shiftNow = onlyShift(flags)
        if shiftNow && !shiftPrev {
            let now = Date().timeIntervalSince1970
            if now - lastShiftDown < 0.40 { emit("TOGGLE"); lastShiftDown = 0 }
            else { lastShiftDown = now }
        }
        shiftPrev = shiftNow
    }
    return Unmanaged.passUnretained(event)
}

let mask = (CGEventMask(1) << CGEventType.flagsChanged.rawValue) | (CGEventMask(1) << CGEventType.keyDown.rawValue)

func tryCreate() {
    if let tap = CGEvent.tapCreate(
        tap: .cgSessionEventTap,
        place: .headInsertEventTap,
        options: .listenOnly,
        eventsOfInterest: mask,
        callback: callback,
        userInfo: nil
    ) {
        let source = CFMachPortCreateRunLoopSource(kCFAllocatorDefault, tap, 0)
        CFRunLoopAddSource(CFRunLoopGetCurrent(), source, .commonModes)
        CGEvent.tapEnable(tap: tap, enable: true)
        emit("READY")
    } else {
        FileHandle.standardError.write("WAITING for Input Monitoring permission\n".data(using: .utf8)!)
        DispatchQueue.main.asyncAfter(deadline: .now() + 2) { tryCreate() }
    }
}

tryCreate()
CFRunLoopRun()
