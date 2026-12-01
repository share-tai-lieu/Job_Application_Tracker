import { createElement as h, Fragment, type InputHTMLAttributes, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Button, Field } from './components/ui';

function renderField(children: ReactNode, props: { error?: string; help?: string } = {}) {
  return renderToStaticMarkup(h(Field, { label: 'Contact', children, ...props }));
}

function tag(html: string, name: string) {
  const match = html.match(new RegExp(`<${name}\\b[^>]*>`));
  expect(match).not.toBeNull();
  return match![0];
}

describe('Field control associations', () => {
  it.each(['input', 'select', 'textarea'])('preserves the explicit ID of a native %s', name => {
    const html = renderField(h(name, { id: 'contact-control' }));
    expect(html).toContain('for="contact-control"');
    expect(tag(html, name)).toContain('id="contact-control"');
  });

  it('creates distinct label targets for controls without IDs', () => {
    const html = renderToStaticMarkup(h(Fragment, null,
      h(Field, { label: 'First', children: h('input') }),
      h(Field, { label: 'Second', children: h('input') }),
    ));
    const labels = [...html.matchAll(/<label for="([^"]+)"/g)].map(match => match[1]);
    const inputs = [...html.matchAll(/<input id="([^"]+)"/g)].map(match => match[1]);
    expect(labels).toHaveLength(2);
    expect(new Set(labels).size).toBe(2);
    expect(inputs).toEqual(labels);
  });

  it('connects a wrapped input without applying field attributes to its icon or host', () => {
    const html = renderField(h('div', { className: 'input-shell' },
      h('svg', { 'aria-hidden': true }), h('input', { id: 'wrapped' }),
    ), { error: 'Required' });
    expect(html).toContain('for="wrapped"');
    expect(tag(html, 'input')).toContain('aria-invalid="true"');
    expect(html).toContain('<div class="input-shell">');
    expect(tag(html, 'svg')).not.toMatch(/\bid=|aria-invalid|aria-describedby/);
  });

  it.each(['hidden', 'HIDDEN', 'HiDdEn'])('skips %s controls in fragments and nested child arrays', hiddenType => {
    const html = renderField(h(Fragment, null,
      h('input', { type: hiddenType, id: 'hidden' }),
      [h('div', { key: 'control' }, h('input', { id: 'skills' })), h('button', { key: 'add' }, 'Add')],
      h('input', { id: 'secondary' }),
    ), { help: 'Press Enter' });
    const helpId = html.match(/<small id="([^"]+)"/)![1];
    expect(html).toContain('for="skills"');
    expect(html).toContain(`<input id="skills" aria-describedby="${helpId}"`);
    expect(html).toContain(`<input type="${hiddenType}" id="hidden"/>`);
    expect(html).toContain('<input id="secondary"/>');
    expect(tag(html, 'button')).not.toMatch(/\bid=|aria-describedby/);
  });

  it('merges and deduplicates existing description IDs with field help', () => {
    const html = renderField(h('input', { 'aria-describedby': 'external   repeated external repeated' }), { help: 'Contact help' });
    const helpId = html.match(/<small id="([^"]+)"/)![1];
    expect(tag(html, 'input')).toContain(`aria-describedby="external repeated ${helpId}"`);
    expect(html).toContain(`id="${helpId}">Contact help</small>`);
  });

  it('preserves external invalid state and descriptions without a field error', () => {
    const html = renderField(h('input', { 'aria-invalid': 'grammar', 'aria-describedby': 'external' }));
    expect(tag(html, 'input')).toContain('aria-invalid="grammar"');
    expect(tag(html, 'input')).toContain('aria-describedby="external"');
    expect(html).not.toContain('<small');
  });

  it('announces the error instead of help and marks the associated control invalid', () => {
    const html = renderField(h('input', { 'aria-invalid': false }), { help: 'Optional help', error: 'Required contact' });
    const errorId = html.match(/<small id="([^"]+)"/)![1];
    expect(tag(html, 'input')).toContain('aria-invalid="true"');
    expect(tag(html, 'input')).toContain(`aria-describedby="${errorId}"`);
    expect(html).toContain(`id="${errorId}" role="alert">Required contact</small>`);
    expect(html).not.toContain('Optional help');
  });

  it('retains prop forwarding for a direct custom control', () => {
    function CustomInput(props: InputHTMLAttributes<HTMLInputElement>) { return h('input', props); }
    const html = renderField(h(CustomInput, { id: 'custom', 'aria-describedby': 'external' }), { help: 'Custom help' });
    expect(html).toContain('for="custom"');
    expect(tag(html, 'input')).toContain('id="custom"');
    expect(tag(html, 'input')).toMatch(/aria-describedby="external [^"]+"/);
  });
});

it('Button preserves native type, disabled state, ARIA and consumer classes', () => {
  const html = renderToStaticMarkup(h(Button, { kind: 'secondary', type: 'submit', disabled: true, className: 'consumer', 'aria-label': 'Save' }));
  expect(html).toContain('type="submit"');
  expect(html).toContain('disabled=""');
  expect(html).toContain('aria-label="Save"');
  expect(html).toContain('class="button button-secondary consumer"');
});
