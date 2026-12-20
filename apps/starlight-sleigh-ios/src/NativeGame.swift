import AVFAudio
import SwiftUI
import WebKit

@MainActor
final class NativeGame: NSObject, WKScriptMessageHandlerWithReply {
  private weak var view: WKWebView?
  private let page: URL
  private let audio: FlightAudio
  private let progress: ProgressStore?
  private let defaults: UserDefaults
  private let practice: Bool
  private let gameCenter: GameCenterService
  private var lastFlight = 0
  private var ticket: UUID?
  private var airborne = false
  private var pilot: Pilot {
    var local = Pilot.load(defaults)
    local.stops.formUnion(stamps)
    return local
  }
  private let switchMode: (Bool) -> Void
  private var stamps: Set<Int> {
    get {
      Set((defaults.array(forKey: "tour.stamps.v1") as? [Int] ?? []).filter((0..<20).contains))
    }
    set { defaults.set(newValue.sorted(), forKey: "tour.stamps.v1") }
  }
  private var sharing = false
  private var active = false

  init(
    page: URL, config: WKWebViewConfiguration, practice: Bool, gameCenter: GameCenterService,
    switchMode: @escaping (Bool) -> Void
  ) {
    self.page = page
    self.practice = practice
    self.gameCenter = gameCenter
    self.switchMode = switchMode
    var store: ProgressStore?
    var defaults = UserDefaults.standard
    var isolated = false
    #if DEBUG && targetEnvironment(simulator)
      let arguments = ProcessInfo.processInfo.arguments
      isolated = arguments.contains("-flight-test") || arguments.contains("-parity")
      if isolated {
        let fixture = ProcessInfo.processInfo.environment["SLEIGH_FIXTURE_ID"].flatMap(
          UUID.init(uuidString:))
        let suite = "SleighTests." + (fixture?.uuidString ?? "session")
        defaults = UserDefaults(suiteName: suite)!
        if fixture == nil { defaults.removePersistentDomain(forName: suite) }
        if let fixture {
          store = ProgressStore(
            directory: URL.cachesDirectory.appending(path: fixture.uuidString))
        }
      }
    #endif
    if !isolated { store = ProgressStore() }
    progress = store
    self.defaults = defaults
    audio = FlightAudio(defaults: defaults)
    super.init()
    config.userContentController.addScriptMessageHandler(self, contentWorld: .page, name: "sleigh")
  }

  func install(in config: WKWebViewConfiguration) -> Bool {
    let profile = pilot
    var options: [String: Any] = [
      "haptics": audio.haptics, "practice": practice, "stamps": stamps.sorted(),
      "pilot": ["attempts": profile.flights, "treasures": profile.treasures.sorted()]
        as [String: Any],
      "lowPower": ProcessInfo.processInfo.isLowPowerModeEnabled,
    ]
    #if GAME_CENTER
      options["gameCenter"] = true
    #endif
    if let progress { options["progress"] = progress.snapshot.filter { permitted($0.key) } }
    guard let url = Bundle.main.url(forResource: "native", withExtension: "js"),
      let tourURL = Bundle.main.url(forResource: "tour", withExtension: "js"),
      let script = try? String(contentsOf: url, encoding: .utf8),
      let tour = try? String(contentsOf: tourURL, encoding: .utf8),
      let bytes = try? JSONSerialization.data(withJSONObject: options)
    else { return false }
    let source =
      """
      (() => {
        \(script)
        \(tour)
        const options = \(String(decoding: bytes, as: UTF8.self))
        installSleigh(options)
        installTour(options)
        delete window.installSleigh
        delete window.installTour
      })()
      """
    config.userContentController.addUserScript(
      WKUserScript(source: source, injectionTime: .atDocumentStart, forMainFrameOnly: true))
    return true
  }

  func connect(_ webView: WKWebView) {
    view = webView
    audio.start { [weak self] in self?.pause() }
  }

