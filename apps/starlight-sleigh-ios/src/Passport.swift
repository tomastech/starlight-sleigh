import SwiftUI

struct Passport: View {
  let cities: [String]
  let stamps: Set<Int>
  let title: String
  let hint: String
  let collected: String
  let missing: String
  let close: String
  let firstStamp: String
  let worldTour: String
  let pilot: Pilot
  @ObservedObject var gameCenter: GameCenterService
  @State private var section = 0

  @Environment(\.dismiss) private var dismiss
  @Environment(\.dynamicTypeSize) private var type
  @Environment(\.verticalSizeClass) private var height
  @Environment(\.accessibilityReduceMotion) private var reduceMotion

  private var route: Range<Int> { 0..<min(cities.count, Seal.allCases.count) }
  private var stampCount: Int { stamps.intersection(route).count }
  private var compact: Bool { height == .compact }
  private var columns: [GridItem] {
    let width: CGFloat = type > .large ? 136 : 100
    return [
      GridItem(
        type.isAccessibilitySize ? .flexible() : .adaptive(minimum: width), spacing: 10,
        alignment: .top)
    ]
  }

  var body: some View {
    VStack(spacing: 0) {
      ZStack(alignment: .trailing) {
        if !type.isAccessibilitySize {
          heading.padding(.horizontal, 48)
        }
        Button {
          dismiss()
        } label: {
          Image(systemName: "xmark")
            .font(.system(size: 16, weight: .bold, design: .rounded))
            .foregroundStyle(gold)
            .frame(width: 44, height: 44)
            .background(navy.gradient, in: Circle())
            .overlay(Circle().strokeBorder(gold.opacity(0.85), lineWidth: 1.5))
        }
        .buttonStyle(.plain)
        .accessibilityLabel(close)
        .accessibilityIdentifier("passport.close")
      }
      .frame(maxWidth: .infinity, alignment: .trailing)
      .padding(.horizontal, 16)
      .padding(.top, compact ? 4 : 14)

      Picker(title, selection: $section) {
        Text("Stamps").tag(0)
        Text("Level \(pilot.level)").tag(1).accessibilityLabel("Pilot and medals")
        Text("Treasures").tag(2)
      }.pickerStyle(.segmented).padding(.horizontal, 16).padding(.vertical, 6)
      ScrollView {
        VStack(spacing: compact ? 8 : 14) {
          if type.isAccessibilitySize { heading }
          if section == 1 {
            medals
          } else if section == 2 {
            hunt
          } else {
            progress
            ViewThatFits(in: .horizontal) {
              HStack(spacing: 10) { goals }.fixedSize(horizontal: true, vertical: false)
              VStack(spacing: 8) { goals }
            }
            Text(hint)
              .font(.system(.subheadline, design: .rounded, weight: .medium))
              .foregroundStyle(cream.opacity(0.9))
              .frame(maxWidth: 470)
            LazyVGrid(columns: columns, spacing: compact ? 14 : 22) {
              ForEach(route, id: \.self) { index in
                stamp(index, earned: stamps.contains(index))
              }
            }
            .padding(.top, 8)
          }
        }
        .frame(maxWidth: 716)
        .padding(.horizontal, 16)
        .padding(.vertical, compact ? 8 : 18)
        .frame(maxWidth: .infinity)
      }
      .id(section)
      .scrollBounceBehavior(.basedOnSize)
    }
    .background(
      RadialGradient(
        colors: [
          Color(red: 41 / 255, green: 57 / 255, blue: 104 / 255),
          Color(red: 13 / 255, green: 21 / 255, blue: 54 / 255), navy,
        ],
        center: .top, startRadius: 0, endRadius: 680
      ).ignoresSafeArea()
    )
    .multilineTextAlignment(.center)
    .foregroundStyle(cream)
    .preferredColorScheme(.dark)
    .accessibilityAction(.escape) { dismiss() }
  }

