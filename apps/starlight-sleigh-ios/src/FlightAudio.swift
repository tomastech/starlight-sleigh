import AVFAudio
import UIKit

@MainActor
final class FlightAudio {
  private static let preference = "sleigh.haptics"
  private let defaults: UserDefaults
  private let session = AVAudioSession.sharedInstance()
  private var interrupt: (() -> Void)?
  private var observers: [Observation] = []
  private lazy var lift = UIImpactFeedbackGenerator(style: .soft)
  private lazy var pickup = UISelectionFeedbackGenerator()
  private lazy var impact = UIImpactFeedbackGenerator(style: .rigid)
  private lazy var reward = UINotificationFeedbackGenerator()
  private var nextLift = ContinuousClock.now

  var haptics: Bool {
    didSet {
      guard haptics != oldValue else { return }
      defaults.set(haptics, forKey: Self.preference)
      if haptics && interrupt != nil { lift.prepare() }
    }
  }

  init(defaults: UserDefaults = .standard) {
    self.defaults = defaults
    haptics = defaults.bool(forKey: Self.preference)
  }

  private final class Observation {
    let observer: NSObjectProtocol

    init(_ observer: NSObjectProtocol) {
      self.observer = observer
    }

    deinit { NotificationCenter.default.removeObserver(observer) }
  }

  func start(interrupt: @escaping () -> Void) {
    self.interrupt = interrupt
    guard observers.isEmpty else { return }
    if haptics { lift.prepare() }
    observeInterruptions()
    observe(AVAudioSession.mediaServicesWereLostNotification)
    observe(AVAudioSession.mediaServicesWereResetNotification)
    observe(AVAudioSession.routeChangeNotification) { notification in
      guard let raw = notification.userInfo?[AVAudioSessionRouteChangeReasonKey] as? UInt else {
        return false
      }
      switch AVAudioSession.RouteChangeReason(rawValue: raw) {
      case .oldDeviceUnavailable, .noSuitableRouteForCategory:
        return true
      case .newDeviceAvailable, .routeConfigurationChange, .override:
        guard let session = notification.object as? AVAudioSession,
          let previous = notification.userInfo?[AVAudioSessionRouteChangePreviousRouteKey]
            as? AVAudioSessionRouteDescription
        else { return false }
        let prior = previous.outputs.map(\.uid)
        return session.currentRoute.outputs.contains { !prior.contains($0.uid) }
      default:
        return false
      }
    }
    do {
      try configureSession()
    } catch {
      interrupt()
    }
  }

  func stop() {
    interrupt = nil
    observers.removeAll()
  }

  private func configureSession() throws {
    if session.category != .ambient { try session.setCategory(.ambient) }
  }

  private func observeInterruptions() {
    #if compiler(>=6.4)
      if #available(iOS 27, *) {
        observe(AVAudioSession.didBecomeInactiveNotification) { notification in
          let context =
            notification.userInfo?[AVAudioSession.deactivationContextKey]
            as? AVAudioSession.DeactivationContext
          return context?.source == .system
        }
        return
      }
    #endif
    observe(AVAudioSession.interruptionNotification) { notification in
      let raw = notification.userInfo?[AVAudioSessionInterruptionTypeKey] as? UInt
      return raw == AVAudioSession.InterruptionType.began.rawValue
    }
  }

  private func observe(
    _ name: Notification.Name,
    shouldPause: @escaping @Sendable (Notification) -> Bool = { _ in true }
  ) {
    let observer = NotificationCenter.default.addObserver(
      forName: name, object: session, queue: .main
    ) { [weak self] notification in
      guard shouldPause(notification) else { return }
      MainActor.assumeIsolated {
        guard let self, let interrupt = self.interrupt else { return }
        if name == AVAudioSession.mediaServicesWereResetNotification {
          try? self.configureSession()
        }
        interrupt()
      }
    }
    observers.append(Observation(observer))
  }

  func feedback(_ cue: String) {
    guard haptics, interrupt != nil, UIApplication.shared.applicationState == .active else {
      return
    }
    let now = ContinuousClock.now
    switch cue {
    case "flap":
      guard now >= nextLift else { return }
      lift.impactOccurred(intensity: 0.32)
    case "pickup":
      pickup.selectionChanged()
    case "surge", "candy":
      lift.impactOccurred(intensity: 0.85)
    case "coal", "crash":
      impact.impactOccurred(intensity: cue == "coal" ? 0.46 : 0.8)
    case "gift", "treasure":
      reward.notificationOccurred(.success)
    default:
      return
    }
    nextLift = now.advanced(by: .milliseconds(180))
    if cue != "gift" && cue != "crash" { lift.prepare() }
  }
}