  func disconnect() {
    audio.stop()
    view?.configuration.userContentController.removeScriptMessageHandler(
      forName: "sleigh", contentWorld: .page)
    view = nil
  }

  func changeActivity(_ next: Bool) {
    guard next != active else { return }
    active = next
    if !next { pause() }
    view?.setAllMediaPlaybackSuspended(!next, completionHandler: nil)
  }

  private func pause() {
    view?.evaluateJavaScript("window.dispatchEvent(new Event('blur'))", completionHandler: nil)
  }

  private func permitted(_ key: String) -> Bool {
    !practice || key == "sleigh.language" || key == "sleigh.mute"
  }

  private func finish(_ body: [String: Any]) -> [String: Int]? {
    guard airborne, body["flight"] as? Int == lastFlight,
      let report = FlightReport.decode(body["result"])
    else { return nil }
    airborne = false
    var local = pilot
    guard report.finds.isEmpty || local.flights >= 10 else { return nil }
    let xp = local.xp
    let level = local.level
    let earned = local.awards.filter(\.earned).count
    local.record(report)
    local.save(defaults)
    if !practice, gameCenter.accepts(ticket), let player = gameCenter.account {
      var shared = Pilot.load(defaults, account: player)
      shared.record(report)
      shared.save(defaults, account: player)
      gameCenter.finishFlight(ticket, score: report.score, pilot: shared)
    }
    ticket = nil
    return [
      "xp": local.xp - xp, "badges": local.awards.filter(\.earned).count - earned,
      "levelUp": local.level > level ? local.level : 0,
    ]
  }

  private func showInformation(_ body: [String: Any], in view: WKWebView) -> Bool {
    guard let presenter = view.window?.rootViewController, presenter.presentedViewController == nil,
      let licenses = body["licenses"] as? String, (1...100_000).contains(licenses.utf8.count),
      let close = body["close"] as? String, (1...80).contains(close.count),
      let information = FlightInformation(licenses: licenses, close: close)
    else { return false }
    let sheet = information.onDisappear { [weak view] in
      view?.evaluateJavaScript(
        "document.querySelector('dialog[open] > section:not([hidden]) .flightInfo')?.focus()",
        completionHandler: nil)
    }
    let controller = UIHostingController(rootView: sheet)
    controller.modalPresentationStyle = .formSheet
    presenter.present(controller, animated: !UIAccessibility.isReduceMotionEnabled)
    return true
  }

  private func showPassport(_ body: [String: Any], in view: WKWebView) -> Bool {
    guard let presenter = view.window?.rootViewController, presenter.presentedViewController == nil,
      let cities = body["cities"] as? [String], cities.count == 20,
      let title = body["title"] as? String, let hint = body["hint"] as? String,
      let collected = body["collected"] as? String, let missing = body["missing"] as? String,
      let close = body["close"] as? String,
      let firstStamp = body["firstStamp"] as? String, let worldTour = body["worldTour"] as? String,
      (cities + [title, hint, collected, missing, close, firstStamp, worldTour]).allSatisfy({
        !$0.isEmpty && $0.count <= 160
      })
    else { return false }
    let rtl = body["language"] as? String == "ar"
    let sheet = Passport(
      cities: cities, stamps: stamps, title: title, hint: hint, collected: collected,
      missing: missing, close: close, firstStamp: firstStamp, worldTour: worldTour,
      pilot: pilot, gameCenter: gameCenter
    )
    .environment(\.layoutDirection, rtl ? .rightToLeft : .leftToRight)
    .onDisappear { [weak view] in
      view?.evaluateJavaScript(
        "document.getElementById('passport')?.focus({preventScroll:true})", completionHandler: nil)
    }
    let controller = UIHostingController(rootView: sheet)
    controller.modalPresentationStyle = .formSheet
    presenter.present(controller, animated: !UIAccessibility.isReduceMotionEnabled)
    return true
  }