  private var pilotCard: some View {
    let next = Pilot.threshold(pilot.level + 1)
    let floor = Pilot.threshold(pilot.level)
    let fraction = pilot.level == 100 ? 1 : CGFloat(pilot.xp - floor) / CGFloat(next - floor)
    return VStack(spacing: 12) {
      HStack(spacing: 14) {
        ZStack {
          Circle().stroke(cream.opacity(0.13), lineWidth: 5)
          Circle().trim(from: 0, to: fraction)
            .stroke(metal, style: StrokeStyle(lineWidth: 5, lineCap: .round))
            .rotationEffect(.degrees(-90))
          VStack(spacing: 1) {
            Image(systemName: "star.fill").font(.caption2)
            Text(String(pilot.level)).font(.system(.title2, design: .rounded, weight: .black))
          }.foregroundStyle(gold)
        }.frame(width: 64, height: 64)
        VStack(alignment: .leading, spacing: 3) {
          Text(pilot.rank).font(.system(.title2, design: .serif, weight: .bold)).foregroundStyle(
            metal)
          Text(
            pilot.level == 100
              ? "\(pilot.xp) XP" : "\(pilot.xp) XP · \(next - pilot.xp) to level \(pilot.level + 1)"
          )
          .font(.subheadline.monospacedDigit())
        }.multilineTextAlignment(.leading)
        Spacer(minLength: 0)
      }
      .accessibilityElement(children: .ignore)
      .accessibilityLabel("Level \(pilot.level) · \(pilot.rank)")
      .accessibilityValue("\(pilot.xp) XP")
      .accessibilityIdentifier("pilot.level")
      Divider().overlay(gold.opacity(0.35))
      ViewThatFits(in: .horizontal) {
        HStack(spacing: 12) { totals }.fixedSize(horizontal: true, vertical: false)
        VStack(spacing: 8) { totals }
      }
      Text(
        "5 XP per flight, 1 per point and 2 per new personal best point. Each treasure adds 50 XP."
      )
      .font(.footnote).foregroundStyle(cream.opacity(0.8))
    }
    .padding(16)
    .background(Color.indigo.opacity(0.2), in: RoundedRectangle(cornerRadius: 22))
    .overlay(RoundedRectangle(cornerRadius: 22).strokeBorder(gold.opacity(0.48)))
  }

  @ViewBuilder private var totals: some View {
    stat("Flights", pilot.flights)
    stat("Points", pilot.points)
    stat("Best", pilot.best)
    stat("Streak", pilot.streak)
  }

  private func stat(_ label: String, _ number: Int) -> some View {
    VStack(spacing: 3) {
      Text(number.formatted()).font(.system(.headline, design: .rounded, weight: .bold))
        .foregroundStyle(gold)
      Text(label).font(.caption)
    }.frame(minWidth: 51).accessibilityElement(children: .combine)
  }

  private var medals: some View {
    LazyVStack(spacing: 10) {
      pilotCard
      GameCenterPanel(service: gameCenter)
      Text("\(pilot.awards.filter(\.earned).count) / \(pilot.awards.count) medals")
        .font(.system(.headline, design: .serif, weight: .bold))
        .foregroundStyle(metal).padding(.vertical, 6)
      ForEach(pilot.awards) { award in
        let synced = gameCenter.completed.contains(award.id)
        HStack(spacing: 12) {
          ZStack {
            Rosette().fill(award.earned ? gold : cream.opacity(0.16))
            Circle().fill(navy).padding(4)
            Image(systemName: award.icon).font(.body.bold())
              .foregroundStyle(award.earned ? gold : cream.opacity(0.65))
          }.frame(width: 44, height: 44).accessibilityHidden(true)
          VStack(alignment: .leading, spacing: 4) {
            Text(award.name).font(.headline).foregroundStyle(award.earned ? gold : cream)
            Text(award.detail).font(.subheadline).foregroundStyle(cream.opacity(0.8))
            if !award.earned {
              ProgressView(value: award.percent, total: 100).tint(gold)
              if synced {
                Text("On this device · \(award.value) / \(award.goal)").font(
                  .caption.monospacedDigit())
              } else {
                Text("\(award.value) / \(award.goal)").font(.caption.monospacedDigit())
              }
            }
            if synced {
              Label("Earned in Game Center", systemImage: "checkmark.icloud.fill").font(.caption)
                .foregroundStyle(gold)
            }
          }.multilineTextAlignment(.leading)
          Spacer(minLength: 0)
          if award.earned {
            Image(systemName: "checkmark.circle.fill").foregroundStyle(gold).accessibilityLabel(
              collected)
          }
        }
        .padding(12)
        .background(
          award.earned ? gold.opacity(0.09) : navy.opacity(0.55),
          in: RoundedRectangle(cornerRadius: 15)
        )
        .accessibilityElement(children: .combine)
        .accessibilityIdentifier(award.id)
      }
    }
  }

