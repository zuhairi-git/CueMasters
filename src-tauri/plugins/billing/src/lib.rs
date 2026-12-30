//! Google Play Billing for the shop of Cue Master: what is for sale and at what price, paying, and what has been
//! bought. The work is done by `BillingPlugin` in `android/`; on every other platform the plugin registers nothing and
//! the page never calls it (see `src/till.ts`).

use tauri::{
    plugin::{Builder, TauriPlugin},
    Runtime,
};

#[cfg(target_os = "android")]
const PLUGIN_IDENTIFIER: &str = "mini.worlld.cuemasters.billing";

/// Keeps the Android plugin's handle alive for the life of the app.
#[cfg(target_os = "android")]
struct Billing<R: Runtime>(#[allow(dead_code)] tauri::plugin::PluginHandle<R>);

pub fn init<R: Runtime>() -> TauriPlugin<R> {
    Builder::new("billing")
        .setup(|_app, _api| {
            #[cfg(target_os = "android")]
            {
                use tauri::Manager;
                let handle = _api.register_android_plugin(PLUGIN_IDENTIFIER, "BillingPlugin")?;
                _app.manage(Billing(handle));
            }
            Ok(())
        })
        .build()
}
