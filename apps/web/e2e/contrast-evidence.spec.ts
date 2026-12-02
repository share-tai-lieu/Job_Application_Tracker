import { expect, test } from '@playwright/test';
import { resolveIncompleteContrast } from './support/contrast';
import { injectAxe } from './support/axe';

test('pinned offline axe fixture reports its exact upstream version', async ({ page }) => {
  await page.setContent('<!doctype html><html lang="en"><title>Synthetic fixture</title><main><h1>Fixture</h1></main></html>');
  await injectAxe(page);
  expect(await page.evaluate(() => (window as any).axe.version)).toBe('4.10.3');
});

test('rendered contrast differentiates solid gradient alpha and unsupported group compositing', async ({ page }, info) => {
  await page.setContent('<style>body{margin:0;padding:40px;background:white}.sample{display:block;font:16px Arial;width:280px;height:45px;line-height:45px;margin:10px;background:white;color:black}#gradient{background:linear-gradient(90deg,white,#ccc)}#alpha{color:rgba(0,0,0,.5)}#low{color:#777}#group{opacity:.5}#nested-opacity span{opacity:.5}</style><p id="solid" class="sample">Synthetic solid text</p><p id="gradient" class="sample">Synthetic gradient text</p><p id="alpha" class="sample">Synthetic alpha text</p><p id="low" class="sample">Synthetic low contrast</p><p id="group" class="sample">Synthetic group opacity</p><p id="nested-opacity" class="sample"><span>Synthetic nested opacity</span></p>');
  const result = await resolveIncompleteContrast(page, ['solid', 'gradient', 'alpha', 'low', 'group', 'nested-opacity'].map(id => ({ target: ['#' + id] })));
  await info.attach('contrast-calibration', { body: JSON.stringify(result), contentType: 'application/json' });
  expect(result.map(r => r.status)).toEqual(['pass', 'pass', 'fail', 'fail', 'unresolved', 'unresolved']);
  expect(result[0].samples[0].ratio).toBeCloseTo(21, 3);
  expect(result[1].samples[0].ratio).toBeGreaterThan(13);
  expect(result[1].samples[0].ratio).toBeLessThan(21);
  expect(result[2].samples[0].ratio).toBeGreaterThan(3.9);
  expect(result[2].samples[0].ratio).toBeLessThan(4.1);
  expect(result[4].failure).toContain('Group opacity');
  expect(result[5].failure).toContain('Group opacity');
  expect(await page.locator('#solid').evaluate(e => getComputedStyle(e).color)).toBe('rgb(0, 0, 0)');
  await page.setContent('<style>body{margin:40px;background:white;color:black}#numeric{font:700 32px/1 Arial}#denominator{font:12px/1 Arial}#partial{position:relative;font:16px/1.2 Arial;width:260px}#partial b{position:absolute;left:0;top:0;width:50%;height:100%;background:white;z-index:2}</style><div id="numeric">92</div><div id="denominator">/ 100</div><p id="partial">Partly covered synthetic text<b aria-hidden="true"></b></p>');
  const shortLine = await resolveIncompleteContrast(page, [{ target: ['#numeric'] }]);
  expect(shortLine[0].status).toBe('pass'); expect(shortLine[0].samples[0].ratio).toBeCloseTo(21, 3);
  const partial = await resolveIncompleteContrast(page, [{ target: ['#partial'] }]);
  expect(partial[0].status).toBe('unresolved'); expect(partial[0].failure).toContain('occluded');
  await page.locator('#partial b').evaluate(e => (e as HTMLElement).style.pointerEvents = 'none');
  const partialNonInteractive = await resolveIncompleteContrast(page, [{ target: ['#partial'] }]);
  expect(partialNonInteractive[0].status).toBe('unresolved'); expect(partialNonInteractive[0].failure).toContain('occluded');
  await info.attach('contrast-owner-fragment-calibration', { body: JSON.stringify({ shortLine, partial, partialNonInteractive }), contentType: 'application/json' });
  await expect(page.locator('[data-contrast-probe]')).toHaveCount(0);
});