  private var hunt: some View {
    VStack(spacing: 12) {
      Text("\(pilot.treasures.count) / 20")
        .font(.system(.title2, design: .rounded, weight: .bold)).foregroundStyle(metal)
      if pilot.flights < 10 {
        Label("Finish 10 flights to open the treasure hunt", systemImage: "lock.fill")
          .font(.headline).foregroundStyle(gold)
        ProgressView(value: Double(pilot.flights), total: 10).tint(gold)
        Text("\(pilot.flights) / 10").monospacedDigit().accessibilityIdentifier(
          "pilot.huntProgress")
      }
      Text(
        "Each stop hides a gold medallion. Fly through its centre near an arch. Surge won’t pull it in. Find all 20 to fill your vault."
      )
      .font(.subheadline).foregroundStyle(cream.opacity(0.85))
      LazyVGrid(columns: columns, spacing: 20) {
        ForEach(route, id: \.self) { index in
          let found = pilot.treasures.contains(index)
          VStack(spacing: 6) {
            Medallion(index: index, earned: found).frame(width: 56, height: 56)
            Text(Self.relics[index]).font(.subheadline.bold()).foregroundStyle(gold)
            Text(cities[index]).font(.caption)
          }
          .accessibilityElement(children: .ignore)
          .accessibilityLabel(Self.relics[index] + " · " + cities[index])
          .accessibilityValue(found ? collected : missing)
          .accessibilityIdentifier("treasure.\(index)")
        }
      }.padding(.top, 8)
    }
  }

  private static let relics = [
    "Riviera shell", "Alpine peak", "Swiss watch", "Orchard apple", "Fjord lighthouse",
    "Castle tower", "Maple leaf", "Liberty torch", "Sun stone", "Woven flower",
    "Andean llama", "Harbour anchor", "Polar penguin", "Silver fern", "City tram",
    "Sakura blossom", "Silk lantern", "Palace arch", "Savannah lion", "Mosaic star",
  ]

  private var heading: some View {
    Text(title)
      .font(.system(compact ? .title3 : .title, design: .serif, weight: .bold))
      .foregroundStyle(metal)
      .shadow(color: navy, radius: 2, y: 2)
      .frame(maxWidth: .infinity)
      .accessibilityAddTraits(.isHeader)
      .accessibilitySortPriority(1)
  }

  private var progress: some View {
    let value = "\(stampCount) / \(route.count)"
    return VStack(spacing: 10) {
      HStack(spacing: 12) {
        flourish
        Text(value)
          .font(.system(.headline, design: .rounded, weight: .bold).monospacedDigit())
          .fixedSize()
        flourish.rotationEffect(.degrees(180))
      }
      HStack(spacing: 4) {
        ForEach(route, id: \.self) { index in
          Capsule()
            .fill(stamps.contains(index) ? gold : cream.opacity(0.18))
            .frame(height: 5)
        }
      }
    }
    .frame(maxWidth: 390)
    .accessibilityElement(children: .ignore)
    .accessibilityLabel(collected)
    .accessibilityValue(value)
    .accessibilityIdentifier("passport.progress")
  }

