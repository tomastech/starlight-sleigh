import Foundation

@main
struct ProgressChecks {
  private static func season(_ name: String, _ best: String, first: Int = 140, last: Int = 7)
    -> String
  {
    """
    {"name":"\(name)","best":\(best),"rivals":[\(first),107,78,57,45,33,24,14,\(last)]}
    """
  }

  static func main() throws {
    try pilotChecks()
    gameCenterChecks()
    let files = FileManager.default
    let scratch = files.temporaryDirectory.appending(path: UUID().uuidString)
    try files.createDirectory(at: scratch, withIntermediateDirectories: false)
    defer { try? files.removeItem(at: scratch) }

    let original = scratch.appending(path: "original")
    let store = ProgressStore(directory: original)
    let year = "sleigh.season.2026"
    let next = "sleigh.season.2027"
    let language = "sleigh.language"
    let mute = "sleigh.mute"
    precondition(store.snapshot.isEmpty)
    precondition(store.save(key: year, value: season("Noël O'Hara", "162")))
    precondition(store.save(key: language, value: "zh-TW"))
    precondition(store.save(key: mute, value: "1"))

    let relocated = scratch.appending(path: "updated")
    try files.moveItem(at: original, to: relocated)
    let resumed = ProgressStore(directory: relocated)
    let second = ProgressStore(directory: relocated)
    precondition(resumed.snapshot[language] == "zh-TW" && resumed.snapshot[mute] == "1")
    precondition(resumed.save(key: year, value: season("You", "0", first: 235, last: 1)))
    precondition(resumed.snapshot[year]?.contains("Noël O'Hara") == true)
    precondition(resumed.save(key: year, value: season("Снег-雪", "162")))
    precondition(second.save(key: next, value: season("You", "0")))
    precondition(second.save(key: mute, value: "0"))
    precondition(resumed.save(key: language, value: "auto"))
    let saved = ProgressStore(directory: relocated).snapshot
    precondition(saved.count == 4 && saved[mute] == "0" && saved[language] == "auto")
    precondition(saved[next]?.contains(#""best":0"#) == true)
    let data = Data(saved[year]!.utf8)
    let record = try JSONSerialization.jsonObject(with: data) as! [String: Any]
    precondition(record["name"] as? String == "Снег-雪" && record["best"] as? Int == 162)
    precondition(record["rivals"] as? [Int] == [235, 107, 78, 57, 45, 33, 24, 14, 7])

    for invalid in [
      "sleigh.friends", "sleigh.season.20x6", "sleigh.season.2026x", "sleigh.season.0000",
    ] {
      precondition(!resumed.save(key: invalid, value: season("Snow", "200")))
    }
    for score in ["-1", "100000000", "1.25", "true", #""999""#, "null"] {
      precondition(!resumed.save(key: year, value: season("Snow", score)))
    }
    for value in [
      "{", "null", #"{"name":"Snow","best":16,"rivals":[1]}"#, season("Snow", "200", last: -1),
      season("Snow", "200", first: 100_000_000), season("<html>", "200"), season("", "200"),
      season(String(repeating: "𐐀", count: 15), "200"),
    ] {
      precondition(!resumed.save(key: year, value: value))
    }
    precondition(!resumed.save(key: language, value: "zz"))
    precondition(!resumed.save(key: mute, value: "true"))
    precondition(resumed.snapshot == saved)
    precondition(
      resumed.save(key: year, value: season(String(repeating: "𐐀", count: 14), "99999999")))

    let path = try files.contentsOfDirectory(at: relocated, includingPropertiesForKeys: nil).first!
    let mixed = try JSONSerialization.data(withJSONObject: [
      year: "broken", mute: "1", "other": "ignored",
    ])
    try mixed.write(to: path)
    precondition(resumed.snapshot == [mute: "1"])
    try Data("{".utf8).write(to: path)
    precondition(resumed.snapshot.isEmpty && !resumed.save(key: language, value: "en"))
    let bytes = try Data(contentsOf: path)
    precondition(bytes == Data("{".utf8))
    print("Offline progress checks passed")
  }

  static func pilotChecks() throws {
    let suite = "PilotChecks." + UUID().uuidString
    let defaults = UserDefaults(suiteName: suite)!
    defer { defaults.removePersistentDomain(forName: suite) }
    let flight: [String: Any] = [
      "score": 162, "gates": 22, "close": 3, "streak": 12, "skims": 1, "dodges": 1,
      "surges": 4, "items": Array(FlightReport.pickups), "stops": [0, 1, 2], "finds": [Int](),
    ]
    let invalid: [String: Any] = [
      "score": 999999, "gates": -1, "close": 23, "streak": true, "skims": 99,
      "dodges": -1, "surges": Int.max, "items": ["star", "star"], "stops": [30], "finds": [19],
    ]
    for (field, value) in invalid {
      var wrong = flight
      wrong[field] = value
      precondition(FlightReport.decode(wrong) == nil)
    }
    var local = Pilot.load(defaults)
    precondition(local.xp == 0 && local.level == 1 && local.awards.count == 18)
    precondition(Set(local.awards.map(\.id)).count == 18)
    let run = FlightReport.decode(flight)!
    local.record(run)
    precondition(local.xp == 491 && local.level == 4 && local.points == 162)
    let earned = Set(local.awards.filter(\.earned).map(\.key))
    precondition(
      earned == ["stamp", "skim", "slalom", "coal", "collector", "streak", "dozen", "century"])
    for _ in 1..<10 { local.record(run) }
    var hunt = flight
    hunt["finds"] = [0, 1]
    let catchTwo = FlightReport.decode(hunt)!
    local.record(catchTwo)
    let value = local.xp
    local.record(catchTwo)
    precondition(local.xp == value + 167 && local.best == 162 && local.treasures == [0, 1])
    local.save(defaults)
    let reloaded = Pilot.load(defaults)
    precondition(
      reloaded.flights == 12 && reloaded.treasures == [0, 1] && reloaded.stops.count == 3)
    var shared = Pilot.load(defaults, account: "test-pilot")
    precondition(shared.flights == 0)
    shared.record(catchTwo)
    shared.save(defaults, account: "test-pilot")
    precondition(Pilot.load(defaults, account: "test-pilot").treasures == [0, 1])
    precondition(Pilot.load(defaults, account: "other-pilot").xp == 0)
    precondition(Pilot.load(defaults).flights == 12)
    local.points = Int.max
    defaults.set(try JSONEncoder().encode(local), forKey: "pilot.local.v1")
    precondition(Pilot.load(defaults).flights == 0)
    print("Validated career levels, medals, treasures and player isolation")
  }

  static func gameCenterChecks() {
    let player = "test-pilot"
    let calendar = Calendar(identifier: .gregorian)
    let cutoff = calendar.date(from: DateComponents(year: 2026, month: 12, day: 25))!
    let nextYear = calendar.date(from: DateComponents(year: 2027, month: 1, day: 1))!
    let lastStart = GameCenterFlight.startingYear(at: cutoff.addingTimeInterval(-1))
    precondition(lastStart == 2026)
    let closed = GameCenterFlight.startingYear(at: cutoff)
    precondition(GameCenterFlight(account: player, year: closed, practice: false) == nil)
    precondition(GameCenterFlight.startingYear(at: nextYear.addingTimeInterval(-1)) == nil)
    precondition(GameCenterFlight.startingYear(at: nextYear) == 2027)
    precondition(GameCenterFlight(account: nil, year: 2026, practice: false) == nil)
    precondition(GameCenterFlight(account: "", year: 2026, practice: false) == nil)
    precondition(GameCenterFlight(account: player, year: 2026, practice: true) == nil)
    let flight = GameCenterFlight(account: player, year: lastStart, practice: false)!
    precondition(
      flight.accepts(flight.ticket, account: player, year: calendar.component(.year, from: cutoff)))
    precondition(flight.accepts(flight.ticket, account: player, year: 2026))
    precondition(!flight.accepts(nil, account: player, year: 2026))
    precondition(!flight.accepts(UUID(), account: player, year: 2026))
    precondition(!flight.accepts(flight.ticket, account: nil, year: 2026))
    precondition(!flight.accepts(flight.ticket, account: "other-pilot", year: 2026))
    precondition(!flight.accepts(flight.ticket, account: player, year: 2027))
    precondition(GameCenterFlight.leaderboard(for: 2026) == "sleigh.best.2026")
    precondition(GameCenterFlight.challenge(for: 2026) == "sleigh.challenge.2026")
    precondition(GameCenterFlight.leaderboard(for: 2027) == "sleigh.best.2027")
    precondition(GameCenterFlight.challenge(for: 2027) == "sleigh.challenge.2027")
    let scores = [-1, 0, 1, 15, 15, 8, 999_999, 1_000_000]
    precondition(scores.compactMap(GameCenterFlight.ranked) == [1, 15, 15, 8, 999_999])

    var sync = GameCenterAchievements()
    sync.confirm("sleigh.unknown", percent: 100)
    sync.confirm("sleigh.firstTen", percent: .nan)
    sync.confirm("sleigh.firstTen", percent: 101)
    sync.confirm("sleigh.veteran", percent: 25)
    sync.confirm("sleigh.stamp", percent: 100)
    precondition(sync.completed == ["sleigh.stamp"])
    var pilot = Pilot(flights: 1, stops: [0])
    let first = sync.prepare(pilot)
    precondition(first == ["sleigh.firstTen": 10, "sleigh.level": 10, "sleigh.tour": 5])
    precondition(sync.prepare(pilot).isEmpty)
    pilot.flights = 2
    let second = sync.prepare(pilot)
    precondition(second == ["sleigh.firstTen": 20])
    sync.finish(first, success: false)
    let retry = sync.prepare(pilot)
    precondition(retry == ["sleigh.level": 10, "sleigh.tour": 5])
    sync.finish(retry, success: true)
    sync.finish(second, success: true)
    sync.confirm("sleigh.firstTen", percent: 10)
    precondition(sync.prepare(pilot).isEmpty)
    pilot.flights = 9
    let partial = sync.prepare(pilot)
    precondition(partial == ["sleigh.firstTen": 90])
    pilot.flights = 10
    let complete = sync.prepare(pilot)
    precondition(complete == ["sleigh.firstTen": 100, "sleigh.level": 20])
    sync.finish(complete, success: true)
    sync.finish(partial, success: true)
    precondition(sync.completed == ["sleigh.stamp", "sleigh.firstTen"])
    precondition(sync.prepare(pilot).isEmpty)
    print("Validated Game Center seasons, account changes, score attempts and achievement updates")
  }
}
