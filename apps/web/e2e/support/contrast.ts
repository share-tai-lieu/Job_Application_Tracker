import { createHash } from 'node:crypto';
import type { Page } from '@playwright/test';
import { PNG } from 'pngjs';

type Rect = { x: number; y: number; width: number; height: number };
type ContrastNode = { target: string[]; summary?: string };
const sameRect = (a: Rect, b: Rect) => (['x', 'y', 'width', 'height'] as const).every(key => Math.abs(a[key] - b[key]) < .1);
function luminance(rgb: number[]) {
  return rgb.slice(0, 3).reduce((sum, value, index) => {
    const c = value / 255;
    return sum + (c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4) * [.2126, .7152, .0722][index];
  }, 0);
}

export async function resolveIncompleteContrast(page: Page, nodes: ContrastNode[]) {
  const results: any[] = [];
  await page.evaluate(() => document.fonts.ready);
  const scrolls = await page.evaluateHandle(() => Array.from(document.querySelectorAll<HTMLElement>('*')).filter(e => e.scrollWidth > e.clientWidth || e.scrollHeight > e.clientHeight).map(element => ({ element, left: element.scrollLeft, top: element.scrollTop })));
  try {
    for (const [index, node] of nodes.entries()) {
      const evidence: any = { target: node.target, axeReason: node.summary, status: 'unresolved', samples: [] };
      const marker = 'contrast-' + Date.now() + '-' + index;
      let target: ReturnType<Page['locator']> | undefined;
      let style: Awaited<ReturnType<Page['addStyleTag']>> | undefined;
      let originalMarker: string | null | undefined;
      try {
        if (node.target.length !== 1) throw new Error('Frame or shadow selector needs explicit review');
        target = page.locator(node.target[0]);
        evidence.selectorMatches = await target.count();
        if (evidence.selectorMatches !== 1) throw new Error('Target is not unique');
        await target.scrollIntoViewIfNeeded();
        await target.evaluate(e => e.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' }));
        await target.scrollIntoViewIfNeeded();
        const inspected = await target.evaluate(element => {
          const rectangle = (r: DOMRect) => ({ x: r.x, y: r.y, width: r.width, height: r.height });
          const canvas = document.createElement('canvas'); canvas.width = canvas.height = 1;
          const context = canvas.getContext('2d', { willReadFrequently: true })!;
          const color = (value: string) => {
            context.clearRect(0, 0, 1, 1); context.fillStyle = 'rgba(0,0,0,0)'; context.fillStyle = value; context.fillRect(0, 0, 1, 1);
            const bytes = Array.from(context.getImageData(0, 0, 1, 1).data);
            return [bytes[0], bytes[1], bytes[2], bytes[3] / 255];
          };
          const hasGeneratedContent = (e: Element) => ['::before', '::after'].some(pseudo => { const style = getComputedStyle(e, pseudo); return style.content !== 'none' && style.content !== 'normal' && style.display !== 'none'; });
          const ancestry = [];
          for (let e: Element | null = element; e; e = e.parentElement) {
            if (hasGeneratedContent(e)) throw new Error('Generated content needs explicit review');
            const s = getComputedStyle(e); const transform = new DOMMatrixReadOnly(s.transform);
            ancestry.push({ tag: e.tagName, className: e.getAttribute('class'), opacity: s.opacity, filter: s.filter, mixBlendMode: s.mixBlendMode, transform: s.transform, backgroundColor: s.backgroundColor, backgroundImage: s.backgroundImage });
            if (+s.opacity !== 1 || s.filter !== 'none' || s.mixBlendMode !== 'normal') throw new Error('Group opacity, filter or blend needs explicit review');
            if (!transform.is2D || Math.abs(transform.a - 1) > .0001 || Math.abs(transform.d - 1) > .0001 || Math.abs(transform.b) > .0001 || Math.abs(transform.c) > .0001) throw new Error('Scaled or rotated text needs explicit review');
          }
          const clip = (r: DOMRect, owner: Element) => {
            let left = Math.max(0, r.left), top = Math.max(0, r.top), right = Math.min(innerWidth, r.right), bottom = Math.min(innerHeight, r.bottom);
            for (let e: Element | null = owner; e; e = e.parentElement) {
              const s = getComputedStyle(e), b = e.getBoundingClientRect();
              if (/(auto|scroll|hidden|clip)/.test(s.overflowX)) { left = Math.max(left, b.left + e.clientLeft); right = Math.min(right, b.left + e.clientLeft + e.clientWidth); }
              if (/(auto|scroll|hidden|clip)/.test(s.overflowY)) { top = Math.max(top, b.top + e.clientTop); bottom = Math.min(bottom, b.top + e.clientTop + e.clientHeight); }
            }
            const x = Math.ceil(left), y = Math.ceil(top), width = Math.floor(right) - x, height = Math.floor(bottom) - y;
            return width > 0 && height > 0 ? { x, y, width, height } : null;
          };
          const parts: any[] = [];
          const append = (owner: Element, text: string, rects: DOMRect[], pseudo: string | null = null, method = 'text-range') => {
            for (let e: Element | null = owner; e && e !== element; e = e.parentElement) {
              if (hasGeneratedContent(e)) throw new Error('Generated content needs explicit review');
              const paint = getComputedStyle(e), transform = new DOMMatrixReadOnly(paint.transform);
              if (+paint.opacity !== 1 || paint.filter !== 'none' || paint.mixBlendMode !== 'normal') throw new Error('Group opacity, filter or blend needs explicit review');
              if (!transform.is2D || Math.abs(transform.a - 1) > .0001 || Math.abs(transform.d - 1) > .0001 || Math.abs(transform.b) > .0001 || Math.abs(transform.c) > .0001) throw new Error('Scaled or rotated text needs explicit review');
            }
            const s = getComputedStyle(owner, pseudo);
            if (s.visibility !== 'visible' || s.display === 'none' || s.backgroundClip === 'text') throw new Error('Unrendered or gradient foreground needs explicit review');
            const fill = owner instanceof SVGElement ? s.fill : s.getPropertyValue('-webkit-text-fill-color') || s.color;
            const rgba = color(fill); const localOpacity = pseudo ? +s.opacity : owner instanceof SVGElement ? +s.fillOpacity : 1;
            rgba[3] *= localOpacity;
            if (!(rgba[3] > 0)) throw new Error('No measurable foreground paint');
            const size = parseFloat(s.fontSize), weight = parseFloat(s.fontWeight) || (s.fontWeight === 'bold' ? 700 : 400);
            const threshold = size >= 24 || (size >= 18.6667 && weight >= 700) ? 3 : 4.5;
            if (s.writingMode !== 'horizontal-tb' || s.fontFeatureSettings !== 'normal' || s.fontVariationSettings !== 'normal' || s.fontVariantCaps !== 'normal') throw new Error('Unsupported text metrics need explicit review');
            let renderedText = text;
            if (s.textTransform === 'uppercase') renderedText = text.toUpperCase();
            else if (s.textTransform === 'lowercase') renderedText = text.toLowerCase();
            else if (s.textTransform !== 'none') throw new Error('Unsupported text transform needs explicit review');
            context.textBaseline = 'alphabetic'; context.direction = s.direction as CanvasDirection; context.fontKerning = s.fontKerning as CanvasFontKerning;
            context.font = '1px monospace'; context.font = s.font || [s.fontStyle, s.fontWeight, s.fontSize, s.fontFamily].join(' ');
            if (context.font === '1px monospace') throw new Error('Computed font was not accepted by Canvas');
            const metricsText = renderedText.replace(/[\t\r\n\f]/g, ' ');
            const metrics = context.measureText(metricsText), fontMetrics = { font: context.font, fontAscent: metrics.fontBoundingBoxAscent, fontDescent: metrics.fontBoundingBoxDescent, inkAscent: metrics.actualBoundingBoxAscent, inkDescent: metrics.actualBoundingBoxDescent };
            if (!Object.values(fontMetrics).slice(1).every(value => Number.isFinite(value)) || fontMetrics.inkAscent + fontMetrics.inkDescent <= 0) throw new Error('No supported painted font metrics');
            const fontProbe = document.createElement('span');
            Object.assign(fontProbe.style, { all: 'initial', position: 'fixed', left: '0', top: '0', width: 'max-content', maxWidth: 'none', visibility: 'hidden', pointerEvents: 'none', whiteSpace: 'pre', font: context.font, fontSynthesis: s.fontSynthesis, fontKerning: s.fontKerning, letterSpacing: '0', wordSpacing: '0', textTransform: 'none' });
            fontProbe.textContent = metricsText; document.body.append(fontProbe);
            let domWidth: number; try { domWidth = fontProbe.getBoundingClientRect().width; } finally { fontProbe.remove(); }
            const fontParity = { canvasWidth: metrics.width, domWidth, epsilon: 1 };
            if (Math.abs(fontParity.canvasWidth - fontParity.domWidth) > fontParity.epsilon) throw new Error('Canvas and DOM font shaping differ: ' + JSON.stringify(fontParity));
            for (const r of rects) {
              const originalVisibleRect = clip(r, owner); if (!originalVisibleRect) continue;
              const geometryError = Math.abs(r.height - fontMetrics.fontAscent - fontMetrics.fontDescent), metricPadding = 1 + geometryError;
              if (geometryError > 1) throw new Error('Canvas and DOM font metrics differ: ' + JSON.stringify({ fontMetrics, range: rectangle(r) }));
              const inkTop = r.top + fontMetrics.fontAscent - fontMetrics.inkAscent - metricPadding, inkBottom = r.top + fontMetrics.fontAscent + fontMetrics.inkDescent + metricPadding;
              const visible = clip(new DOMRect(r.x, inkTop, r.width, inkBottom - inkTop), owner); if (!visible) continue;
              const ownerRects = Array.from(owner.getClientRects()).map(rectangle);
              const actualTop = inkTop + metricPadding, actualBottom = inkBottom - metricPadding;
              if (!ownerRects.some(b => actualTop >= b.y - .1 && actualBottom <= b.y + b.height + .1)) throw new Error('Painted font band extends outside its owner fragments');
              const hitRects = ownerRects.map(b => {
                const x = Math.ceil(Math.max(visible.x, b.x)), y = Math.ceil(Math.max(visible.y, b.y, inkTop));
                return { x, y, width: Math.floor(Math.min(visible.x + visible.width, b.x + b.width)) - x, height: Math.floor(Math.min(visible.y + visible.height, b.y + b.height, inkBottom)) - y };
              }).filter(b => b.width > 0 && b.height > 0);
              if (!hitRects.length) throw new Error('No text owner fragment after clipping');
              const pointerProbe = document.createElement('style'); pointerProbe.textContent = '*,*::before,*::after{pointer-events:auto!important}'; document.head.append(pointerProbe);
              const relation = (hit: Element | null, x: number, y: number) => {
                if (hit === owner) return { related: true, edgeFallback: false, distance: 0 };
                const distance = Math.min(...ownerRects.filter(b => x >= b.x && x <= b.x + b.width && y >= b.y && y <= b.y + b.height).map(b => Math.min(x - b.x, b.x + b.width - x, y - b.y, b.y + b.height - y)));
                if (!hit?.contains(owner) || distance > 1) return { related: false, edgeFallback: false, distance };
                for (let e: Element | null = owner; e; e = e.parentElement) {
                  const paint = getComputedStyle(e);
                  if (hasGeneratedContent(e) || color(paint.backgroundColor)[3] !== 0 || paint.backgroundImage !== 'none' || paint.boxShadow !== 'none' || paint.filter !== 'none' || paint.mixBlendMode !== 'normal' || +paint.opacity !== 1) return { related: false, edgeFallback: false, distance };
                  if (e === hit) return { related: true, edgeFallback: true, distance };
                }
                return { related: false, edgeFallback: false, distance };
              };
              let hits: any[] = [], hitTestPixels = 0, edgeFallbackPixels = 0;
              const edgeFallbackSamples: any[] = [];
              try {
                hits = hitRects.flatMap(b => [.25, .5, .75].map(f => {
                  const x = b.x + b.width * f, y = b.y + b.height / 2, hit = document.elementFromPoint(x, y);
                  return { x, y, tag: hit?.tagName, className: hit?.getAttribute('class'), ...relation(hit, x, y) };
                }));
                for (const b of hitRects) for (let y = b.y; y < b.y + b.height; y++) for (let x = b.x; x < b.x + b.width; x++) {
                  const hit = document.elementFromPoint(x + .5, y + .5); hitTestPixels++;
                  const ownership = relation(hit, x + .5, y + .5);
                  if (ownership.edgeFallback) { edgeFallbackPixels++; if (edgeFallbackSamples.length < 10) edgeFallbackSamples.push({ x: x + .5, y: y + .5, distance: ownership.distance, tag: hit?.tagName, className: hit?.getAttribute('class') }); }
                  if (!ownership.related) throw new Error('Text still occluded after revealing at ' + JSON.stringify({ x: x + .5, y: y + .5, tag: hit?.tagName, className: hit?.getAttribute('class'), owner: owner.outerHTML, ownerRects, range: rectangle(r), hitRects }));
                }
              } finally { pointerProbe.remove(); }
              if (hits.some(hit => !hit.related)) throw new Error('Text still occluded after revealing: ' + JSON.stringify(hits));
              parts.push({ text, rect: visible, originalRect: rectangle(r), originalVisibleRect, foreground: rgba, computedColor: s.color, textFillColor: fill, placeholder: pseudo === '::placeholder', localOpacity, fontSize: size, fontWeight: weight, textShadow: s.textShadow, threshold, method, hits, hitTestPixels, edgeFallbackPixels, edgeFallbackSamples, hitRects, ownerRects, fontMetrics, fontParity, geometryError, metricPadding, inkTop, inkBottom, pointerEventsProbe: 'all-auto-restored' });
            }
          };
          if (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement) {
            const placeholder = !element.value, text = placeholder ? element.placeholder : element.value;
            if (!text.trim()) throw new Error('Control has no text or placeholder');
            const s = getComputedStyle(element), bounds = element.getBoundingClientRect(), mirror = document.createElement('div');
            for (const property of ['font-family','font-size','font-weight','font-style','font-stretch','font-variant','font-kerning','font-feature-settings','font-variation-settings','letter-spacing','line-height','text-align','text-indent','text-transform','word-spacing','direction','writing-mode','tab-size','word-break','overflow-wrap','padding-top','padding-right','padding-bottom','padding-left','border-top-width','border-right-width','border-bottom-width','border-left-width']) mirror.style.setProperty(property, s.getPropertyValue(property));
            Object.assign(mirror.style, { position: 'fixed', left: bounds.left + 'px', top: bounds.top + 'px', width: bounds.width + 'px', height: bounds.height + 'px', boxSizing: 'border-box', borderStyle: 'solid', borderColor: 'transparent', whiteSpace: element instanceof HTMLTextAreaElement ? 'pre-wrap' : 'pre', visibility: 'hidden', pointerEvents: 'none', margin: '0' });
            mirror.setAttribute('aria-hidden', 'true'); const textNode = document.createTextNode(text); mirror.append(textNode); document.body.append(mirror);
            try { const range = document.createRange(); range.selectNodeContents(textNode); append(element, text, Array.from(range.getClientRects()).map(r => new DOMRect(r.x - element.scrollLeft, r.y - element.scrollTop, r.width, r.height)), placeholder ? '::placeholder' : null, 'control-text-mirror'); } finally { mirror.remove(); }
          } else {
            const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
            while (walker.nextNode()) { const text = walker.currentNode.textContent || ''; if (!text.trim()) continue; const range = document.createRange(); range.selectNodeContents(walker.currentNode); append(walker.currentNode.parentElement!, text, Array.from(range.getClientRects())); }
          }
          if (!parts.length) throw new Error('No text rectangle after revealing and clipping');
          return { html: element.outerHTML, rect: rectangle(element.getBoundingClientRect()), ancestry, parts };
        });
        evidence.inspected = inspected;
        originalMarker = await target.getAttribute('data-contrast-probe');
        await target.evaluate((e, value) => e.setAttribute('data-contrast-probe', value), marker);
        const selector = '[data-contrast-probe="' + marker + '"]';
        style = await page.addStyleTag({ content: selector + ',' + selector + ' *{-webkit-text-fill-color:transparent!important;text-shadow:none!important;caret-color:transparent!important}' + selector + '::placeholder,' + selector + ' *::placeholder{-webkit-text-fill-color:transparent!important;color:transparent!important;opacity:1!important}' + selector + ':is(text,tspan),' + selector + ' text,' + selector + ' tspan{fill:transparent!important;stroke:transparent!important}' });
        const maskedRect = await target.boundingBox();
        if (!maskedRect || !sameRect(inspected.rect, maskedRect)) throw new Error('Masking changed geometry');
        evidence.maskedRect = maskedRect;
        const viewport = PNG.sync.read(await page.screenshot({ fullPage: false, scale: 'css', animations: 'disabled', caret: 'hide' }));
        for (const part of inspected.parts) {
          const { x, y, width, height } = part.rect;
          if (x < 0 || y < 0 || x + width > viewport.width || y + height > viewport.height) throw new Error('Viewport bitmap does not cover text rectangle');
          const png = new PNG({ width, height }); PNG.bitblt(viewport, png, x, y, width, height, 0, 0);
          let minimum = Infinity;
          for (let offset = 0; offset < png.data.length; offset += 4) {
            if (png.data[offset + 3] !== 255) throw new Error('Unresolved background transparency');
            const background = [png.data[offset], png.data[offset + 1], png.data[offset + 2]];
            const foreground = background.map((c, i) => part.foreground[i] * part.foreground[3] + c * (1 - part.foreground[3]));
            const a = luminance(foreground), b = luminance(background); minimum = Math.min(minimum, (Math.max(a, b) + .05) / (Math.min(a, b) + .05));
          }
          const bitmap = PNG.sync.write(png);
          evidence.samples.push({ ...part, ratio: minimum, pixels: width * height, bitmapWidth: width, bitmapHeight: height, backgroundPngSha256: createHash('sha256').update(bitmap).digest('hex'), backgroundPngBase64: bitmap.toString('base64') });
        }
        const finalRect = await target.boundingBox();
        if (!finalRect || !sameRect(inspected.rect, finalRect)) throw new Error('Target moved while sampling');
        evidence.status = evidence.samples.every((s: any) => s.ratio >= s.threshold) ? 'pass' : 'fail';
        if (evidence.status === 'fail') evidence.failure = 'Rendered contrast below AA threshold';
      } catch (error) { evidence.status = 'unresolved'; evidence.failure = error instanceof Error ? error.message : String(error); }
      finally {
        if (style) await style.evaluate(e => e.remove()).catch(() => {});
        if (target && originalMarker !== undefined) await target.evaluate((e, value) => { if (value === null) e.removeAttribute('data-contrast-probe'); else e.setAttribute('data-contrast-probe', value); }, originalMarker).catch(() => {});
      }
      results.push(evidence);
    }
  } finally {
    await scrolls.evaluate(items => { for (const item of items) if (item.element.isConnected) item.element.scrollTo({ left: item.left, top: item.top, behavior: 'instant' }); }).catch(() => {});
    await scrolls.dispose();
  }
  return results;
}
