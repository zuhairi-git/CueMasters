import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { cp, mkdir, mkdtemp, readFile, readdir, rm, symlink, unlink } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const project = fileURLToPath(new URL('../', import.meta.url));

/** Lays out what the Dockerfile's last stage copies from the project, and nothing else. */
async function unpack(app) {
  const lines = (await readFile(join(project, 'Dockerfile'), 'utf8')).split(/\r?\n/);
  const last = lines.slice(lines.findLastIndex(line => line.startsWith('FROM ')));
  for (const line of last) {
    if (!line.startsWith('COPY ') || line.includes('--from=')) continue;
    const names = line.split(/\s+/).slice(1), target = names.pop();
    for (const name of names) {
      const folder = dirname(name), pattern = new RegExp('^' + name.slice(folder === '.' ? 0 : folder.length + 1).replace(/[.]/g, '\\.').replace(/\*/g, '.*') + '$');
      const found = (await readdir(join(project, folder))).filter(file => pattern.test(file));
      assert.ok(found.length, line + ' finds nothing');
      for (const file of found) await cp(join(project, folder, file), target.endsWith('/') ? join(app, target, file) : join(app, target), { recursive: true });
    }
  }
}

const freePort = () => new Promise(done => { const probe = createServer().listen(0, '127.0.0.1', () => { const { port } = probe.address(); probe.close(() => done(port)); }); });

test('the hosted server starts with only the files its image carries', async () => {
  const app = await mkdtemp(join(tmpdir(), 'cue-image-'));
  let server;
  try {
    await unpack(app);
    await mkdir(join(app, 'data'));
    await symlink(join(project, 'node_modules'), join(app, 'node_modules'), 'junction');
    const port = await freePort();
    server = spawn(process.execPath, ['server/start.mjs'], { cwd: app, env: { ...process.env, PORT: port, CIRCUIT_DATA_FILE: join(app, 'data/circuit.json'), LEAGUE_DATA_FILE: join(app, 'data/league.json') } });
    let said = '';
    await new Promise((up, down) => {
      server.stdout.on('data', text => { said += text; if (said.includes('listening')) up(); });
      server.stderr.on('data', text => { said += text; });
      server.on('exit', code => down(new Error(`The server stopped (${code}):\n${said}`)));
    });
    const answer = await fetch(`http://127.0.0.1:${port}/circuit-progress`, { method: 'POST', headers: { 'X-Player-Secret': 'a'.repeat(64) } });
    assert.equal(answer.status, 200);
  } finally {
    if (server && server.exitCode === null) { server.removeAllListeners('exit'); const gone = new Promise(done => server.once('exit', done)); server.kill(); await gone; }
    await unlink(join(app, 'node_modules')).catch(() => {}); // only the link, never what it points to
    await rm(app, { recursive: true, force: true });
  }
});