test('rendered contrast reveals a clipped scroller and samples the correct scrolled viewport', async ({ page }, info) => {
  await page.setContent('<style>body{margin:0;background:#123}#spacer{height:1200px}#scroller{margin:20px;width:280px;overflow:auto;background:white}#wide{width:1400px;padding:20px}#far{display:block;margin-left:900px;width:200px;background:white;color:black;font:16px Arial}</style><div id="spacer"></div><section id="scroller" aria-label="Synthetic horizontal region" tabindex="0"><div id="wide"><span id="far">Visible after scroll</span></div></section>');
  const result = await resolveIncompleteContrast(page, [{ target: ['#far'] }]);
  await info.attach('contrast-scroll-calibration', { body: JSON.stringify(result), contentType: 'application/json' });
  expect(result[0].status).toBe('pass');
  expect(result[0].samples[0].ratio).toBeCloseTo(21, 3);
  expect(result[0].samples[0].hits.every((hit: any) => hit.related)).toBe(true);
  expect(await page.locator('#scroller').evaluate(e => e.scrollLeft)).toBe(0);
  expect(await page.evaluate(() => scrollY)).toBe(0);
});

test('rendered contrast never accepts text hidden under an unrelated overlay', async ({ page }, info) => {
  await page.setContent('<style>body{margin:0;background:white}#target{position:fixed;left:40px;top:40px;color:black;font:16px Arial}#overlay{position:fixed;inset:0;background:white;z-index:2}</style><p id="target">Covered synthetic text</p><div id="overlay" role="dialog" aria-label="Synthetic cover"></div>');
  const result = await resolveIncompleteContrast(page, [{ target: ['#target'] }]);
  await info.attach('contrast-occlusion-calibration', { body: JSON.stringify(result), contentType: 'application/json' });
  expect(result[0].status).toBe('unresolved');
  expect(result[0].failure).toContain('occluded');
  await expect(page.locator('[data-contrast-probe]')).toHaveCount(0);
  await page.setContent('<style>body{margin:0;background:white}#container{position:relative;margin:40px;color:black;font:16px Arial}#container b{position:absolute;inset:0;background:white;z-index:2}</style><p id="container"><span>Covered child text</span><b aria-hidden="true"></b></p>');
  const nested = await resolveIncompleteContrast(page, [{ target: ['#container'] }]);
  await info.attach('contrast-nested-occlusion-calibration', { body: JSON.stringify(nested), contentType: 'application/json' });
  expect(nested[0].status).toBe('unresolved');
  expect(nested[0].failure).toContain('occluded');
  await page.setContent('<style>body{margin:0;background:white}#direct{position:relative;margin:40px;color:black;font:16px Arial}#direct b{position:absolute;inset:0;background:white;z-index:2}</style><p id="direct">Covered direct text<b aria-hidden="true"></b></p>');
  const direct = await resolveIncompleteContrast(page, [{ target: ['#direct'] }]);
  expect(direct[0].status).toBe('unresolved');
  expect(direct[0].failure).toContain('occluded');
  await page.locator('#direct b').evaluate(e => (e as HTMLElement).style.pointerEvents = 'none');
  const nonInteractive = await resolveIncompleteContrast(page, [{ target: ['#direct'] }]);
  expect(nonInteractive[0].status).toBe('unresolved');
  expect(nonInteractive[0].failure).toContain('occluded');
  expect(await page.locator('#direct b').evaluate(e => (e as HTMLElement).style.pointerEvents)).toBe('none');
  await info.attach('contrast-direct-and-noninteractive-occlusion', { body: JSON.stringify({ direct, nonInteractive }), contentType: 'application/json' });
  await page.setContent('<style>body{margin:40px;background:white}#pseudo{position:relative;color:black;background:white;font:16px Arial}#pseudo::after{content:"";position:absolute;inset:0;background:white;z-index:2;pointer-events:none}</style><p id="pseudo">Covered generated content</p>');
  const pseudo = await resolveIncompleteContrast(page, [{ target: ['#pseudo'] }]);
  expect(pseudo[0].status).toBe('unresolved'); expect(pseudo[0].failure).toContain('Generated content');
  await page.setContent('<style>body{margin:40px;background:white}#parent{position:relative;font:16px Arial}#parent::after{content:"";position:absolute;inset:0;background:white;z-index:2;pointer-events:none}</style><p id="parent"><strong id="child">Covered child via ancestor</strong></p>');
  const ancestorPseudo = await resolveIncompleteContrast(page, [{ target: ['#child'] }]);
  expect(ancestorPseudo[0].status).toBe('unresolved'); expect(ancestorPseudo[0].failure).toContain('Generated content');
  await info.attach('contrast-generated-overlay-calibration', { body: JSON.stringify({ pseudo, ancestorPseudo }), contentType: 'application/json' });
  await expect(page.locator('[data-contrast-probe]')).toHaveCount(0);
});

