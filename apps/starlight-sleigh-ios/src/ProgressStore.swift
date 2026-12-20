import Foundation

final class ProgressStore {
  private struct Season: Codable {
    var name: String
    var best: Int
    var rivals: [Int]

    var valid: Bool {
      let scores = 0..<100_000_000
      return scores.contains(best) && rivals.count == 9 && rivals.allSatisfy(scores.contains)
        && name.first != " "
        && name.range(of: #"\A[\p{L}\p{M}\p{N}' -]{1,14}\z"#, options: .regularExpression) != nil
    }
  }

  private static let access = NSLock()
  private static let languages: Set<String> = [
    "auto", "en", "fr", "es", "de", "it", "pt", "id", "lt", "ru", "ar", "hi", "ja", "ko", "zh",
    "zh-TW",
  ]
  private let file: URL

  init(directory: URL = URL.applicationSupportDirectory) {
    file = directory.appending(path: "sleigh-progress-v1.json")
  }

  var snapshot: [String: String] {
    Self.access.withLock { read() ?? [:] }
  }

  @discardableResult
  func save(key: String, value: String) -> Bool {
    Self.access.withLock {
      guard var current = read(),
        let next = validated(key: key, value: value, previous: current[key])
      else { return false }
      if current[key] == next { return true }
      current[key] = next
      do {
        try FileManager.default.createDirectory(
          at: file.deletingLastPathComponent(), withIntermediateDirectories: true)
        try JSONEncoder().encode(current).write(to: file, options: .atomic)
        return true
      } catch {
        return false
      }
    }
  }

  private func read() -> [String: String]? {
    do {
      let data = try Data(contentsOf: file)
      guard let records = try JSONSerialization.jsonObject(with: data) as? [String: Any]
      else { return nil }
      var result: [String: String] = [:]
      for (key, value) in records {
        if let text = value as? String {
          result[key] = validated(key: key, value: text)
        }
      }
      return result
    } catch CocoaError.fileReadNoSuchFile {
      return [:]
    } catch {
      return nil
    }
  }

  private func validated(key: String, value: String, previous: String? = nil) -> String? {
    guard key.utf8.count <= 18, value.utf8.count <= 512 else { return nil }
    switch key {
    case "sleigh.mute":
      return value == "0" || value == "1" ? value : nil
    case "sleigh.language":
      return Self.languages.contains(value) ? value : nil
    default:
      let decoder = JSONDecoder()
      guard
        key.range(of: #"\Asleigh\.season\.[1-9][0-9]{3}\z"#, options: .regularExpression) != nil,
        var season = try? decoder.decode(Season.self, from: Data(value.utf8)), season.valid
      else { return nil }
      if let previous, let old = try? decoder.decode(Season.self, from: Data(previous.utf8)) {
        if season.best < old.best { season.name = old.name }
        season.best = max(season.best, old.best)
        season.rivals = zip(season.rivals, old.rivals).map(max)
      }
      let encoder = JSONEncoder()
      encoder.outputFormatting = .sortedKeys
      guard let data = try? encoder.encode(season) else { return nil }
      return String(decoding: data, as: UTF8.self)
    }
  }
}
