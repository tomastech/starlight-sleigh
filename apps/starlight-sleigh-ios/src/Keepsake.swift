import ImageIO
import UIKit
import UniformTypeIdentifiers
import WebKit

@MainActor
final class Keepsake: UIViewController, UIDocumentPickerDelegate,
  UIAdaptivePresentationControllerDelegate
{
  private let card = UIImageView()
  private let closeButton = UIButton(type: .close)
  private let saveButton = UIButton(type: .system)
  private let shareButton = UIButton(type: .system)
  private let errorLabel = UILabel()
  private let background = CAGradientLayer()
  private let gold = UIColor(red: 1, green: 220 / 255, blue: 138 / 255, alpha: 1)
  private var completion: ((Bool) -> Void)?
  private var exportURL: URL?
  private static let exports = FileManager.default.temporaryDirectory.appending(
    path: "Sleigh-Keepsakes")

  static func clearAbandonedExports() {
    try? FileManager.default.removeItem(at: exports)
  }

  func present(
    png: Data, from view: WKWebView, summary: String, language: String, save: String, share: String,
    close: String, failure: String,
    completion: @escaping (Bool) -> Void
  ) {
    guard self.completion == nil, let host = view.window?.rootViewController,
      host.presentedViewController == nil, !host.isBeingDismissed,
      let image = Self.decode(png)
    else {
      completion(false)
      return
    }
    self.completion = completion
    modalPresentationStyle = .formSheet
    preferredContentSize = CGSize(width: 520, height: 780)
    loadViewIfNeeded()
    card.image = image
    card.accessibilityLabel = "Starlight Sleigh, " + summary
    for element: UIView in [card, closeButton, saveButton, shareButton, errorLabel] {
      element.accessibilityLanguage = language
    }
    closeButton.accessibilityLabel = close
    saveButton.configuration?.title = save
    shareButton.configuration?.title = share
    errorLabel.text = failure
    errorLabel.isHidden = true
    host.present(self, animated: true)
    presentationController?.delegate = self
  }

  private static func decode(_ data: Data) -> UIImage? {
    guard data.count <= 8 * 1024 * 1024,
      let source = CGImageSourceCreateWithData(data as CFData, nil),
      CGImageSourceGetType(source) as String? == UTType.png.identifier,
      CGImageSourceGetCount(source) == 1, CGImageSourceGetStatus(source) == .statusComplete,
      let info = CGImageSourceCopyPropertiesAtIndex(source, 0, nil) as? [CFString: Any],
      info[kCGImagePropertyPixelWidth] as? Int == 1200,
      info[kCGImagePropertyPixelHeight] as? Int == 1500,
      let image = CGImageSourceCreateImageAtIndex(
        source, 0, [kCGImageSourceShouldCacheImmediately: true] as CFDictionary),
      CGImageSourceGetStatusAtIndex(source, 0) == .statusComplete,
      image.width == 1200, image.height == 1500
    else { return nil }
    return UIImage(cgImage: image)
  }

  override func viewDidLoad() {
    super.viewDidLoad()
    overrideUserInterfaceStyle = .dark
    view.backgroundColor = UIColor(red: 10 / 255, green: 15 / 255, blue: 41 / 255, alpha: 1)
    background.colors = [
      UIColor(red: 41 / 255, green: 57 / 255, blue: 104 / 255, alpha: 1).cgColor,
      UIColor(red: 13 / 255, green: 21 / 255, blue: 54 / 255, alpha: 1).cgColor,
    ]
    view.layer.insertSublayer(background, at: 0)
    card.contentMode = .scaleAspectFit
    card.isAccessibilityElement = true
    card.accessibilityIdentifier = "keepsake.preview"
    card.setContentCompressionResistancePriority(.defaultLow, for: .vertical)
    card.setContentCompressionResistancePriority(.defaultLow, for: .horizontal)
    closeButton.accessibilityIdentifier = "keepsake.close"
    closeButton.addTarget(self, action: #selector(closePreview), for: .touchUpInside)
    errorLabel.accessibilityIdentifier = "keepsake.error"
    errorLabel.textColor = gold
    errorLabel.font = .preferredFont(forTextStyle: .callout)
    errorLabel.adjustsFontForContentSizeCategory = true
    errorLabel.numberOfLines = 0
    errorLabel.textAlignment = .center
    for (button, icon, key) in [
      (saveButton, "folder", "keepsake.save"),
      (shareButton, "square.and.arrow.up", "keepsake.share"),
    ] {
      var style = UIButton.Configuration.filled()
      style.cornerStyle = .capsule
      style.image = UIImage(systemName: icon)
      style.imagePadding = 8
      style.titleLineBreakMode = .byWordWrapping
      style.baseForegroundColor = UIColor(red: 1, green: 245 / 255, blue: 213 / 255, alpha: 1)
      style.baseBackgroundColor =
        button === shareButton
        ? UIColor(red: 204 / 255, green: 16 / 255, blue: 43 / 255, alpha: 1) : view.backgroundColor
      style.background.strokeColor = gold
      style.background.strokeWidth = 1.5
      button.configuration = style
      button.accessibilityIdentifier = key
      button.heightAnchor.constraint(greaterThanOrEqualToConstant: 48).isActive = true
      button.addTarget(self, action: #selector(exportCard), for: .touchUpInside)
    }
    let buttons = UIStackView(arrangedSubviews: [saveButton, shareButton])
    buttons.spacing = 12
    buttons.distribution = .fillEqually
    let stack = UIStackView(arrangedSubviews: [card, errorLabel, buttons])
    stack.axis = .vertical
    stack.spacing = 16
    let scroll = UIScrollView()
    view.addSubview(closeButton)
    view.addSubview(scroll)
    scroll.addSubview(stack)
    for child in [closeButton, scroll, stack] {
      child.translatesAutoresizingMaskIntoConstraints = false
    }
    let safe = view.safeAreaLayoutGuide
    let fill = stack.heightAnchor.constraint(equalTo: scroll.frameLayoutGuide.heightAnchor)
    fill.priority = .defaultHigh
    NSLayoutConstraint.activate([
      closeButton.trailingAnchor.constraint(equalTo: safe.trailingAnchor, constant: -12),
      closeButton.topAnchor.constraint(equalTo: safe.topAnchor, constant: 4),
      closeButton.widthAnchor.constraint(equalToConstant: 44),
      closeButton.heightAnchor.constraint(equalToConstant: 44),
      scroll.topAnchor.constraint(equalTo: closeButton.bottomAnchor, constant: 4),
      scroll.bottomAnchor.constraint(equalTo: safe.bottomAnchor, constant: -16),
      scroll.leadingAnchor.constraint(equalTo: safe.leadingAnchor, constant: 16),
      scroll.trailingAnchor.constraint(equalTo: safe.trailingAnchor, constant: -16),
      stack.widthAnchor.constraint(equalTo: scroll.frameLayoutGuide.widthAnchor),
      stack.topAnchor.constraint(equalTo: scroll.contentLayoutGuide.topAnchor),
      stack.bottomAnchor.constraint(equalTo: scroll.contentLayoutGuide.bottomAnchor),
      stack.leadingAnchor.constraint(equalTo: scroll.contentLayoutGuide.leadingAnchor),
      stack.trailingAnchor.constraint(equalTo: scroll.contentLayoutGuide.trailingAnchor),
      card.heightAnchor.constraint(greaterThanOrEqualToConstant: 150),
      fill,
    ])
  }

  override func viewDidLayoutSubviews() {
    super.viewDidLayoutSubviews()
    background.frame = view.bounds
  }

  @objc private func closePreview() {
    dismiss(animated: true) { self.finish() }
  }

  private func finish() {
    endExport()
    card.image = nil
    let done = completion
    completion = nil
    done?(true)
  }

  func presentationControllerDidDismiss(_ presentationController: UIPresentationController) {
    if presentationController.presentedViewController === self { finish() } else { endExport() }
  }

  @objc private func exportCard(_ sender: UIButton) {
    guard presentedViewController == nil, exportURL == nil, !isBeingDismissed else { return }
    errorLabel.isHidden = true
    let directory = Self.exports.appending(path: UUID().uuidString)
    let file = directory.appendingPathComponent("Starlight-Sleigh.png")
    do {
      guard let png = card.image?.pngData() else { throw CocoaError(.fileWriteUnknown) }
      try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
      exportURL = file
      try png.write(to: file, options: [.atomic, .completeFileProtection])
    } catch {
      endExport(failed: true)
      return
    }
    if sender === saveButton {
      let picker = UIDocumentPickerViewController(forExporting: [file], asCopy: true)
      picker.delegate = self
      present(picker, animated: true)
      picker.presentationController?.delegate = self
    } else {
      let activity = UIActivityViewController(activityItems: [file], applicationActivities: nil)
      activity.excludedActivityTypes = [.saveToCameraRoll]
      activity.popoverPresentationController?.sourceView = sender
      activity.popoverPresentationController?.sourceRect = sender.bounds
      activity.completionWithItemsHandler = { [weak self] _, _, _, error in
        guard let self, self.exportURL == file else { return }
        self.endExport(failed: error != nil)
      }
      present(activity, animated: true)
    }
    sender.isEnabled = false
  }

  func documentPicker(_ controller: UIDocumentPickerViewController, didPickDocumentsAt urls: [URL])
  {
    endExport(failed: urls.isEmpty)
  }

  func documentPickerWasCancelled(_ controller: UIDocumentPickerViewController) {
    endExport()
  }

  private func endExport(failed: Bool = false) {
    if let exportURL {
      try? FileManager.default.removeItem(at: exportURL.deletingLastPathComponent())
    }
    exportURL = nil
    saveButton.isEnabled = true
    shareButton.isEnabled = true
    if failed {
      errorLabel.isHidden = false
      UIAccessibility.post(notification: .announcement, argument: errorLabel.text)
    }
  }
}
