import { describe, test, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { statuses, labels, type Status } from './domain';
import { KANBAN_LANES } from './views/Applications';

const appWithStatus = (status: Status) => ({
  id: 'x', company: 'c', position: 'p', status, interviews: [],
  createdAt: '2026-01-01', updatedAt: '2026-01-01'
}) as never;

describe('plan guard — kanban lane contract', () => {
  test('every status belongs to exactly one lane', () => {
    const broken: string[] = [];
    for (const s of statuses) {
      const hits = KANBAN_LANES.filter(lane => {
        try {
          return lane.filter(appWithStatus(s));
        } catch {
          return false;
        }
      });
      if (hits.length !== 1) broken.push(`${s} -> ${hits.length} lanes`);
    }
    expect(broken, `statuses mapped to wrong lane count: ${broken.join('; ')}`).toEqual([]);
  });

  test('every status has a non-empty label', () => {
    const missing = statuses.filter(s => !labels[s] || !labels[s].trim());
    expect(missing, `statuses without label: ${missing.join(', ')}`).toEqual([]);
  });

  test('kanban lanes cover all statuses with no duplicates', () => {
    const covered = new Set<string>();
    const dupes: string[] = [];
    for (const lane of KANBAN_LANES) {
      for (const s of statuses) {
        if (lane.filter(appWithStatus(s))) {
          if (covered.has(s)) dupes.push(`${s} appears in multiple lanes`);
          covered.add(s);
        }
      }
    }
    expect(dupes).toEqual([]);
    expect([...covered].sort()).toEqual([...statuses].sort());
  });
});

describe('plan guard — css token resolution', () => {
  const cssPath = resolve(__dirname, 'jobtrack.css');
  const css = readFileSync(cssPath, 'utf8');

  test('internal design system keeps all semantic foundations explicitly declared', () => {
    const foundations = [
      'color-background-body', 'color-background-surface', 'color-background-sunken',
      'color-text-primary', 'color-text-on-accent', 'color-text-secondary', 'color-text-tertiary',
      'color-border', 'color-border-emphasized', 'color-accent', 'color-accent-hover',
      'color-accent-muted', 'color-accent-emphasized', 'color-success', 'color-success-muted',
      'color-warning', 'color-warning-muted', 'color-error', 'color-error-muted',
      'color-info', 'color-info-muted', 'radius-badge', 'radius-field', 'radius-control',
      'radius-panel', 'radius-dialog', 'shadow-low', 'shadow-med', 'shadow-high'
    ];
    const root = css.match(/:root\s*\{([\s\S]*?)\}/)?.[1] || '';
    for (const name of foundations) {
      expect(root, `missing semantic foundation --${name}`).toMatch(new RegExp(`--${name}\\s*:\\s*[^;\\s][^;]*;`));
    }
  });

  test('every var(--token) used is declared in :root', () => {
    const rootMatch = css.match(/:root\s*\{([\s\S]*?)\}/);
    expect(rootMatch, ':root block not found').toBeTruthy();
    const declared = new Set(
      [...rootMatch![1]!.matchAll(/(--[a-zA-Z0-9_-]+)\s*:/g)].map(m => m[1]!)
    );
    const used = new Set(
      [...css.matchAll(/var\(\s*(--[a-zA-Z0-9_-]+)/g)].map(m => m[1]!)
    );
    const undeclared = [...used].filter(t => !declared.has(t)).sort();
    expect(undeclared, `tokens used but not declared: ${undeclared.join(', ')}`).toEqual([]);
  });

  test('css scale does not grow beyond baseline', () => {
    const fontSizes = new Set([...css.matchAll(/font-size:\s*([^;}]+)/g)].map(m => m[1]!.trim()));
    const radii = new Set([...css.matchAll(/border-radius:\s*([^;}]+)/g)].map(m => m[1]!.trim()));
    const shadows = new Set([...css.matchAll(/box-shadow:\s*([^;}]+)/g)].map(m => m[1]!.trim()));
    const important = (css.match(/!important/g) || []).length;

    expect(fontSizes.size, 'font-size distinct values grew').toBeLessThanOrEqual(44);
    expect(radii.size, 'border-radius distinct values grew').toBeLessThanOrEqual(28);
    expect(shadows.size, 'box-shadow distinct values grew').toBeLessThanOrEqual(63);
    expect(important, '!important count grew').toBeLessThanOrEqual(71);
  });

  test('hardcoded hex outside the token block does not grow', () => {
    const withoutRoot = css.replace(/:root\{[\s\S]*?\n\}/, '').replace(/@media \(prefers-color-scheme: dark\) \{[\s\S]*?\n\}/, '');
    const hexes = (withoutRoot.match(/#[0-9a-fA-F]{3,8}\b/g) || []).length;
    expect(hexes, 'hardcoded hex colours grew outside the token block').toBeLessThanOrEqual(337);
  });
});
