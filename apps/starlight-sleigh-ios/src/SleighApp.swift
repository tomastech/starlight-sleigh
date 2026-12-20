import SwiftUI
import WebKit

@main
struct SleighApp: App {
  @State private var failed = false
  @State private var practice = false
  @StateObject private var gameCenter = GameCenterService()

  init() {
    Keepsake.clearAbandonedExports()
  }

  var body: some Scene {
    WindowGroup {
      ZStack {
        Color(red: 10 / 255, green: 15 / 255, blue: 41 / 255).ignoresSafeArea()
        if failed {
          VStack(spacing: 20) {
            Text("Starlight Sleigh").font(.largeTitle.bold())
            Text("The game could not load.")
            Button("Try again") { failed = false }
              .buttonStyle(.borderedProminent)
              .tint(.red)
          }
          .foregroundStyle(.white)
        } else {
          SleighView(failed: $failed, practice: $practice, gameCenter: gameCenter)
            .id(practice)
            .ignoresSafeArea(.container)
        }
      }
      .statusBarHidden()
      .persistentSystemOverlays(.hidden)
    }
  }
}

private struct SleighView: UIViewRepresentable {
  @Binding var failed: Bool
  @Binding var practice: Bool
  let gameCenter: GameCenterService
  @Environment(\.scenePhase) private var phase

  func makeCoordinator() -> Coordinator {
    Coordinator(failed: $failed)
  }

  func makeUIView(context: Context) -> WKWebView {
    let config = WKWebViewConfiguration()
    config.allowsInlineMediaPlayback = true
    if practice { config.websiteDataStore = .nonPersistent() }
    #if DEBUG && PARITY && targetEnvironment(simulator)
      context.coordinator.parity.configure(config)
    #endif
    #if DEBUG && targetEnvironment(simulator)
      let arguments = ProcessInfo.processInfo.arguments
      if arguments.contains("-flight-test") {
        config.websiteDataStore = .nonPersistent()
        let day = arguments.contains("-card-test") ? 25 : 14
        var clock = """
          const GameDate = Date
          globalThis.Date = class extends GameDate {
              constructor(...args) {
                  super(...(args.length ? args : [2026, 11, \(day), 12]))
              }
          }
          """
        if arguments.contains("-seed-test") && !practice && !Coordinator.seeded {
          Coordinator.seeded = true
          clock += """

            localStorage.setItem('sleigh.season.2026',JSON.stringify({name:'Comet',best:246,rivals:[]}))
            localStorage.setItem('sleigh.mute','1')
            """
        }
        let stalled = arguments.contains("-launch-stall-test")
        if (stalled || arguments.contains("-launch-failure-test")) && !Coordinator.failedOnce {
          Coordinator.failedOnce = true
          clock +=
            stalled
            ? "\ndocument.fonts.load = () => new Promise(() => {})"
            : "\ndocument.fonts.load = () => Promise.reject(new Error('Fixture'))"
        }
        if arguments.contains("-pause-test") {
          clock += """

            window.addEventListener('DOMContentLoaded',()=>{
              const paint = window.requestAnimationFrame
              document.getElementById('start').addEventListener('click',()=>{
                const holdAt = performance.now() + 100
                window.requestAnimationFrame = draw => paint.call(window, ms => draw(Math.min(ms, holdAt)))
              }, {once: true})
              document.getElementById('pauseGame').addEventListener('click',()=>{
                window.requestAnimationFrame = paint
              }, {once: true})
            })
            """
        }
        if arguments.contains("-route-test") {
          clock += """

            window.addEventListener('DOMContentLoaded',()=>{
              document.getElementById('start').addEventListener('click',()=>{
                window.webkit.messageHandlers.sleigh.postMessage({kind:'route-test'})
              })
            })
            """
        }
        config.userContentController.addUserScript(
          WKUserScript(source: clock, injectionTime: .atDocumentStart, forMainFrameOnly: true))
      }
    #endif

    guard let page = context.coordinator.page else {
      Task { @MainActor in failed = true }
      return WKWebView()
    }
    let game = NativeGame(page: page, config: config, practice: practice, gameCenter: gameCenter) {
      next in
      practice = next
    }
    guard game.install(in: config) else {
      Task { @MainActor in failed = true }
      return WKWebView()
    }
    context.coordinator.game = game
    let view = WKWebView(frame: .zero, configuration: config)
    view.isOpaque = false
    view.backgroundColor = .clear
    view.scrollView.backgroundColor = .clear
    view.scrollView.contentInsetAdjustmentBehavior = .never
    view.scrollView.isScrollEnabled = false
    view.allowsLinkPreview = false
    view.navigationDelegate = context.coordinator
    context.coordinator.showLaunch(in: view)
    game.connect(view)
    view.loadFileURL(page, allowingReadAccessTo: page)
    return view
  }

