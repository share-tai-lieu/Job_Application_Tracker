import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = fileURLToPath(new URL('.', import.meta.url));

test('Extension: Manifest V3 configuration adheres to Chrome Web Store policies', () => {
  const manifestRaw = readFileSync(join(__dirname, 'manifest.json'), 'utf8');
  const manifest = JSON.parse(manifestRaw);

  assert.equal(manifest.manifest_version, 3);
  assert.equal(manifest.name, 'PageWeave — Web Data Assistant & JobTrack Pro');
  assert.ok(manifest.permissions.includes('activeTab'));
  assert.ok(manifest.permissions.includes('storage'));
  assert.ok(manifest.permissions.includes('sidePanel'), 'Must include sidePanel permission');
  assert.equal(manifest.side_panel?.default_path, 'popup.html');
  assert.equal(manifest.action?.default_popup, 'popup.html');
  assert.ok(manifest.content_scripts.length > 0);
});

test('Extension: Security audit verifies NO hardcoded secret tokens in source code', () => {
  const filesToCheck = ['content.js', 'popup.js', 'options.js', 'popup.html', 'options.html', 'README.md'];
  const secretPattern = /jt_sec_[a-f0-9]{24,}/i;

  for (const filename of filesToCheck) {
    const content = readFileSync(join(__dirname, filename), 'utf8');
    const match = content.match(secretPattern);
    assert.equal(
      match,
      null,
      `Security violation: Hardcoded token found in ${filename}: ${match ? match[0] : ''}`
    );
  }
});

test('Extension: Storage calls use chrome.storage.local instead of chrome.storage.sync for credentials', () => {
  const popupJs = readFileSync(join(__dirname, 'popup.js'), 'utf8');
  const optionsJs = readFileSync(join(__dirname, 'options.js'), 'utf8');
  const contentJs = readFileSync(join(__dirname, 'content.js'), 'utf8');

  assert.ok(popupJs.includes('chrome.storage.local'), 'popup.js must use chrome.storage.local');
  assert.ok(!popupJs.includes('chrome.storage.sync'), 'popup.js must not use chrome.storage.sync');

  assert.ok(optionsJs.includes('chrome.storage.local'), 'options.js must use chrome.storage.local');
  assert.ok(!optionsJs.includes('chrome.storage.sync'), 'options.js must not use chrome.storage.sync');

  assert.ok(contentJs.includes('chrome.storage.local'), 'content.js must use chrome.storage.local');
  assert.ok(!contentJs.includes('chrome.storage.sync'), 'content.js must not use chrome.storage.sync');
});

test('Extension: Pricing calculations and discount labels are mathematically accurate', () => {
  const monthlyPrice = 99000;
  const quarterlyPrice = 249000;
  const yearlyPrice = 799000;

  // 3 months at monthly price: 3 * 99,000 = 297,000đ
  // Discount = (297000 - 249000) / 297000 = 16.16%
  const quarterlyDiscount = ((3 * monthlyPrice - quarterlyPrice) / (3 * monthlyPrice)) * 100;
  assert.ok(Math.abs(quarterlyDiscount - 16.16) < 0.1);

  // 12 months at monthly price: 12 * 99,000 = 1,188,000đ
  // Discount = (1188000 - 799000) / 1188000 = 32.74%
  const yearlyDiscount = ((12 * monthlyPrice - yearlyPrice) / (12 * monthlyPrice)) * 100;
  assert.ok(Math.abs(yearlyDiscount - 32.74) < 0.1);

  const popupHtml = readFileSync(join(__dirname, 'popup.html'), 'utf8');
  assert.ok(popupHtml.includes('16%'), 'popup.html must state 16% discount for quarterly');
  assert.ok(popupHtml.includes('33%'), 'popup.html must state 33% discount for yearly');
  assert.ok(!popupHtml.includes('20%'), 'popup.html must not use inaccurate 20% discount label');
  assert.ok(!popupHtml.includes('35%'), 'popup.html must not use inaccurate 35% discount label');
});

