import SwiftUI

struct Medallion: View {
  let index: Int
  let earned: Bool

  var body: some View {
    Canvas { context, size in
      guard Self.motifs.indices.contains(index) else { return }
      let side = min(size.width, size.height)
      context.translateBy(x: (size.width - side) / 2, y: (size.height - side) / 2)
      context.scaleBy(x: side / 44, y: side / 44)
      let disc = Path(ellipseIn: CGRect(x: 2, y: 2, width: 40, height: 40))
      let ink = Color(red: 1, green: 0.957, blue: 0.714)
      let navy = Color(red: 0.071, green: 0.09, blue: 0.224)
      if earned {
        let enamel = Self.enamels[index % Self.enamels.count]
        context.fill(
          disc,
          with: .radialGradient(
            Gradient(colors: [enamel, navy]), center: CGPoint(x: 17, y: 8),
            startRadius: 0, endRadius: 42))
        context.stroke(disc, with: .color(Color(red: 0.89, green: 0.60, blue: 0.16)), lineWidth: 4)
        context.stroke(
          Path(ellipseIn: CGRect(x: 1, y: 1, width: 42, height: 42)),
          with: .color(ink), lineWidth: 2)
      } else {
        context.fill(disc, with: .color(navy.opacity(0.55)))
        context.stroke(
          disc, with: .color(ink.opacity(0.4)), style: StrokeStyle(lineWidth: 1.5, dash: [3, 3]))
      }
      context.translateBy(x: 6, y: 6)
      context.stroke(
        Self.motifs[index], with: .color(earned ? ink : .white.opacity(0.39)),
        style: StrokeStyle(lineWidth: 2.4, lineCap: .round, lineJoin: .round))
    }
    .shadow(color: .orange.opacity(earned ? 0.5 : 0), radius: 5)
    .accessibilityHidden(true)
  }

  private static let enamels = [
    Color(red: 0.098, green: 0.459, blue: 0.549),
    Color(red: 0.341, green: 0.282, blue: 0.667),
    Color(red: 0.145, green: 0.357, blue: 0.667),
    Color(red: 0.639, green: 0.129, blue: 0.294),
    Color(red: 0.075, green: 0.463, blue: 0.376),
  ]

