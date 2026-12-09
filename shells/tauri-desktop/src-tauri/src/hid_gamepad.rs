// SPDX-License-Identifier: MPL-2.0
//! Native macOS `IOHIDManager` Bluetooth/USB gamepad bridge.
//!
//! macOS `GameController.framework` (`GCController`) omits several Bluetooth HID
//! controllers (including Nintendo Switch Pro Controller `0x057e:0x2009` and
//! Switch-mode 8BitDo gamepads), and `WKWebView` does not implement W3C WebHID.
//! Matching strictly on HID Generic Desktop `Gamepad` (`0x01:0x05`) and `Joystick`
//! (`0x01:0x04`) reads controller input reports without touching keyboard/mouse
//! devices or prompting for macOS Input Monitoring permissions, and streams
//! W3C Standard Gamepad frames to `window.__lollyPushHidGamepad(...)`.

use tauri::AppHandle;

/// Decoded W3C Standard Gamepad 18-button + 4-axis frame.
#[derive(Clone, Debug, PartialEq)]
pub struct DecodedGamepadFrame {
    pub buttons_mask: u32,
    pub axes: [f32; 4],
}

fn clamp_axis(v: f32) -> f32 {
    if !v.is_finite() {
        return 0.0;
    }
    let c = v.clamp(-1.0, 1.0);
    if c.abs() < 0.04 { 0.0 } else { (c * 1000.0).round() / 1000.0 }
}

fn norm_u16_stick(u16_val: u16) -> f32 {
    clamp_axis((f32::from(u16_val) - 32768.0) / 25000.0)
}

fn norm_u12_stick(u12_val: u16, invert: bool) -> f32 {
    let raw = (f32::from(u12_val) - 2048.0) / 1450.0;
    clamp_axis(if invert { -raw } else { raw })
}

