#if DEBUG && PARITY && targetEnvironment(simulator)
  import WebKit

  @MainActor
  final class Parity: NSObject, WKScriptMessageHandlerWithReply {
    private let landscape = ProcessInfo.processInfo.arguments.contains("-landscape")
    private var stage = "before"
    private var folder: URL {
      URL.documentsDirectory.appending(path: landscape ? "landscape" : "portrait")
    }

    func configure(_ config: WKWebViewConfiguration) {
      config.websiteDataStore = .nonPersistent()
      let resource = Bundle.main.url(forResource: "Parity", withExtension: "js")!
      let script =
        "window.reduceFixture = \(landscape);"
        + (try! String(contentsOf: resource, encoding: .utf8))
      config.userContentController.addUserScript(
        WKUserScript(source: script, injectionTime: .atDocumentStart, forMainFrameOnly: true))
      config.userContentController.addScriptMessageHandler(
        self, contentWorld: .page, name: "snapshot")
    }

    func userContentController(
      _ controller: WKUserContentController, didReceive message: WKScriptMessage,
      replyHandler: @escaping (Any?, String?) -> Void
    ) {
      guard message.frameInfo.isMainFrame, let view = message.webView,
        let name = message.body as? String,
        ["title", "flight", "impact", "map", "podium", "gift"].contains(name)
      else { return replyHandler(nil, "Invalid snapshot") }
      let format = UIGraphicsImageRendererFormat()
      format.scale = 1
      let image = UIGraphicsImageRenderer(bounds: view.bounds, format: format).pngData { _ in
        view.drawHierarchy(in: view.bounds, afterScreenUpdates: true)
      }
      do {
        try image.write(to: folder.appending(path: "ios-\(name).png"), options: .atomic)
        replyHandler(true, nil)
      } catch {
        replyHandler(nil, "Could not save snapshot")
      }
    }

    func run(_ view: WKWebView) async {
      do {
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        let result =
          try await view.callAsyncJavaScript(
            "return JSON.stringify(await window.runParity(stage))", arguments: ["stage": stage],
            in: nil, contentWorld: .page) as! String
        try result.write(
          to: folder.appending(path: "\(stage).json"), atomically: true, encoding: .utf8)
        if stage == "before" {
          stage = "after"
          view.reload()
        } else {
          _ = try await view.evaluateJavaScript(
            """
            const done = document.body.appendChild(document.createElement('button'))
            done.style.cssText = 'position:fixed;top:20%;right:0;z-index:9999'
            done.textContent = 'Parity complete'
            """)
        }
      } catch {
        try? String(describing: error).write(
          to: folder.appending(path: "failure.txt"), atomically: true, encoding: .utf8)
      }
    }
  }
#endif
