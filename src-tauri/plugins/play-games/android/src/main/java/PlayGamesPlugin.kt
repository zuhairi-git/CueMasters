package mini.worlld.cuemasters.playgames

import android.app.Activity
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.drawable.Drawable
import android.net.Uri
import android.os.Handler
import android.os.Looper
import android.util.Base64
import android.webkit.WebView
import app.tauri.annotation.Command
import app.tauri.annotation.InvokeArg
import app.tauri.annotation.TauriPlugin
import app.tauri.plugin.Invoke
import app.tauri.plugin.JSArray
import app.tauri.plugin.JSObject
import app.tauri.plugin.Plugin
import com.google.android.gms.common.api.ApiException
import com.google.android.gms.common.images.ImageManager
import com.google.android.gms.games.PlayGames
import com.google.android.gms.games.PlayGamesSdk
import com.google.android.gms.games.SnapshotsClient
import com.google.android.gms.games.achievement.Achievement
import com.google.android.gms.games.playergameevent.PlayerGameEvent
import com.google.android.gms.games.snapshot.Snapshot
import com.google.android.gms.games.snapshot.SnapshotMetadataChange
import com.google.android.gms.tasks.Task
import java.io.ByteArrayOutputStream

// One snapshot holds everything: the page sends its progress as a single JSON text.
private const val DEFAULT_SNAPSHOT = "cue-master-progress"
private const val POLICY = SnapshotsClient.RESOLUTION_POLICY_MOST_RECENTLY_MODIFIED
private const val MAX_CONFLICT_RETRIES = 3
// The card shows the picture at 56 CSS pixels: this is sharp on every phone and small enough to hand to the page.
private const val PICTURE_SIZE = 192
private const val PICTURE_TIMEOUT_MS = 8000L

@InvokeArg
class SaveArgs {
    var name: String = DEFAULT_SNAPSHOT
    var data: String = ""
    var description: String = "Cue Master progress"
}

@InvokeArg
class LoadArgs {
    var name: String = DEFAULT_SNAPSHOT
}

@InvokeArg
class AwardArgs {
    var id: String = ""
    var steps: Int? = null
}

@InvokeArg
class RecordArgs {
    var result: Map<String, Long> = emptyMap()
    var progress: Long = 0
}

/**
 * Google Play Games Services v2 for Cue Master: whether the player is signed in, an explicit sign-in, the
 * player's name and picture, and saving and loading one Saved Games snapshot. The game's project ID reaches the SDK through the
 * `com.google.android.gms.games.APP_ID` meta-data in this module's manifest.
 */
@TauriPlugin
class PlayGamesPlugin(private val activity: Activity) : Plugin(activity) {
    override fun load(webView: WebView) {
        // v2 signs the player in automatically at launch once the SDK is initialised.
        PlayGamesSdk.initialize(activity)
    }

    private fun failure(invoke: Invoke, code: String, error: Exception?) {
        val status = (error as? ApiException)?.statusCode
        invoke.reject(error?.message ?: code, if (status != null) "$code:$status" else code, error)
    }

    @Command
    fun status(invoke: Invoke) {
        PlayGames.getGamesSignInClient(activity).isAuthenticated.addOnCompleteListener { task ->
            val result = JSObject()
            result.put("signedIn", task.isSuccessful && task.result.isAuthenticated)
            invoke.resolve(result)
        }
    }

    @Command
    fun authenticate(invoke: Invoke) {
        PlayGames.getGamesSignInClient(activity).signIn().addOnCompleteListener { task ->
            val result = JSObject()
            result.put("signedIn", task.isSuccessful && task.result.isAuthenticated)
            // Why it failed, for the log: a wrong certificate or project ID looks just like a closed dialog otherwise.
            if (!task.isSuccessful) result.put("error", task.exception?.toString() ?: "sign-in failed")
            invoke.resolve(result)
        }
    }

