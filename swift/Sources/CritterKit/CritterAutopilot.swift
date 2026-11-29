import UIKit
import Network

/// Watches the app and lets Critter react by itself:
/// typing in a field, password fields, the keyboard, coming back to the app, screenshots,
/// losing and regaining the connection, and error alerts the app shows.
@MainActor
final class CritterAutopilot: NSObject {
    static let shared = CritterAutopilot()

    private var running = false
    /// What the app's code asked for, and what the My mascot page saved (nil until loaded, or never set).
    var options: CritterAutopilotOptions = .all
    var remote: CritterAutopilotOptions?
    /// Code that narrows the list wins; with everything on, the page's switches decide.
    private func on(_ o: CritterAutopilotOptions) -> Bool {
        let effective = (options == .all ? (remote ?? .all) : options)
        return effective.contains(o)
    }
    private var backgroundedAt: Date?
    private var monitor: NWPathMonitor?
    private var offline: Bool?
    private var offlineTask: Task<Void, Never>?

    func start() {
        guard !running else { return }
        running = true
        let nc = NotificationCenter.default
        nc.addObserver(self, selector: #selector(fieldBegan(_:)), name: UITextField.textDidBeginEditingNotification, object: nil)
        nc.addObserver(self, selector: #selector(fieldEnded(_:)), name: UITextField.textDidEndEditingNotification, object: nil)
        nc.addObserver(self, selector: #selector(textViewBegan(_:)), name: UITextView.textDidBeginEditingNotification, object: nil)
        nc.addObserver(self, selector: #selector(keyboardChanged(_:)), name: UIResponder.keyboardWillChangeFrameNotification, object: nil)
        nc.addObserver(self, selector: #selector(keyboardHiding(_:)), name: UIResponder.keyboardWillHideNotification, object: nil)
        nc.addObserver(self, selector: #selector(wentToBackground), name: UIApplication.didEnterBackgroundNotification, object: nil)
        nc.addObserver(self, selector: #selector(cameBack), name: UIApplication.willEnterForegroundNotification, object: nil)
        nc.addObserver(self, selector: #selector(tookScreenshot), name: UIApplication.userDidTakeScreenshotNotification, object: nil)
        nc.addObserver(self, selector: #selector(textChanged(_:)), name: UITextField.textDidChangeNotification, object: nil)
        nc.addObserver(self, selector: #selector(textChanged(_:)), name: UITextView.textDidChangeNotification, object: nil)
        let m = NWPathMonitor()
        m.pathUpdateHandler = { [weak self] path in
            let down = path.status != .satisfied
            Task { @MainActor in self?.connectionChanged(offline: down) }
        }
        m.start(queue: DispatchQueue(label: "critterkit.network"))
        monitor = m
        CritterAlertWatch.install()
    }

    func stop() {
        guard running else { return }
        running = false
        NotificationCenter.default.removeObserver(self)
        monitor?.cancel()
        monitor = nil
        offline = nil
        offlineTask?.cancel()
    }

    // MARK: Fields

    @objc private func fieldBegan(_ note: Notification) {
        guard on(.typing), let field = note.object as? UITextField else { return }
        Critter.coverEyes(field.isSecureTextEntry)
        let r = field.convert(field.bounds, to: nil)
        Critter.look(at: CGPoint(x: r.midX, y: r.midY))
    }

    @objc private func fieldEnded(_ note: Notification) {
        Critter.coverEyes(false)
    }

    @objc private func textViewBegan(_ note: Notification) {
        guard on(.typing), let view = note.object as? UITextView else { return }
        Critter.coverEyes(false)
        let r = view.convert(view.bounds, to: nil)
        Critter.look(at: CGPoint(x: r.midX, y: r.midY))
    }

    // Eyes follow the caret while typing, with a tiny bounce per keystroke
    @objc private func textChanged(_ note: Notification) {
        guard on(.typing) else { return }
        var caret: CGRect?
        if let field = note.object as? UITextField, let end = field.selectedTextRange?.end {
            caret = field.convert(field.caretRect(for: end), to: nil)
        } else if let view = note.object as? UITextView, let end = view.selectedTextRange?.end {
            caret = view.convert(view.caretRect(for: end), to: nil)
        }
        guard let r = caret, r.origin.x.isFinite, r.origin.y.isFinite else { return }
        Critter.call("typing", Double(r.midX), Double(r.midY))
    }

    // MARK: Keyboard: Critter sits on top of it so it stays in view

    @objc private func keyboardChanged(_ note: Notification) {
        guard on(.typing), let frame = (note.userInfo?[UIResponder.keyboardFrameEndUserInfoKey] as? NSValue)?.cgRectValue else { return }
        let screenHeight = UIScreen.main.bounds.height
        if frame.minY >= screenHeight - 1 || frame.height < 60 {
            Critter.call("keyboard", NSNull())
        } else {
            Critter.call("keyboard", Double(frame.minY))
        }
    }

    @objc private func keyboardHiding(_ note: Notification) {
        Critter.call("keyboard", NSNull())
    }

    // MARK: Coming back

    @objc private func wentToBackground() {
        backgroundedAt = Date()
    }

    @objc private func cameBack() {
        guard on(.welcome), let then = backgroundedAt, Date().timeIntervalSince(then) > 20 else { return }
        backgroundedAt = nil
        Task { @MainActor in
            try? await Task.sleep(nanoseconds: 700_000_000)
            Critter.react(.wave)
            Critter.say("Welcome back!")
        }
    }

    // MARK: Connection

    /// The first reading is just the starting point. Going offline waits 2 seconds, so a quick Wi-Fi to cellular handoff stays quiet.
    private func connectionChanged(offline down: Bool) {
        guard running else { return }
        guard let was = offline else { offline = down; return }
        guard was != down else { return }
        offline = down
        offlineTask?.cancel()
        if down {
            offlineTask = Task { @MainActor [weak self] in
                try? await Task.sleep(nanoseconds: 2_000_000_000)
                guard !Task.isCancelled, let self, self.running, self.offline == true, self.on(.connection) else { return }
                Critter.react(.error, for: 3.2)
                Critter.say("We're offline. I'll wait right here.", for: 2.8)
            }
        } else if was, on(.connection) {
            Critter.react(.success, for: 1.8)
            Critter.say("We're back online!", for: 1.6)
        }
    }

    // MARK: Error alerts

    /// An alert the app is about to show. Only ones that read like a problem get a reaction; confirmations ("Delete this?") don't.
    func presenting(_ controller: UIViewController) {
        guard running, on(.problems), let alert = controller as? UIAlertController, alert.preferredStyle == .alert else { return }
        let text = [alert.title, alert.message].compactMap { $0 }.joined(separator: " ").lowercased()
            .replacingOccurrences(of: "\u{2019}", with: "'")
        let problem = ["error", "failed", "failure", "couldn't", "could not", "can't", "cannot", "unable", "invalid",
                       "incorrect", "wrong", "try again", "not found", "denied", "expired", "problem", "oops",
                       "no internet", "offline", "timed out", "not allowed", "isn't available", "unavailable"]
        guard problem.contains(where: { text.contains($0) }) else { return }
        Critter.react(.error, for: 3)
    }

    @objc private func tookScreenshot() {
        guard on(.extras) else { return }
        Critter.react(.love)
        Critter.say("Ooh, did I make it in?")
    }
}

// Sees alerts as the app presents them (UIKit alerts, and SwiftUI .alert, which presents one underneath).
// Installed once; it only passes the alert along and then presents it exactly as before.
extension UIViewController {
    @objc dynamic func critter_present(_ controller: UIViewController, animated: Bool, completion: (() -> Void)?) {
        CritterAutopilot.shared.presenting(controller)
        critter_present(controller, animated: animated, completion: completion)
    }
}

@MainActor
enum CritterAlertWatch {
    private static var installed = false
    static func install() {
        guard !installed else { return }
        installed = true
        let cls: AnyClass = UIViewController.self
        guard let original = class_getInstanceMethod(cls, #selector(UIViewController.present(_:animated:completion:))),
              let hook = class_getInstanceMethod(cls, #selector(UIViewController.critter_present(_:animated:completion:))) else { return }
        method_exchangeImplementations(original, hook)
    }
}