/// Decode a Switch Pro / Joy-Con / Switch-mode 8BitDo HID payload (with report ID byte stripped).
pub fn decode_switch_payload(report_id: u32, payload: &[u8]) -> Option<DecodedGamepadFrame> {
    if report_id == 0x3f {
        if payload.len() < 11 {
            return None;
        }
        let b0 = payload[0];
        let b1 = payload[1];
        let hat = payload[2] & 0x0f;

        let up = matches!(hat, 0 | 1 | 7);
        let right = matches!(hat, 1..=3);
        let down = matches!(hat, 3..=5);
        let left = matches!(hat, 5..=7);

        let flags: [bool; 18] = [
            (b0 & 0x01) != 0, // 0: B (South)
            (b0 & 0x02) != 0, // 1: A (East)
            (b0 & 0x04) != 0, // 2: Y (West)
            (b0 & 0x08) != 0, // 3: X (North)
            (b0 & 0x10) != 0, // 4: L
            (b0 & 0x20) != 0, // 5: R
            (b0 & 0x40) != 0, // 6: ZL
            (b0 & 0x80) != 0, // 7: ZR
            (b1 & 0x01) != 0, // 8: Minus
            (b1 & 0x02) != 0, // 9: Plus
            (b1 & 0x04) != 0, // 10: L3
            (b1 & 0x08) != 0, // 11: R3
            up,               // 12: D-pad Up
            down,             // 13: D-pad Down
            left,             // 14: D-pad Left
            right,            // 15: D-pad Right
            (b1 & 0x10) != 0, // 16: Home
            (b1 & 0x20) != 0, // 17: Capture
        ];

        let mut mask = 0u32;
        for (i, &on) in flags.iter().enumerate() {
            if on {
                mask |= 1u32 << i;
            }
        }

        let lx = norm_u16_stick(u16::from_le_bytes([payload[3], payload[4]]));
        let ly = norm_u16_stick(u16::from_le_bytes([payload[5], payload[6]]));
        let rx = norm_u16_stick(u16::from_le_bytes([payload[7], payload[8]]));
        let ry = norm_u16_stick(u16::from_le_bytes([payload[9], payload[10]]));

        return Some(DecodedGamepadFrame {
            buttons_mask: mask,
            axes: [lx, ly, rx, ry],
        });
    }

    if report_id == 0x30 || report_id == 0x21 {
        if payload.len() < 11 {
            return None;
        }
        let right_btns = payload[2];
        let shared_btns = payload[3];
        let left_btns = payload[4];

        let flags: [bool; 18] = [
            (right_btns & 0x04) != 0,  // 0: B (South)
            (right_btns & 0x08) != 0,  // 1: A (East)
            (right_btns & 0x01) != 0,  // 2: Y (West)
            (right_btns & 0x02) != 0,  // 3: X (North)
            (left_btns & 0x40) != 0,   // 4: L
            (right_btns & 0x40) != 0,  // 5: R
            (left_btns & 0x80) != 0,   // 6: ZL
            (right_btns & 0x80) != 0,  // 7: ZR
            (shared_btns & 0x01) != 0, // 8: Minus
            (shared_btns & 0x02) != 0, // 9: Plus
            (shared_btns & 0x08) != 0, // 10: L3
            (shared_btns & 0x04) != 0, // 11: R3
            (left_btns & 0x02) != 0,   // 12: D-pad Up
            (left_btns & 0x01) != 0,   // 13: D-pad Down
            (left_btns & 0x08) != 0,   // 14: D-pad Left
            (left_btns & 0x04) != 0,   // 15: D-pad Right
            (shared_btns & 0x10) != 0, // 16: Home
            (shared_btns & 0x20) != 0, // 17: Capture
        ];

        let mut mask = 0u32;
        for (i, &on) in flags.iter().enumerate() {
            if on {
                mask |= 1u32 << i;
            }
        }

        let l0 = u16::from(payload[5]);
        let l1 = u16::from(payload[6]);
        let l2 = u16::from(payload[7]);
        let raw_lx = l0 | ((l1 & 0x0f) << 8);
        let raw_ly = (l1 >> 4) | (l2 << 4);

        let r0 = u16::from(payload[8]);
        let r1 = u16::from(payload[9]);
        let r2 = u16::from(payload[10]);
        let raw_rx = r0 | ((r1 & 0x0f) << 8);
        let raw_ry = (r1 >> 4) | (r2 << 4);

        return Some(DecodedGamepadFrame {
            buttons_mask: mask,
            axes: [
                norm_u12_stick(raw_lx, false),
                norm_u12_stick(raw_ly, true),
                norm_u12_stick(raw_rx, false),
                norm_u12_stick(raw_ry, true),
            ],
        });
    }

    None
}

pub fn start(app: &AppHandle) {
    #[cfg(target_os = "macos")]
    macos::spawn_listener(app.clone());
    #[cfg(not(target_os = "macos"))]
    let _ = app;
}

#[cfg(target_os = "macos")]
mod macos {
    use std::collections::HashMap;
    use std::ffi::{c_char, c_void};
    use std::sync::{Mutex, OnceLock};
    use std::time::{Duration, Instant};

    use tauri::{AppHandle, Manager};

    use super::{decode_switch_payload, DecodedGamepadFrame};

    type CFIndex = isize;
    type CFAllocatorRef = *const c_void;
    type CFTypeRef = *const c_void;
    type CFStringRef = *const c_void;
    type CFNumberRef = *const c_void;
    type CFDictionaryRef = *const c_void;
    type CFArrayRef = *const c_void;
    type CFRunLoopRef = *const c_void;
    type IOHIDManagerRef = *mut c_void;
    type IOHIDDeviceRef = *mut c_void;
    type IOReturn = i32;
    type IOOptionBits = u32;
    type IOHIDReportType = u32;

    const K_CF_STRING_ENCODING_UTF8: u32 = 0x0800_0100;
    const K_CF_NUMBER_SINT32_TYPE: CFIndex = 3;
    const K_IO_HID_REPORT_TYPE_OUTPUT: IOHIDReportType = 1;
    const NINTENDO_VID: i32 = 0x057e;
    const REPORT_BUF_LEN: usize = 512;