  @ViewBuilder private var goals: some View {
    goal(firstStamp, icon: "checkmark.seal.fill", target: 1)
    goal(worldTour, icon: "trophy.fill", target: 20)
  }

  private func goal(_ name: String, icon: String, target: Int) -> some View {
    let earned = stampCount >= target
    let outline = RoundedRectangle(cornerRadius: 16, style: .continuous)
    return HStack(spacing: 7) {
      Image(systemName: earned ? icon : "lock.fill")
      Text(name).fixedSize(horizontal: false, vertical: true)
      Text("\(target)")
        .font(.system(.caption, design: .rounded, weight: .heavy).monospacedDigit())
        .fixedSize()
        .padding(.horizontal, 6)
        .padding(.vertical, 2)
        .foregroundStyle(earned ? navy : cream)
        .background(earned ? gold : cream.opacity(0.14), in: Capsule())
    }
    .font(.system(.subheadline, design: .rounded, weight: .bold))
    .foregroundStyle(earned ? gold : cream.opacity(0.85))
    .padding(.horizontal, 12)
    .padding(.vertical, 7)
    .background(earned ? gold.opacity(0.12) : navy.opacity(0.5), in: outline)
    .overlay(outline.strokeBorder(earned ? gold.opacity(0.8) : cream.opacity(0.28)))
    .accessibilityElement(children: .ignore)
    .accessibilityLabel(name)
    .accessibilityValue(earned ? collected : missing)
    .accessibilityIdentifier("passport.goal.\(target)")
  }

  private var flourish: some View {
    HStack(spacing: 4) {
      Rectangle().fill(
        LinearGradient(colors: [.clear, gold], startPoint: .leading, endPoint: .trailing)
      )
      .frame(height: 1)
      Image(systemName: "sparkle")
        .font(.system(size: 12))
        .foregroundStyle(gold)
        .shadow(color: gold.opacity(0.7), radius: 5)
    }
    .frame(minWidth: 0, maxWidth: .infinity)
  }

  private func stamp(_ index: Int, earned: Bool) -> some View {
    let stop = Seal.allCases[index]
    return VStack(spacing: 8) {
      ZStack {
        if earned {
          Rosette().fill(metal).shadow(color: gold.opacity(0.35), radius: 7)
        } else {
          Circle().strokeBorder(
            cream.opacity(0.45), style: StrokeStyle(lineWidth: 1.5, dash: [3, 3]))
        }
        Circle()
          .fill(
            RadialGradient(
              colors: [stop.tint.opacity(earned ? 1 : 0.3), navy],
              center: .top, startRadius: 5, endRadius: 91)
          )
          .overlay(Circle().inset(by: 3).stroke(earned ? gold : cream.opacity(0.22)))
          .padding(4)
        VStack(spacing: 3) {
          Image(systemName: stop.rawValue)
            .resizable()
            .scaledToFit()
            .frame(width: 37, height: 29)
            .foregroundStyle(earned ? cream : Color(red: 0.70, green: 0.77, blue: 0.9))
            .shadow(color: navy.opacity(0.7), radius: 2, y: 2)
          Text(String(format: "%02d", index + 1))
            .font(.system(size: 11, weight: .heavy, design: .rounded).monospacedDigit())
            .foregroundStyle(earned ? gold : cream.opacity(0.75))
        }
      }
      .frame(width: 84, height: 84)
      .overlay(alignment: .bottomTrailing) {
        Image(systemName: earned ? "checkmark" : "lock.fill")
          .font(.system(size: 11, weight: .heavy))
          .foregroundStyle(earned ? navy : cream)
          .frame(width: 24, height: 24)
          .background(earned ? gold : navy, in: Circle())
          .overlay(Circle().stroke(earned ? cream : cream.opacity(0.45)))
      }
      .accessibilityHidden(true)
      Text(cities[index])
        .font(.system(.subheadline, design: .rounded, weight: .bold))
        .fixedSize(horizontal: false, vertical: true)
        .foregroundStyle(earned ? gold : cream)
    }
    .frame(maxWidth: .infinity)
    .accessibilityElement(children: .ignore)
    .accessibilityLabel(cities[index])
    .accessibilityValue(earned ? collected : missing)
    .accessibilityIdentifier("passport.stamp.\(index)")
    .animation(reduceMotion ? nil : .easeInOut(duration: 0.3), value: earned)
  }
}