test('Extension: Dual interface provides both Universal Data Capture and JobTrack Pro tabs', () => {
  const popupHtml = readFileSync(join(__dirname, 'popup.html'), 'utf8');
  const popupJs = readFileSync(join(__dirname, 'popup.js'), 'utf8');

  // Verify tabs
  assert.ok(popupHtml.includes('tab-capture'), 'Must contain Universal Capture tab');
  assert.ok(popupHtml.includes('tab-datasets'), 'Must contain Datasets management tab');
  assert.ok(popupHtml.includes('tab-jobtrack'), 'Must contain JobTrack Core tab');
  assert.ok(popupHtml.includes('tab-account'), 'Must contain Account & Pro tab');

  // Verify pairing flow
  assert.ok(popupJs.includes('/api/auth/extension/pair') || popupJs.includes('pairWithWebApp'), 'Must support pairing flow');
  assert.ok(popupJs.includes('pairAccountBtn'), 'Must include pair account action');
});

test('Extension: Pro checkout renders the server notice and never a bank QR image', () => {
  const popupHtml = readFileSync(join(__dirname, 'popup.html'), 'utf8');
  const popupJs = readFileSync(join(__dirname, 'popup.js'), 'utf8');

  const checkoutFunction = popupJs.slice(
    popupJs.indexOf('async function refreshCheckout()'),
    popupJs.indexOf('proPlanSelect.addEventListener')
  );
  const resetFunction = popupJs.slice(
    popupJs.indexOf('function resetCheckoutSummary()'),
    popupJs.indexOf('function checkoutNoticeText(')
  );

  assert.notEqual(checkoutFunction.length, 0, 'popup.js must define refreshCheckout');
  assert.notEqual(resetFunction.length, 0, 'popup.js must define resetCheckoutSummary');

  assert.ok(popupHtml.includes('id="checkoutNotice"'), 'popup.html must render the checkout notice element');
  assert.equal(popupHtml.includes('vietQrImg'), false, 'popup.html must not render a VietQR image element');
  assert.equal(popupHtml.includes('qr-img'), false, 'popup.html must not keep the removed QR image style');
  assert.equal(popupJs.includes('checkout.vietQrUrl'), false, 'popup.js must not read the removed VietQR url field');
  assert.ok(popupJs.includes('checkout.testNotice'), 'popup.js must render the notice the server sends');
  assert.ok(popupJs.includes('checkout.mode'), 'popup.js must derive the notice from the mode the server reports');
  assert.ok(/mode === 'test'/.test(popupJs), 'popup.js must select the notice by comparing the reported mode');
  assert.ok(
    popupJs.includes('Máy chủ chưa trả về thông tin chế độ thanh toán.'),
    'popup.js must have a neutral notice for a mode the server did not report'
  );
  assert.equal(popupJs.includes('chế độ thật'), false, 'popup.js must not claim a live payment mode it was not told about');
  assert.ok(popupJs.includes('checkout.transferCode'), 'popup.js must render the order code the server sends');

  assert.match(
    checkoutFunction,
    /if \(!res\.ok\) \{[^}]*resetCheckoutSummary\(\);/,
    'popup.js must clear the order summary when the server refuses the checkout'
  );
  assert.match(
    checkoutFunction,
    /catch \(err\) \{[^}]*resetCheckoutSummary\(\);/,
    'popup.js must clear the order summary when the checkout request fails'
  );
  assert.match(
    checkoutFunction,
    /checkoutNotice\.textContent = checkoutNoticeText\(checkout\);/,
    'popup.js must derive the notice from the checkout payload'
  );
  assert.match(
    resetFunction,
    /qrAmount\.textContent = '—'/,
    'popup.js must clear the amount when the summary is reset'
  );
  assert.match(
    resetFunction,
    /qrTransferCode\.textContent = '—'/,
    'popup.js must clear the order code when the summary is reset'
  );
  assert.equal(popupHtml.includes('JTPRO...'), false, 'popup.html must not show a placeholder that looks like an order code');
  assert.equal(
    popupHtml.includes('Hệ thống tự động kích hoạt ngay sau khi nhận tiền.'),
    false,
    'popup.html must not claim that a payment activates Pro without a signed webhook'
  );
});

