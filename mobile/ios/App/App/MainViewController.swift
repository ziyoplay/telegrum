import UIKit
import WebKit
import Capacitor

/// Keeps the page between the status bar and the keyboard. The status bar takes the color of the screen under it,
/// which the page gives in `<meta name="theme-color">`. The strip of the home indicator is left to the page.
final class MainViewController: UIViewController {
    private let page = PageViewController()
    private var themeColorObservation: NSKeyValueObservation?
    private var isDark = false

    override var preferredStatusBarStyle: UIStatusBarStyle { isDark ? .lightContent : .darkContent }
    override var childForStatusBarHidden: UIViewController? { page }
    override var childForHomeIndicatorAutoHidden: UIViewController? { page }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .systemBackground
        isDark = traitCollection.userInterfaceStyle == .dark

        addChild(page)
        let pageView = page.view!
        pageView.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(pageView)
        view.keyboardLayoutGuide.usesBottomSafeArea = false
        NSLayoutConstraint.activate([
            pageView.topAnchor.constraint(equalTo: view.safeAreaLayoutGuide.topAnchor),
            pageView.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            pageView.trailingAnchor.constraint(equalTo: view.trailingAnchor),
            pageView.bottomAnchor.constraint(equalTo: view.keyboardLayoutGuide.topAnchor)
        ])
        page.didMove(toParent: self)

        guard let webView = page.webView else { return }
        // The document fits the screen exactly, only the lists inside it scroll
        webView.scrollView.bounces = false
        themeColorObservation = webView.observe(\.themeColor, options: [.initial, .new]) { [weak self] webView, _ in
            guard let color = webView.themeColor else { return }
            self?.setBarColor(color)
        }
    }

    private func setBarColor(_ color: UIColor) {
        var red: CGFloat = 0, green: CGFloat = 0, blue: CGFloat = 0
        color.getRed(&red, green: &green, blue: &blue, alpha: nil)
        isDark = red * 0.299 + green * 0.587 + blue * 0.114 < 0.5
        UIView.animate(withDuration: 0.2) {
            self.view.backgroundColor = color
            self.setNeedsStatusBarAppearanceUpdate()
        }
    }
}

private final class PageViewController: CAPBridgeViewController {
    override func webView(with frame: CGRect, configuration: WKWebViewConfiguration) -> WKWebView {
        configuration.preferences.allowFullFrameRate()
        return PageView(frame: frame, configuration: configuration)
    }
}

private final class PageView: WKWebView {
    /// No bar with arrows and "Done" over the keyboard, it takes the place of messages
    override var inputAccessoryView: UIView? { nil }
}

private extension WKPreferences {
    /// WebKit keeps pages near 60 frames a second on 120 Hz screens and has no public switch for it:
    /// https://bugs.webkit.org/show_bug.cgi?id=294338. Where the private one is missing, nothing changes
    func allowFullFrameRate() {
        let list = NSSelectorFromString("_features")
        let set = NSSelectorFromString("_setEnabled:forFeature:")
        guard WKPreferences.responds(to: list), responds(to: set),
              let features = WKPreferences.perform(list)?.takeUnretainedValue() as? [NSObject],
              let feature = features.first(where: {
                  $0.value(forKey: "key") as? String == "PreferPageRenderingUpdatesNear60FPSEnabled"
              }),
              let implementation = self.method(for: set) else { return }

        typealias Setter = @convention(c) (NSObject, Selector, Bool, NSObject) -> Void
        unsafeBitCast(implementation, to: Setter.self)(self, set, false, feature)
    }
}
