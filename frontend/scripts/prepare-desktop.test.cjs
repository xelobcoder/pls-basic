const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { assertRuntimeAvailable } = require('./prepare-desktop.cjs');

test('runtime preflight preserves existing runtime files', () => {
     const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'pls-runtime-preflight-'));
     try {
          fs.mkdirSync(path.join(directory, 'web'));
          fs.writeFileSync(path.join(directory, 'web/server.js'), 'synthetic runtime fixture');
          fs.writeFileSync(path.join(directory, 'backend.exe'), 'synthetic binary fixture');
          assertRuntimeAvailable(directory);
          assert.equal(fs.readFileSync(path.join(directory, 'web/server.js'), 'utf8'), 'synthetic runtime fixture');
          assert.equal(fs.readFileSync(path.join(directory, 'backend.exe'), 'utf8'), 'synthetic binary fixture');
          assert.deepEqual(fs.readdirSync(directory).sort(), ['backend.exe', 'web']);
     } finally { fs.rmSync(directory, { recursive: true, force: true }); }
});

test('locked runtime fails with actionable guidance before removal or build', () => {
     let removals = 0;
     const locked = {
          existsSync: file => file.endsWith('web'),
          renameSync: () => { throw Object.assign(new Error('Synthetic Windows directory lock'), { code: 'EPERM' }); },
          rmSync: () => { removals++; },
     };
     assert.throws(() => assertRuntimeAvailable('synthetic-runtime', locked), /Close Prime Laboratory Basic.*test-server\.cjs/);
     assert.equal(removals, 0);
});

test('running backend is detected even when web directory is absent', () => {
     const locked = {
          existsSync: file => file.endsWith('backend.exe'),
          openSync: () => { throw Object.assign(new Error('Synthetic executable lock'), { code: 'EBUSY' }); },
     };
     assert.throws(() => assertRuntimeAvailable('synthetic-runtime', locked), /runtime is in use or inaccessible/);
});

test('first preparation does not require an existing runtime', () => {
     assert.doesNotThrow(() => assertRuntimeAvailable('synthetic-missing-runtime', { existsSync: () => false }));
});