// SPDX-License-Identifier: MPL-2.0
import Messages
import UIKit

@objc(MessagesViewController)
final class MessagesViewController: MSMessagesAppViewController, MSStickerBrowserViewDataSource, UITableViewDataSource, UITableViewDelegate {

    private struct RichCardOption {
        let title: String
        let subtitle: String?
        let image: UIImage
        let shareURL: URL?
    }

    private let modeControl = UISegmentedControl(items: ["Stickers", "Cards"])
    private let stickerBrowser = MSStickerBrowserView(frame: .zero, stickerSize: .regular)
    private let cardsTable = UITableView(frame: .zero, style: .insetGrouped)
    private let emptyStack = UIStackView()
    private let emptyLabel = UILabel()

    private var stickers: [MSSticker] = []
    private var richCards: [RichCardOption] = []

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .systemBackground
        setupUI()
        reloadSurfaces()
    }

    override func willBecomeActive(with conversation: MSConversation) {
        super.willBecomeActive(with: conversation)
        reloadSurfaces()
    }

    private func setupUI() {
        modeControl.selectedSegmentIndex = 0
        modeControl.translatesAutoresizingMaskIntoConstraints = false
        modeControl.addTarget(self, action: #selector(modeChanged), for: .valueChanged)

        stickerBrowser.translatesAutoresizingMaskIntoConstraints = false
        stickerBrowser.dataSource = self

        cardsTable.translatesAutoresizingMaskIntoConstraints = false
        cardsTable.dataSource = self
        cardsTable.delegate = self
        cardsTable.register(UITableViewCell.self, forCellReuseIdentifier: "CardCell")
        cardsTable.isHidden = true

        emptyLabel.font = .preferredFont(forTextStyle: .subheadline)
        emptyLabel.textColor = .secondaryLabel
        emptyLabel.numberOfLines = 0
        emptyLabel.textAlignment = .center

        var buttonConfig = UIButton.Configuration.tinted()
        buttonConfig.title = "Open Lolly"
        buttonConfig.cornerStyle = .capsule
        let openButton = UIButton(configuration: buttonConfig, primaryAction: UIAction { [weak self] _ in
            guard let url = URL(string: "lolly://design") else { return }
            self?.extensionContext?.open(url, completionHandler: nil)
        })

        emptyStack.axis = .vertical
        emptyStack.alignment = .center
        emptyStack.spacing = 12
        emptyStack.translatesAutoresizingMaskIntoConstraints = false
        emptyStack.addArrangedSubview(emptyLabel)
        emptyStack.addArrangedSubview(openButton)

        view.addSubview(modeControl)
        view.addSubview(stickerBrowser)
        view.addSubview(cardsTable)
        view.addSubview(emptyStack)

        NSLayoutConstraint.activate([
            modeControl.topAnchor.constraint(equalTo: view.safeAreaLayoutGuide.topAnchor, constant: 8),
            modeControl.leadingAnchor.constraint(equalTo: view.leadingAnchor, constant: 16),
            modeControl.trailingAnchor.constraint(equalTo: view.trailingAnchor, constant: -16),

            stickerBrowser.topAnchor.constraint(equalTo: modeControl.bottomAnchor, constant: 8),
            stickerBrowser.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            stickerBrowser.trailingAnchor.constraint(equalTo: view.trailingAnchor),
            stickerBrowser.bottomAnchor.constraint(equalTo: view.bottomAnchor),

            cardsTable.topAnchor.constraint(equalTo: modeControl.bottomAnchor, constant: 8),
            cardsTable.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            cardsTable.trailingAnchor.constraint(equalTo: view.trailingAnchor),
            cardsTable.bottomAnchor.constraint(equalTo: view.bottomAnchor),

            emptyStack.centerXAnchor.constraint(equalTo: view.centerXAnchor),
            emptyStack.centerYAnchor.constraint(equalTo: view.centerYAnchor),
            emptyStack.leadingAnchor.constraint(greaterThanOrEqualTo: view.leadingAnchor, constant: 24),
            emptyStack.trailingAnchor.constraint(lessThanOrEqualTo: view.trailingAnchor, constant: -24)
        ])
    }

    private func reloadSurfaces() {
        let state = SurfacesStore.loadState()
        stickers = loadNativeStickers(from: state.stickers)
        richCards = buildRichCards(from: state)
        stickerBrowser.reloadData()
        cardsTable.reloadData()
        updateVisibility()
    }

    private func loadNativeStickers(from items: [StickerItemV1]) -> [MSSticker] {
        let cacheDir = FileManager.default.temporaryDirectory
            .appendingPathComponent("lolly-imessage-stickers", isDirectory: true)
        try? FileManager.default.createDirectory(at: cacheDir, withIntermediateDirectories: true)

        var loaded: [MSSticker] = []
        for item in items {
            guard let (sourceURL, _) = SurfacesStore.verifiedImageData(
                named: item.imageFile,
                maxBytes: LollySurfacesLimits.maxStickerBytes
            ) else {
                continue
            }
            let stickerFileURL: URL
            if item.imageFile.hasSuffix(".png") {
                stickerFileURL = sourceURL
            } else if let image = SurfacesStore.loadDownsampledImage(
                named: item.imageFile,
                maxBytes: LollySurfacesLimits.maxStickerBytes,
                maxPixelSize: 618
            ), let pngData = image.pngData() {
                let converted = cacheDir.appendingPathComponent("sticker-\(item.id).png", isDirectory: false)
                try? pngData.write(to: converted, options: .atomic)
                stickerFileURL = converted
            } else {
                continue
            }
            if let msSticker = try? MSSticker(contentsOfFileURL: stickerFileURL, localizedDescription: item.label) {
                loaded.append(msSticker)
            }
        }
        return loaded
    }

    private func buildRichCards(from state: SurfacesStateV1) -> [RichCardOption] {
        var out: [RichCardOption] = []
        if let card = state.pinnedCard,
           let image = SurfacesStore.loadDownsampledImage(
               named: card.imageFile,
               maxBytes: LollySurfacesLimits.maxPinnedCardBytes,
               maxPixelSize: 800
           ) {
            out.append(RichCardOption(
                title: card.title,
                subtitle: card.subtitle ?? "Pinned card from Lolly",
                image: image,
                shareURL: SurfacesStore.safeShareURL(webUrl: card.webUrl, deepLink: card.deepLink)
            ))
        }
        for item in state.stickers {
            guard let image = SurfacesStore.loadDownsampledImage(
                named: item.imageFile,
                maxBytes: LollySurfacesLimits.maxStickerBytes,
                maxPixelSize: 640
            ) else {
                continue
            }
            out.append(RichCardOption(
                title: item.label,
                subtitle: "Made with Lolly",
                image: image,
                shareURL: SurfacesStore.safeShareURL(webUrl: item.webUrl, deepLink: item.deepLink)
            ))
        }
        return out
    }

    @objc private func modeChanged() {
        updateVisibility()
    }

    private func updateVisibility() {
        let showingStickers = modeControl.selectedSegmentIndex == 0
        if showingStickers {
            let empty = stickers.isEmpty
            stickerBrowser.isHidden = empty
            cardsTable.isHidden = true
            emptyStack.isHidden = !empty
            emptyLabel.text = "No stickers saved yet. In Lolly, tap Add to stickers on any export or catalog asset to peel and stick graphics here."
        } else {
            let empty = richCards.isEmpty
            stickerBrowser.isHidden = true
            cardsTable.isHidden = empty
            emptyStack.isHidden = !empty
            emptyLabel.text = "No cards ready yet. Pin a card or add a sticker in Lolly to send interactive Lolly cards."
        }
    }

    // MARK: - MSStickerBrowserViewDataSource

    func numberOfStickers(in stickerBrowserView: MSStickerBrowserView) -> Int {
        stickers.count
    }

    func stickerBrowserView(_ stickerBrowserView: MSStickerBrowserView, stickerAt index: Int) -> MSSticker {
        stickers[index]
    }

    // MARK: - Rich Card Table

    func tableView(_ tableView: UITableView, numberOfRowsInSection section: Int) -> Int {
        richCards.count
    }

    func tableView(_ tableView: UITableView, cellForRowAt indexPath: IndexPath) -> UITableViewCell {
        let cell = tableView.dequeueReusableCell(withIdentifier: "CardCell", for: indexPath)
        let card = richCards[indexPath.row]
        var content = cell.defaultContentConfiguration()
        content.text = card.title
        content.secondaryText = card.subtitle
        content.image = card.image
        content.imageProperties.maximumSize = CGSize(width: 56, height: 56)
        content.imageProperties.cornerRadius = 8
        cell.contentConfiguration = content
        cell.accessoryType = .disclosureIndicator
        return cell
    }

    func tableView(_ tableView: UITableView, didSelectRowAt indexPath: IndexPath) {
        tableView.deselectRow(at: indexPath, animated: true)
        guard let conversation = activeConversation else { return }
        let card = richCards[indexPath.row]
        let layout = MSMessageTemplateLayout()
        layout.image = card.image
        layout.caption = card.title
        layout.subcaption = card.subtitle

        let message = MSMessage()
        message.layout = layout
        message.url = card.shareURL ?? URL(string: "https://lolly.tools")
        message.summaryText = card.title
        conversation.insert(message) { [weak self] error in
            if error == nil {
                self?.requestPresentationStyle(.compact)
            }
        }
    }
}
