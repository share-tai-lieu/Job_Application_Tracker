import { describe, expect, test } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { parse, list, type Declaration, type Rule } from 'postcss';

const sourceRoot = resolve(__dirname);
const css = readFileSync(resolve(sourceRoot, 'jobtrack.css'), 'utf8');
const tree = parse(css);
const contract = JSON.parse(readFileSync(resolve(sourceRoot, 'maintenance-contract.json'), 'utf8'));
const digest = (text: string) => createHash('sha256').update(text).digest('hex');

function entry(declaration: Declaration) {
  const context: string[] = [];
  for (let parent = declaration.parent?.parent; parent && parent.type !== 'root'; parent = parent.parent) {
    if (parent.type === 'atrule') context.unshift('@' + parent.name + ' ' + parent.params);
  }
  return { context: context.join(' / '), selector: (declaration.parent as Rule).selector, property: declaration.prop, value: declaration.value };
}

function sortedEntries(entries: { context: string; selector: string; property: string; value: string }[]) {
  return entries.map(({ context, selector, property, value }) => JSON.stringify({ context, selector, property, value })).sort();
}

function positiveClasses(selector: string) {
  const classes: string[] = [];
  let attribute = 0;
  let depth = 0;
  let quote = '';
  for (let index = 0; index < selector.length; index++) {
    const character = selector[index];
    if (character === '\\') return [];
    if (quote) { if (character === quote) quote = ''; continue; }
    if (character === '"' || character === "'") { quote = character; continue; }
    if (character === '[') { attribute++; continue; }
    if (character === ']') { attribute--; continue; }
    if (attribute) continue;
    if (character === '(') { depth++; continue; }
    if (character === ')') { depth--; continue; }
    if (!depth && character === '.') {
      const match = selector.slice(index + 1).match(/^(-?[_a-zA-Z][\w-]*)/);
      if (match) { classes.push(match[1]!); index += match[1]!.length; }
    }
  }
  return classes;
}

function sourceFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap(file => file.isDirectory() ? sourceFiles(resolve(directory, file.name)) : [resolve(directory, file.name)]);
}

