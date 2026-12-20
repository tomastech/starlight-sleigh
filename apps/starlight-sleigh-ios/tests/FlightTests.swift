import XCTest

final class FlightTests: XCTestCase {
  @MainActor
  func testOfflineInformation() {
    continueAfterFailure = false
    let app = XCUIApplication()
    app.launchArguments = ["-flight-test", "-AppleLanguages", "(en)", "-AppleLocale", "en_US"]
    app.launch()
    let game = app.webViews.firstMatch
    let help = game.buttons["How to play"]
    XCTAssertTrue(help.waitForExistence(timeout: 30))
    help.tap()
    let info = game.buttons["Privacy & support"]
    XCTAssertTrue(info.waitForExistence(timeout: 5))
    info.tap()
    let policy = app.buttons["information.policy"]
    XCTAssertTrue(policy.waitForExistence(timeout: 8))
    policy.tap()
    XCTAssertTrue(app.staticTexts["Offline play"].waitForExistence(timeout: 5))
    app.navigationBars.buttons.firstMatch.tap()
    let licenses = app.buttons["information.licenses"]
    XCTAssertTrue(licenses.waitForExistence(timeout: 5))
    licenses.tap()
    XCTAssertTrue(app.navigationBars["Licenses"].waitForExistence(timeout: 5))
    app.navigationBars.buttons.firstMatch.tap()
    app.buttons["information.close"].tap()
    XCTAssertTrue(info.waitForExistence(timeout: 5))
    app.terminate()
    app.launchArguments.append("-card-test")
    app.launch()
    let board = game.buttons["Final standings"]
    XCTAssertTrue(board.waitForExistence(timeout: 30))
    board.tap()
    XCTAssertTrue(info.waitForExistence(timeout: 5))
    info.tap()
    XCTAssertTrue(policy.waitForExistence(timeout: 8))
    app.buttons["information.close"].tap()
  }

  @MainActor
  func testLaunchFailureAndRetry() {
    checkLaunchRetry("-launch-failure-test", timeout: 20)
  }

  @MainActor
  func testStalledLaunchAndRetry() {
    checkLaunchRetry("-launch-stall-test", timeout: 50)
  }

  @MainActor
  private func checkLaunchRetry(_ fixture: String, timeout: TimeInterval) {
    continueAfterFailure = false
    let app = XCUIApplication()
    app.launchArguments = [
      "-flight-test", fixture, "-AppleLanguages", "(en)", "-AppleLocale", "en_US",
    ]
    app.launch()
    let retry = app.buttons["Try again"]
    XCTAssertTrue(retry.waitForExistence(timeout: timeout))
    retry.tap()
    let start = app.webViews.firstMatch.buttons["Tap to Fly"]
    XCTAssertTrue(start.waitForExistence(timeout: 30))
    XCTAssertTrue(start.isHittable)
    XCTAssertFalse(retry.exists)
  }

  @MainActor
  private func tapPrimaryButton(_ button: XCUIElement) {
    button.tap()
    XCTAssertFalse(button.exists)
  }

  @MainActor
  func testFlight() async throws {
    continueAfterFailure = false
    XCUIDevice.shared.orientation = .portrait
    defer { XCUIDevice.shared.orientation = .portrait }
    let app = XCUIApplication()
    app.launchArguments = [
      "-flight-test", "-pause-test", "-AppleLanguages", "(en)", "-AppleLocale", "en_US",
    ]
    app.launch()
    let game = app.webViews.firstMatch
    let start = game.buttons["Tap to Fly"]
    XCTAssertTrue(start.waitForExistence(timeout: 30))
    XCTAssertTrue(start.isHittable)
    let pause = game.buttons["Pause"].firstMatch
    let takeoff = ContinuousClock.now
    start.tap()
    guard pause.waitForExistence(timeout: 5) else {
      let buttons = game.buttons.allElementsBoundByIndex.map(\.label)
      XCTFail("Pause missing \(takeoff.duration(to: .now)) after takeoff tap. Buttons \(buttons)")
      return
    }
    pause.tap()
    let resume = game.buttons["Resume"]
    XCTAssertTrue(resume.waitForExistence(timeout: 5))
    XCUIDevice.shared.orientation = .landscapeLeft
    let rotated = NSPredicate { _, _ in
      game.frame.width > game.frame.height && game.frame.contains(resume.frame) && resume.isHittable
    }
    let layout = XCTNSPredicateExpectation(predicate: rotated, object: nil)
    await fulfillment(of: [layout], timeout: 10)
    tapPrimaryButton(resume)
    let retry = game.buttons["Fly Again"]
    XCTAssertTrue(retry.waitForExistence(timeout: 15))
    tapPrimaryButton(retry)
    game.coordinate(withNormalizedOffset: CGVector(dx: 0.18, dy: 0.4)).tap()
    XCTAssertTrue(retry.waitForExistence(timeout: 15))
    game.buttons["Back to title"].tap()
    XCTAssertTrue(start.waitForExistence(timeout: 5))
  }
}

