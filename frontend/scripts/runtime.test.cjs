const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const net = require('node:net');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const { randomBytes } = require('node:crypto');
const { setTimeout: delay } = require('node:timers/promises');
const readline = require('node:readline');

const runtimePath = path.resolve(__dirname, '../desktop-runtime');

async function start(database) {
     const reservation = net.createServer();
     reservation.listen(0, '127.0.0.1');
     await once(reservation, 'listening');
     const port = reservation.address().port;
     await new Promise(resolve => reservation.close(resolve));
     const origin = `http://127.0.0.1:${port}`;
     const desktopKey = randomBytes(32).toString('hex');
     const backend = spawn(path.join(runtimePath, 'backend.exe'), [], {
          cwd: path.dirname(database),
          env: { ...process.env, DB_HOST: '', DB_NAME: '', PLS_DATABASE_PATH: database, PLS_LISTEN: '127.0.0.1:0', PLS_DESKTOP_TOKEN: desktopKey, PLS_FRONTEND_ORIGIN: origin },
          stdio: ['ignore', 'pipe', 'pipe'],
     });
     let web;
     let backendUrl;
     async function stop() {
          if (backendUrl) await fetch(backendUrl.replace('/api/v1', '/internal/shutdown'), { method: 'POST', headers: { 'X-PLS-Desktop-Key': desktopKey } }).catch(() => { });
          for (const child of [web, backend]) {
               if (child && child.exitCode === null) {
                    const exited = once(child, 'exit');
                    child.kill();
                    await exited;
               }
          }
     }
     try {
          backendUrl = await new Promise((resolve, reject) => {
               const timer = setTimeout(() => reject(new Error('Backend startup timed out')), 30000);
               backend.once('exit', code => { clearTimeout(timer); reject(new Error(`Backend failed: ${code}`)); });
               readline.createInterface({ input: backend.stdout }).on('line', line => {
                    if (line.startsWith('PLS_BACKEND_READY ')) { clearTimeout(timer); resolve(line.slice('PLS_BACKEND_READY '.length)); }
               });
          });
          web = spawn(process.execPath, ['server.js'], {
               cwd: path.join(runtimePath, 'web'),
               env: { ...process.env, HOSTNAME: '127.0.0.1', PORT: String(port), NODE_ENV: 'production', NEXT_TELEMETRY_DISABLED: '1', PLS_BACKEND_URL: backendUrl, PLS_DESKTOP_TOKEN: desktopKey },
               stdio: ['ignore', 'ignore', 'pipe'],
          });
          const deadline = Date.now() + 30000;
          while (true) {
               const ready = await fetch(`${origin}/api/backend/setup`).catch(() => null);
               if (ready?.ok) break;
               if (Date.now() > deadline || web.exitCode !== null) throw new Error('Packaged frontend failed to start');
               await delay(100);
          }
          return { origin, backendUrl, stop };
     } catch (error) { await stop(); throw error; }
}

test('packaged runtime setup, authenticated proxy and patient survive complete restart', { skip: !fs.existsSync(path.join(runtimePath, 'backend.exe')), timeout: 90000 }, async () => {
     const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'pls-runtime-regression-'));
     const database = path.join(directory, 'synthetic.sqlite');
     let runtime = await start(database);
     try {
          assert.equal((await fetch(`${runtime.backendUrl}/setup`)).status, 403);
          assert.equal((await fetch(`${runtime.origin}/api/backend/clients`)).status, 401);
          let response = await fetch(`${runtime.origin}/api/backend/setup`, {
               method: 'POST', headers: { 'Content-Type': 'application/json' },
               body: JSON.stringify({ username: 'synthetic-admin', password: 'synthetic-test-only-2026', laboratoryName: 'Synthetic Laboratory' }),
          });
          assert.equal(response.status, 201, await response.text());
          response = await fetch(`${runtime.origin}/api/auth/login`, {
               method: 'POST', headers: { 'Content-Type': 'application/json' },
               body: JSON.stringify({ username: 'synthetic-admin', password: 'synthetic-test-only-2026' }),
          });
          assert.equal(response.status, 200, await response.text());
          const cookieHeader = response.headers.get('set-cookie');
          assert.match(cookieHeader, /HttpOnly/);
          assert.match(cookieHeader, /SameSite=Strict/);
          const cookie = cookieHeader.split(';')[0];
          response = await fetch(`${runtime.origin}/api/backend/appearance`, { headers: { Cookie: cookie } });
          assert.equal(response.status, 200);
          assert.equal((await response.json()).fontFamily, 'raleway');
          response = await fetch(`${runtime.origin}/api/backend/appearance`, {
               method: 'PUT', headers: { Cookie: cookie, 'Content-Type': 'application/json' },
               body: JSON.stringify({ layout: 'portal', fontFamily: 'poppins', reportFontFamily: 'lexend-deca' }),
          });
          assert.equal(response.status, 200, await response.text());
          response = await fetch(`${runtime.origin}/api/backend/clients/register`, {
               method: 'POST', headers: { Cookie: cookie, 'Content-Type': 'application/json' },
               body: JSON.stringify({ firstname: 'Synthetic', lastname: 'Restart', gender: 'female', age: 30, ageType: 'Yrs' }),
          });
          assert.equal(response.status, 201, await response.clone().text());
          const patient = await response.json();
          response = await fetch(`${runtime.origin}/api/backend/clients`, { headers: { Cookie: cookie, Origin: 'https://untrusted.example' } });
          assert.equal(response.status, 403);
          await runtime.stop();
          runtime = await start(database);
          response = await fetch(`${runtime.origin}/api/auth/validate`, { headers: { Cookie: cookie } });
          assert.equal(response.status, 200, await response.text());
          response = await fetch(`${runtime.origin}/api/backend/clients/${patient.patientId}`, { headers: { Cookie: cookie } });
          assert.equal(response.status, 200);
          assert.equal((await response.json()).firstname, 'Synthetic');
          assert.equal((await (await fetch(`${runtime.origin}/api/backend/setup`)).json()).setupRequired, false);
          response = await fetch(`${runtime.origin}/api/backend/appearance`, { headers: { Cookie: cookie } });
          assert.equal(response.status, 200);
          const savedAppearance = await response.json();
          assert.equal(savedAppearance.fontFamily, 'poppins');
          assert.equal(savedAppearance.reportFontFamily, 'lexend-deca');
     } finally { await runtime.stop(); }
});