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
        PageView(frame: frame, configuration: configuration)
    }
}

private final class PageView: WKWebView {
    /// No bar with arrows and "Done" over the keyboard, it takes the place of messages
    override var inputAccessoryView: UIView? { nil }
}