final class TourTests: XCTestCase {
  #if GAME_CENTER
    @MainActor
    func testGameCenterStartsAsGuest() {
      continueAfterFailure = false
      XCUIDevice.shared.orientation = .portrait
      let app = XCUIApplication()
      app.launchArguments = ["-flight-test", "-AppleLanguages", "(en)", "-AppleLocale", "en_US"]
      app.launch()
      let game = app.webViews.firstMatch
      let board = game.buttons["Leaderboard"]
      XCTAssertTrue(board.waitForExistence(timeout: 30))
      board.tap()
      let service = game.buttons["Game Center"]
      XCTAssertTrue(service.waitForExistence(timeout: 8))
      service.tap()
      XCTAssertTrue(app.buttons["gameCenter.signIn"].waitForExistence(timeout: 8))
      XCTAssertFalse(app.buttons["gameCenter.share"].exists)
      XCTAssertFalse(app.buttons["gameCenter.friends"].exists)
      XCTAssertFalse(app.buttons["gameCenter.challenges"].exists)
      app.buttons["Done"].tap()
      XCTAssertTrue(service.waitForExistence(timeout: 8))
    }
  #endif

  @MainActor
  func testPracticeAndPassport() {
    continueAfterFailure = false
    XCUIDevice.shared.orientation = .portrait
    defer { XCUIDevice.shared.orientation = .portrait }
    let app = XCUIApplication()
    app.launchEnvironment["SLEIGH_FIXTURE_ID"] = UUID().uuidString
    app.launchArguments = [
      "-flight-test", "-AppleLanguages", "(en)", "-AppleLocale", "en_US", "-card-test",
      "-seed-test",
    ]
    app.launch()
    let game = app.webViews.firstMatch
    let practice = game.buttons["Practice · Unranked flight"]
    XCTAssertTrue(practice.waitForExistence(timeout: 30))
    let result = game.staticTexts.matching(
      NSPredicate(format: "label CONTAINS 'Comet' AND label CONTAINS '246'")
    ).firstMatch
    XCTAssertTrue(result.exists)
    let award = result.label
    practice.tap()
    let start = game.buttons["Tap to Fly"]
    XCTAssertTrue(start.waitForExistence(timeout: 20))
    XCTAssertTrue(game.staticTexts["Unranked flight"].exists)
    XCTAssertFalse(game.staticTexts["246"].exists)
    start.tap()
    XCTAssertTrue(game.buttons["Fly Again"].waitForExistence(timeout: 15))
    XCTAssertTrue(
      game.staticTexts.matching(NSPredicate(format: "label ==[c] %@", "Unranked flight")).firstMatch
        .exists)
    game.buttons["Back to title"].tap()
    game.buttons["Finale"].tap()
    XCTAssertTrue(practice.waitForExistence(timeout: 20))
    XCTAssertEqual(result.label, award)
    let passport = game.descendants(matching: .any)["Flight passport"].firstMatch
    for relaunch in [false, true] {
      if relaunch {
        app.terminate()
        app.launchArguments.removeLast(2)
        app.launch()
        XCTAssertTrue(start.waitForExistence(timeout: 30))
        XCTAssertTrue(game.staticTexts["246"].exists)
      }
      passport.tap()
      let progress = app.descendants(matching: .any)["passport.progress"].firstMatch
      XCTAssertTrue(progress.waitForExistence(timeout: 8))
      XCTAssertEqual(progress.value as? String, "1 / 20")
      let goal = app.descendants(matching: .any)["passport.goal.1"].firstMatch
      XCTAssertEqual(goal.label, "First stamp")
      XCTAssertEqual(goal.value as? String, "Collected")
      let worldTour = app.descendants(matching: .any)["passport.goal.20"].firstMatch
      XCTAssertEqual(worldTour.label, "World tour")
      XCTAssertEqual(worldTour.value as? String, "To visit")
      let first = app.descendants(matching: .any)["passport.stamp.0"].firstMatch
      XCTAssertEqual(first.label, "Cagnes-sur-Mer")
      XCTAssertEqual(first.value as? String, "Collected")
      let second = app.descendants(matching: .any)["passport.stamp.1"].firstMatch
      XCTAssertEqual(second.value as? String, "To visit")
      let tabs = app.segmentedControls.firstMatch
      XCTAssertTrue(tabs.waitForExistence(timeout: 5))
      tabs.buttons.element(boundBy: 1).tap()
      let level = app.descendants(matching: .any)["pilot.level"].firstMatch
      XCTAssertTrue(level.waitForExistence(timeout: 5))
      XCTAssertEqual(level.value as? String, "5 XP")
      if !relaunch {
        let medals = XCTAttachment(screenshot: app.screenshot())
        medals.name = "Pilot medals"
        medals.lifetime = .keepAlways
        add(medals)
      }
      tabs.buttons.element(boundBy: 2).tap()
      XCTAssertTrue(app.staticTexts["1 / 10"].waitForExistence(timeout: 5))
      let shell = app.descendants(matching: .any)["treasure.0"].firstMatch
      XCTAssertEqual(shell.label, "Riviera shell · Cagnes-sur-Mer")
      XCTAssertEqual(shell.value as? String, "To visit")
      if !relaunch {
        let vault = XCTAttachment(screenshot: app.screenshot())
        vault.name = "Destination treasures"
        vault.lifetime = .keepAlways
        add(vault)
      }
      tabs.buttons.element(boundBy: 0).tap()
      XCUIDevice.shared.orientation = relaunch ? .portrait : .landscapeLeft
      let close = app.buttons["passport.close"]
      XCTAssertTrue(close.waitForExistence(timeout: 5))
      close.tap()
      XCTAssertTrue(passport.waitForExistence(timeout: 5))
    }
  }
}

