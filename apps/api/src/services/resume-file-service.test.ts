import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import express, { type NextFunction, type Request, type Response } from 'express';
import { createRequestJsonParser, createResumeFileJsonParser } from '../security/request-json.ts';
import { DomainError } from './jobtrack-service.ts';
import { decodeResumeFile, MAX_RESUME_FILE_BYTES, parseResumeFile } from './resume-file-service.ts';

function fileInput(filename: string, bytes: Buffer | string) {
  return { filename, base64: (Buffer.isBuffer(bytes) ? bytes : Buffer.from(bytes)).toString('base64') };
}

function syntheticPdf(targetBytes = 120 * 1024): Buffer {
  let padding = targetBytes - 700;
  for (let attempt = 0; attempt < 5; attempt++) {
    const content = 'BT /F1 12 Tf 40 200 Td (Synthetic CV Upload Test) Tj ET\n%' + 'p'.repeat(padding) + '\n';
    const objects = [
      '<< /Type /Catalog /Pages 2 0 R >>',
      '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
      '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
      '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
      '<< /Length ' + Buffer.byteLength(content) + ' >>\nstream\n' + content + 'endstream'
    ];
    let body = '%PDF-1.4\n';
    const offsets = [0];
    for (let index = 0; index < objects.length; index++) {
      offsets.push(Buffer.byteLength(body));
      body += String(index + 1) + ' 0 obj\n' + objects[index] + '\nendobj\n';
    }
    const startXref = Buffer.byteLength(body);
    body += 'xref\n0 6\n0000000000 65535 f \n';
    for (const offset of offsets.slice(1)) body += String(offset).padStart(10, '0') + ' 00000 n \n';
    body += 'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n' + startXref + '\n%%EOF\n';
    const bytes = Buffer.from(body);
    if (bytes.length === targetBytes) return bytes;
    padding += targetBytes - bytes.length;
  }
  throw new Error('Cannot construct synthetic PDF fixture');
}

async function withTestApi(run: (base: string) => Promise<void>): Promise<void> {
  const app = express();
  app.use(createRequestJsonParser());
  app.post('/api/resume/parse-file', (req, res, next) => {
    if (req.get('x-test-session') !== 'valid') {
      res.status(401).json({ code: 'unauthorized' });
      return;
    }
    next();
  }, createResumeFileJsonParser(), async (req, res, next) => {
    try {
      res.json({ text: await parseResumeFile(req.body) });
    } catch (error) {
      next(error);
    }
  });
  app.post('/api/other', (_req, res) => res.json({ ok: true }));
  app.post('/api/pro/webhook', (req, res) => res.json({ raw: (req as Request & { rawBody?: Buffer }).rawBody?.toString('utf8') }));
  app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const bodyError = error as { status?: number; type?: string };
    const status = error instanceof DomainError ? error.status : bodyError.status ?? 500;
    res.status(status).json({ code: error instanceof DomainError ? error.code : bodyError.type ?? 'server_error' });
  });
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    const address = server.address() as AddressInfo;
    await run('http://127.0.0.1:' + address.port);
  } finally {
    server.closeAllConnections();
    await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  }
}

function postJson(value: unknown, authenticated = true): RequestInit {
  return {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(authenticated ? { 'x-test-session': 'valid' } : {}) },
    body: JSON.stringify(value)
  };
}

test('decodes a 120 KiB CV data URL and keeps bytes unchanged', () => {
  const bytes = Buffer.alloc(120 * 1024, 65);
  const input = fileInput('CV.PDF', bytes);
  const decoded = decodeResumeFile({ ...input, base64: 'data:application/pdf;base64,' + input.base64 });
  assert.equal(decoded.extension, 'pdf');
  assert.deepEqual(decoded.buffer, bytes);
});

test('accepts exactly 1 MiB and rejects one additional decoded byte', () => {
  assert.equal(decodeResumeFile(fileInput('cv.txt', Buffer.alloc(MAX_RESUME_FILE_BYTES, 65))).buffer.length, MAX_RESUME_FILE_BYTES);
  assert.throws(() => decodeResumeFile(fileInput('cv.txt', Buffer.alloc(MAX_RESUME_FILE_BYTES + 1, 65))), { status: 413, code: 'payload_too_large' });
});

