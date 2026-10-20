const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { createRequire } = require('node:module');

const frontend = path.resolve(__dirname, '..');
const runtime = path.join(frontend, 'desktop-runtime');

function includeStandaloneFile(source) {
    const name = path.basename(source);
    return name !== '.pnpm' && !name.startsWith('.env');
}

function assertRuntimeAvailable(directory, filesystem = fs) {
    const web = path.join(directory, 'web');
    const probe = path.join(directory, `.web-check-${process.pid}`);
    try {
        for (const name of ['backend.exe', 'node.exe']) {
            const executable = path.join(directory, name);
            if (filesystem.existsSync(executable)) {
                const handle = filesystem.openSync(executable, 'r+');
                filesystem.closeSync(handle);
            }
        }
        if (filesystem.existsSync(web)) {
            filesystem.renameSync(web, probe);
            filesystem.renameSync(probe, web);
        }
    } catch (cause) {
        throw new Error(`Desktop runtime is in use or inaccessible: ${directory}. Close Prime Laboratory Basic and any preview started with scripts/test-server.cjs, then retry. Do not delete the database or run as administrator.`, { cause });
    }
}

function prepareDesktop() {
    if (process.platform !== 'win32' || process.arch !== 'x64') throw new Error('This installer currently targets Windows x64; build on Windows x64.');
    assertRuntimeAvailable(runtime);
    const next = path.join(frontend, 'node_modules/next/dist/bin/next');
    execFileSync(process.execPath, [next, 'build'], { cwd: frontend, stdio: 'inherit', env: { ...process.env, NEXT_TELEMETRY_DISABLED: '1' } });
    const standalone = path.join(frontend, '.next/standalone');
    if (!fs.existsSync(path.join(standalone, 'server.js'))) throw new Error('Next standalone output is missing.');
    fs.mkdirSync(runtime, { recursive: true });
    const server = path.join(runtime, 'web');
    fs.rmSync(server, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    fs.cpSync(standalone, server, { recursive: true, dereference: true, filter: includeStandaloneFile });
    function includeRuntimeDependencies(manifest, destinationModules, ancestors = new Set()) {
        const metadata = JSON.parse(fs.readFileSync(manifest, 'utf8'));
        const identity = `${metadata.name}@${metadata.version}`;
        if (ancestors.has(identity)) return;
        const visited = new Set([...ancestors, identity]);
        const resolver = createRequire(manifest);
        for (const dependency of Object.keys(metadata.dependencies || {})) {
            const installed = resolver.resolve.paths(dependency).map(root => path.join(root, dependency)).find(root => fs.existsSync(path.join(root, 'package.json')));
            if (!installed) throw new Error(`Runtime dependency is missing: ${dependency}`);
            const source = fs.realpathSync(installed);
            const destination = path.join(destinationModules, dependency);
            fs.cpSync(source, destination, { recursive: true, dereference: true });
            includeRuntimeDependencies(path.join(source, 'package.json'), path.join(destination, 'node_modules'), visited);
        }
    }
    includeRuntimeDependencies(require.resolve('next/package.json', { paths: [frontend] }), path.join(server, 'node_modules'));
    includeRuntimeDependencies(require.resolve('react/package.json', { paths: [frontend] }), path.join(server, 'node_modules'));
    includeRuntimeDependencies(require.resolve('react-dom/package.json', { paths: [frontend] }), path.join(server, 'node_modules'));
    fs.cpSync(path.join(frontend, '.next/static'), path.join(server, '.next/static'), { recursive: true });
    fs.cpSync(path.join(frontend, 'public'), path.join(server, 'public'), { recursive: true });
    fs.copyFileSync(process.execPath, path.join(runtime, 'node.exe'));
    execFileSync('go', ['build', '-trimpath', '-o', path.join(runtime, 'backend.exe'), '.'], {
        cwd: path.join(frontend, '../backend'), stdio: 'inherit', env: { ...process.env, CGO_ENABLED: '0' },
    });
    console.log('Prepared bundled Go backend, Node runtime and offline Next.js assets. No database or environment file is included.');
}

module.exports = { assertRuntimeAvailable, includeStandaloneFile, prepareDesktop };
if (require.main === module) {
    try { prepareDesktop(); }
    catch (error) { console.error(error.message); process.exitCode = 1; }
}