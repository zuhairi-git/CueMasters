import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';

const platform = process.argv[2];
if (!['android', 'ios'].includes(platform)) throw new Error('Choose android or ios');

const config = new URL(`../src-tauri/gen/${platform}-links.json`, import.meta.url);
const inviteUrl = process.env.VITE_CUE_INVITE_URL || process.env.VITE_CUE_SERVER_URL;
const mobile = [{ scheme: ['cuemasters'], appLink: false }];
if (inviteUrl) {
  const url = new URL(inviteUrl);
  if (url.protocol !== 'https:' || url.username || url.password || url.port) {
    throw new Error('Mobile app links require a public HTTPS URL with the default port');
  }
  mobile.push({ scheme: ['https'], host: url.hostname, pathPrefix: [url.pathname], appLink: true });
}
await mkdir(new URL('.', config), { recursive: true });
await writeFile(config, JSON.stringify({ plugins: { 'deep-link': { mobile } } }));

// `tauri android init` generates a light window: a white screen until the page arrives, then black status
// icons over a dark game. Both take the loading screen's colour (index.html) instead.
const generated = file => new URL('../src-tauri/gen/android/app/src/main/' + file, import.meta.url);
async function patch(file, change) {
  const url = generated(file);
  const before = await readFile(url, 'utf8');
  const after = change(before);
  if (after !== before) await writeFile(url, after);
}
if (platform === 'android') {
  const dark = '#071a14';
  for (const values of ['values', 'values-night']) {
    await patch(`res/${values}/themes.xml`, xml => xml.includes('android:windowBackground') ? xml : xml.replace('</style>', () =>
      `    <item name="android:windowBackground">${dark}</item>\n        <item name="android:colorBackground">${dark}</item>\n    </style>`));
  }
  const activity = 'java/mini/worlld/cuemasters/MainActivity.kt';
  await patch(activity, kotlin => kotlin.includes('SystemBarStyle') ? kotlin : kotlin
    .replace('import androidx.activity.enableEdgeToEdge', "import android.graphics.Color\nimport androidx.activity.SystemBarStyle\nimport androidx.activity.enableEdgeToEdge")
    .replace('enableEdgeToEdge()', 'enableEdgeToEdge(SystemBarStyle.dark(Color.TRANSPARENT), SystemBarStyle.dark(Color.TRANSPARENT))'));
  // Full screen, holding the screen upright or sideways, and room for the system bars: the page cannot do these in an app.
  await copyFile(new URL('../src-tauri/android/CueShell.kt', import.meta.url), generated('java/mini/worlld/cuemasters/CueShell.kt'));
  await patch(activity, kotlin => kotlin.includes('CueShell.attach') ? kotlin : kotlin
    .replace(/^import android\.os\.Bundle$/m, 'import android.os.Bundle\nimport android.webkit.WebView')
    .replace(/\}\s*$/, `
  override fun onWebViewCreate(webView: WebView) {
    super.onWebViewCreate(webView)
    CueShell.attach(this, webView)
  }
}
`));
  if (!/import android\.webkit\.WebView[\s\S]*CueShell\.attach/.test(await readFile(generated(activity), 'utf8'))) throw new Error('MainActivity.kt has changed: CueShell could not be attached');
}