test('Extension: Multi-layer extraction engine supports tables, repeating cards, and schema metadata', () => {
  const contentJs = readFileSync(join(__dirname, 'content.js'), 'utf8');

  // Layer 1: HTML Tables
  assert.ok(contentJs.includes('detectHtmlTables'), 'Must implement HTML table detector');

  // Layer 2: Repeating Cards / Lists
  assert.ok(contentJs.includes('detectRepeatingLists'), 'Must implement repeating lists detector');

  // Layer 3: Selection text
  assert.ok(contentJs.includes('getSelection') || contentJs.includes('selectedText'), 'Must implement selection text capture');

  // Layer 4: Schema.org / OpenGraph
  assert.ok(contentJs.includes('extractMetadata'), 'Must implement metadata extractor');

  // Layer 5: JobTrack recruitment adapter
  assert.ok(contentJs.includes('extractCurrentPageJob'), 'Must implement JobTrack recruitment extractor');
});

test('Extension: Dynamic content script injection fallback and reliable scan feedback', () => {
  const popupJs = readFileSync(join(__dirname, 'popup.js'), 'utf8');
  const contentJs = readFileSync(join(__dirname, 'content.js'), 'utf8');

  // Verify PING / injection handshake
  assert.ok(contentJs.includes("'PING'"), 'content.js must handle PING action');
  assert.ok(popupJs.includes('chrome.scripting.executeScript'), 'popup.js must support programmatic executeScript injection fallback');
  assert.ok(popupJs.includes('ensureContentScriptInjected'), 'popup.js must have ensureContentScriptInjected helper');

  // Verify rescan button awaits scanPageData
  assert.ok(popupJs.includes('await scanPageData()'), 'rescanBtn must await scanPageData() before showing alert');

  // Verify job posting structured rendering in meta source
  assert.ok(popupJs.includes('jobPosting'), 'renderMetaSource must format jobPosting fields when present');
});

test('Extension: Order lifecycle tracking, dynamic plan loading, and non-duplicating payment check', () => {
  const popupHtml = readFileSync(join(__dirname, 'popup.html'), 'utf8');
  const popupJs = readFileSync(join(__dirname, 'popup.js'), 'utf8');

  assert.ok(popupHtml.includes('orderStatusBadge'));
  assert.ok(popupJs.includes('/api/pro/plans'));
  assert.ok(popupJs.includes('/api/pro/orders/'));
  assert.ok(popupJs.includes('currentOrderId'));

  const checkPaymentHandler = popupJs.slice(
    popupJs.indexOf("checkPaymentStatusBtn.addEventListener('click'"),
    popupJs.indexOf("srcBtnTable.addEventListener")
  );
  assert.ok(!checkPaymentHandler.includes('POST'));
  assert.ok(!checkPaymentHandler.includes('/api/pro/checkout'));
  assert.ok(!checkPaymentHandler.includes('refreshCheckout()'));
});

test('Extension: Specialized recruitment adapters support VietnamWorks, TopCV, ITviec, and LinkedIn', () => {
  const contentJs = readFileSync(join(__dirname, 'content.js'), 'utf8');

  assert.ok(contentJs.includes('vietnamworks.com'), 'content.js must support VietnamWorks');
  assert.ok(contentJs.includes('topcv.vn'), 'content.js must support TopCV');
  assert.ok(contentJs.includes('itviec.com'), 'content.js must support ITviec');
  assert.ok(contentJs.includes('linkedin.com'), 'content.js must support LinkedIn');
  assert.ok(contentJs.includes('job-details-jobs-unified-top-card'), 'content.js must support modern LinkedIn job details');
});