    type IOHIDDeviceCallback =
        extern "C" fn(context: *mut c_void, result: IOReturn, sender: *mut c_void, device: IOHIDDeviceRef);
    type IOHIDReportCallback = extern "C" fn(
        context: *mut c_void,
        result: IOReturn,
        sender: *mut c_void,
        report_type: IOHIDReportType,
        report_id: u32,
        report: *mut u8,
        report_length: CFIndex,
    );

    #[link(name = "CoreFoundation", kind = "framework")]
    extern "C" {
        static kCFTypeDictionaryKeyCallBacks: c_void;
        static kCFTypeDictionaryValueCallBacks: c_void;
        static kCFTypeArrayCallBacks: c_void;
        static kCFRunLoopDefaultMode: CFStringRef;

        fn CFStringCreateWithCString(
            alloc: CFAllocatorRef,
            c_str: *const c_char,
            encoding: u32,
        ) -> CFStringRef;
        fn CFStringGetCString(
            the_string: CFStringRef,
            buffer: *mut c_char,
            buffer_size: CFIndex,
            encoding: u32,
        ) -> bool;
        fn CFNumberCreate(
            allocator: CFAllocatorRef,
            the_type: CFIndex,
            value_ptr: *const c_void,
        ) -> CFNumberRef;
        fn CFNumberGetValue(
            number: CFNumberRef,
            the_type: CFIndex,
            value_ptr: *mut c_void,
        ) -> bool;
        fn CFDictionaryCreate(
            allocator: CFAllocatorRef,
            keys: *const *const c_void,
            values: *const *const c_void,
            num_values: CFIndex,
            key_callbacks: *const c_void,
            value_callbacks: *const c_void,
        ) -> CFDictionaryRef;
        fn CFArrayCreate(
            allocator: CFAllocatorRef,
            values: *const *const c_void,
            num_values: CFIndex,
            callbacks: *const c_void,
        ) -> CFArrayRef;
        fn CFRelease(cf: CFTypeRef);
        fn CFRunLoopGetCurrent() -> CFRunLoopRef;
        fn CFRunLoopRun();
    }

    #[link(name = "IOKit", kind = "framework")]
    extern "C" {
        fn IOHIDManagerCreate(allocator: CFAllocatorRef, options: IOOptionBits) -> IOHIDManagerRef;
        fn IOHIDManagerSetDeviceMatchingMultiple(manager: IOHIDManagerRef, multiple: CFArrayRef);
        fn IOHIDManagerRegisterDeviceMatchingCallback(
            manager: IOHIDManagerRef,
            callback: IOHIDDeviceCallback,
            context: *mut c_void,
        );
        fn IOHIDManagerRegisterDeviceRemovalCallback(
            manager: IOHIDManagerRef,
            callback: IOHIDDeviceCallback,
            context: *mut c_void,
        );
        fn IOHIDManagerScheduleWithRunLoop(
            manager: IOHIDManagerRef,
            run_loop: CFRunLoopRef,
            run_loop_mode: CFStringRef,
        );
        fn IOHIDManagerOpen(manager: IOHIDManagerRef, options: IOOptionBits) -> IOReturn;
        fn IOHIDDeviceGetProperty(device: IOHIDDeviceRef, key: CFStringRef) -> CFTypeRef;
        fn IOHIDDeviceRegisterInputReportCallback(
            device: IOHIDDeviceRef,
            report: *mut u8,
            report_length: CFIndex,
            callback: IOHIDReportCallback,
            context: *mut c_void,
        );
        fn IOHIDDeviceSetReport(
            device: IOHIDDeviceRef,
            report_type: IOHIDReportType,
            report_id: CFIndex,
            report: *const u8,
            report_length: CFIndex,
        ) -> IOReturn;
    }

    struct DeviceSlot {
        vendor_id: i32,
        product_id: i32,
        name: String,
        /// Retained across the device's lifetime so IOKit's registered input-report pointer stays valid.
        _buffer: Box<[u8; REPORT_BUF_LEN]>,
        last_sent: Option<(u32, [i32; 4])>,
        last_emit_at: Instant,
    }

    static APP: OnceLock<AppHandle> = OnceLock::new();
    static DEVICES: OnceLock<Mutex<HashMap<usize, DeviceSlot>>> = OnceLock::new();

