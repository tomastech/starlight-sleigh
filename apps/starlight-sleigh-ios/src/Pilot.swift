import CryptoKit
import Foundation

struct FlightReport: Codable {
  let score, gates, close, streak, skims, dodges, surges: Int
  let items: [String]
  let stops, finds: [Int]

  static let pickups: Set<String> = [
    "bell", "ornament", "snowflake", "gingerbread", "star", "candy",
  ]

  static func decode(_ value: Any?) -> FlightReport? {
    guard let payload = value as? [String: Any], payload.count == 10,
      JSONSerialization.isValidJSONObject(payload),
      let data = try? JSONSerialization.data(withJSONObject: payload), data.count <= 1024,
      let r = try? JSONDecoder().decode(Self.self, from: data),
      (0..<100_000_000).contains(r.score), (0...r.score).contains(r.gates),
      r.score <= r.gates * 4 + (r.gates + 1) * 15,
      (0...r.gates).contains(r.close), (0...r.gates + 1).contains(r.streak),
      (0...r.gates + 1).contains(r.skims), (0...r.gates).contains(r.dodges),
      (0...((r.gates + 1) / 3)).contains(r.surges),
      Set(r.items).count == r.items.count, Set(r.items).isSubset(of: pickups),
      Set(r.finds).isSubset(of: r.stops), r.finds.count <= r.gates + 1,
      [r.stops, r.finds].allSatisfy({
        $0.count <= 20 && $0.allSatisfy((0..<20).contains) && Set($0).count == $0.count
      })
    else { return nil }
    return r
  }
}

struct PilotAward: Identifiable {
  let key, name, detail, icon: String
  let value, goal: Int
  var id: String { "sleigh." + key }
  var earned: Bool { value >= goal }
  var percent: Double { min(100, 100 * Double(value) / Double(goal)) }
}

struct GameCenterFlight {
  let ticket = UUID()
  let account: String
  let year: Int

  static func startingYear(at date: Date) -> Int? {
    let local = Calendar(identifier: .gregorian).dateComponents([.year, .month, .day], from: date)
    if local.month == 12, let day = local.day, day >= 25 { return nil }
    return local.year
  }

  init?(account: String?, year: Int?, practice: Bool) {
    guard let account, !account.isEmpty, let year, !practice else { return nil }
    self.account = account
    self.year = year
  }

  func accepts(_ ticket: UUID?, account: String?, year: Int) -> Bool {
    self.ticket == ticket && self.account == account && self.year == year
  }

  static func leaderboard(for year: Int) -> String { "sleigh.best.\(year)" }
  static func challenge(for year: Int) -> String { "sleigh.challenge.\(year)" }
  static func ranked(_ score: Int) -> Int? { (1...999_999).contains(score) ? score : nil }
}

struct GameCenterAchievements {
  private static let identifiers = Set(Pilot().awards.map(\.id))
  private var confirmed: [String: Double] = [:]
  private var pending: [String: Double] = [:]
  private(set) var completed: Set<String> = []

  mutating func confirm(_ id: String, percent: Double) {
    guard Self.identifiers.contains(id), percent > confirmed[id, default: 0], percent <= 100
    else { return }
    confirmed[id] = percent
    if percent == 100 { completed.insert(id) }
  }

  mutating func prepare(_ pilot: Pilot) -> [String: Double] {
    var reports: [String: Double] = [:]
    for award in pilot.awards {
      let id = award.id
      let percent = award.percent
      guard percent > max(confirmed[id, default: 0], pending[id, default: 0]) else { continue }
      reports[id] = percent
      pending[id] = percent
    }
    return reports
  }

  mutating func finish(_ reports: [String: Double], success: Bool) {
    for (id, percent) in reports {
      if pending[id] == percent { pending[id] = nil }
      if success { confirm(id, percent: percent) }
    }
  }
}

struct Pilot: Codable {
  var flights = 0, points = 0, best = 0, gates = 0, streak = 0
  var close = 0, closeRun = 0, skims = 0, dodges = 0, surges = 0
  var items = Set<String>()
  var stops = Set<Int>(), treasures = Set<Int>()