final class InterruptionTests: XCTestCase {
  @MainActor
  private func launch(_ flags: String..., fixture: UUID? = nil) -> XCUIApplication {
    continueAfterFailure = false
    XCUIDevice.shared.orientation = .portrait
    let app = XCUIApplication()
    app.launchArguments =
      ["-flight-test", "-AppleLanguages", "(en)", "-AppleLocale", "en_US"] + flags
    app.launchEnvironment["SLEIGH_FIXTURE_ID"] = fixture?.uuidString
    app.launch()
    XCTAssertTrue(app.webViews.firstMatch.buttons["Tap to Fly"].waitForExistence(timeout: 30))
    return app
  }

  @MainActor
  func testRepeatedRouteChanges() {
    let app = launch("-route-test")
    let game = app.webViews.firstMatch
    game.buttons["Tap to Fly"].tap()
    XCTAssertTrue(game.buttons["Resume"].waitForExistence(timeout: 6))
    XCUIDevice.shared.press(.home)
    app.activate()
    XCTAssertTrue(game.buttons["Resume"].waitForExistence(timeout: 6))
    XCTAssertFalse(game.buttons["Fly Again"].exists)
  }

  @MainActor
  func testBackgroundPauses() {
    let app = launch()
    let game = app.webViews.firstMatch
    game.buttons["Tap to Fly"].tap()
    XCUIDevice.shared.press(.home)
    app.activate()
    XCTAssertTrue(game.buttons["Resume"].waitForExistence(timeout: 6))
    XCTAssertFalse(game.buttons["Fly Again"].exists)
  }

