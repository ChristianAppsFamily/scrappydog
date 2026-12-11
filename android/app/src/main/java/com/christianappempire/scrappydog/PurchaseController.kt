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
    private val onEntitlementsChanged: (Boolean, Boolean) -> Unit,
) : PurchasesUpdatedListener {

    companion object {
        const val REMOVE_ADS_PRODUCT_ID = "com.christianappempire.scrappydog.removeads"
        const val PRO_PRODUCT_ID = "com.christianappempire.scrappydog.pro"
        const val REMOVE_ADS_FALLBACK = "$4.99"
        const val PRO_FALLBACK = "$9.99"
    }

    private val prefs = context.getSharedPreferences("scrappy_purchases", Context.MODE_PRIVATE)
    private var removeAdsDetails: ProductDetails? = null
    private var proDetails: ProductDetails? = null
    var adsRemoved: Boolean = prefs.getBoolean("ads_removed", false)
        private set
    var isPro: Boolean = prefs.getBoolean("is_pro", false)
        private set
    var lastErrorMessage: String? = null
    var displayPrice: String = REMOVE_ADS_FALLBACK
        private set
    var proDisplayPrice: String = PRO_FALLBACK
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
                    queryProducts()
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

    fun purchaseRemoveAds(activity: Activity) {
        launchPurchase(activity, removeAdsDetails)
    }

    fun purchasePro(activity: Activity) {
        launchPurchase(activity, proDetails)
    }

    fun purchase(activity: Activity) {
        purchaseRemoveAds(activity)
    }

    fun restore() {
        refreshPurchases(forceStatus = true)
    }

    private fun launchPurchase(activity: Activity, details: ProductDetails?) {
        if (details == null) {
            lastErrorMessage = "Product unavailable. Try again later."
            onEntitlementsChanged(adsRemoved, isPro)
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

    private fun queryProducts() {
        val products = listOf(
            QueryProductDetailsParams.Product.newBuilder()
                .setProductId(REMOVE_ADS_PRODUCT_ID)
                .setProductType(BillingClient.ProductType.INAPP)
                .build(),
            QueryProductDetailsParams.Product.newBuilder()
                .setProductId(PRO_PRODUCT_ID)
                .setProductType(BillingClient.ProductType.INAPP)
                .build(),
        )
        val params = QueryProductDetailsParams.newBuilder()
            .setProductList(products)
            .build()
        billingClient.queryProductDetailsAsync(params) { result, detailsList ->
            if (result.responseCode != BillingClient.BillingResponseCode.OK) return@queryProductDetailsAsync
            removeAdsDetails = detailsList.firstOrNull { it.productId == REMOVE_ADS_PRODUCT_ID }
            proDetails = detailsList.firstOrNull { it.productId == PRO_PRODUCT_ID }
            displayPrice = removeAdsDetails?.oneTimePurchaseOfferDetails?.formattedPrice ?: REMOVE_ADS_FALLBACK
            proDisplayPrice = proDetails?.oneTimePurchaseOfferDetails?.formattedPrice ?: PRO_FALLBACK
            onEntitlementsChanged(adsRemoved, isPro)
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
                    onEntitlementsChanged(adsRemoved, isPro)
                }
                return@queryPurchasesAsync
            }
            var ownedAds = false
            var ownedPro = false
            purchases.forEach { purchase ->
                if (purchase.purchaseState != Purchase.PurchaseState.PURCHASED) return@forEach
                if (purchase.products.contains(PRO_PRODUCT_ID)) {
                    ownedPro = true
                    ownedAds = true
                    if (!purchase.isAcknowledged) acknowledge(purchase)
                }
                if (purchase.products.contains(REMOVE_ADS_PRODUCT_ID)) {
                    ownedAds = true
                    if (!purchase.isAcknowledged) acknowledge(purchase)
                }
            }
            setEntitlements(ownedAds, ownedPro)
            if (forceStatus && !ownedAds && !ownedPro) {
                lastErrorMessage = "none"
            }
            onEntitlementsChanged(adsRemoved, isPro)
        }
    }

    override fun onPurchasesUpdated(result: BillingResult, purchases: MutableList<Purchase>?) {
        when (result.responseCode) {
            BillingClient.BillingResponseCode.OK -> {
                var ownedAds = adsRemoved
                var ownedPro = isPro
                purchases.orEmpty().forEach { purchase ->
                    if (purchase.purchaseState != Purchase.PurchaseState.PURCHASED) return@forEach
                    if (purchase.products.contains(PRO_PRODUCT_ID)) {
                        ownedPro = true
                        ownedAds = true
                        if (!purchase.isAcknowledged) acknowledge(purchase)
                    }
                    if (purchase.products.contains(REMOVE_ADS_PRODUCT_ID)) {
                        ownedAds = true
                        if (!purchase.isAcknowledged) acknowledge(purchase)
                    }
                }
                setEntitlements(ownedAds, ownedPro)
                onEntitlementsChanged(adsRemoved, isPro)
            }
            BillingClient.BillingResponseCode.USER_CANCELED -> {
                lastErrorMessage = "cancelled"
                onEntitlementsChanged(adsRemoved, isPro)
            }
            else -> {
                lastErrorMessage = "Purchase failed. Please try again."
                onEntitlementsChanged(adsRemoved, isPro)
            }
        }
    }

    private fun acknowledge(purchase: Purchase) {
        val params = AcknowledgePurchaseParams.newBuilder()
            .setPurchaseToken(purchase.purchaseToken)
            .build()
        billingClient.acknowledgePurchase(params) { }
    }

    private fun setEntitlements(removed: Boolean, pro: Boolean) {
        adsRemoved = removed || pro
        isPro = pro
        prefs.edit()
            .putBoolean("ads_removed", adsRemoved)
            .putBoolean("is_pro", isPro)
            .apply()
    }
}
