import { mkdir, writeFile } from 'node:fs/promises';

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