describe('maintenance closure contract', () => {
  test('retired selectors do not return in positive selector positions', () => {
    const retired = new Set<string>(contract.retiredClasses);
    const found: string[] = [];
    tree.walkRules(rule => {
      for (const selector of list.comma(rule.selector)) {
        if (positiveClasses(selector).some(name => retired.has(name))) found.push(selector);
      }
    });
    expect(found).toEqual([]);
  });

  test('shared spinner stays intact and unused duplicate definitions stay removed', () => {
    const definitions: string[] = [];
    const retired: string[] = [];
    tree.walkAtRules('keyframes', rule => {
      if (rule.params === 'spin') definitions.push(rule.toString());
      if (contract.retiredKeyframes.includes(rule.params)) retired.push(rule.params);
    });
    expect(definitions).toEqual([contract.spinDefinition]);
    expect(retired).toEqual([]);
  });

  test('every retained custom color has a production CSS or TS consumer', () => {
    const sources = sourceFiles(sourceRoot).filter(file => /\.(?:tsx?|css)$/.test(file) && !/\.test\.|\.d\.ts$/.test(file));
    const text = sources.map(file => readFileSync(file, 'utf8')).join('\n');
    const references = new Set([...text.matchAll(/var\(\s*(--custom-[\w-]+)/g)].map(match => match[1]));
    const unused: string[] = [];
    const retired: string[] = [];
    tree.walkDecls(/^--custom-/, declaration => {
      if (!references.has(declaration.prop)) unused.push(declaration.prop);
      if (contract.retiredCustomProperties.includes(declaration.prop)) retired.push(declaration.prop);
    });
    expect(unused).toEqual([]);
    expect(retired).toEqual([]);
  });

  test('managed tokens retain exact values, consumers and theme invariants', () => {
    for (const [name, value] of Object.entries(contract.managedTokens)) {
      const definitions: Declaration[] = [];
      tree.walkDecls(name, declaration => { definitions.push(declaration); });
      expect(definitions.length, name).toBe(1);
      expect((definitions[0]!.parent as Rule).selector, name).toBe(':root');
      expect(definitions[0]!.value, name).toBe(value);
      expect(css.includes('var(' + name + ')'), name + ' needs a consumer').toBe(true);
    }
  });

  test('scale aliases and intentional geometric exceptions stay explicit', () => {
    const exceptions: ReturnType<typeof entry>[] = [];
    const unmanaged: string[] = [];
    for (const [name, value] of Object.entries(contract.scaleTokens)) {
      const definitions: Declaration[] = [];
      tree.walkDecls(name, declaration => { definitions.push(declaration); });
      expect(definitions[0]?.value, name).toBe(value);
    }
    tree.walkDecls(declaration => {
      if (!['font-size', 'border-radius', 'box-shadow'].includes(declaration.prop)) return;
      if (/^var\(--/.test(declaration.value)) return;
      const prefix = declaration.prop === 'font-size' ? '--font-size-' : declaration.prop === 'border-radius' ? '--radius-' : '--shadow-';
      if (Object.entries(contract.scaleTokens).some(([name, value]) => name.startsWith(prefix) && value === declaration.value)) unmanaged.push(declaration.toString());
      exceptions.push(entry(declaration));
    });
    const expected = contract.scaleExceptionGroups.flatMap((group: { property: string; value: string; consumers: [string, string][] }) => group.consumers.map(([context, selector]) => ({ context, selector, property: group.property, value: group.value })));
    expect(unmanaged).toEqual([]);
    expect(sortedEntries(exceptions)).toEqual(sortedEntries(expected));
    expect(contract.scaleExceptionGroups.every((item: { reason: string }) => item.reason.length > 15)).toBe(true);
  });

  test('important declarations require an explicit cascade reason', () => {
    const retained: ReturnType<typeof entry>[] = [];
    tree.walkDecls(declaration => { if (declaration.important) retained.push(entry(declaration)); });
    expect(sortedEntries(retained)).toEqual(sortedEntries(contract.importantExceptions));
    expect(retained.length).toBe(59);
    expect(contract.importantExceptions.every((item: { reason: string }) => item.reason.length > 15)).toBe(true);
  });

  test('all component gradients resolve through named tokens', () => {
    const bindings: ReturnType<typeof entry>[] = [];
    const unmanaged: string[] = [];
    tree.walkDecls(declaration => {
      if (declaration.prop.startsWith('--')) return;
      if (/gradient\(/.test(declaration.value)) unmanaged.push(declaration.toString());
      if (/^var\(--gradient-/.test(declaration.value)) bindings.push(entry(declaration));
    });
    expect(unmanaged).toEqual([]);
    expect(sortedEntries(bindings)).toEqual(sortedEntries(contract.gradientBindings));
  });

  test('checkout has scoped classes and unchanged handler prefix', () => {
    const component = readFileSync(resolve(sourceRoot, 'components/ProUpgradeModal.tsx'), 'utf8');
    expect(component).not.toMatch(/style=\{/);
    for (const name of contract.checkoutClasses) {
      expect(component).toContain('className="' + name + '"');
      expect(css).toContain('.pro-view-checkout .' + name + '{');
    }
    expect(digest(component.split(/\r?\n/).slice(0, 172).join('\n'))).toBe(contract.checkoutHandlerPrefixSha);
  });

  test('sidebar removes only the unused rail attribute and old guards are intact', () => {
    const sidebar = readFileSync(resolve(sourceRoot, 'components/Sidebar.tsx'), 'utf8');
    expect(sidebar).not.toMatch(/data-rail|dataset\.rail/);
    expect(sidebar).toContain('aria-label="Thanh điều hướng"');
    expect(digest(readFileSync(resolve(sourceRoot, 'plan-guard.test.ts'), 'utf8'))).toBe(contract.unchangedPlanGuardSha);
  });
});
