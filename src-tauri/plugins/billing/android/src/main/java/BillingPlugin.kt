package mini.worlld.cuemasters.billing

import android.app.Activity
import android.os.Handler
import android.os.Looper
import android.webkit.WebView
import app.tauri.annotation.Command
import app.tauri.annotation.InvokeArg
import app.tauri.annotation.TauriPlugin
import app.tauri.plugin.Invoke
import app.tauri.plugin.JSArray
import app.tauri.plugin.JSObject
import app.tauri.plugin.Plugin
import com.android.billingclient.api.AcknowledgePurchaseParams
import com.android.billingclient.api.BillingClient
import com.android.billingclient.api.BillingClient.BillingResponseCode
import com.android.billingclient.api.BillingClient.ProductType
import com.android.billingclient.api.BillingClientStateListener
import com.android.billingclient.api.BillingFlowParams
import com.android.billingclient.api.BillingResult
import com.android.billingclient.api.PendingPurchasesParams
import com.android.billingclient.api.ProductDetails
import com.android.billingclient.api.Purchase
import com.android.billingclient.api.QueryProductDetailsParams
import com.android.billingclient.api.QueryPurchasesParams

@InvokeArg
class GoodsArgs {
    var ids: List<String> = emptyList()
}

@InvokeArg
class BuyArgs {
    var id: String = ""
}

@InvokeArg
class TokenArgs {
    var token: String = ""
}

/**
 * Google Play's till, for src/till.ts. That file decides what a purchase means; this one only carries it. A call that
 * fails is rejected with one of three codes: "offline" (try again later), "unavailable" (no Play Store, or none that
 * sells here), "failed". Everything runs on the main thread: Google Play may answer on another.
 */
@TauriPlugin
class BillingPlugin(private val activity: Activity) : Plugin(activity) {
    private class Waiting(val invoke: Invoke, val then: () -> Unit)

    private val main = Handler(Looper.getMainLooper())
    private lateinit var client: BillingClient
    private val waiting = mutableListOf<Waiting>()

    /** The purchase whose page is open, and what is being bought. There is one at a time. */
    private var buying: Invoke? = null
    private var wanted = ""

    override fun load(webView: WebView) {
        client = BillingClient.newBuilder(activity)
            .setListener { result, purchases -> main.post { purchased(result, purchases) } }
            .enablePendingPurchases(PendingPurchasesParams.newBuilder().enableOneTimeProducts().build())
            .enableAutoServiceReconnection()
            .build()
    }

    /** { goods: [{ id, price }] }: what is for sale here now, at the price this player pays, written as they write it. */
    @Command
    fun goods(invoke: Invoke) {
        find(invoke, invoke.parseArgs(GoodsArgs::class.java).ids) { details ->
            val goods = JSArray()
            for (product in details) {
                val offer = offerOf(product) ?: continue
                val entry = JSObject()
                entry.put("id", product.productId)
                entry.put("price", offer.formattedPrice)
                goods.put(entry)
            }
            val answer = JSObject()
            answer.put("goods", goods)
            invoke.resolve(answer)
        }
    }

    /** { purchases: [{ token, products, state, acknowledged }] }: all that is the player's. */
    @Command
    fun purchases(invoke: Invoke) {
        ready(invoke) {
            val query = QueryPurchasesParams.newBuilder().setProductType(ProductType.INAPP).build()
            client.queryPurchasesAsync(query) { result, found ->
                main.post {
                    if (refused(invoke, result)) return@post
                    val purchases = JSArray()
                    for (purchase in found) {
                        val state = stateOf(purchase) ?: continue
                        val products = JSArray()
                        for (product in purchase.products) products.put(product)
                        val entry = JSObject()
                        entry.put("token", purchase.purchaseToken)
                        entry.put("products", products)
                        entry.put("state", state)
                        entry.put("acknowledged", purchase.isAcknowledged)
                        purchases.put(entry)
                    }
                    val answer = JSObject()
                    answer.put("purchases", purchases)
                    invoke.resolve(answer)
                }
            }
        }
    }

    /** { outcome }: opens Google Play's page for one product, and answers once it is closed: bought, pending, cancelled or owned. */
    @Command
    fun buy(invoke: Invoke) {
        val id = invoke.parseArgs(BuyArgs::class.java).id
        // Asked afresh each time: what Google Play said a while ago may not be sold any more.
        find(invoke, listOf(id)) { details ->
            val product = details.firstOrNull()
            val offer = product?.let { offerOf(it) }
            if (product == null || offer == null) {
                invoke.reject("$id is not for sale", "unavailable")
                return@find
            }
            // One that never heard back: the shop asks for one thing at a time, so its page is long gone.
            buying?.let { settle(it, "cancelled") }
            val item = BillingFlowParams.ProductDetailsParams.newBuilder().setProductDetails(product)
            offer.offerToken?.let { item.setOfferToken(it) }
            buying = invoke
            wanted = id
            val flow = BillingFlowParams.newBuilder().setProductDetailsParamsList(listOf(item.build())).build()
            val opened = client.launchBillingFlow(activity, flow)
            if (opened.responseCode != BillingResponseCode.OK) purchased(opened, null)
        }
    }