test('rejects unsupported extensions, missing names and malformed base64', () => {
  assert.throws(() => decodeResumeFile(fileInput('cv.doc', 'text')), { status: 422, code: 'unsupported_resume_file' });
  assert.throws(() => decodeResumeFile(fileInput('cv.exe', 'text')), { status: 422, code: 'unsupported_resume_file' });
  for (const input of [null, [], {}, { base64: 'YQ==' }, fileInput('', 'text')]) {
    assert.throws(() => decodeResumeFile(input), { status: 400, code: 'validation_error' });
  }
  for (const base64 of ['', 'YQ=', 'YQ==junk', 'YR==', 'YQ==\n', '!!!!', 'data:application/pdf;base64,']) {
    assert.throws(() => decodeResumeFile({ filename: 'cv.pdf', base64 }), { status: 400, code: 'validation_error' });
  }
});

test('reads text formats and returns useful errors for empty or corrupt files', async () => {
  assert.equal(await parseResumeFile(fileInput('cv.txt', '  Synthetic CV  ')), 'Synthetic CV');
  assert.equal(await parseResumeFile(fileInput('cv.md', '# Skills\nTypeScript')), '# Skills\nTypeScript');
  await assert.rejects(parseResumeFile(fileInput('cv.txt', '  \n\t ')), { status: 422, code: 'empty_resume_file' });
  await assert.rejects(parseResumeFile(fileInput('cv.docx', 'not a zip file')), { status: 422, code: 'invalid_resume_file' });
  await assert.rejects(parseResumeFile(fileInput('cv.pdf', 'not a PDF file')), { status: 422, code: 'invalid_resume_file' });
});

test('extracts text from a synthetic PDF of exactly 120 KiB', async () => {
  const bytes = syntheticPdf();
  assert.equal(bytes.length, 120 * 1024);
  assert.match(await parseResumeFile(fileInput('cv.pdf', bytes)), /Synthetic CV Upload Test/);
});

test('authenticated upload accepts 120 KiB while unrelated routes keep their small limit', async () => {
  await withTestApi(async base => {
    const input = fileInput('cv.pdf', syntheticPdf());
    assert.ok(Buffer.byteLength(JSON.stringify(input)) > 32 * 1024);
    const upload = await fetch(base + '/api/resume/parse-file', postJson(input));
    assert.equal(upload.status, 200);
    assert.match((await upload.json()).text, /Synthetic CV Upload Test/);
    for (const path of ['/api/other', '/api/resume/parse-file/extra']) {
      const response = await fetch(base + path, postJson(input));
      assert.equal(response.status, 413);
      await response.json();
    }
    const uppercase = await fetch(base + '/API/RESUME/PARSE-FILE/?test=1', postJson(fileInput('cv.txt', 'Synthetic CV')));
    assert.equal(uppercase.status, 200);
    assert.equal((await uppercase.json()).text, 'Synthetic CV');
  });
});

test('upload authenticates before parsing and rejects excessive encoded and decoded bodies', async () => {
  await withTestApi(async base => {
    const excessive = { filename: 'cv.pdf', base64: 'A'.repeat(2 * 1024 * 1024) };
    const unauthorized = await fetch(base + '/api/resume/parse-file', postJson(excessive, false));
    assert.equal(unauthorized.status, 401);
    await unauthorized.json();
    const encoded = await fetch(base + '/api/resume/parse-file', postJson(excessive));
    assert.equal(encoded.status, 413);
    await encoded.json();
    const decoded = await fetch(base + '/api/resume/parse-file', postJson(fileInput('cv.pdf', Buffer.alloc(MAX_RESUME_FILE_BYTES + 1, 65))));
    assert.equal(decoded.status, 413);
    assert.equal((await decoded.json()).code, 'payload_too_large');
  });
});

test('default parser preserves exact webhook raw body bytes', async () => {
  await withTestApi(async base => {
    const raw = '{ "event": "synthetic_fixture", "value": 1 }\n';
    const response = await fetch(base + '/api/pro/webhook', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: raw });
    assert.equal(response.status, 200);
    assert.equal((await response.json()).raw, raw);
  });
});
