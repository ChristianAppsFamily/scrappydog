import UIKit

struct TVRoute {
    let id: Int
    let name: String
}

struct TVDog {
    let id: Int
    let name: String
}

enum TVGameCatalog {
    static let routes: [TVRoute] = [
        .init(id: 1, name: "New York"),
        .init(id: 2, name: "Los Angeles"),
        .init(id: 3, name: "London"),
        .init(id: 4, name: "Hawaii"),
        .init(id: 5, name: "Tokyo"),
        .init(id: 6, name: "Alphabet City"),
    ]

    static let dogs: [TVDog] = [
        .init(id: 1, name: "Scrappy Dog"),
        .init(id: 2, name: "Maltese"),
        .init(id: 3, name: "Boxer"),
        .init(id: 4, name: "Bulldog"),
        .init(id: 5, name: "German Shepherd"),
        .init(id: 6, name: "Golden Retriever"),
    ]
}

enum TVAssetStore {
    static func image(relativePath: String) -> UIImage? {
        let root = Bundle.main.resourceURL?
            .appendingPathComponent("scrappy-redesign/assets", isDirectory: true)
        guard let url = root?.appendingPathComponent(relativePath) else { return nil }
        return UIImage(contentsOfFile: url.path)
    }
}
