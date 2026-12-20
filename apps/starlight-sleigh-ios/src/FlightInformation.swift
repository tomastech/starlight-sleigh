import SwiftUI

struct FlightInformation: View {
  private struct Topic: Decodable {
    let title: String
    let text: String
    let gameCenterOnly: Bool?
  }

  private struct Guide: Decodable {
    let contact: String
    let effective: String
    let policy: [Topic]
    let support: [Topic]
  }

  private let guide: Guide
  private let notices: String
  private let close: String
  @Environment(\.dismiss) private var dismiss

  init?(licenses: String, close: String) {
    guard let json = Bundle.main.url(forResource: "Information", withExtension: "json"),
      let data = try? Data(contentsOf: json),
      let guide = try? JSONDecoder().decode(Guide.self, from: data),
      let license = Bundle.main.url(forResource: "Earcut", withExtension: "txt"),
      let earcut = try? String(contentsOf: license, encoding: .utf8)
    else { return nil }
    self.guide = guide
    self.close = close
    notices = licenses + "\n\nMapbox Earcut\n" + earcut
  }

  var body: some View {
    NavigationStack {
      ScrollView {
        VStack(alignment: .leading, spacing: 22) {
          Label("Starlight Sleigh", systemImage: "snowflake")
            .font(.system(.title2, design: .rounded, weight: .bold))
            .foregroundStyle(.yellow)
            .accessibilityAddTraits(.isHeader)
          VStack(alignment: .leading, spacing: 12) {
            contact
            Divider()
            NavigationLink {
              ScrollView {
                VStack(alignment: .leading, spacing: 20) {
                  Text("Effective \(guide.effective)").foregroundStyle(.secondary)
                  topics(guide.policy)
                  contact
                }.padding(20)
              }
              .navigationTitle("Privacy policy")
            } label: {
              Label("Privacy policy", systemImage: "hand.raised.fill")
                .frame(maxWidth: .infinity, minHeight: 44, alignment: .leading)
            }
            .accessibilityIdentifier("information.policy")
            Divider()
            NavigationLink {
              ScrollView {
                Text(verbatim: notices).font(.footnote).textSelection(.enabled).padding(20)
              }
              .navigationTitle("Licenses")
            } label: {
              Label("Licenses", systemImage: "doc.text")
                .frame(maxWidth: .infinity, minHeight: 44, alignment: .leading)
            }
            .accessibilityIdentifier("information.licenses")
          }
          .padding(16)
          .background(.white.opacity(0.08), in: RoundedRectangle(cornerRadius: 18))
          topics(guide.support)
        }
        .padding(20)
      }
      .background(Color(red: 0.035, green: 0.078, blue: 0.19).ignoresSafeArea())
      .navigationTitle("Privacy & support")
      .navigationBarTitleDisplayMode(.inline)
      .toolbar {
        ToolbarItem(placement: .confirmationAction) {
          Button(close) { dismiss() }.accessibilityIdentifier("information.close")
        }
      }
    }
    .tint(Color(red: 1, green: 0.85, blue: 0.47))
    .preferredColorScheme(.dark)
  }

  private var contact: some View {
    VStack(alignment: .leading, spacing: 4) {
      Text("Contact support").font(.headline)
      Text(verbatim: guide.contact).textSelection(.enabled)
      if let email = URL(string: "mailto:" + guide.contact) {
        Link(destination: email) {
          Label("Email support", systemImage: "envelope.fill").frame(minHeight: 44)
        }
      }
    }
  }

  private func topics(_ items: [Topic]) -> some View {
    #if GAME_CENTER
      let visible = items
    #else
      let visible = items.filter { $0.gameCenterOnly != true }
    #endif
    return ForEach(visible, id: \.title) { item in
      VStack(alignment: .leading, spacing: 6) {
        Text(item.title).font(.headline).accessibilityAddTraits(.isHeader)
        Text(item.text).fixedSize(horizontal: false, vertical: true)
      }
    }
  }
}