test('rendered textarea contrast preserves nonzero internal scrolling', async ({ page }, info) => {
  await page.setContent('<style>body{margin:40px;background:white}textarea{display:block;box-sizing:border-box;width:280px;height:74px;padding:0;border:1px solid black;background:white;color:black;font:16px/24px Arial;resize:none}</style><textarea id="internal" aria-label="Synthetic internally scrolled text"></textarea>');
  const textarea = page.locator('#internal');
  const value = Array.from({ length: 8 }, (_, index) => 'Synthetic visible row ' + index).join('\n');
  await textarea.fill(value);
  await textarea.evaluate(element => { element.blur(); element.scrollTop = 48; });
  const before = await textarea.evaluate(element => ({ top: element.scrollTop, height: element.scrollHeight, available: element.clientHeight }));
  expect(before.top).toBe(48);
  expect(before.height).toBeGreaterThan(before.available);
  const result = await resolveIncompleteContrast(page, [{ target: ['#internal'] }]);
  await info.attach('contrast-internal-scroll-calibration', { body: JSON.stringify({ before, result }, null, 2), contentType: 'application/json' });
  await info.attach('contrast-internal-scroll-screen', { body: await page.screenshot({ fullPage: false, animations: 'disabled', caret: 'hide' }), contentType: 'image/png' });
  expect(result.map(row => row.status)).toEqual(['pass']);
  expect(result[0].samples.length).toBeGreaterThan(0);
  for (const sample of result[0].samples) {
    expect(sample.method).toBe('control-text-mirror');
    expect(sample.ratio).toBeCloseTo(21, 3);
    expect(sample.pixels).toBeGreaterThan(0);
  }
  expect(await textarea.evaluate(element => element.scrollTop)).toBe(before.top);
  await expect(textarea).toHaveValue(value);
  await expect(page.locator('[data-contrast-probe]')).toHaveCount(0);
  await textarea.evaluate(element => { element.style.height = '86px'; element.style.padding = '8px'; element.scrollTop = 48; });
  const clipped = await resolveIncompleteContrast(page, [{ target: ['#internal'] }]);
  await info.attach('contrast-internal-scroll-clipped-negative', { body: JSON.stringify(clipped, null, 2), contentType: 'application/json' });
  expect(clipped.map(row => row.status)).toEqual(['unresolved']);
  expect(clipped[0].failure).toContain('Painted font band extends outside its owner fragments');
  expect(clipped[0].samples).toEqual([]);
  expect(await textarea.evaluate(element => element.scrollTop)).toBe(48);
  await expect(textarea).toHaveValue(value);
  await expect(page.locator('[data-contrast-probe]')).toHaveCount(0);
});
