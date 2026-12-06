import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

beforeEach(() => {
  vi.resetModules();
  vi.stubEnv('VITE_DATA_MODE', 'api');
  vi.stubGlobal('window', { location: { pathname: '/' } });
});

afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.resetModules(); });

function visit(pathname: string, mode = 'api') {
  vi.stubEnv('VITE_DATA_MODE', mode);
  vi.stubGlobal('window', { location: { pathname } });
}

function browserStorage(values: Map<string, string>) {
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); }
  });
}

describe('demo isolation', () => {
  it.each([['/demo', 'api'], ['/demo/', 'api'], ['/', 'demo'], ['/', '']])('blocks authenticated requests at %s in mode %s before fetch', async (pathname, mode) => {
    visit(pathname, mode);
    const fetcher = vi.fn();
    vi.stubGlobal('fetch', fetcher);
    const { request } = await import('./transport');
    for (const path of ['/applications', '/auth/me', '/auth/login', '/resume/parse-file']) {
      await expect(request(path, { method: 'POST', body: '{}' })).rejects.toMatchObject({ name: 'ApiError', status: 0, code: 'demo_api_disabled' });
    }
    expect(fetcher).not.toHaveBeenCalled();
  });

  it.each(['/', '/demoish', '/demo/history'])('preserves normal API transport at %s', async pathname => {
    visit(pathname);
    const fetcher = vi.fn().mockResolvedValue(new Response(JSON.stringify({ ok: true })));
    vi.stubGlobal('fetch', fetcher);
    const { request } = await import('./transport');
    const { demoMode } = await import('./repositories/applications');
    expect(demoMode).toBe(false);
    await expect(request('/applications')).resolves.toEqual({ ok: true });
    expect(fetcher).toHaveBeenCalledWith('/api/applications', expect.objectContaining({ credentials: 'include' }));
  });

  it('edits and resets local applications while preserving other stored entities', async () => {
    visit('/demo/');
    const fetcher = vi.fn();
    vi.stubGlobal('fetch', fetcher);
    const { repository, demoMode, TRASH_KEY } = await import('./repositories/applications');
    const { KEY } = await import('./repositories/storage');
    const { fixture } = await import('./demo');
    const sample = fixture()[0];
    const values = new Map<string, string>([[KEY, JSON.stringify([sample])], [TRASH_KEY, '[]'], ['jobtrack.resumes.v1', 'preserved CV'], ['unrelated-browser-data', 'preserved value']]);
    browserStorage(values);
    expect(demoMode).toBe(true);
    await repository.save({ ...sample, company: 'Synthetic edited company' }, sample.id);
    expect((await repository.list())[0].company).toBe('Synthetic edited company');
    await repository.remove(sample.id);
    expect(await repository.list()).toEqual([]);
    const preserved = [...values].filter(([key]) => key !== KEY);
    await repository.reset();
    const restored = await repository.list();
    expect(restored.map(app => app.id)).toEqual(fixture().map(app => app.id));
    expect(restored[0].company).toBe(sample.company);
    expect(restored.every(app => app.jobDescription?.includes('Dữ liệu tổng hợp') && app.jobDescription.includes('không phải tin tuyển dụng thật') && app.jobDescription.includes(app.position))).toBe(true);
    expect([...values].filter(([key]) => key !== KEY)).toEqual(preserved);
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('rejects reset in API mode without touching storage or fetching', async () => {
    const values = new Map([['jobtrack.design.v1', 'existing value'], ['unrelated-browser-data', 'preserved']]);
    const before = [...values];
    browserStorage(values);
    const fetcher = vi.fn();
    vi.stubGlobal('fetch', fetcher);
    const { repository } = await import('./repositories/applications');
    await expect(repository.reset()).rejects.toThrow('Chỉ khôi phục được dữ liệu xem trước.');
    expect([...values]).toEqual(before);
    expect(fetcher).not.toHaveBeenCalled();
  });

  it.each([['/demo/', 'api'], ['/', 'demo']])('hides OAuth in demo at %s in mode %s', async (pathname, mode) => {
    visit(pathname, mode);
    const { default: Auth } = await import('./views/Auth');
    const html = renderToStaticMarkup(createElement(Auth, { onEnter: vi.fn() }));
    expect(html).not.toContain('/api/auth/google/start');
    expect(html).toContain('Khám phá giao diện');
  });

  it('offers the isolated demo route from API sign-in', async () => {
    const { default: Auth } = await import('./views/Auth');
    expect(renderToStaticMarkup(createElement(Auth, { onEnter: vi.fn() }))).toContain('href="/demo/"');
  });
});