private let navy = Color(red: 10 / 255, green: 15 / 255, blue: 41 / 255)
private let cream = Color(red: 1, green: 245 / 255, blue: 213 / 255)
private let gold = Color(red: 1, green: 220 / 255, blue: 138 / 255)
private let metal = LinearGradient(
  colors: [cream, gold, Color(red: 0.94, green: 0.67, blue: 0.28), cream],
  startPoint: .topLeading, endPoint: .bottomTrailing)

private struct Rosette: Shape {
  func path(in rect: CGRect) -> Path {
    let step = Double.pi / 12
    let radius = min(rect.width, rect.height) / 2
    func point(_ angle: Double, _ scale: Double) -> CGPoint {
      CGPoint(
        x: rect.midX + cos(angle) * radius * scale, y: rect.midY + sin(angle) * radius * scale)
    }
    return Path { path in
      path.move(to: point(0, 0.94))
      for i in 1...24 {
        let angle = Double(i) * step
        path.addQuadCurve(to: point(angle, 0.94), control: point(angle - step / 2, 1.06))
      }
      path.closeSubpath()
    }
  }
}

private enum Seal: String, CaseIterable {
  case cagnes = "sailboat.fill"
  case zermatt = "mountain.2.fill"
  case zurich = "clock.fill"
  case obeliai = "tree.fill"
  case bergen = "ferry.fill"
  case edinburgh = "building.columns.fill"
  case quebec = "leaf.fill"
  case newYork = "building.2.fill"
  case mexicoCity = "sun.max.fill"
  case oaxaca = "lizard.fill"
  case cusco = "sunrise.fill"
  case valparaiso = "cablecar.fill"
  case mcmurdo = "snowflake"
  case wellington = "wind"
  case melbourne = "tram.fill"
  case kyoto = "camera.macro"
  case shanghai = "antenna.radiowaves.left.and.right"
  case jaipur = "crown.fill"
  case nairobi = "pawprint.fill"
  case marrakech = "moon.stars.fill"

  var tint: Color {
    switch self {
    case .cagnes, .obeliai, .wellington, .melbourne: Color(red: 0.06, green: 0.62, blue: 0.55)
    case .zermatt, .bergen, .newYork, .mcmurdo: Color(red: 0.16, green: 0.58, blue: 0.85)
    case .zurich, .edinburgh, .valparaiso, .shanghai: Color(red: 0.56, green: 0.39, blue: 0.88)
    case .quebec, .oaxaca, .kyoto, .jaipur: Color(red: 0.89, green: 0.18, blue: 0.36)
    case .mexicoCity, .cusco, .nairobi, .marrakech: Color(red: 0.95, green: 0.44, blue: 0.2)
    }
  }
}
#if GAME_CENTER
  struct GameCenterSheet: View {
    @ObservedObject var service: GameCenterService
    @Environment(\.dismiss) private var dismiss
    var body: some View {
      NavigationStack {
        ScrollView { GameCenterPanel(service: service).padding() }
          .frame(maxWidth: .infinity)
          .background(navy.ignoresSafeArea())
          .toolbar {
            ToolbarItem(placement: .confirmationAction) {
              Button("Done") { dismiss() }.foregroundStyle(gold)
            }
          }
      }.preferredColorScheme(.dark)
    }
  }
#endif
