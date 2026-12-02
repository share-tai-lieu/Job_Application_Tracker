import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import https from 'node:https';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';

const args = process.argv.slice(2);
const options = {};
for (let index = 0; index < args.length; index += 2) {
  const name = args[index];
  assert.ok(['--toolchain', '--output', '--openssl'].includes(name) && args[index + 1] && !options[name], 'Use --toolchain <playwright-core directory> --output <fresh directory> [--openssl <executable>]');
  options[name] = args[index + 1];
}
assert.ok(options['--toolchain'] && options['--output'], 'Explicit toolchain and output are required');
assert.equal(process.platform, 'win32', 'This provenance gate is reviewed for Windows WebKit 2404 only');
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const toolchain = fs.realpathSync(path.resolve(options['--toolchain']));
const packageBytes = fs.readFileSync(path.join(toolchain, 'package.json'));
const browserBytes = fs.readFileSync(path.join(toolchain, 'browsers.json'));
const metadata = JSON.parse(packageBytes), browserMetadata = JSON.parse(browserBytes);
assert.equal(metadata.name, 'playwright-core');
assert.equal(metadata.version, '1.66.0-alpha-2026-12-02', 'Unreviewed package; no fallback is permitted');
assert.equal(browserMetadata.browsers.find(browser => browser.name === 'webkit')?.revision, '2404', 'Unreviewed WebKit revision');
const { webkit } = await import(pathToFileURL(path.join(toolchain, 'index.mjs')).href);
const executable = fs.realpathSync(webkit.executablePath());
assert.ok(executable.split(path.sep).includes('webkit-2404'), 'Actual executable must come from revision 2404');
const executableSha256 = sha256(fs.readFileSync(executable));
assert.equal(executableSha256, '7987fbd51cc17a4159cb1626c024fddee2e31762018e2df1e7d82dbb7a361a19', 'Unreviewed executable');
const provenance = { packageVersion: metadata.version, packageSha256: sha256(packageBytes), browsersSha256: sha256(browserBytes), revision: '2404', executable, executableSha256, harnessSha256: sha256(fs.readFileSync(new URL(import.meta.url))) };
const out = path.resolve(options['--output']);
fs.mkdirSync(out);
const rows = [], requests = [], unexpectedOrigins = [], servers = [];
let browser, tlsDirectory, failure;
const names = header => (header ?? '').split(';').map(value => value.trim().split('=')[0]).filter(Boolean).sort();
const listen = (server, host) => new Promise((resolve, reject) => {
  server.once('error', reject);
  server.listen(0, host, () => resolve(server.address().port));
});
const close = server => new Promise((resolve, reject) => {
  if (!server.listening) return resolve();
  server.close(error => error ? reject(error) : resolve());
  server.closeAllConnections?.();
});
try {
  tlsDirectory = fs.mkdtempSync(path.join(out, 'synthetic-tls-'));
  const key = path.join(tlsDirectory, 'key.pem'), certificate = path.join(tlsDirectory, 'cert.pem');
  const generated = spawnSync(options['--openssl'] ?? 'openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', key, '-out', certificate, '-days', '1', '-subj', '/CN=JobTrack synthetic loopback', '-addext', 'subjectAltName=IP:127.0.0.1,IP:127.0.0.2'], { encoding: 'utf8', windowsHide: true, timeout: 30000 });
  assert.equal(generated.status, 0, 'Owned synthetic TLS generation failed; supply --openssl if needed');
  browser = await webkit.launch({ headless: true, executablePath: executable });
  provenance.browserVersion = browser.version();
  for (const secure of [false, true]) {
    const protocol = secure ? 'https' : 'http';
    const tls = secure ? { key: fs.readFileSync(key), cert: fs.readFileSync(certificate) } : {};
    const make = handler => secure ? https.createServer(tls, handler) : http.createServer(handler);
    let attackerOrigin;
    const target = make((request, response) => {
      const url = new URL(request.url, 'http://owned.invalid');
      if (url.pathname === '/api/seed') response.setHeader('Set-Cookie', [
        'qa_lax=synthetic; HttpOnly; Path=/api; SameSite=Lax' + (secure ? '; Secure' : ''),
        'qa_strict=synthetic; HttpOnly; Path=/api; SameSite=Strict' + (secure ? '; Secure' : ''),
        ...(secure ? ['qa_none=synthetic; HttpOnly; Path=/api; SameSite=None; Secure'] : []),
      ]);
      requests.push({ protocol, method: request.method, path: url.pathname, case: url.searchParams.get('case'), cookieNames: names(request.headers.cookie) });
      response.setHeader('Cache-Control', 'no-store');
      response.setHeader('Access-Control-Allow-Origin', attackerOrigin ?? 'null');
      response.setHeader('Access-Control-Allow-Credentials', 'true');
      response.setHeader('Content-Type', 'text/html; charset=utf-8');
      response.end('<!doctype html><title>Owned target</title><link rel="icon" href="data:,"><h1>Owned target</h1>');
    });
    servers.push(target);
    const targetOrigin = protocol + '://127.0.0.1:' + await listen(target, '127.0.0.1');
    const attacker = make((_request, response) => {
      response.setHeader('Content-Type', 'text/html');
      response.end('<!doctype html><title>Owned cross site</title><link rel="icon" href="data:,"><a id="get" href="' + targetOrigin + '/api/echo?case=cross-get">Navigate</a><form method="POST" action="' + targetOrigin + '/api/echo?case=cross-post"><button id="post">Submit</button></form>');
    });
    servers.push(attacker);
    attackerOrigin = protocol + '://127.0.0.2:' + await listen(attacker, '127.0.0.2');
    for (const kind of ['same-get', 'same-post', 'same-fetch', 'cross-get', 'cross-post', 'cross-fetch']) {
      const context = await browser.newContext({ ignoreHTTPSErrors: true, serviceWorkers: 'block' });
      try {
        context.on('request', request => {
          const origin = new URL(request.url()).origin;
          if (![targetOrigin, attackerOrigin].includes(origin)) unexpectedOrigins.push(origin);
        });
        const page = await context.newPage();
        await page.goto(targetOrigin + '/api/seed');
        const cookieMetadata = (await context.cookies()).map(cookie => ({ name: cookie.name, sameSite: cookie.sameSite, httpOnly: cookie.httpOnly, secure: cookie.secure, path: cookie.path }));
        if (kind.startsWith('cross')) await page.goto(attackerOrigin);
        const url = targetOrigin + '/api/echo?case=' + kind;
        if (kind.endsWith('fetch')) await page.evaluate(async url => { const response = await fetch(url, { credentials: 'include' }); if (!response.ok) throw Error('Fetch failed'); await response.text(); }, url);
        else if (kind === 'cross-post') await Promise.all([page.waitForURL(url), page.locator('#post').click()]);
        else if (kind === 'cross-get') await Promise.all([page.waitForURL(url), page.locator('#get').click()]);
        else if (kind === 'same-post') await page.evaluate(async url => { const response = await fetch(url, { method: 'POST', credentials: 'include' }); if (!response.ok) throw Error('Post failed'); await response.text(); }, url);
        else await page.goto(url);
        const observed = requests.filter(request => request.protocol === protocol && request.case === kind);
        assert.equal(observed.length, 1, 'Exactly one server observation required');
        const expected = kind.startsWith('same') ? ['qa_lax', ...(secure ? ['qa_none'] : []), 'qa_strict'].sort() : kind === 'cross-get' ? ['qa_lax', ...(secure ? ['qa_none'] : [])].sort() : kind === 'cross-post' ? (secure ? ['qa_none'] : []) : [];
        const actual = observed[0].cookieNames;
        const passed = kind === 'cross-fetch' && secure ? actual.every(name => name === 'qa_none') : JSON.stringify(actual) === JSON.stringify(expected);
        rows.push({ protocol, kind, passed, actual, expected: kind === 'cross-fetch' && secure ? 'Lax/Strict absent; None subject to third-party policy' : expected, cookieMetadata });
      } finally {
        await context.close();
      }
    }
  }
  assert.deepEqual(unexpectedOrigins, []);
  assert.equal(rows.length, 12);
  assert.ok(rows.every(row => row.passed), 'SameSite enforcement failed');
} catch (error) {
  failure = { name: error.name, message: error.message };
  process.exitCode = 1;
} finally {
  const actions = [async () => browser?.close(), ...servers.map(server => () => close(server)), async () => { if (tlsDirectory) fs.rmSync(tlsDirectory, { recursive: true }); }];
  const outcomes = await Promise.allSettled(actions.map(action => Promise.resolve().then(action)));
  const cleanup = { serversClosed: servers.every(server => !server.listening), syntheticTlsRemoved: !tlsDirectory || !fs.existsSync(tlsDirectory), browserClosed: !browser?.isConnected(), errors: outcomes.filter(outcome => outcome.status === 'rejected').map(outcome => String(outcome.reason?.message ?? outcome.reason)) };
  const passed = !failure && rows.length === 12 && rows.every(row => row.passed) && cleanup.serversClosed && cleanup.syntheticTlsRemoved && cleanup.browserClosed && !cleanup.errors.length;
  fs.writeFileSync(path.join(out, 'result.json'), JSON.stringify({ at: new Date().toISOString(), passed, provenance, syntheticCookiesOnly: true, actualHttpRequests: true, routeInterception: false, rows, requests, unexpectedOrigins, failure, cleanup, scope: 'Synthetic Lax/Strict/None browser enforcement; not real-account auth, CSRF, OAuth or Safari certification' }, null, 2), { flag: 'wx' });
  console.log(JSON.stringify({ passed, cases: rows.length, revision: provenance.revision, failed: rows.filter(row => !row.passed).map(row => row.protocol + ' ' + row.kind), cleanup }));
  if (!passed) process.exitCode = 1;
}
