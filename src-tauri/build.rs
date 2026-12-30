fn main() {
    // Google Play takes no app for Android 15 or later whose libraries cannot run on devices with memory pages of 16 KB.
    // NDK 27 still links them for 4 KB unless it is told.
    if std::env::var("CARGO_CFG_TARGET_OS").as_deref() == Ok("android") {
        println!("cargo:rustc-link-arg=-Wl,-z,max-page-size=16384");
    }
    tauri_build::build();
}