  private static let motifs = [
    "12 26 m 3 14 l 2 8 8 9 q 9 4 13 6 q 16 2 19 6 q 23 4 24 9 q 30 8 29 14 q 20 26 l h 16 8 m 16 23 l 9 10 m 14 23 l 23 10 m 18 23 l 11 28 m 21 28 l",
    "2 26 m 15 4 l 20 13 l 23 10 l 30 26 l h 9 14 m 14 17 l 17 13 l 20 16 l 20 13 m 24 21 l",
    "11 6 m 12 2 l 20 2 l 21 6 l 11 26 m 12 30 l 20 30 l 21 26 l 27 16 m 27 22.075 22.075 27 16 27 c 9.925 27 5 22.075 5 16 c 5 9.925 9.925 5 16 5 c 22.075 5 27 9.925 27 16 c h 16 9 m 16 17 l 21 19 l",
    "16 11 m 1 3 3 24 11 28 c 16 27 l 21 28 l 29 24 31 3 16 11 c h 16 11 m 16 6 12 4 q 17 8 m 19 2 25 3 q 23 9 17 8 q h 10 15 m 9 19 l",
    "8 28 m 24 28 l 20 13 l 12 13 l h 9 13 m 23 13 l 11 12 m 11 8 l 21 8 l 21 12 l 9 7 m 16 2 l 23 7 l 3 9 m 7 10 l 25 10 m 29 9 l 11 21 m 21 17 l 11 26 m 22 22 l",
    "4 28 m 4 12 l 8 12 l 8 16 l 12 16 l 12 6 l 20 6 l 20 16 l 24 16 l 24 12 l 28 12 l 28 28 l h 16 6 m 16 2 l 23 4 l 16 6 l 13 28 m 13 23 l 13 21.343 14.343 20 16 20 c 17.657 20 19 21.343 19 23 c 19 28 l 16 11 m 16 14 l",
    "16 29 m 16 22 l 16 23 m 7 25 l 9 21 l 3 15 l 7 14 l 7 9 l 13 13 l 12 7 l 14 8 l 16 2 l 18 8 l 20 7 l 19 13 l 25 9 l 25 14 l 29 15 l 23 21 l 25 25 l h",
    "10 17 m 22 17 l 19 22 l 13 22 l h 14 22 m 15 29 l 17 29 l 18 22 l 12 14 m 6 9 14 8 13 3 c 18 5 18 8 18 10 c 22 6 l 25 12 20 14 q h",
    "23 16 m 23 19.866 19.866 23 16 23 c 12.134 23 9 19.866 9 16 c 9 12.134 12.134 9 16 9 c 19.866 9 23 12.134 23 16 c h 16 2 m 16 6 l 16 26 m 16 30 l 2 16 m 6 16 l 26 16 m 30 16 l 6 6 m 9 9 l 23 23 m 26 26 l 6 26 m 9 23 l 23 9 m 26 6 l 16 13 m 19 16 l 16 19 l 13 16 l h",
    "16 10 m 15 4 5 5 q 4 15 10 16 q 4 17 5 27 q 15 28 16 22 q 17 28 27 27 q 28 17 22 16 q 28 15 27 5 q 17 4 16 10 q h 16 10 m 22 16 l 16 22 l 10 16 l h 16 2 m 16 5 l 16 27 m 16 30 l 2 16 m 5 16 l 27 16 m 30 16 l",
    "5 11 m 7 3 l 10 9 l 14 4 l 13 16 l 23 16 l 27 12 l 26 22 l 26 28 l 23 28 l 21 23 l 14 23 l 13 28 l 10 28 l 8 16 l 4 16 l 3 12 l h 9 12 m 10 12 l 15 17 m 18 20 l 21 17 l",
    "20 7 m 20 9.209 18.209 11 16 11 c 13.791 11 12 9.209 12 7 c 12 4.791 13.791 3 16 3 c 18.209 3 20 4.791 20 7 c h 16 11 m 16 29 l 10 15 m 22 15 l 4 19 m 5 27 16 29 q 27 27 28 19 q 3 23 m 4 18 l 9 21 l 23 21 m 28 18 l 29 23 l",
    "7 21 m 7 4 16 4 q 25 4 25 21 q 25 28 16 28 q 7 28 7 21 q h 7 15 m 3 23 l 25 15 m 29 23 l 9 29 m 13 27 l 23 29 m 19 27 l 12 11 m 13 11 l 19 11 m 20 11 l 14 14 m 16 16 l 18 14 l 12 23 m 16 12 20 23 q",
    "7 29 m 10 10 25 4 q 11 19 m 8 11 l 14 15 m 13 6 l 18 11 m 19 4 l 18 11 m 27 10 l 14 16 m 25 15 l 11 21 m 21 20 l 8 26 m 17 25 l 8 24 m 4 17 l",
    "10 6 m 22 6 l 26 6 26 10 q 26 23 l 6 23 l 6 10 l 6 6 10 6 q h 13 6 m 10 3 l 22 3 l 19 6 l 6 16 m 26 16 l 16 8 m 16 16 l 10 20 m 11 20 l 21 20 m 22 20 l 11 23 m 6 29 l 21 23 m 26 29 l 9 27 m 23 27 l",
    "16 5 m 24 -1 24 10 21 12 c 29 7 33 19 25 19 c 31 26 22 33 16 24 c 10 33 1 26 7 19 c -1 19 3 7 11 12 c 8 10 8 -1 16 5 c h 19 17 m 19 18.657 17.657 20 16 20 c 14.343 20 13 18.657 13 17 c 13 15.343 14.343 14 16 14 c 17.657 14 19 15.343 19 17 c h",
    "11 4 m 21 4 l 21 7 l 11 7 l h 11 7 m 2 8 2 21 11 22 c 21 22 l 30 21 30 8 21 7 c h 11 22 m 11 25 l 21 25 l 21 22 l 14 8 m 9 14 14 21 q 18 8 m 23 14 18 21 q 16 25 m 16 30 l",
    "5 28 m 5 13 l 5 8 16 3 q 27 8 27 13 q 27 28 l h 11 28 m 11 17 l 11 14 16 11 q 21 14 21 17 q 21 28 l 3 14 m 9 14 l 23 14 m 29 14 l 16 3 m 16 1 l",
    "16 3 m 21 6 l 27 7 l 28 14 l 30 18 l 25 25 l 16 30 l 7 25 l 2 18 l 4 14 l 5 7 l 11 6 l h 8 10 m 13 12 l 19 12 l 24 10 l 22 19 l 16 25 l 10 19 l h 12 16 m 13 16 l 19 16 m 20 16 l 16 22 m 16 19 l 14 19 m 18 19 l",
    "16 2 m 20 7 l 25 7 l 25 12 l 30 16 l 25 20 l 25 25 l 20 25 l 16 30 l 12 25 l 7 25 l 7 20 l 2 16 l 7 12 l 7 7 l 12 7 l h 16 9 m 9 16 l 16 23 l 23 16 l h 16 15 m 16 17 l",
  ].map { Path($0) ?? Path() }
}