  @MainActor
  func testRelaunchWithFreshWebStorage() {
    let fixture = UUID()
    for seed in [true, false] {
      let app = launch(seed ? "-seed-test" : "-restore-test", fixture: fixture)
      let game = app.webViews.firstMatch
      XCTAssertTrue(game.staticTexts["246"].waitForExistence(timeout: 5))
      XCTAssertTrue(game.buttons["Enable sound"].exists)
      game.buttons["How to play"].tap()
      let toggle = game.switches["Haptic feedback"].firstMatch
      XCTAssertTrue(toggle.waitForExistence(timeout: 5))
      XCTAssertEqual(toggle.value as? String, seed ? "0" : "1")
      if seed {
        toggle.tap()
        let changed = NSPredicate(format: "value == '1'")
        wait(for: [XCTNSPredicateExpectation(predicate: changed, object: toggle)], timeout: 5)
      }
      app.terminate()
    }
  }
}

#if SLEIGH_REHEARSAL && !DEBUG && targetEnvironment(simulator)
  final class QualificationTests: XCTestCase {
    @MainActor
    func testReleaseRehearsal() {
      continueAfterFailure = false
      let app = XCUIApplication()
      app.launchArguments = ["-AppleLanguages", "(en)", "-AppleLocale", "en_US"]
      let game = app.webViews.firstMatch
      let start = game.buttons["Tap to Fly"]
      let practice = game.buttons["Practice · Unranked flight"]
      defer {
        app.terminate()
        XCUIDevice.shared.orientation = .portrait
      }

      for (iteration, orientation) in [UIDeviceOrientation.portrait, .landscapeLeft, .portrait]
        .enumerated()
      {
        XCUIDevice.shared.orientation = orientation
        let began = ContinuousClock.now
        app.launch()
        let ready = NSPredicate { _, _ in
          (start.exists && start.isHittable) || (practice.exists && practice.isHittable)
        }
        wait(for: [XCTNSPredicateExpectation(predicate: ready, object: game)], timeout: 45)
        print(
          "Simulator process start \(iteration + 1) to hittable menu including automation: \(began.duration(to: .now))"
        )
        XCTAssertEqual(game.frame.width > game.frame.height, orientation.isLandscape)
        if practice.exists && practice.isHittable {
          practice.tap()
          XCTAssertTrue(start.waitForExistence(timeout: 30))
        }
        let passport = game.descendants(matching: .any)["Flight passport"].firstMatch
        XCTAssertTrue(passport.waitForExistence(timeout: 8))
        passport.tap()
        let stamp = app.descendants(matching: .any)["passport.stamp.0"].firstMatch
        XCTAssertTrue(stamp.waitForExistence(timeout: 8))
        let progress = app.descendants(matching: .any)["passport.progress"].firstMatch
        XCTAssertEqual(progress.value as? String, iteration == 0 ? "0 / 20" : "1 / 20")
        XCTAssertEqual(stamp.value as? String, iteration == 0 ? "To visit" : "Collected")
        app.buttons["passport.close"].tap()
        XCTAssertTrue(stamp.waitForNonExistence(timeout: 5))
        if iteration == 2 { break }
        start.tap()
        XCUIDevice.shared.press(.home)
        app.activate()
        let resume = game.buttons["Resume"]
        XCTAssertTrue(resume.waitForExistence(timeout: 8))
        XCTAssertFalse(game.buttons["Fly Again"].exists)
        resume.tap()
        let retry = game.buttons["Fly Again"]
        XCTAssertTrue(retry.waitForExistence(timeout: 20))
        retry.tap()
        XCTAssertTrue(retry.waitForNonExistence(timeout: 5))
        XCTAssertTrue(retry.waitForExistence(timeout: 20))
        game.buttons["Back to title"].tap()
        XCTAssertTrue(start.waitForExistence(timeout: 8))
        app.terminate()
      }
    }
  }
#endif

