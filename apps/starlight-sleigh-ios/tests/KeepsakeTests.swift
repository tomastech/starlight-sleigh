import XCTest

final class KeepsakeTests: XCTestCase {
  @MainActor
  private func openGift(invalid: Bool = false) -> XCUIApplication {
    continueAfterFailure = false
    XCUIDevice.shared.orientation = .portrait
    let app = XCUIApplication()
    app.launchArguments = [
      "-flight-test", "-card-test", "-seed-test", "-AppleLanguages", "(en)", "-AppleLocale",
      "en_US",
    ]
    if invalid { app.launchArguments.append("-invalid-card") }
    app.launch()
    let game = app.webViews.firstMatch
    let open = game.buttons["See your gift"]
    XCTAssertTrue(open.waitForExistence(timeout: 30))
    open.tap()
    XCTAssertTrue(game.staticTexts["Tap your gift"].waitForExistence(timeout: 5))
    game.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)).tap()
    XCTAssertTrue(game.buttons["Share"].waitForExistence(timeout: 30))
    XCTAssertFalse(game.buttons["Share"].frame.intersects(game.buttons["Save card"].frame))
    return app
  }

  @MainActor
  func testCancelShareAndSave() {
    let app = openGift()
    let game = app.webViews.firstMatch
    let preview = app.images["keepsake.preview"]
    for (label, action) in [("Share", "keepsake.share"), ("Save card", "keepsake.save")] {
      game.buttons[label].tap()
      XCTAssertTrue(preview.waitForExistence(timeout: 10))
      XCTAssertEqual(
        preview.label, "Starlight Sleigh, Christmas Day, 2026, Comet, #1, 246 pts, North Star")
      let button = app.buttons[action]
      XCTAssertTrue(button.isHittable)
      button.tap()
      let cancel = app.buttons.matching(
        NSPredicate(
          format: "label IN %@ AND identifier != %@", ["Cancel", "Close"], "keepsake.close")
      ).firstMatch
      if action == "keepsake.share" {
        let hidden = NSPredicate(format: "exists == false OR enabled == false")
        wait(for: [XCTNSPredicateExpectation(predicate: hidden, object: button)], timeout: 6)
        let backdrop = app.coordinate(withNormalizedOffset: CGVector(dx: 0.4, dy: 0.24))
        backdrop.tap()
        if !button.wait(for: \.isEnabled, toEqual: true, timeout: 3) {
          backdrop.tap()
        }
      } else {
        XCTAssertTrue(cancel.waitForExistence(timeout: 10))
        cancel.tap()
        XCTAssertTrue(cancel.waitForNonExistence(timeout: 5))
      }
      let restored = NSPredicate(format: "exists == true AND enabled == true AND hittable == true")
      wait(for: [XCTNSPredicateExpectation(predicate: restored, object: button)], timeout: 6)
      XCTAssertFalse(app.staticTexts["keepsake.error"].exists)
      app.buttons["keepsake.close"].tap()
      XCTAssertTrue(preview.waitForNonExistence(timeout: 5))
      XCTAssertTrue(game.buttons["Back to winners"].waitForExistence(timeout: 5))
    }
  }

  @MainActor
  func testInvalidCard() {
    let app = openGift(invalid: true)
    let game = app.webViews.firstMatch
    game.buttons["Share"].tap()
    let failure = game.staticTexts["Could not export the card. Try again."]
    XCTAssertTrue(failure.waitForExistence(timeout: 5))
    XCTAssertFalse(app.images["keepsake.preview"].exists)
    XCTAssertTrue(game.buttons["Share"].isHittable)
  }
}
