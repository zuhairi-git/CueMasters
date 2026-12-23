import { mkdir, readFile, writeFile } from 'node:fs/promises';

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
async function patch(file, change) {
  const url = new URL('../src-tauri/gen/android/app/src/main/' + file, import.meta.url);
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
  await patch('java/mini/worlld/cuemasters/MainActivity.kt', kotlin => kotlin.includes('SystemBarStyle') ? kotlin : kotlin
    .replace('import androidx.activity.enableEdgeToEdge', "import android.graphics.Color\nimport androidx.activity.SystemBarStyle\nimport androidx.activity.enableEdgeToEdge")
    .replace('enableEdgeToEdge()', 'enableEdgeToEdge(SystemBarStyle.dark(Color.TRANSPARENT), SystemBarStyle.dark(Color.TRANSPARENT))'));
}