  func userContentController(
    _ controller: WKUserContentController, didReceive message: WKScriptMessage,
    replyHandler: @escaping (Any?, String?) -> Void
  ) {
    guard let view, view === message.webView, message.frameInfo.isMainFrame,
      message.frameInfo.request.url == page,
      let body = message.body as? [String: Any], let kind = body["kind"] as? String
    else { return replyHandler(false, nil) }
    switch kind {
    case "takeoff":
      guard let id = body["flight"] as? Int, id > lastFlight else {
        return replyHandler(false, nil)
      }
      lastFlight = id
      airborne = true
      ticket = active ? gameCenter.beginFlight(practice: practice) : nil
      if gameCenter.accepts(ticket), let account = gameCenter.account {
        replyHandler(Pilot.load(defaults, account: account).treasures.sorted(), nil)
      } else {
        replyHandler(pilot.treasures.sorted(), nil)
      }
    case "landing":
      replyHandler(finish(body), nil)
    #if GAME_CENTER
      case "gameCenter":
        guard active, let presenter = view.window?.rootViewController,
          presenter.presentedViewController == nil
        else { return replyHandler(false, nil) }
        let sheet = GameCenterSheet(service: gameCenter)
        let host = UIHostingController(rootView: sheet)
        host.modalPresentationStyle = .formSheet
        presenter.present(host, animated: !UIAccessibility.isReduceMotionEnabled)
        replyHandler(true, nil)
    #endif
    case "save":
      guard let key = body["key"] as? String, permitted(key), let value = body["value"] as? String
      else {
        return replyHandler(false, nil)
      }
      replyHandler(progress?.save(key: key, value: value) == true, nil)
    case "visit":
      guard let index = body["index"] as? Int, (0..<20).contains(index) else {
        return replyHandler(false, nil)
      }
      if !stamps.contains(index) { stamps.insert(index) }
      replyHandler(true, nil)
    case "information":
      replyHandler(active && showInformation(body, in: view), nil)
    case "passport":
      replyHandler(active && showPassport(body, in: view), nil)
    case "practice" where !practice && active, "return" where practice:
      replyHandler(true, nil)
      switchMode(!practice)
    case "haptics":
      if let enabled = body["enabled"] as? Bool {
        audio.haptics = enabled
        if enabled { audio.feedback("pickup") }
      }
      replyHandler(audio.haptics, nil)
    case "cue":
      if active, let cue = body["value"] as? String { audio.feedback(cue) }
      replyHandler(true, nil)
    case "card" where !practice:
      guard !sharing, active, let image = body["image"] as? String,
        image.utf8.count <= 11_184_812, var png = Data(base64Encoded: image),
        let summary = body["summary"] as? String, !summary.isEmpty, summary.utf8.count <= 512,
        let language = body["language"] as? String, !language.isEmpty, language.utf8.count <= 5,
        let save = body["save"] as? String, let share = body["share"] as? String,
        let close = body["close"] as? String, let failure = body["failure"] as? String,
        [save, share, close, failure].allSatisfy({ !$0.isEmpty && $0.count <= 120 })
      else { return replyHandler(false, nil) }
      #if DEBUG && targetEnvironment(simulator)
        if ProcessInfo.processInfo.arguments.contains("-invalid-card") { png = Data() }
      #endif
      sharing = true
      Keepsake().present(
        png: png, from: view, summary: summary, language: language, save: save, share: share,
        close: close, failure: failure
      ) { [weak self] success in
        self?.sharing = false
        replyHandler(success, nil)
      }
    #if DEBUG && targetEnvironment(simulator)
      case "route-test" where ProcessInfo.processInfo.arguments.contains("-route-test"):
        for _ in 0..<2 {
          NotificationCenter.default.post(
            name: AVAudioSession.routeChangeNotification, object: AVAudioSession.sharedInstance(),
            userInfo: [
              AVAudioSessionRouteChangeReasonKey: AVAudioSession.RouteChangeReason
                .oldDeviceUnavailable.rawValue
            ])
        }
        replyHandler(true, nil)
    #endif
    default: replyHandler(false, nil)
    }
  }
}