    /** The player's Play Games name and, when it can be read, their picture as a data: address. */
    @Command
    fun player(invoke: Invoke) {
        signedIn(invoke) {
            PlayGames.getPlayersClient(activity).currentPlayer.addOnCompleteListener { task ->
                if (!task.isSuccessful) return@addOnCompleteListener failure(invoke, "player-failed", task.exception)
                val player = task.result
                val result = JSObject()
                result.put("name", player.displayName)
                picture(player.iconImageUri ?: player.hiResImageUri) { data ->
                    if (data != null) result.put("picture", data)
                    invoke.resolve(result)
                }
            }
        }
    }

    // ImageManager holds its listeners weakly, so each one is kept here until it has answered.
    private val pictureListeners = mutableSetOf<ImageManager.OnImageLoadedListener>()

    /** Play Games hands out pictures by an address only its own ImageManager can open. Answers once, on the main thread. */
    private fun picture(uri: Uri?, done: (String?) -> Unit) {
        if (uri == null) return done(null)
        var answered = false
        lateinit var listener: ImageManager.OnImageLoadedListener
        fun answer(data: String?) {
            if (answered) return
            answered = true
            pictureListeners.remove(listener)
            done(data)
        }
        listener = ImageManager.OnImageLoadedListener { _, drawable, _ ->
            answer(try { drawable?.let { encode(it) } } catch (e: Exception) { null })
        }
        activity.runOnUiThread {
            pictureListeners.add(listener)
            // A picture that never arrives must not hold back the name.
            Handler(Looper.getMainLooper()).postDelayed({ answer(null) }, PICTURE_TIMEOUT_MS)
            ImageManager.create(activity).loadImage(listener, uri)
        }
    }

    private fun encode(drawable: Drawable): String {
        val bitmap = Bitmap.createBitmap(PICTURE_SIZE, PICTURE_SIZE, Bitmap.Config.ARGB_8888)
        drawable.setBounds(0, 0, PICTURE_SIZE, PICTURE_SIZE)
        drawable.draw(Canvas(bitmap))
        val bytes = ByteArrayOutputStream()
        bitmap.compress(Bitmap.CompressFormat.PNG, 100, bytes)
        bitmap.recycle()
        return "data:image/png;base64," + Base64.encodeToString(bytes.toByteArray(), Base64.NO_WRAP)
    }

    /** Opens the snapshot, settling any conflict in favour of the most recently modified copy. */
    private fun open(name: String, done: (Snapshot?, Exception?) -> Unit) {
        val client = PlayGames.getSnapshotsClient(activity)
        fun settle(task: Task<SnapshotsClient.DataOrConflict<Snapshot>>, attempt: Int) {
            task.addOnCompleteListener { result ->
                if (!result.isSuccessful) return@addOnCompleteListener done(null, result.exception)
                val value = result.result
                if (!value.isConflict) return@addOnCompleteListener done(value.data, null)
                if (attempt >= MAX_CONFLICT_RETRIES) return@addOnCompleteListener done(null, IllegalStateException("Saved game conflict"))
                val conflict = value.conflict!!
                val server = conflict.snapshot
                val local = conflict.conflictingSnapshot
                val newer = if (local.metadata.lastModifiedTimestamp > server.metadata.lastModifiedTimestamp) local else server
                settle(client.resolveConflict(conflict.conflictId, newer), attempt + 1)
            }
        }
        settle(client.open(name, true, POLICY), 0)
    }

    private fun signedIn(invoke: Invoke, then: () -> Unit) {
        PlayGames.getGamesSignInClient(activity).isAuthenticated.addOnCompleteListener { task ->
            if (task.isSuccessful && task.result.isAuthenticated) then()
            else invoke.reject("Not signed in to Play Games", "not-signed-in")
        }
    }