test('Extension: quick save sends the job board and the save date', () => {
  const content = readFileSync(join(__dirname, 'content.js'), 'utf8');

  assert.match(content, /function detectJobBoardSource/, 'must map the hostname to a board');
  assert.match(content, /function todayInVietnam/, 'must produce a calendar date');
  assert.match(content, /source: job\.source \|\| null/, 'payload must carry source');
  assert.match(content, /appliedAt: job\.appliedAt \|\| null/, 'payload must carry appliedAt');

  const boardsBlock = content.slice(
    content.indexOf('const boards = ['),
    content.indexOf('for (const [domain, label] of boards)')
  );
  assert.match(boardsBlock, /\['topcv\.vn', 'TopCV'\]/);
  assert.match(boardsBlock, /\['vietnamworks\.com', 'VietnamWorks'\]/);
  assert.match(boardsBlock, /\['linkedin\.com', 'LinkedIn'\]/);
  assert.doesNotMatch(boardsBlock, /'https?:\/\//, 'board table holds hostnames, not URLs');
});

test('Extension: quick save never invents a board for an unknown site', () => {
  const content = readFileSync(join(__dirname, 'content.js'), 'utf8');
  const start = content.indexOf('function detectJobBoardSource');
  const end = content.indexOf('function todayInVietnam');
  const body = content.slice(start, end);

  assert.match(body, /return '';/, 'unknown hosts fall back to an empty string, not a guess');
  assert.match(body, /host\.endsWith\('\.' \+ domain\)/, 'subdomains must match their board');
});

test('Extension: JD capture keeps the whole posting, not the first 1000 chars', () => {
  const content = readFileSync(join(__dirname, 'content.js'), 'utf8');

  assert.match(content, /const NOTES_MAX_LENGTH = 5000;/, 'limit must match the API validator ceiling');

  const occurrences = (content.match(/NOTES_MAX_LENGTH/g) || []).length;
  assert.equal(occurrences, 4, 'one declaration plus the three cut points must all use the constant');

  assert.doesNotMatch(content, /slice\(0, 1000\)/, 'no cut point may stay at 1000');
  assert.doesNotMatch(content, /slice\(0, 2000\)/, 'no cut point may stay at 2000');
});

test('Extension: the popup save path sends the same fields as quick save', () => {
  const popup = readFileSync(join(__dirname, 'popup.js'), 'utf8');

  assert.match(popup, /source: detectedSource/, 'popup payload must carry the detected board');
  assert.match(popup, /appliedAt: detectedAppliedAt/, 'popup payload must carry the save date');
  assert.match(popup, /jobDescription: notesInput\.value\.trim\(\) \|\| null/, 'the textarea feeds jobDescription');
  assert.match(popup, /notes: null/, 'popup must not overwrite the user note');

  assert.match(popup, /detectedSource = jobPosting\.source/, 'board comes from the content script');
  assert.match(popup, /detectedAppliedAt = jobPosting\.appliedAt/, 'date comes from the content script');
});

test('Extension: quick save forwards the structured JobPosting fields', () => {
  const content = readFileSync(join(__dirname, 'content.js'), 'utf8');

  assert.match(content, /function collectStructuredJobPosting/, 'must read the JobPosting block');
  assert.match(content, /structuredCompany: job\.jsonLd/, 'payload must carry the organisation');
  assert.match(content, /structuredIndustry: job\.jsonLd/, 'payload must carry the industry');
  assert.match(content, /structuredLocation: job\.jsonLd/, 'payload must carry the location');
  assert.match(content, /structuredWebsite: job\.jsonLd/, 'payload must carry the website');

  const block = content.slice(
    content.indexOf('function collectStructuredJobPosting'),
    content.indexOf('// Kết hợp toàn bộ dữ liệu trang')
  );
  assert.match(block, /type === 'JobPosting'/, 'must match the JobPosting type');
  assert.match(block, /@graph/, 'must unwrap a graph wrapper');
  assert.match(block, /occupationalCategory/, 'industry falls back to occupationalCategory');
  assert.doesNotMatch(block, /slice\(0, 1000\)/, 'no truncation in the structured reader');
});

test('Extension: no file still points at a retired deployment host', () => {
  const files = ['content.js', 'popup.js', 'options.js', 'options.html', 'manifest.json'];
  const retired = [
    'ballow.io.vn',
    'job-application-tracker-ai-pro24.vercel.app',
    'job-application-tracker-ecru-kappa.vercel.app'
  ];

  for (const file of files) {
    const text = readFileSync(join(__dirname, file), 'utf8');
    for (const host of retired) {
      assert.equal(
        text.includes(host),
        false,
        `${file} still mentions ${host}; the extension must talk to jobtrack.pro.vn`
      );
    }
  }
});

test('Extension: the default server URL is the live custom domain', () => {
  const content = readFileSync(join(__dirname, 'content.js'), 'utf8');
  const popup = readFileSync(join(__dirname, 'popup.js'), 'utf8');

  assert.match(content, /serverUrl: 'https:\/\/jobtrack\.pro\.vn'/);
  assert.match(popup, /serverUrl: 'https:\/\/jobtrack\.pro\.vn'/);
});
