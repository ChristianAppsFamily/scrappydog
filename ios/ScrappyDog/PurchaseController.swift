import Foundation
import StoreKit

@MainActor
final class PurchaseController {
    static let removeAdsProductID = "com.ChristianAppEmpire.scrappydog.removeads"
    static let proProductID = "com.ChristianAppEmpire.scrappydog.pro"
    static let removeAdsFallbackPrice = "$4.99"
    static let proFallbackPrice = "$9.99"

    private(set) var removeAdsProduct: Product?
    private(set) var proProduct: Product?
    private(set) var adsRemoved = false
    private(set) var isPro = false
    private(set) var isPurchasing = false
    private(set) var lastErrorMessage: String?
    private var updatesTask: Task<Void, Never>?

    var removeAdsDisplayPrice: String {
        removeAdsProduct?.displayPrice ?? Self.removeAdsFallbackPrice
    }

    var proDisplayPrice: String {
        proProduct?.displayPrice ?? Self.proFallbackPrice
    }

    var onEntitlementsChanged: ((Bool, Bool) -> Void)?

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
            let products = try await Product.products(for: [Self.removeAdsProductID, Self.proProductID])
            removeAdsProduct = products.first { $0.id == Self.removeAdsProductID }
            proProduct = products.first { $0.id == Self.proProductID }
        } catch {
            lastErrorMessage = "Unable to load products."
        }
    }

    @discardableResult
    func purchaseRemoveAds() async -> Bool {
        await purchase(product: removeAdsProduct, productID: Self.removeAdsProductID)
    }

    @discardableResult
    func purchasePro() async -> Bool {
        await purchase(product: proProduct, productID: Self.proProductID)
    }

    @discardableResult
    func restore() async -> Bool {
        do {
            try await AppStore.sync()
            await refreshEntitlements()
            return adsRemoved || isPro
        } catch {
            lastErrorMessage = "Unable to restore purchases."
            return false
        }
    }

    @discardableResult
    func refreshEntitlements() async -> Bool {
        var removed = false
        var pro = false
        for await result in Transaction.currentEntitlements {
            guard case .verified(let transaction) = result else { continue }
            if transaction.productID == Self.proProductID {
                pro = true
                removed = true
            } else if transaction.productID == Self.removeAdsProductID {
                removed = true
            }
        }
        let changed = adsRemoved != removed || isPro != pro
        adsRemoved = removed
        isPro = pro
        if changed {
            onEntitlementsChanged?(adsRemoved, isPro)
        }
        return adsRemoved || isPro
    }

    private func purchase(product: Product?, productID: String) async -> Bool {
        var resolved = product
        if resolved == nil {
            await loadProducts()
            resolved = productID == Self.proProductID ? proProduct : removeAdsProduct
        }
        guard let resolved else {
            lastErrorMessage = "Product unavailable. Try again later."
            return false
        }

        isPurchasing = true
        defer { isPurchasing = false }

        do {
            let result = try await resolved.purchase()
            switch result {
            case .success(let verification):
                guard case .verified(let transaction) = verification else {
                    lastErrorMessage = "Purchase could not be verified."
                    return false
                }
                await transaction.finish()
                await refreshEntitlements()
                if productID == Self.proProductID {
                    return isPro
                }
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

    private func listenForTransactions() async {
        for await result in Transaction.updates {
            guard case .verified(let transaction) = result else { continue }
            await transaction.finish()
            await refreshEntitlements()
        }
    }
}