    /** { list: [{ id, name, incremental, steps, unlocked }] }: the achievements as they stand in the player's account. */
    @Command
    fun achievements(invoke: Invoke) {
        signedIn(invoke) {
            PlayGames.getAchievementsClient(activity).load(false).addOnCompleteListener { task ->
                val found = (if (task.isSuccessful) task.result.get() else null)
                    ?: return@addOnCompleteListener failure(invoke, "achievements-failed", task.exception)
                val list = JSArray()
                for (a in found) {
                    val incremental = a.type == Achievement.TYPE_INCREMENTAL
                    val item = JSObject()
                    item.put("id", a.achievementId)
                    item.put("name", a.name)
                    item.put("incremental", incremental)
                    item.put("steps", if (incremental) a.currentSteps else 0)
                    item.put("unlocked", a.state == Achievement.STATE_UNLOCKED)
                    list.put(item)
                }
                found.release()
                val result = JSObject()
                result.put("list", list)
                invoke.resolve(result)
            }
        }
    }

    /** Takes an achievement to `steps`, or without steps unlocks it. */
    @Command
    fun award(invoke: Invoke) {
        val args = invoke.parseArgs(AwardArgs::class.java)
        val steps = args.steps
        val client = PlayGames.getAchievementsClient(activity)
        if (steps == null) client.unlock(args.id) else if (steps > 0) client.setSteps(args.id, steps)
        invoke.resolve()
    }

    /** What is new since the last time as a playResult event, and how far the player is. */
    @Command
    fun record(invoke: Invoke) {
        val args = invoke.parseArgs(RecordArgs::class.java)
        val stats = PlayGames.getGameStatsClient(activity)
        if (args.result.isNotEmpty()) {
            val event = PlayerGameEvent.Builder("playResult")
            for ((name, value) in args.result) event.addProperty(name, value)
            stats.recordEvent(event.build())
        }
        stats.recordEvent(PlayerGameEvent.Builder("progressUpdate").addProperty("currentProgress", args.progress).build())
        stats.requestEventsUpload()
        invoke.resolve()
    }

    @Command
    fun save(invoke: Invoke) {
        val args = invoke.parseArgs(SaveArgs::class.java)
        signedIn(invoke) {
            open(args.name) { snapshot, error ->
                if (snapshot == null) return@open failure(invoke, "open-failed", error)
                try {
                    snapshot.snapshotContents.writeBytes(args.data.toByteArray(Charsets.UTF_8))
                } catch (e: Exception) {
                    PlayGames.getSnapshotsClient(activity).discardAndClose(snapshot)
                    return@open failure(invoke, "write-failed", e)
                }
                val change = SnapshotMetadataChange.Builder().setDescription(args.description).build()
                PlayGames.getSnapshotsClient(activity).commitAndClose(snapshot, change).addOnCompleteListener { task ->
                    if (!task.isSuccessful) return@addOnCompleteListener failure(invoke, "commit-failed", task.exception)
                    val result = JSObject()
                    result.put("modified", task.result.lastModifiedTimestamp)
                    invoke.resolve(result)
                }
            }
        }
    }

    @Command
    fun load(invoke: Invoke) {
        val args = invoke.parseArgs(LoadArgs::class.java)
        signedIn(invoke) {
            open(args.name) { snapshot, error ->
                if (snapshot == null) return@open failure(invoke, "open-failed", error)
                val client = PlayGames.getSnapshotsClient(activity)
                val bytes = try {
                    snapshot.snapshotContents.readFully()
                } catch (e: Exception) {
                    client.discardAndClose(snapshot)
                    return@open failure(invoke, "read-failed", e)
                }
                val modified = snapshot.metadata.lastModifiedTimestamp
                // Reading changes nothing: close without committing, so an empty new snapshot is not kept.
                client.discardAndClose(snapshot)
                val result = JSObject()
                result.put("found", bytes.isNotEmpty())
                result.put("data", String(bytes, Charsets.UTF_8))
                result.put("modified", modified)
                invoke.resolve(result)
            }
        }
    }
}
