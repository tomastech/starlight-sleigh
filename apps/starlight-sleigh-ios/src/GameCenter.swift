import SwiftUI

#if GAME_CENTER
  import GameKit
#endif

@MainActor
final class GameCenterService: NSObject, ObservableObject {
  @Published private(set) var completed: Set<String> = []

  #if GAME_CENTER
    fileprivate enum State { case guest, connecting, signedIn, sharing }

    @Published fileprivate private(set) var state = State.guest
    @Published fileprivate private(set) var notice: LocalizedStringKey?
    @Published fileprivate private(set) var findingChallenges = false
    private var authentication = UUID()
    private var session = UUID()
    private var sharingYear: Int?
    private var playerID: String?
    private var flight: GameCenterFlight?
    private var achievements = GameCenterAchievements()

    private var year: Int { Calendar(identifier: .gregorian).component(.year, from: Date()) }

    private var current: Bool {
      guard let playerID, !playerID.isEmpty else { return false }
      let player = GKLocalPlayer.local
      return player.isAuthenticated && player.scopedIDsArePersistent()
        && player.gamePlayerID == playerID
        && !player.isUnderage && !player.isMultiplayerGamingRestricted
    }

    var account: String? { state == .sharing && sharingYear == year && current ? playerID : nil }
    fileprivate var name: String { current ? GKLocalPlayer.local.displayName : "" }

    func beginFlight(practice: Bool) -> UUID? {
      revalidate()
      flight = GameCenterFlight(
        account: account, year: GameCenterFlight.startingYear(at: Date()), practice: practice)
      return flight?.ticket
    }

    func accepts(_ ticket: UUID?) -> Bool {
      revalidate()
      return flight?.accepts(ticket, account: account, year: year) == true
    }

    func finishFlight(_ ticket: UUID?, score: Int, pilot: Pilot) {
      guard accepts(ticket), let season = flight?.year else { return }
      flight = nil
      let player = GKLocalPlayer.local
      if let ranked = GameCenterFlight.ranked(score) {
        GKLeaderboard.submitScore(
          ranked, context: 0, player: player,
          leaderboardIDs: [GameCenterFlight.leaderboard(for: season)],
          completionHandler: result())
      }
      let updates = achievements.prepare(pilot)
      guard !updates.isEmpty else { return }
      let reports = updates.map { id, percent in
        let report = GKAchievement(identifier: id, player: player)
        report.percentComplete = percent
        report.showsCompletionBanner = percent == 100
        return report
      }
      GKAchievement.report(reports, withCompletionHandler: result(updates))
    }

    private func result(_ updates: [String: Double] = [:]) -> @Sendable (Error?) -> Void {
      { [weak self, session] error in
        Task { @MainActor in
          guard let self, self.session == session, self.account != nil else { return }
          if !updates.isEmpty {
            self.achievements.finish(updates, success: error == nil)
            self.completed = self.achievements.completed
          }
          if error != nil {
            self.notice = "Game Center couldn’t confirm this flight. You can keep playing offline."
          }
        }
      }
    }

    private func stopSharing() {
      session = UUID()
      sharingYear = nil
      achievements = GameCenterAchievements()
      completed = []
      findingChallenges = false
      flight = nil
    }

    fileprivate func guest(_ message: LocalizedStringKey? = nil) {
      authentication = UUID()
      stopSharing()
      if state != .guest {
        NotificationCenter.default.removeObserver(self)
        GKLocalPlayer.local.authenticateHandler = nil
      }
      state = .guest
      playerID = nil
      notice = message
    }

