const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');

function load(file, env, dependencies = {}, fetch) {
     const module = { exports: {} };
     const source = fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
     const result = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } });
     vm.runInNewContext(result.outputText, { module, exports: module.exports, require: name => dependencies[name], process: { env }, URL, URLSearchParams, console, fetch, Buffer, AbortSignal });
     return module.exports;
}

test('API requests use same-origin cookie proxy with encoded filters', async () => {
     for (const env of [{}, { NEXT_PUBLIC_API_URL: ' ' }, { NEXT_PUBLIC_API_URL: 'https://lab.example/api/v2///' }]) {
          const requests = [];
          const config = load('src/config/api.ts', env);
          const api = load('src/lib/api.ts', env, { '@/config/api': config }, async (url, options) => {
               requests.push({ url, options });
               return { ok: true, json: async () => ({}) };
          });
          await api.customFetch({ path: '/organizations', params: { page: 2, q: 'name & value' } });
          const url = new URL(requests[0].url, 'http://localhost:3000');
          assert.equal(url.pathname, '/api/backend/organizations');
          assert.equal(url.searchParams.get('q'), 'name & value');
          assert.equal(url.searchParams.get('page'), '2');
          for (const method of ['customPost', 'customPut', 'customDelete', 'customPostMultipart']) {
               await api[method]({ path: 'organizations', body: {} });
               assert.equal(requests.at(-1).url, '/api/backend/organizations');
          }
     }
});

test('session validation asks backend instead of trusting decoded claims', async () => {
     let authorization;
     const config = load('src/config/api.ts', {});
     const auth = load('pages/api/auth/validate.ts', {}, { '@/config/api': config }, async (_url, options) => {
          authorization = options.headers.Authorization;
          return { ok: false };
     });
     assert.equal(await auth.validateToken('unsigned.claims.token'), null);
     assert.equal(authorization, 'Bearer unsigned.claims.token');
});

test('approved PLS layouts share the reference default typography', () => {
     const preferences = load('src/hooks/useLayoutPreference.ts', {}, { react: require('react') });
     assert.equal(preferences.LAYOUT_OPTIONS.map(option => option.label).join(','), 'Classical,Slack,Portal');
     const values = new Map([['primebasic-layout:1', 'slack'], ['primebasic-layout:2', 'classical']]);
     const storage = { getItem: key => values.get(key) || null };
     assert.equal(preferences.readLayoutPreference(storage, 1), 'slack');
     assert.equal(preferences.readLayoutPreference(storage, 2), 'classical');
     assert.equal(preferences.readLayoutPreference(storage, 3), 'portal');
     assert.equal(preferences.normalizeLayout('classic'), 'classical');
     assert.equal(preferences.normalizeLayout('unsupported'), 'portal');
     assert.equal(preferences.DEFAULT_APPEARANCE.fontFamily, 'raleway');
     assert.match(preferences.resolveFontFamily('raleway'), /Raleway/);
     assert.match(preferences.resolveFontFamily('times-new-roman', true), /Times New Roman/);
     for (const font of ['inter', 'open-sans', 'raleway', 'lato', 'roboto', 'nunito-sans', 'source-sans-3', 'poppins', 'ibm-plex-sans', 'noto-sans', 'work-sans', 'dm-sans', 'public-sans', 'fira-sans', 'lexend-deca']) {
          assert.ok(preferences.FONT_OPTIONS.some(option => option.value === font), `Missing lobnos font: ${font}`);
          assert.ok(preferences.REPORT_FONT_OPTIONS.some(option => option.value === font), `Missing report font: ${font}`);
     }
});

test('workflow navigation preserves request identity and rejects external return paths', () => {
     const workflow = load('src/lib/laboratory-workflow.ts', {});
     const result = workflow.dailyRequestUrl('SYNTHETIC BILL', '2026-10-20');
     const url = new URL(result, 'http://localhost');
     assert.equal(url.searchParams.get('billingId'), 'SYNTHETIC BILL');
     assert.equal(url.searchParams.get('requestDate'), '2026-10-20');
     assert.equal(workflow.requestReturnUrl('/operations?billingId=SYNTHETIC'), '/operations?billingId=SYNTHETIC');
     assert.equal(workflow.requestReturnUrl('//untrusted.example'), '/operations');
});