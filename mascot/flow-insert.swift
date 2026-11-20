import Cocoa

func log(_ s: String) {
    let line = "\(Date()) \(s)\n"
    if let d = line.data(using: .utf8) {
        let p = NSHomeDirectory() + "/Brok/flow-insert.log"
        if let fh = FileHandle(forWritingAtPath: p) { fh.seekToEndOfFile(); fh.write(d); fh.closeFile() }
        else { try? d.write(to: URL(fileURLWithPath: p)) }
    }
}

// Register mode: surface the Accessibility prompt and stay alive long enough for macOS to show the
// dialog and add this helper to the list, so the user can switch it on. (A process that exits in
// milliseconds never registers.)
if CommandLine.arguments.contains("register") {
    let axOpts = ["AXTrustedCheckOptionPrompt": kCFBooleanTrue!] as CFDictionary
    log("register, trusted=\(AXIsProcessTrustedWithOptions(axOpts))")
    Thread.sleep(forTimeInterval: 15)
    exit(0)
}

log("AXtrusted=\(AXIsProcessTrusted())")

let data = FileHandle.standardInput.readDataToEndOfFile()
guard let text = String(data: data, encoding: .utf8), !text.isEmpty else { log("no text"); exit(0) }
log("insert len=\(text.count)")

let pb = NSPasteboard.general
let saved = pb.string(forType: .string)
pb.clearContents()
pb.setString(text, forType: .string)

usleep(80_000)

let src = CGEventSource(stateID: .combinedSessionState)
let cmdKey: CGKeyCode = 55
let vKey: CGKeyCode = 9

func key(_ code: CGKeyCode, _ down: Bool, _ flags: CGEventFlags) {
    if let e = CGEvent(keyboardEventSource: src, virtualKey: code, keyDown: down) {
        e.flags = flags
        e.post(tap: .cghidEventTap)
    }
}

key(cmdKey, true, .maskCommand)
key(vKey, true, .maskCommand)
usleep(20_000)
key(vKey, false, .maskCommand)
key(cmdKey, false, [])
log("posted cmd+v")

usleep(300_000)
pb.clearContents()
if let s = saved { pb.setString(s, forType: .string) }
log("done")