    fileprivate func signIn(from anchor: UIViewController) {
      guard state == .guest else { return }
      state = .connecting
      notice = nil
      GKLocalPlayer.local.authenticateHandler = {
        [weak self, weak anchor, authentication] controller, error in
        Task { @MainActor in
          guard let self, self.authentication == authentication else { return }
          guard self.state == .connecting else {
            if controller != nil || error != nil {
              self.guest("Game Center needs you to sign in again. Sharing is off.")
            } else {
              self.revalidate()
            }
            return
          }
          if let controller {
            guard let host = anchor?.parent, host.viewIfLoaded?.window != nil,
              !host.isBeingDismissed
            else {
              self.guest()
              return
            }
            if host.presentedViewController === controller { return }
            guard host.presentedViewController == nil else {
              self.guest("Sign-in didn’t finish. Keep flying as a guest or try again.")
              return
            }
            host.present(controller, animated: true)
            return
          }
          let player = GKLocalPlayer.local
          guard error == nil, player.isAuthenticated else {
            self.guest("Sign-in didn’t finish. Keep flying as a guest or try again.")
            return
          }
          self.playerID = player.gamePlayerID
          guard self.current else {
            self.guest(
              "Game Center competition is restricted for this player. Guest play is available.")
            return
          }
          self.state = .signedIn
          for name in [
            Notification.Name.GKPlayerAuthenticationDidChangeNotificationName,
            UIApplication.significantTimeChangeNotification,
            UIApplication.didBecomeActiveNotification,
          ] {
            NotificationCenter.default.addObserver(
              self, selector: #selector(self.playerOrDateChanged), name: name, object: nil)
          }
        }
      }
    }

    @objc private nonisolated func playerOrDateChanged(_ notification: Notification) {
      Task { @MainActor in self.revalidate() }
    }

    fileprivate func revalidate() {
      if (state == .signedIn || state == .sharing) && !current {
        guest("The Game Center player changed. Sign in again to share new flights.")
      } else if state == .sharing && sharingYear != year {
        stopSharing()
        state = .signedIn
        notice = "A new season has started. Choose whether to share new flights."
      }
    }

    fileprivate func optIn() {
      guard state == .signedIn, current else {
        revalidate()
        return
      }
      sharingYear = year
      state = .sharing
      refresh()
    }

    fileprivate func refresh() {
      guard account != nil else { return }
      notice = nil
      Task { [session] in
        guard session == self.session, account != nil else { return }
        do {
          let awards = try await GKAchievement.loadAchievements()
          guard session == self.session, account != nil else { return }
          for award in awards {
            achievements.confirm(award.identifier, percent: award.percentComplete)
          }
          completed = achievements.completed
        } catch {
          guard session == self.session, account != nil else { return }
          notice = "Game Center couldn’t load achievements. Your local progress is still available."
        }
      }
    }

    fileprivate var canChallenge: Bool {
      if #available(iOS 26, *) {
        return account != nil && GameCenterFlight.startingYear(at: Date()) != nil
          && !GKLocalPlayer.local.isPersonalizedCommunicationRestricted
      }
      return false
    }

    fileprivate func dashboard(
      _ page: GKGameCenterViewControllerState, from anchor: UIViewController
    ) {
      revalidate()
      guard account != nil, let host = anchor.parent, let window = host.viewIfLoaded?.window,
        host.presentedViewController == nil
      else { return }
      let access = GKAccessPoint.shared
      access.parentWindow = window
      guard !access.isPresentingGameCenter else { return }
      let boardID = GameCenterFlight.leaderboard(for: year)
      if page == .achievements {
        access.trigger(state: .achievements, handler: {})
      } else if #available(iOS 18, *) {
        access.trigger(
          leaderboardID: boardID, playerScope: .friendsOnly, timeScope: .allTime,
          handler: nil)
      } else {
        let board = GKGameCenterViewController(
          leaderboardID: boardID, playerScope: .friendsOnly, timeScope: .allTime)
        board.gameCenterDelegate = self
        host.present(board, animated: true)
      }
    }

    fileprivate func challenges(from anchor: UIViewController) {
      revalidate()
      guard #available(iOS 26, *), canChallenge, !findingChallenges else { return }
      findingChallenges = true
      Task { [session, weak anchor] in
        guard session == self.session else { return }
        defer { if session == self.session { findingChallenges = false } }
        guard canChallenge else { return }
        let definitions = try? await GKChallengeDefinition.all
        guard session == self.session, canChallenge, let window = anchor?.viewIfLoaded?.window,
          window.windowScene?.activationState == .foregroundActive,
          !GKAccessPoint.shared.isPresentingGameCenter
        else { return }
        let boardID = GameCenterFlight.leaderboard(for: year)
        let challengeID = GameCenterFlight.challenge(for: year)
        guard
          definitions?.contains(where: {
            $0.identifier == challengeID && $0.leaderboard?.baseLeaderboardID == boardID
          }) == true
        else {
          notice = "Challenges aren’t available for this season right now."
          return
        }
        notice = nil
        GKAccessPoint.shared.parentWindow = window
        GKAccessPoint.shared.trigger(challengeDefinitionID: challengeID, handler: nil)
      }
    }
  #else
    var account: String? { nil }
    func beginFlight(practice: Bool) -> UUID? { nil }
    func accepts(_ ticket: UUID?) -> Bool { false }
    func finishFlight(_ ticket: UUID?, score: Int, pilot: Pilot) {}
  #endif
}

