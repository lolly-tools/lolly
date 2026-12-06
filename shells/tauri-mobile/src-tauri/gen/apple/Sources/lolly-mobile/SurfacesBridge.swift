// SPDX-License-Identifier: MPL-2.0
import Foundation
#if canImport(WidgetKit)
import WidgetKit
#endif

private let lollyAppGroupIdentifier = "group.tools.lolly.mobile"

@_cdecl("lolly_ios_surfaces_dir")
public func lollyIosSurfacesDir(_ buf: UnsafeMutablePointer<UInt8>?, _ cap: Int) -> Int {
    guard let buf = buf, cap > 0 else { return 0 }
    guard let container = FileManager.default.containerURL(
        forSecurityApplicationGroupIdentifier: lollyAppGroupIdentifier
    ) else {
        return 0
    }
    let surfacesURL = container
        .appendingPathComponent("Library", isDirectory: true)
        .appendingPathComponent("Application Support", isDirectory: true)
        .appendingPathComponent("surfaces", isDirectory: true)
    do {
        try FileManager.default.createDirectory(
            at: surfacesURL,
            withIntermediateDirectories: true,
            attributes: nil
        )
    } catch {
        return 0
    }
    let utf8 = Array(surfacesURL.path.utf8)
    guard !utf8.isEmpty, utf8.count <= cap else { return 0 }
    utf8.withUnsafeBufferPointer { src in
        if let base = src.baseAddress {
            buf.initialize(from: base, count: utf8.count)
        }
    }
    return utf8.count
}

@_cdecl("lolly_ios_surfaces_reload")
public func lollyIosSurfacesReload() {
    #if canImport(WidgetKit)
    WidgetCenter.shared.reloadAllTimelines()
    if #available(iOS 18.0, *) {
        ControlCenter.shared.reloadAllControls()
    }
    #endif
}
