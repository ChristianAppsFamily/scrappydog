import Foundation
import StoreKit

@MainActor
final class PurchaseController {
    static let removeAdsProductID = "com.ChristianAppEmpire.scrappydog.removeads"
    static let removeAdsFallbackPrice = "$2.99"

    private(set) var removeAdsProduct: Product?
    private(set) var adsRemoved = false
    private(set) var isPurchasing = false
    private(set) var lastErrorMessage: String?
    private var updatesTask: Task<Void, Never>?

    var removeAdsDisplayPrice: String {
        removeAdsProduct?.displayPrice ?? Self.removeAdsFallbackPrice
    }

    var onEntitlementsChanged: ((Bool) -> Void)?

    func start() {
        updatesTask?.cancel()
        updatesTask = Task { await listenForTransactions() }
        Task {
            await loadProducts()
            await refreshEntitlements()
        }
    }

    func loadProducts() async {
        do {
            let products = try await Product.products(for: [Self.removeAdsProductID])
            removeAdsProduct = products.first { $0.id == Self.removeAdsProductID }
        } catch {
            lastErrorMessage = "Unable to load products."
        }
    }

    @discardableResult
    func purchaseRemoveAds() async -> Bool {
        var product = removeAdsProduct
        if product == nil {
            await loadProducts()
            product = removeAdsProduct
        }
        guard let product else {
            lastErrorMessage = "Product unavailable. Try again later."
            return false
        }

        isPurchasing = true
        defer { isPurchasing = false }

        do {
            let result = try await product.purchase()
            switch result {
            case .success(let verification):
                guard case .verified(let transaction) = verification else {
                    lastErrorMessage = "Purchase could not be verified."
                    return false
                }
                await transaction.finish()
                await refreshEntitlements()
                return adsRemoved
            case .userCancelled, .pending:
                return false
            @unknown default:
                return false
            }
        } catch {
            lastErrorMessage = "Purchase failed. Please try again."
            return false
        }
    }

    @discardableResult
    func restore() async -> Bool {
        do {
            try await AppStore.sync()
            await refreshEntitlements()
            return adsRemoved
        } catch {
            lastErrorMessage = "Unable to restore purchases."
            return false
        }
    }

    @discardableResult
    func refreshEntitlements() async -> Bool {
        var removed = false
        for await result in Transaction.currentEntitlements {
            guard case .verified(let transaction) = result else { continue }
            if transaction.productID == Self.removeAdsProductID {
                removed = true
            }
        }
        if adsRemoved != removed {
            adsRemoved = removed
            onEntitlementsChanged?(removed)
        } else {
            adsRemoved = removed
        }
        return adsRemoved
    }

    private func listenForTransactions() async {
        for await result in Transaction.updates {
            guard case .verified(let transaction) = result else { continue }
            await transaction.finish()
            await refreshEntitlements()
        }
    }
}
