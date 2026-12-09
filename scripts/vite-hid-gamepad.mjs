// SPDX-License-Identifier: MPL-2.0
/**
 * Dev-server macOS `IOHIDManager` Bluetooth/USB gamepad bridge (`apply: 'serve'`).
 *
 * macOS `GCController` omits Bluetooth Nintendo Switch Pro Controllers (`0x057e:0x2009`)
 * and Switch-mode 8BitDo controllers from Chromium/WebKit `navigator.getGamepads()`.
 * During local `vite` development on macOS, this plugin streams Generic Desktop
 * `Gamepad` (`0x01:0x05`) and `Joystick` (`0x01:0x04`) HID input reports over Vite's
 * HMR WebSocket (`lolly:hid-gamepad`) so a connected controller drives `localhost:5173`
 * immediately without any browser chooser click. Production builds skip this plugin.
 */
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';

const SWIFT_HELPER = `
import Foundation
import IOKit.hid

setbuf(stdout, nil)

func clampAxis(_ v: Double) -> Double {
    if !v.isFinite { return 0 }
    let c = min(1.0, max(-1.0, v))
    return abs(c) < 0.04 ? 0 : (c * 1000.0).rounded() / 1000.0
}

func decodeSwitch(_ rid: UInt32, _ p: [UInt8]) -> (UInt32, [Double])? {
    if rid == 0x3f {
        guard p.count >= 11 else { return nil }
        let b0 = p[0], b1 = p[1], hat = p[2] & 0x0f
        let up = hat == 0 || hat == 1 || hat == 7
        let right = hat >= 1 && hat <= 3
        let down = hat >= 3 && hat <= 5
        let left = hat >= 5 && hat <= 7
        let flags: [Bool] = [
            (b0 & 0x01) != 0, (b0 & 0x02) != 0, (b0 & 0x04) != 0, (b0 & 0x08) != 0,
            (b0 & 0x10) != 0, (b0 & 0x20) != 0, (b0 & 0x40) != 0, (b0 & 0x80) != 0,
            (b1 & 0x01) != 0, (b1 & 0x02) != 0, (b1 & 0x04) != 0, (b1 & 0x08) != 0,
            up, down, left, right, (b1 & 0x10) != 0, (b1 & 0x20) != 0
        ]
        var mask: UInt32 = 0
        for (i, on) in flags.enumerated() where on { mask |= (1 << UInt32(i)) }
        let u16 = { (lo: UInt8, hi: UInt8) -> Double in
            clampAxis((Double(UInt16(lo) | (UInt16(hi) << 8)) - 32768.0) / 25000.0)
        }
        return (mask, [u16(p[3], p[4]), u16(p[5], p[6]), u16(p[7], p[8]), u16(p[9], p[10])])
    }
    if rid == 0x30 || rid == 0x21 {
        guard p.count >= 11 else { return nil }
        let rb = p[2], sb = p[3], lb = p[4]
        let flags: [Bool] = [
            (rb & 0x04) != 0, (rb & 0x08) != 0, (rb & 0x01) != 0, (rb & 0x02) != 0,
            (lb & 0x40) != 0, (rb & 0x40) != 0, (lb & 0x80) != 0, (rb & 0x80) != 0,
            (sb & 0x01) != 0, (sb & 0x02) != 0, (sb & 0x08) != 0, (sb & 0x04) != 0,
            (lb & 0x02) != 0, (lb & 0x01) != 0, (lb & 0x08) != 0, (lb & 0x04) != 0,
            (sb & 0x10) != 0, (sb & 0x20) != 0
        ]
        var mask: UInt32 = 0
        for (i, on) in flags.enumerated() where on { mask |= (1 << UInt32(i)) }
        let lx = UInt16(p[5]) | ((UInt16(p[6]) & 0x0f) << 8)
        let ly = (UInt16(p[6]) >> 4) | (UInt16(p[7]) << 4)
        let rx = UInt16(p[8]) | ((UInt16(p[9]) & 0x0f) << 8)
        let ry = (UInt16(p[9]) >> 4) | (UInt16(p[10]) << 4)
        let n12 = { (v: UInt16, inv: Bool) -> Double in
            let r = (Double(v) - 2048.0) / 1450.0
            return clampAxis(inv ? -r : r)
        }
        return (mask, [n12(lx, false), n12(ly, true), n12(rx, false), n12(ry, true)])
    }
    return nil
}

final class PadSlot {
    let slot: Int
    let vid: Int
    let pid: Int
    let name: String
    var buf = [UInt8](repeating: 0, count: 512)
    var lastSig = ""
    var lastAt: TimeInterval = 0
    init(slot: Int, vid: Int, pid: Int, name: String) {
        self.slot = slot; self.vid = vid; self.pid = pid; self.name = name
    }
}

var slots: [UnsafeMutableRawPointer: PadSlot] = [:]

let reportCb: IOHIDReportCallback = { ctx, _, _, _, reportId, report, reportLen in
    guard let ctx = ctx, let pad = slots[ctx], reportLen > 0 else { return }
    let raw = Array(UnsafeBufferPointer(start: report, count: min(reportLen, 512)))
    let payload = (!raw.isEmpty && UInt32(raw[0]) == reportId) ? Array(raw.dropFirst()) : raw
    guard let (mask, axes) = decodeSwitch(reportId, payload) else { return }
    let q = axes.map { Int(($0 * 50.0).rounded()) }
    let sig = "\\(mask):\\(q[0]),\\(q[1]),\\(q[2]),\\(q[3])"
    if sig == pad.lastSig { return }
    let now = ProcessInfo.processInfo.systemUptime
    let prevMask = pad.lastSig.split(separator: ":").first.flatMap { UInt32($0) }
    if prevMask == mask && (now - pad.lastAt) < 0.014 { return }
    pad.lastSig = sig
    pad.lastAt = now
    let safe = pad.name.replacingOccurrences(of: "\\"", with: "")
    print(String(format: "{\\"slot\\":%d,\\"vendorId\\":%d,\\"productId\\":%d,\\"name\\":\\"%@\\",\\"buttonsMask\\":%u,\\"axes\\":[%.3f,%.3f,%.3f,%.3f]}",
        pad.slot, pad.vid, pad.pid, safe, mask, axes[0], axes[1], axes[2], axes[3]))
}

let matchCb: IOHIDDeviceCallback = { _, _, _, dev in
    let key = Unmanaged.passUnretained(dev).toOpaque()
    if slots[key] != nil { return }
    let vid = IOHIDDeviceGetProperty(dev, kIOHIDVendorIDKey as CFString) as? Int ?? 0
    let pid = IOHIDDeviceGetProperty(dev, kIOHIDProductIDKey as CFString) as? Int ?? 0
    let name = IOHIDDeviceGetProperty(dev, kIOHIDProductKey as CFString) as? String ?? "HID Controller"
    let slotId = Int(bitPattern: key) & 0xffff
    let pad = PadSlot(slot: slotId, vid: vid, pid: pid, name: name)
    slots[key] = pad
    pad.buf.withUnsafeMutableBufferPointer { bp in
        if let base = bp.baseAddress {
            IOHIDDeviceRegisterInputReportCallback(dev, base, bp.count, reportCb, key)
        }
    }
    if vid == 0x057e {
        let neutral: [UInt8] = [0x00, 0x01, 0x40, 0x40, 0x00, 0x01, 0x40, 0x40]
        for (pkt, cmd, arg): (UInt8, UInt8, UInt8) in [(0, 0x03, 0x30), (1, 0x30, 0x01)] {
            var out: [UInt8] = [0x01, pkt] + neutral + [cmd, arg]
            _ = IOHIDDeviceSetReport(dev, kIOHIDReportTypeOutput, 0x01, &out, out.count)
        }
    }
}

let removeCb: IOHIDDeviceCallback = { _, _, _, dev in
    let key = Unmanaged.passUnretained(dev).toOpaque()
    if let pad = slots.removeValue(forKey: key) {
        print("{\\"slot\\":\\(pad.slot),\\"disconnected\\":true}")
    }
}

let mgr = IOHIDManagerCreate(kCFAllocatorDefault, IOOptionBits(kIOHIDOptionsTypeNone))
IOHIDManagerSetDeviceMatchingMultiple(mgr, [
    [kIOHIDPrimaryUsagePageKey: 0x01, kIOHIDPrimaryUsageKey: 0x05],
    [kIOHIDPrimaryUsagePageKey: 0x01, kIOHIDPrimaryUsageKey: 0x04]
] as CFArray)
IOHIDManagerRegisterDeviceMatchingCallback(mgr, matchCb, nil)
IOHIDManagerRegisterDeviceRemovalCallback(mgr, removeCb, nil)
IOHIDManagerScheduleWithRunLoop(mgr, CFRunLoopGetCurrent(), CFRunLoopMode.defaultMode.rawValue)
if IOHIDManagerOpen(mgr, IOOptionBits(kIOHIDOptionsTypeNone)) == kIOReturnSuccess {
    CFRunLoopRun()
}
`;

export function darwinHidGamepadDevBridge() {
  return {
    name: 'lolly:darwin-hid-gamepad-dev',
    apply: 'serve',
    configureServer(server) {
      if (process.platform !== 'darwin' || process.env.CI || process.env.LOLLY_NO_DEV_HID) {
        return;
      }
      let child = null;
      try {
        child = spawn('swift', ['-e', SWIFT_HELPER], {
          stdio: ['ignore', 'pipe', 'ignore'],
        });
      } catch {
        return;
      }
      if (!child?.stdout) return;
      child.on('error', () => {});
      const rl = createInterface({ input: child.stdout });
      rl.on('line', (line) => {
        const trimmed = line.trim();
        if (!trimmed.startsWith('{')) return;
        try {
          const payload = JSON.parse(trimmed);
          server.ws.send('lolly:hid-gamepad', payload);
        } catch {
          /* malformed line */
        }
      });
      const cleanup = () => {
        try {
          rl.close();
          child?.kill('SIGTERM');
        } catch {
          /* ignore */
        }
        child = null;
      };
      server.httpServer?.once('close', cleanup);
    },
  };
}