  func updateUIView(_ view: WKWebView, context: Context) {
    context.coordinator.game?.changeActivity(phase == .active)
  }

  static func dismantleUIView(_ view: WKWebView, coordinator: Coordinator) {
    coordinator.cancelLaunch()
    coordinator.game?.disconnect()
    view.navigationDelegate = nil
    view.stopLoading()
  }

  @MainActor
  final class Coordinator: NSObject, WKNavigationDelegate {
    let page = Bundle.main.url(forResource: "Starlight Sleigh", withExtension: "html")
    let failed: Binding<Bool>
    private var cover: UIViewController?
    private var deadline: Task<Void, Never>?
    #if DEBUG && targetEnvironment(simulator)
      static var seeded = false
      static var failedOnce = false
    #endif
    var game: NativeGame?
    #if DEBUG && PARITY && targetEnvironment(simulator)
      let parity = Parity()
    #endif

    func showLaunch(in view: WKWebView) {
      cover = UIStoryboard(name: "LaunchScreen", bundle: .main).instantiateInitialViewController()
      guard let art = cover?.view else { return }
      art.accessibilityElementsHidden = true
      art.translatesAutoresizingMaskIntoConstraints = false
      view.addSubview(art)
      NSLayoutConstraint.activate([
        art.topAnchor.constraint(equalTo: view.topAnchor),
        art.bottomAnchor.constraint(equalTo: view.bottomAnchor),
        art.leadingAnchor.constraint(equalTo: view.leadingAnchor),
        art.trailingAnchor.constraint(equalTo: view.trailingAnchor),
      ])
      view.isUserInteractionEnabled = false
      view.accessibilityElementsHidden = true
      deadline = Task { [weak self] in
        var remaining = 30
        while remaining > 0 {
          do { try await Task.sleep(for: .seconds(1)) } catch { return }
          if UIApplication.shared.applicationState == .active { remaining -= 1 }
        }
        self?.failed.wrappedValue = true
      }
    }

    func cancelLaunch() {
      deadline?.cancel()
      cover?.view.removeFromSuperview()
      cover = nil
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
      webView.callAsyncJavaScript(
        """
        const loading = document.getElementById('loading')
        if (!loading) return false
        return new Promise(resolve => {
          const check = () => {
            if (!loading.hidden && loading.querySelector('[data-text="loading"]')) return
            observer.disconnect()
            if (!loading.hidden) return resolve(false)
            requestAnimationFrame(() => requestAnimationFrame(() => resolve(true)))
          }
          const observer = new MutationObserver(check)
          observer.observe(loading, { attributeFilter: ['hidden'], childList: true })
          check()
        })
        """, arguments: [:], in: nil, in: .defaultClient
      ) { [weak self, weak webView] result in
        guard let self, let webView, webView.navigationDelegate === self else { return }
        self.deadline?.cancel()
        guard case .success(let rendered) = result, rendered as? Bool == true else {
          self.failed.wrappedValue = true
          return
        }
        let art = self.cover?.view
        webView.isUserInteractionEnabled = true
        webView.accessibilityElementsHidden = false
        art?.isUserInteractionEnabled = false
        let duration = UIAccessibility.isReduceMotionEnabled ? 0.0 : 0.22
        UIView.animate(
          withDuration: duration,
          animations: {
            art?.alpha = 0
          }
        ) { [weak self, weak webView] _ in
          art?.removeFromSuperview()
          self?.cover = nil
          #if DEBUG && PARITY && targetEnvironment(simulator)
            if let self, let webView, webView.navigationDelegate === self {
              Task { await self.parity.run(webView) }
            }
          #endif
        }
      }
    }

    init(failed: Binding<Bool>) {
      self.failed = failed
    }

    func webView(
      _ webView: WKWebView, decidePolicyFor action: WKNavigationAction
    ) async -> WKNavigationActionPolicy {
      guard let page, action.targetFrame?.isMainFrame == true,
        action.request.url == page
      else { return .cancel }
      return .allow
    }

    func webView(
      _ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!,
      withError error: Error
    ) {
      if (error as NSError).code != NSURLErrorCancelled { failed.wrappedValue = true }
    }

    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
      failed.wrappedValue = true
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
      failed.wrappedValue = true
    }
  }
}
