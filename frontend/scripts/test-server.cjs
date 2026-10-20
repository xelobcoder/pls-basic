const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');
const readline = require('node:readline');

const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'pls-basic-isolated-'));
const frontend = path.resolve(__dirname, '..');
const port = process.env.PLS_TEST_PORT || '3187';
const previewRuntime = path.join(directory, 'runtime');
fs.cpSync(path.join(frontend, 'desktop-runtime'), previewRuntime, { recursive: true, dereference: true });
const backend = spawn(path.join(previewRuntime, 'backend.exe'), [], {
     cwd: directory,
     env: { ...process.env, DB_HOST: '', DB_NAME: '', PLS_DATABASE_PATH: path.join(directory, 'synthetic.sqlite'), PLS_LISTEN: '127.0.0.1:0', PLS_FRONTEND_ORIGIN: `http://127.0.0.1:${port}`, PLS_DESKTOP_TOKEN: '' },
     stdio: ['ignore', 'pipe', 'inherit'],
});
let web;
readline.createInterface({ input: backend.stdout }).on('line', line => {
     if (!line.startsWith('PLS_BACKEND_READY ')) return;
     web = spawn(process.execPath, ['server.js'], {
          cwd: path.join(previewRuntime, 'web'),
          env: { ...process.env, HOSTNAME: '127.0.0.1', PORT: port, PLS_BACKEND_URL: line.slice('PLS_BACKEND_READY '.length), PLS_DESKTOP_TOKEN: '', NEXT_TELEMETRY_DISABLED: '1' },
          stdio: 'inherit',
     });
     web.on('exit', shutdown);
     console.log(`Isolated browser test URL: http://127.0.0.1:${port}`);
     console.log('Only temporary synthetic data is used. Close this server when testing is complete.');
});
function shutdown() {
     web?.kill();
     backend.kill();
     process.exit();
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
backend.on('exit', code => { if (code) { console.error('Isolated backend failed:', code); shutdown(); } });