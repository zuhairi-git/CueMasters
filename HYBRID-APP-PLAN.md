# CueMasters hybrid app plan

CueMasters uses one Vite and TypeScript game across the browser, installed PWA,
iOS, Android, and Windows. Tauri 2 bundles the game for the three native
platforms. The Node service hosts WebSocket matches and online circuit progress.
Training, Career, and Challenges use local saves. Each install has its own profile.

## Milestones

| Milestone | Work and acceptance criteria |
| --- | --- |
| Native prototype | On an iPhone, Android phone, and Windows PC, launch offline and finish a rack. Compare aiming, audio, and frame pacing with the browser. Exercise the SVG table, Babylon 3D, and Canvas fallback. Use device results to establish the supported range. |
| Shared online service | Deploy a staging Node instance with HTTPS, WSS, and persistent circuit storage. Join a game from web and native, finish a circuit match, and verify progress after reopening. Disconnect and reconnect each participant while a shot clock is active. |
| Platform integration | Verify phone safe areas, Android Back, Windows resize and fullscreen, camera permission prompts, QR photo import, and manual player ID entry. Open invitations with the app closed and running. Background during a local shot, then check whether the save restores after process termination. |
| Offline and upgrades | Verify that a native app launches offline on first run. Install the PWA while online, allow its asset cache to complete, then relaunch offline and switch between game views. Upgrade each package while retaining career, equipment, settings, language, identity, and an in-progress match. |
| Internal betas | Publish a signed IPA to TestFlight and a signed AAB to the Google Play internal track. Provide a signed Windows installer. Release after manual device sign-off and a cross-version multiplayer test. |

## Local builds

Install Node.js 22, run `npm ci`, and install the relevant Tauri platform tools.
[Tauri prerequisites](https://v2.tauri.app/start/prerequisites/)

| Target | Commands |
| --- | --- |
| Web and PWA | `npm run build` then `npm start`. The PWA precaches the versioned contents of `dist` on first install. Close the app and any open browser tabs to allow a waiting worker to activate. |
| Native web assets | `npm run build:native` emits `dist-native` for Tauri. |
| Windows | `npm.cmd run tauri -- build --ci` from PowerShell. The NSIS installer is under `src-tauri/target/release/bundle/nsis/`. |
| Android | Run `npm run tauri android init`, `node scripts/prepare-native.mjs android`, and `npm run tauri icon -- public/cue-master-512.png`. Build an APK with `npm run tauri android build -- --debug --apk --config src-tauri/gen/android-links.json`. Use `--aab` in release mode for Google Play. |
| iOS | On macOS with Xcode, XcodeGen, and CocoaPods, run `npm run tauri ios init`, `node scripts/prepare-native.mjs ios`, and `npm run tauri icon -- public/cue-master-512.png`. Use `npm run tauri ios build -- --debug --no-sign --target aarch64-sim --config src-tauri/gen/ios-links.json` for an Apple Silicon simulator, or `--export-method app-store-connect` with signing for TestFlight. |

## Hosted multiplayer and invites

- Set `VITE_CUE_SERVER_URL` to the public HTTPS address of the Node service at
  build time. The client uses `/play` over WSS and `/circuit-progress` over HTTPS.
  Web hosted by Node can use same-origin defaults. GitHub Pages needs a hosted
  service URL for online play. Native builds take the address from `.env.native`
  and the packaging workflows fall back to the same one; an environment or
  repository variable wins. The address only works once the service in
  `render.yaml` has been created: `curl -i <address>` answers 404 with
  `x-render-routing: no-server` until then.
- Set `VITE_CUE_INVITE_URL` to the public game page if it differs from the service
  URL. Export the variables before running the mobile preparation script so the
  app-link configuration uses that same page. The script also gives the generated
  Android project the game's dark start-up window, so run it after every
  `tauri android init`.
- Set `CUE_ALLOWED_ORIGINS` on the Node host to an exact comma-separated list.
  Include `https://tauri.localhost` for Android and Windows,
  `tauri://localhost` for iOS, and the web origin if using a separate static
  host. Confirm the origin sent by each installed app during staging. Forward
  WebSocket upgrades through the HTTPS proxy and keep `CIRCUIT_DATA_FILE` on
  persistent writable storage. Use one backend instance for the in-memory rooms.
- Public invites use the game page with `?join=<player-id>`. Mobile link
  preparation registers the configured HTTPS host. Serve
  `.well-known/assetlinks.json` with the Android package ID and signing
  certificate fingerprint, and `.well-known/apple-app-site-association` with
  the Apple team ID, bundle ID, and invite path. Enable Associated Domains on
  the Apple App ID and provisioning profile. Windows can receive
  `cuemasters://join?join=<player-id>` through its installer registration.
  [Tauri mobile and desktop deep links](https://v2.tauri.app/plugin/deep-linking/)

## Packaging workflow

Run **Package CueMasters native apps** in GitHub Actions for a Windows installer,
an Android debug APK, and an iOS simulator build. Set the repository variables
`VITE_CUE_SERVER_URL` and `VITE_CUE_INVITE_URL` for multiplayer builds. The signed
release option uses these settings.

| Target | Settings |
| --- | --- |
| Windows | `WINDOWS_PFX_BASE64` and `WINDOWS_PFX_PASSWORD` secrets. |
| Android | `ANDROID_KEY_BASE64`, `ANDROID_KEY_ALIAS`, and `ANDROID_KEY_PASSWORD` secrets. Signing uses the same password for keystore and key. Bump the Android app version in the Tauri configuration before uploading a new release. |
| iOS | `APPLE_DEVELOPMENT_TEAM` repository variable and `IOS_CERTIFICATE`, `IOS_CERTIFICATE_PASSWORD`, and `IOS_MOBILE_PROVISION` secrets. |

The workflow uploads artifacts to the workflow run. Submit signed artifacts
through App Store Connect and Google Play Console after beta approval. Confirm the
app ID `mini.worlld.cuemasters` before first store registration,
then keep it stable between releases so app updates retain local storage.