  var xp: Int { flights * 5 + points + best * 2 + treasures.count * 50 }
  static func threshold(_ level: Int) -> Int { 25 * (level - 1) * level }
  var level: Int {
    min(100, Int((1 + sqrt(1 + 4 * Double(xp) / 25)) / 2))
  }
  var rank: String {
    switch level {
    case ...2: "Rookie"
    case ...5: "Scout"
    case ...9: "Navigator"
    case ...19: "Captain"
    case ...39: "Commander"
    default: "North Star"
    }
  }

  var awards: [PilotAward] {
    func medal(
      _ key: String, _ name: String, _ detail: String, _ icon: String, _ value: Int, _ goal: Int
    ) -> PilotAward {
      PilotAward(key: key, name: name, detail: detail, icon: icon, value: value, goal: goal)
    }
    return [
      medal("stamp", "First stamp", "Visit one destination", "seal.fill", stops.count, 1),
      medal(
        "tour", "World tour", "Visit all 20 destinations", "globe.europe.africa.fill", stops.count,
        20),
      medal(
        "firstTen", "Cleared for treasure", "Finish 10 flights to open the treasure hunt",
        "map.fill", flights, 10),
      medal("veteran", "Frequent flyer", "Finish 100 flights", "airplane", flights, 100),
      medal("skim", "Snow surfer", "Skim the snow and climb back up", "snowflake", skims, 1),
      medal("slalom", "Slalom star", "Clear 3 close calls in one flight", "wind", closeRun, 3),
      medal("precision", "Thread the needle", "Clear 25 close calls", "scope", close, 25),
      medal("coal", "Clean getaway", "Dodge a thrown lump of coal", "shield.fill", dodges, 1),
      medal(
        "collector", "Full stocking", "Collect all five gate items and a candy cane", "gift.fill",
        items.count, 6),
      medal("streak", "On a roll", "Collect 6 gate items in a row", "flame.fill", streak, 6),
      medal("dozen", "Perfect dozen", "Collect 12 gate items in a row", "sparkles", streak, 12),
      medal("surge", "Starlight power", "Trigger 10 Surges", "bolt.fill", surges, 10),
      medal("century", "Century", "Score 100 in one flight", "medal.fill", best, 100),
      medal("record", "Pole position", "Score 250 in one flight", "trophy.fill", best, 250),
      medal(
        "thousand", "Four figures", "Score 1,000 across all flights", "star.fill", points, 1000),
      medal("level", "Captain", "Reach pilot level 10", "crown.fill", level, 10),
      medal(
        "finder", "Treasure seeker", "Catch one destination treasure", "diamond.fill",
        treasures.count, 1),
      medal(
        "vault", "Around the world", "Find all 20 treasures", "globe.americas.fill",
        treasures.count, 20),
    ]
  }

  mutating func record(_ flight: FlightReport) {
    treasures.formUnion(flight.finds)
    flights = min(1_000_000_000, flights + 1)
    points = min(1_000_000_000, points + flight.score)
    gates = min(1_000_000_000, gates + flight.gates)
    best = max(best, flight.score)
    streak = max(streak, flight.streak)
    closeRun = max(closeRun, flight.close)
    close = min(1_000_000_000, close + flight.close)
    skims = min(1_000_000_000, skims + flight.skims)
    dodges = min(1_000_000_000, dodges + flight.dodges)
    surges = min(1_000_000_000, surges + flight.surges)
    items.formUnion(flight.items)
    stops.formUnion(flight.stops)
  }

  private static func key(_ account: String?) -> String {
    guard let account else { return "pilot.local.v1" }
    return "pilot.sharing.v1." + Data(SHA256.hash(data: Data(account.utf8))).base64EncodedString()
  }

  static func load(_ defaults: UserDefaults, account: String? = nil) -> Self {
    guard let data = defaults.data(forKey: key(account)), data.count < 4096,
      let stats = try? JSONDecoder().decode(Self.self, from: data),
      [
        stats.flights, stats.points, stats.best, stats.gates, stats.streak, stats.close,
        stats.closeRun, stats.skims, stats.dodges, stats.surges,
      ].allSatisfy((0...1_000_000_000).contains),
      stats.items.isSubset(of: FlightReport.pickups),
      stats.stops.union(stats.treasures).allSatisfy((0..<20).contains)
    else { return Pilot() }
    return stats
  }

  func save(_ defaults: UserDefaults, account: String? = nil) {
    if let data = try? JSONEncoder().encode(self) {
      defaults.set(data, forKey: Self.key(account))
    }
  }
}
