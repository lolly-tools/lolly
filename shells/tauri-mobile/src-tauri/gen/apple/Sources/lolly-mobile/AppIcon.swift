// SPDX-License-Identifier: MPL-2.0
import UIKit

// The caller owns the context until the one completion. A read never prompts.
@_cdecl("lolly_app_icon")
public func lollyAppIcon(_ choice: Int32, _ context: UInt,
                         _ done: @escaping @convention(c) (UInt, Int32) -> Void) {
    DispatchQueue.main.async {
        let app = UIApplication.shared
        guard app.supportsAlternateIcons else { done(context, -1); return }
        let icons: [String?] = [nil, "AppIconSpring", "AppIconBeach"]
        let current = Int32(icons.firstIndex(of: app.alternateIconName) ?? 0)
        guard choice != -1 && choice != current else { done(context, current); return }
        guard icons.indices.contains(Int(choice)) else { done(context, -1); return }
        app.setAlternateIconName(icons[Int(choice)]) { error in
            done(context, error == nil ? choice : -1)
        }
    }
}
