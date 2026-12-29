// The commands the web page may call. They are answered by the Kotlin plugin in `android/`;
// this list only generates their permissions (see permissions/default.toml).
const COMMANDS: &[&str] = &["status", "authenticate", "player", "save", "load", "achievements", "award", "record"];

fn main() {
    tauri_plugin::Builder::new(COMMANDS)
        .android_path("android")
        .build();
}