#if GAME_CENTER
  extension GameCenterService: GKGameCenterControllerDelegate {
    nonisolated func gameCenterViewControllerDidFinish(_ controller: GKGameCenterViewController) {
      Task { @MainActor in controller.dismiss(animated: true) }
    }
  }

  private struct GameCenterAnchor: UIViewControllerRepresentable {
    let controller: UIViewController
    func makeUIViewController(context: Context) -> UIViewController { controller }
    func updateUIViewController(_ controller: UIViewController, context: Context) {}
  }
#endif

struct GameCenterPanel: View {
  @ObservedObject var service: GameCenterService

  #if GAME_CENTER
    @State private var anchor = UIViewController()
    @Environment(\.scenePhase) private var phase
    private let gold = Color(red: 1, green: 220 / 255, blue: 138 / 255)
    private let navy = Color(red: 10 / 255, green: 15 / 255, blue: 41 / 255)

    var body: some View {
      VStack(spacing: 10) {
        Label("Game Center", systemImage: "gamecontroller.fill")
          .font(.system(.headline, design: .rounded, weight: .bold))
          .foregroundStyle(gold)
          .accessibilityAddTraits(.isHeader)
        switch service.state {
        case .guest:
          Text(
            "Flying as a guest. Sign in to compare flights with friends. Sharing stays off until you choose it."
          )
          action("Sign in", "person.crop.circle", "signIn") { service.signIn(from: anchor) }
        case .connecting:
          ProgressView("Signing in…").tint(gold)
        case .signedIn:
          Text("Signed in as \(service.name)").fontWeight(.bold)
          Text(
            "Share new ranked scores and achievement progress until you quit or January 1. Scores can appear on public leaderboards. Earlier guest flights stay local."
          )
          action("Share new flights", "checkmark.seal.fill", "share") { service.optIn() }
        case .sharing:
          Text("Sharing new flights as \(service.name) this session")
          ViewThatFits(in: .horizontal) {
            HStack(spacing: 8) { links }.fixedSize(horizontal: true, vertical: false)
            VStack(spacing: 8) { links }
          }
        }
        if let notice = service.notice {
          Text(notice).foregroundStyle(gold)
          if service.state == .sharing {
            action("Refresh achievements", "arrow.clockwise", "refresh") { service.refresh() }
          }
        }
        if service.state != .guest {
          Button {
            service.guest()
          } label: {
            Text("Play as guest").padding(.horizontal, 12).frame(minHeight: 44).contentShape(
              Rectangle())
          }
          .accessibilityIdentifier("gameCenter.guest")
        }
      }
      .font(.system(.subheadline, design: .rounded, weight: .medium))
      .foregroundStyle(Color(red: 1, green: 245 / 255, blue: 213 / 255))
      .multilineTextAlignment(.center)
      .fixedSize(horizontal: false, vertical: true)
      .padding(14)
      .frame(maxWidth: 520)
      .background(navy.opacity(0.65), in: RoundedRectangle(cornerRadius: 22))
      .overlay(RoundedRectangle(cornerRadius: 22).strokeBorder(gold.opacity(0.55)))
      .background(GameCenterAnchor(controller: anchor).frame(width: 0, height: 0))
      .onAppear { service.revalidate() }
      .onChange(of: phase) { _, value in if value == .active { service.revalidate() } }
    }

    @ViewBuilder private var links: some View {
      action("Friends", "person.2.fill", "friends") {
        service.dashboard(.leaderboards, from: anchor)
      }
      action("Achievements", "trophy.fill", "achievements") {
        service.dashboard(.achievements, from: anchor)
      }
      if service.canChallenge {
        if service.findingChallenges {
          ProgressView("Checking challenges…").tint(gold)
        } else {
          action("Challenges", "flag.checkered", "challenges") { service.challenges(from: anchor) }
        }
      }
    }

    private func action(
      _ title: LocalizedStringKey, _ icon: String, _ id: String, perform: @escaping () -> Void
    ) -> some View {
      Button(action: perform) {
        Label(title, systemImage: icon)
          .fontWeight(.bold)
          .foregroundStyle(navy)
          .padding(.horizontal, 14)
          .frame(minHeight: 44)
          .background(gold.gradient, in: Capsule())
      }
      .buttonStyle(.plain)
      .accessibilityIdentifier("gameCenter." + id)
    }
  #else
    var body: some View { EmptyView() }
  #endif
}
