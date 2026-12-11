import Foundation
import StoreKit

@MainActor
final class TVProPurchases {
    static let shared = TVProPurchases()
    static let proProductID = "com.ChristianAppEmpire.scrappydog.pro"
    static let fallbackPrice = "$9.99"

    private(set) var proProduct: Product?
    private(set) var isPro = false
    private(set) var lastErrorMessage: String?
    private var updatesTask: Task<Void, Never>?

    var proDisplayPrice: String {
        proProduct?.displayPrice ?? Self.fallbackPrice
    }

    var onChanged: (() -> Void)?

    func start() {
        updatesTask?.cancel()
        updatesTask = Task { await listen() }
        Task {
            await loadProducts()
            await refresh()
        }
    }

    func loadProducts() async {
        do {
            let products = try await Product.products(for: [Self.proProductID])
            proProduct = products.first { $0.id == Self.proProductID }
        } catch {
            lastErrorMessage = "Unable to load Pro."
        }
    }

    @discardableResult
    func purchasePro() async -> Bool {
        var product = proProduct
        if product == nil {
            await loadProducts()
            product = proProduct
        }
        guard let product else {
            lastErrorMessage = "Pro unavailable. Try again later."
            return false
        }
        do {
            let result = try await product.purchase()
            switch result {
            case .success(let verification):
                guard case .verified(let transaction) = verification else {
                    lastErrorMessage = "Purchase could not be verified."
                    return false
                }
                await transaction.finish()
                await refresh()
                return isPro
            case .userCancelled, .pending:
                return false
            @unknown default:
                return false
            }
        } catch {
            lastErrorMessage = "Purchase failed."
            return false
        }
    }

    @discardableResult
    func restore() async -> Bool {
        do {
            try await AppStore.sync()
            await refresh()
            return isPro
        } catch {
            lastErrorMessage = "Unable to restore purchases."
            return false
        }
    }

    @discardableResult
    func refresh() async -> Bool {
        var pro = false
        for await result in Transaction.currentEntitlements {
            guard case .verified(let transaction) = result else { continue }
            if transaction.productID == Self.proProductID {
                pro = true
            }
        }
        let changed = isPro != pro
        isPro = pro
        if changed {
            onChanged?()
        }
        return isPro
    }

    private func listen() async {
        for await result in Transaction.updates {
            guard case .verified(let transaction) = result else { continue }
            await transaction.finish()
            await refresh()
        }
    }
}