    fn devices_map() -> &'static Mutex<HashMap<usize, DeviceSlot>> {
        DEVICES.get_or_init(|| Mutex::new(HashMap::new()))
    }

    unsafe fn cf_str(s: &'static [u8]) -> CFStringRef {
        CFStringCreateWithCString(std::ptr::null(), s.as_ptr() as *const c_char, K_CF_STRING_ENCODING_UTF8)
    }

    unsafe fn read_int_prop(dev: IOHIDDeviceRef, key_bytes: &'static [u8]) -> i32 {
        let k = cf_str(key_bytes);
        if k.is_null() {
            return 0;
        }
        let val = IOHIDDeviceGetProperty(dev, k);
        let mut out: i32 = 0;
        if !val.is_null() {
            let _ = CFNumberGetValue(
                val,
                K_CF_NUMBER_SINT32_TYPE,
                (&mut out as *mut i32).cast::<c_void>(),
            );
        }
        CFRelease(k);
        out
    }

    unsafe fn read_str_prop(dev: IOHIDDeviceRef, key_bytes: &'static [u8]) -> String {
        let k = cf_str(key_bytes);
        if k.is_null() {
            return String::from("HID Controller");
        }
        let val = IOHIDDeviceGetProperty(dev, k);
        let mut buf = [0u8; 128];
        let ok = if !val.is_null() {
            CFStringGetCString(
                val,
                buf.as_mut_ptr() as *mut c_char,
                buf.len() as CFIndex,
                K_CF_STRING_ENCODING_UTF8,
            )
        } else {
            false
        };
        CFRelease(k);
        if ok {
            let nul = buf.iter().position(|&b| b == 0).unwrap_or(buf.len());
            String::from_utf8_lossy(&buf[..nul]).trim().to_string()
        } else {
            String::from("HID Controller")
        }
    }

    unsafe fn send_switch_handshake(dev: IOHIDDeviceRef) {
        let neutral_rumble: [u8; 8] = [0x00, 0x01, 0x40, 0x40, 0x00, 0x01, 0x40, 0x40];
        for (pkt, subcmd, arg) in [(0u8, 0x03u8, 0x30u8), (1u8, 0x30u8, 0x01u8)] {
            let mut report = [0u8; 12];
            report[0] = 0x01; // Report ID 0x01
            report[1] = pkt;
            report[2..10].copy_from_slice(&neutral_rumble);
            report[10] = subcmd;
            report[11] = arg;
            let _ = IOHIDDeviceSetReport(
                dev,
                K_IO_HID_REPORT_TYPE_OUTPUT,
                0x01,
                report.as_ptr(),
                report.len() as CFIndex,
            );
        }
    }

    fn emit_to_webview(
        key: usize,
        vendor_id: i32,
        product_id: i32,
        name: &str,
        frame: &DecodedGamepadFrame,
    ) {
        let Some(app) = APP.get() else {
            return;
        };
        let Some(webview) = app.get_webview_window("main") else {
            return;
        };
        let safe_name: String = name
            .chars()
            .filter(|c| c.is_alphanumeric() || matches!(c, ' ' | '-' | '_'))
            .take(48)
            .collect();
        let js = format!(
            "window.__lollyPushHidGamepad&&window.__lollyPushHidGamepad({{\"slot\":{},\"vendorId\":{},\"productId\":{},\"name\":\"{}\",\"buttonsMask\":{},\"axes\":[{:.3},{:.3},{:.3},{:.3}]}})",
            key & 0xffff,
            vendor_id & 0xffff,
            product_id & 0xffff,
            safe_name,
            frame.buttons_mask,
            frame.axes[0],
            frame.axes[1],
            frame.axes[2],
            frame.axes[3]
        );
        let _ = webview.eval(js);
    }

    extern "C" fn on_input_report(
        context: *mut c_void,
        _result: IOReturn,
        _sender: *mut c_void,
        _report_type: IOHIDReportType,
        report_id: u32,
        report: *mut u8,
        report_length: CFIndex,
    ) {
        if report.is_null() || report_length <= 0 {
            return;
        }
        let len = (report_length as usize).min(REPORT_BUF_LEN);
        let bytes = unsafe { std::slice::from_raw_parts(report, len) };
        let payload = if !bytes.is_empty() && u32::from(bytes[0]) == report_id {
            &bytes[1..]
        } else {
            bytes
        };

        let Some(decoded) = decode_switch_payload(report_id, payload) else {
            return;
        };

        let key = context as usize;
        let quant_axes = [
            (decoded.axes[0] * 50.0).round() as i32,
            (decoded.axes[1] * 50.0).round() as i32,
            (decoded.axes[2] * 50.0).round() as i32,
            (decoded.axes[3] * 50.0).round() as i32,
        ];
        let sig = (decoded.buttons_mask, quant_axes);

        let emit_meta = {
            let Ok(mut guard) = devices_map().lock() else {
                return;
            };
            let Some(slot) = guard.get_mut(&key) else {
                return;
            };
            let now = Instant::now();
            let buttons_changed = slot.last_sent.map(|s| s.0) != Some(decoded.buttons_mask);
            if slot.last_sent == Some(sig) {
                return;
            }
            if !buttons_changed && now.duration_since(slot.last_emit_at) < Duration::from_millis(14) {
                return;
            }
            slot.last_sent = Some(sig);
            slot.last_emit_at = now;
            (slot.vendor_id, slot.product_id, slot.name.clone())
        };

        emit_to_webview(key, emit_meta.0, emit_meta.1, &emit_meta.2, &decoded);
    }

    extern "C" fn on_device_matched(
        _context: *mut c_void,
        _result: IOReturn,
        _sender: *mut c_void,
        device: IOHIDDeviceRef,
    ) {
        if device.is_null() {
            return;
        }
        let key = device as usize;
        unsafe {
            let vendor_id = read_int_prop(device, b"VendorID\0");
            let product_id = read_int_prop(device, b"ProductID\0");
            let name = read_str_prop(device, b"Product\0");

            let mut buffer = Box::new([0u8; REPORT_BUF_LEN]);
            let buf_ptr = buffer.as_mut_ptr();

            if let Ok(mut guard) = devices_map().lock() {
                guard.insert(
                    key,
                    DeviceSlot {
                        vendor_id,
                        product_id,
                        name,
                        _buffer: buffer,
                        last_sent: None,
                        last_emit_at: Instant::now() - Duration::from_secs(1),
                    },
                );
            }

            IOHIDDeviceRegisterInputReportCallback(
                device,
                buf_ptr,
                REPORT_BUF_LEN as CFIndex,
                on_input_report,
                key as *mut c_void,
            );

            if vendor_id == NINTENDO_VID {
                send_switch_handshake(device);
            }
        }
    }

    extern "C" fn on_device_removed(
        _context: *mut c_void,
        _result: IOReturn,
        _sender: *mut c_void,
        device: IOHIDDeviceRef,
    ) {
        if device.is_null() {
            return;
        }
        let key = device as usize;
        if let Ok(mut guard) = devices_map().lock() {
            guard.remove(&key);
        }
        if let Some(app) = APP.get() {
            if let Some(webview) = app.get_webview_window("main") {
                let _ = webview.eval(format!(
                    "window.__lollyPushHidGamepad&&window.__lollyPushHidGamepad({{\"slot\":{},\"disconnected\":true}})",
                    key & 0xffff
                ));
            }
        }
    }

    unsafe fn make_usage_filter(usage_page: i32, usage: i32) -> CFDictionaryRef {
        let k_page = cf_str(b"PrimaryUsagePage\0");
        let k_usage = cf_str(b"PrimaryUsage\0");
        let v_page = CFNumberCreate(
            std::ptr::null(),
            K_CF_NUMBER_SINT32_TYPE,
            (&usage_page as *const i32).cast::<c_void>(),
        );
        let v_usage = CFNumberCreate(
            std::ptr::null(),
            K_CF_NUMBER_SINT32_TYPE,
            (&usage as *const i32).cast::<c_void>(),
        );
        let keys = [k_page, k_usage];
        let vals = [v_page, v_usage];
        let dict = CFDictionaryCreate(
            std::ptr::null(),
            keys.as_ptr(),
            vals.as_ptr(),
            2,
            &kCFTypeDictionaryKeyCallBacks as *const c_void,
            &kCFTypeDictionaryValueCallBacks as *const c_void,
        );
        CFRelease(k_page);
        CFRelease(k_usage);
        CFRelease(v_page);
        CFRelease(v_usage);
        dict
    }

    pub fn spawn_listener(app: AppHandle) {
        if APP.set(app).is_err() {
            return;
        }
        let _ = std::thread::Builder::new()
            .name(String::from("lolly-hid-gamepad"))
            .spawn(|| unsafe {
                let mgr = IOHIDManagerCreate(std::ptr::null(), 0);
                if mgr.is_null() {
                    return;
                }
                // Match Generic Desktop Gamepad (0x01:0x05) and Joystick (0x01:0x04) only.
                let d_gamepad = make_usage_filter(0x01, 0x05);
                let d_joystick = make_usage_filter(0x01, 0x04);
                let items = [d_gamepad, d_joystick];
                let arr = CFArrayCreate(
                    std::ptr::null(),
                    items.as_ptr(),
                    2,
                    &kCFTypeArrayCallBacks as *const c_void,
                );
                IOHIDManagerSetDeviceMatchingMultiple(mgr, arr);
                CFRelease(d_gamepad);
                CFRelease(d_joystick);
                CFRelease(arr);

                IOHIDManagerRegisterDeviceMatchingCallback(mgr, on_device_matched, std::ptr::null_mut());
                IOHIDManagerRegisterDeviceRemovalCallback(mgr, on_device_removed, std::ptr::null_mut());
                IOHIDManagerScheduleWithRunLoop(mgr, CFRunLoopGetCurrent(), kCFRunLoopDefaultMode);
                if IOHIDManagerOpen(mgr, 0) == 0 {
                    CFRunLoopRun();
                }
            });
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn decodes_switch_0x3f_and_0x30_hid_reports() {
        // 0x3F: South (B = 0x01), Plus (0x02), Hat = 2 (Right), Left stick X right (57768).
        let lx_right = 57768u16.to_le_bytes();
        let center = 32768u16.to_le_bytes();
        let p3f = [
            0x01, 0x02, 0x02, lx_right[0], lx_right[1], center[0], center[1], center[0], center[1],
            center[0], center[1],
        ];
        let f3f = decode_switch_payload(0x3f, &p3f).expect("0x3f frame");
        assert_ne!(f3f.buttons_mask & (1 << 0), 0, "South pressed");
        assert_ne!(f3f.buttons_mask & (1 << 9), 0, "Plus pressed");
        assert_ne!(f3f.buttons_mask & (1 << 15), 0, "D-pad Right pressed");
        assert!((f3f.axes[0] - 1.0).abs() < 0.01);
        assert_eq!(f3f.axes[1], 0.0);

        // 0x30: A (East = 0x08), Up (0x02), Left stick Y physical Up (3500 -> -1.0).
        let lx12: u16 = 2048;
        let ly12: u16 = 3500;
        let rx12: u16 = 2048;
        let ry12: u16 = 2048;
        let p30 = [
            0x10,
            0x80,
            0x08,
            0x00,
            0x02,
            (lx12 & 0xff) as u8,
            (((lx12 >> 8) & 0x0f) | ((ly12 & 0x0f) << 4)) as u8,
            ((ly12 >> 4) & 0xff) as u8,
            (rx12 & 0xff) as u8,
            (((rx12 >> 8) & 0x0f) | ((ry12 & 0x0f) << 4)) as u8,
            ((ry12 >> 4) & 0xff) as u8,
        ];
        let f30 = decode_switch_payload(0x30, &p30).expect("0x30 frame");
        assert_ne!(f30.buttons_mask & (1 << 1), 0, "East pressed");
        assert_ne!(f30.buttons_mask & (1 << 12), 0, "D-pad Up pressed");
        assert!(f30.axes[1] < -0.95, "vertical stick inverted to W3C Up (-Y)");
    }
}
