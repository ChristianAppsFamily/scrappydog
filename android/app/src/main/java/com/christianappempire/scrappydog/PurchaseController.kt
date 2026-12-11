package com.christianappempire.scrappydog

import android.app.Activity
import android.content.Context
import com.android.billingclient.api.AcknowledgePurchaseParams
import com.android.billingclient.api.BillingClient
import com.android.billingclient.api.BillingClientStateListener
import com.android.billingclient.api.BillingFlowParams
import com.android.billingclient.api.BillingResult
import com.android.billingclient.api.PendingPurchasesParams
import com.android.billingclient.api.ProductDetails
import com.android.billingclient.api.Purchase
import com.android.billingclient.api.PurchasesUpdatedListener
import com.android.billingclient.api.QueryProductDetailsParams
import com.android.billingclient.api.QueryPurchasesParams

class PurchaseController(
    context: Context,
    private val onEntitlementsChanged: (Boolean) -> Unit,
) : PurchasesUpdatedListener {

    companion object {
        const val REMOVE_ADS_PRODUCT_ID = "com.christianappempire.scrappydog.removeads"
        const val FALLBACK_PRICE = "$2.99"
    }

    private val prefs = context.getSharedPreferences("scrappy_purchases", Context.MODE_PRIVATE)
    private var productDetails: ProductDetails? = null
    var adsRemoved: Boolean = prefs.getBoolean("ads_removed", false)
        private set
    var lastErrorMessage: String? = null
    var displayPrice: String = FALLBACK_PRICE
        private set

    private val billingClient = BillingClient.newBuilder(context)
        .setListener(this)
        .enablePendingPurchases(
            PendingPurchasesParams.newBuilder().enableOneTimeProducts().build()
        )
        .build()

    fun start() {
        billingClient.startConnection(object : BillingClientStateListener {
            override fun onBillingSetupFinished(result: BillingResult) {
                if (result.responseCode == BillingClient.BillingResponseCode.OK) {
                    queryProduct()
                    refreshPurchases()
                } else {
                    lastErrorMessage = "Billing unavailable."
                }
            }

            override fun onBillingServiceDisconnected() {
                // Next purchase/restore will reconnect via existing client state.
            }
        })
    }

    fun purchase(activity: Activity) {
        val details = productDetails
        if (details == null) {
            lastErrorMessage = "Product unavailable. Try again later."
            onEntitlementsChanged(adsRemoved)
            return
        }
        val productParams = BillingFlowParams.ProductDetailsParams.newBuilder()
            .setProductDetails(details)
            .build()
        val flowParams = BillingFlowParams.newBuilder()
            .setProductDetailsParamsList(listOf(productParams))
            .build()
        billingClient.launchBillingFlow(activity, flowParams)
    }

    fun restore() {
        refreshPurchases(forceStatus = true)
    }

    private fun queryProduct() {
        val product = QueryProductDetailsParams.Product.newBuilder()
            .setProductId(REMOVE_ADS_PRODUCT_ID)
            .setProductType(BillingClient.ProductType.INAPP)
            .build()
        val params = QueryProductDetailsParams.newBuilder()
            .setProductList(listOf(product))
            .build()
        billingClient.queryProductDetailsAsync(params) { result, detailsList ->
            if (result.responseCode != BillingClient.BillingResponseCode.OK) return@queryProductDetailsAsync
            productDetails = detailsList.firstOrNull()
            displayPrice = productDetails?.oneTimePurchaseOfferDetails?.formattedPrice ?: FALLBACK_PRICE
            onEntitlementsChanged(adsRemoved)
        }
    }

    private fun refreshPurchases(forceStatus: Boolean = false) {
        val params = QueryPurchasesParams.newBuilder()
            .setProductType(BillingClient.ProductType.INAPP)
            .build()
        billingClient.queryPurchasesAsync(params) { result, purchases ->
            if (result.responseCode != BillingClient.BillingResponseCode.OK) {
                if (forceStatus) {
                    lastErrorMessage = "Unable to restore purchases."
                    onEntitlementsChanged(adsRemoved)
                }
                return@queryPurchasesAsync
            }
            val owned = purchases.any { purchase ->
                purchase.products.contains(REMOVE_ADS_PRODUCT_ID) &&
                    purchase.purchaseState == Purchase.PurchaseState.PURCHASED
            }
            purchases.filter {
                it.products.contains(REMOVE_ADS_PRODUCT_ID) &&
                    it.purchaseState == Purchase.PurchaseState.PURCHASED &&
                    !it.isAcknowledged
            }.forEach { acknowledge(it) }
            setAdsRemoved(owned)
            if (forceStatus && !owned) {
                lastErrorMessage = "none"
            }
            onEntitlementsChanged(adsRemoved)
        }
    }

    override fun onPurchasesUpdated(result: BillingResult, purchases: MutableList<Purchase>?) {
        when (result.responseCode) {
            BillingClient.BillingResponseCode.OK -> {
                purchases.orEmpty().forEach { purchase ->
                    if (purchase.products.contains(REMOVE_ADS_PRODUCT_ID) &&
                        purchase.purchaseState == Purchase.PurchaseState.PURCHASED
                    ) {
                        if (!purchase.isAcknowledged) acknowledge(purchase)
                        setAdsRemoved(true)
                    }
                }
                onEntitlementsChanged(adsRemoved)
            }
            BillingClient.BillingResponseCode.USER_CANCELED -> {
                lastErrorMessage = "cancelled"
                onEntitlementsChanged(adsRemoved)
            }
            else -> {
                lastErrorMessage = "Purchase failed. Please try again."
                onEntitlementsChanged(adsRemoved)
            }
        }
    }

    private fun acknowledge(purchase: Purchase) {
        val params = AcknowledgePurchaseParams.newBuilder()
            .setPurchaseToken(purchase.purchaseToken)
            .build()
        billingClient.acknowledgePurchase(params) { }
    }

    private fun setAdsRemoved(removed: Boolean) {
        adsRemoved = removed
        prefs.edit().putBoolean("ads_removed", removed).apply()
    }
}
