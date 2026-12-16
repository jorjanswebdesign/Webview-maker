import Foundation

enum AppConfig {
    /// Change this to the name users should see beneath the app icon.
    static let appName = "My Web App"

    /// Replace this with your website's HTTPS address.
    static let startURL = URL(string: "https://example.com")!

    /// These hosts are allowed to navigate inside the app.
    /// The configured startURL host is always allowed automatically.
    static let allowedHostSuffixes: [String] = []
}