    /** Tells Google Play that the player has what they paid for. Without this it gives the money back after three days. */
    @Command
    fun acknowledge(invoke: Invoke) {
        val token = invoke.parseArgs(TokenArgs::class.java).token
        ready(invoke) {
            client.acknowledgePurchase(AcknowledgePurchaseParams.newBuilder().setPurchaseToken(token).build()) { result ->
                main.post { if (!refused(invoke, result)) invoke.resolve() }
            }
        }
    }

    private fun settle(invoke: Invoke, outcome: String) {
        val answer = JSObject()
        answer.put("outcome", outcome)
        invoke.resolve(answer)
    }

    /** Google Play's page is closed, or a payment that was pending has come through (the page reads those when the player returns to it). */
    private fun purchased(result: BillingResult, purchases: List<Purchase>?) {
        val invoke = buying
        val outcome = when (result.responseCode) {
            BillingResponseCode.USER_CANCELED -> "cancelled"
            BillingResponseCode.ITEM_ALREADY_OWNED -> "owned"
            BillingResponseCode.OK -> purchases?.firstOrNull { wanted in it.products }?.let { stateOf(it) }
            else -> null
        }
        // Something else has come through while the page is open: it stays open.
        if (invoke != null && outcome == null && result.responseCode == BillingResponseCode.OK && !purchases.isNullOrEmpty()) return
        buying = null
        wanted = ""
        if (invoke == null) return
        if (outcome != null) settle(invoke, outcome)
        else if (!refused(invoke, result)) invoke.reject("Google Play did not say what was bought", "failed")
    }

    private fun find(invoke: Invoke, ids: List<String>, then: (List<ProductDetails>) -> Unit) {
        val products = ids.filter { it.isNotEmpty() }
            .map { QueryProductDetailsParams.Product.newBuilder().setProductId(it).setProductType(ProductType.INAPP).build() }
        if (products.isEmpty()) {
            invoke.reject("no products", "failed")
            return
        }
        ready(invoke) {
            client.queryProductDetailsAsync(QueryProductDetailsParams.newBuilder().setProductList(products).build()) { result, answer ->
                main.post { if (!refused(invoke, result)) then(answer.productDetailsList) }
            }
        }
    }

    /** Runs something once Google Play is on the line, or rejects the call. Afterwards the library keeps the line by itself. */
    private fun ready(invoke: Invoke, then: () -> Unit) {
        main.post {
            if (client.isReady) {
                then()
                return@post
            }
            waiting.add(Waiting(invoke, then))
            if (waiting.size > 1) return@post // it is being rung already
            client.startConnection(object : BillingClientStateListener {
                override fun onBillingSetupFinished(result: BillingResult) {
                    main.post { connected(result) }
                }

                override fun onBillingServiceDisconnected() {
                    main.post { connected(BillingResult.newBuilder().setResponseCode(BillingResponseCode.SERVICE_DISCONNECTED).build()) }
                }
            })
        }
    }

    private fun connected(result: BillingResult) {
        val all = waiting.toList()
        waiting.clear()
        for (one in all) if (!refused(one.invoke, result)) one.then()
    }

    /** Rejects the call if Google Play said no. */
    private fun refused(invoke: Invoke, result: BillingResult): Boolean {
        val code = when (result.responseCode) {
            BillingResponseCode.OK -> return false
            BillingResponseCode.SERVICE_UNAVAILABLE, BillingResponseCode.SERVICE_DISCONNECTED, BillingResponseCode.NETWORK_ERROR -> "offline"
            BillingResponseCode.BILLING_UNAVAILABLE, BillingResponseCode.FEATURE_NOT_SUPPORTED, BillingResponseCode.ITEM_UNAVAILABLE -> "unavailable"
            else -> "failed"
        }
        invoke.reject("Google Play answered ${result.responseCode}: ${result.debugMessage}", code)
        return true
    }

    /** The way to buy it: the one Google Play marks for every version of its library, else the first there is. */
    private fun offerOf(details: ProductDetails): ProductDetails.OneTimePurchaseOfferDetails? =
        details.oneTimePurchaseOfferDetails ?: details.oneTimePurchaseOfferDetailsList?.firstOrNull()

    private fun stateOf(purchase: Purchase): String? = when (purchase.purchaseState) {
        Purchase.PurchaseState.PURCHASED -> "bought"
        Purchase.PurchaseState.PENDING -> "pending"
        else -> null
    }
}