#if PARITY
  extension FlightTests {
    @MainActor
    func testParityPortrait() {
      replayFlights(landscape: false)
    }

    @MainActor
    func testParityLandscape() {
      replayFlights(landscape: true)
    }

    @MainActor
    private func replayFlights(landscape: Bool) {
      continueAfterFailure = false
      XCUIDevice.shared.orientation = landscape ? .landscapeLeft : .portrait
      defer { XCUIDevice.shared.orientation = .portrait }
      let app = XCUIApplication()
      app.launchArguments = ["-parity", landscape ? "-landscape" : "-portrait"]
      app.launch()
      let game = app.webViews.firstMatch
      lazy var sky = game.coordinate(withNormalizedOffset: CGVector(dx: 0.18, dy: 0.4))
      for input in 1...65 {
        let ready = game.buttons["Input \(input)"]
        guard ready.exists || ready.waitForExistence(timeout: input == 1 ? 30 : 15) else {
          XCTFail("Timed out waiting for input \(input)")
          return
        }
        switch input {
        case 1:
          let frame = game.frame
          XCTAssertTrue(landscape ? frame.width > frame.height : frame.height > frame.width)
          game.buttons["Tap to Fly"].tap()
        case 57:
          let retry = game.buttons["Fly Again"]
          if landscape {
            tapPrimaryButton(retry)
          } else {
            XCTAssertTrue(retry.exists)
            game.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.615)).tap()
          }
        default:
          sky.tap()
        }
      }
      guard game.buttons["Input 1"].waitForExistence(timeout: 60) else {
        XCTFail("Timed out waiting to unwrap the gift after reload")
        return
      }
      sky.tap()
      XCTAssertTrue(app.buttons["Parity complete"].waitForExistence(timeout: 60))
    }
  }
#endif

#if STORE_SHOTS && DEBUG && targetEnvironment(simulator)
  extension FlightTests {
    @MainActor
    func testStoreShots() async throws {
      continueAfterFailure = false
      XCUIDevice.shared.orientation = .portrait
      let app = XCUIApplication()
      app.launchArguments = ["-flight-test", "-AppleLanguages", "(en)", "-AppleLocale", "en_US"]
      app.launchEnvironment["SLEIGH_FIXTURE_ID"] = UUID().uuidString
      app.launch()
      defer { app.terminate() }
      let game = app.webViews.firstMatch
      func capture(_ name: String, when ready: XCUIElement) async throws {
        XCTAssertTrue(ready.waitForExistence(timeout: 90))
        try await Task.sleep(for: .seconds(1))
        let screen = XCUIScreen.main.screenshot()
        let image = XCTAttachment(
          data: screen.pngRepresentation, uniformTypeIdentifier: "public.png")
        image.name = name + ".png"
        image.lifetime = .keepAlways
        add(image)
      }

      let start = game.buttons["Tap to Fly"]
      for _ in 0..<3 {
        if start.waitForExistence(timeout: 40) { break }
        let retry = app.buttons["Try again"]
        XCTAssertTrue(retry.waitForExistence(timeout: 15))
        retry.tap()
      }
      try await capture("title", when: start)
      XCTAssertTrue(start.isHittable)
      start.tap()
      let sky = game.coordinate(withNormalizedOffset: CGVector(dx: 0.18, dy: 0.4))
      try await capture("stamp", when: game.buttons["Pause"])
      sky.tap()
      try await capture("arches", when: game.staticTexts["7"])
      sky.tap()
      try await capture("candy", when: game.staticTexts["27"])
      sky.tap()
      try await capture("surge", when: game.staticTexts["105"])
      game.buttons["Pause"].tap()
      let resume = game.buttons["Resume"]
      try await capture("route", when: resume)
      resume.tap()
      try await capture("landing", when: game.buttons["Fly Again"])
      game.buttons["Back to title"].tap()
      let passport = game.descendants(matching: .any)["Flight passport"].firstMatch
      XCTAssertTrue(passport.waitForExistence(timeout: 10))
      passport.tap()
      let stamp = app.descendants(matching: .any)["passport.stamp.1"].firstMatch
      try await capture("passport", when: stamp)
      XCTAssertEqual(stamp.value as? String, "Collected")
      app.segmentedControls.firstMatch.buttons.element(boundBy: 1).tap()
      try await capture("medals", when: app.descendants(matching: .any)["pilot.level"].firstMatch)
    }
  }
#endif
