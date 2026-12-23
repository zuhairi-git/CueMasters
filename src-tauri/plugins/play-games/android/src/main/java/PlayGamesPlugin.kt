package mini.worlld.cuemasters.playgames

import android.app.Activity
import android.webkit.WebView
import app.tauri.annotation.Command
import app.tauri.annotation.InvokeArg
import app.tauri.annotation.TauriPlugin
import app.tauri.plugin.Invoke
import app.tauri.plugin.JSObject
import app.tauri.plugin.Plugin
import com.google.android.gms.common.api.ApiException
import com.google.android.gms.games.PlayGames
import com.google.android.gms.games.PlayGamesSdk
import com.google.android.gms.games.SnapshotsClient
import com.google.android.gms.games.snapshot.Snapshot
import com.google.android.gms.games.snapshot.SnapshotMetadataChange
import com.google.android.gms.tasks.Task

// One snapshot holds everything: the page sends its progress as a single JSON text.
private const val DEFAULT_SNAPSHOT = "cue-master-progress"
private const val POLICY = SnapshotsClient.RESOLUTION_POLICY_MOST_RECENTLY_MODIFIED
private const val MAX_CONFLICT_RETRIES = 3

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

/**
 * Google Play Games Services v2 for Cue Master: whether the player is signed in, an explicit sign-in,
 * and saving and loading one Saved Games snapshot. The game's project ID reaches the SDK through the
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
