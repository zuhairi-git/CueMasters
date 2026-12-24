//! Google Play Games Services v2 for Cue Master: sign-in, the player's name and picture, and one Saved Games
//! snapshot holding the player's progress. The work is done by `PlayGamesPlugin` in `android/`; on every other platform
//! the plugin registers nothing and the page never calls it (see `src/cloud-save.ts`).

use tauri::{
    plugin::{Builder, TauriPlugin},
    Runtime,
};

#[cfg(target_os = "android")]
const PLUGIN_IDENTIFIER: &str = "mini.worlld.cuemasters.playgames";

/// Keeps the Android plugin's handle alive for the life of the app.
#[cfg(target_os = "android")]
struct PlayGames<R: Runtime>(#[allow(dead_code)] tauri::plugin::PluginHandle<R>);

pub fn init<R: Runtime>() -> TauriPlugin<R> {
    Builder::new("play-games")
        .setup(|_app, _api| {
            #[cfg(target_os = "android")]
            {
                use tauri::Manager;
                let handle = _api.register_android_plugin(PLUGIN_IDENTIFIER, "PlayGamesPlugin")?;
                _app.manage(PlayGames(handle));
            }
            Ok(())
        })
        .build()
}
