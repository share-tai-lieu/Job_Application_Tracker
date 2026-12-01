import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const now = Date.parse('2026-12-01T12:00:00Z');
const freeStatus = { tier: 'free', isPro: false, expiresAt: null };
const proStatus = { tier: 'pro', isPro: true, expiresAt: '2026-12-31T12:00:00Z', plan: 'monthly' };
const values = new Map<string, string>();
const getItem = vi.fn((key: string) => values.get(key) ?? null);
const fetcher = vi.fn();

async function loadPro(mode: 'demo' | 'api') {
  vi.stubEnv('VITE_DATA_MODE', mode);
  return import('./repositories/pro');
}

async function loadApiPro() {
  const { proRepository, PRO_STORAGE_KEY } = await loadPro('api');
  values.set(PRO_STORAGE_KEY, JSON.stringify(proStatus));
  getItem.mockClear();
  return proRepository;
}

beforeEach(() => {
  vi.resetModules();
  values.clear();
  getItem.mockClear();
  fetcher.mockReset();
  vi.stubGlobal('localStorage', { getItem });
  vi.stubGlobal('fetch', fetcher);
  vi.spyOn(Date, 'now').mockReturnValue(now);
  fetcher.mockResolvedValue(new Response(JSON.stringify(freeStatus), {
    status: 200, headers: { 'Content-Type': 'application/json' }
  }));
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe('Pro status in demo mode', () => {
  it.each([
    { name: 'missing status', raw: null, expected: freeStatus },
    { name: 'stored free status', raw: JSON.stringify(freeStatus), expected: freeStatus },
    { name: 'active Pro status', raw: JSON.stringify(proStatus), expected: proStatus },
    { name: 'expired Pro status', raw: JSON.stringify({ ...proStatus, expiresAt: new Date(now - 1).toISOString() }), expected: freeStatus },
    { name: 'Pro status at its expiry boundary', raw: JSON.stringify({ ...proStatus, expiresAt: new Date(now).toISOString() }), expected: freeStatus },
    { name: 'malformed storage', raw: '{', expected: freeStatus },
    { name: 'null storage value', raw: 'null', expected: freeStatus }
  ])('uses $name without requesting the API', async ({ raw, expected }) => {
    const { proRepository, PRO_STORAGE_KEY } = await loadPro('demo');
    if (raw !== null) values.set(PRO_STORAGE_KEY, raw);
    await expect(proRepository.getStatus()).resolves.toEqual(expected);
    expect(getItem).toHaveBeenCalledWith(PRO_STORAGE_KEY);
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('returns free status without storage or an API request', async () => {
    const { proRepository } = await loadPro('demo');
    vi.stubGlobal('localStorage', undefined);
    await expect(proRepository.getStatus()).resolves.toEqual(freeStatus);
    expect(fetcher).not.toHaveBeenCalled();
  });
});

describe('Pro status in API mode', () => {
  it('returns server status despite a stored local Pro status', async () => {
    const proRepository = await loadApiPro();
    await expect(proRepository.getStatus()).resolves.toEqual(freeStatus);
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(fetcher).toHaveBeenCalledWith('/api/pro/status', expect.objectContaining({ credentials: 'include' }));
    expect(getItem).not.toHaveBeenCalled();
  });

  it.each([401, 403, 500])('rejects HTTP %i without falling back to local Pro status', async status => {
    const proRepository = await loadApiPro();
    fetcher.mockResolvedValue(new Response('{}', { status }));
    await expect(proRepository.getStatus()).rejects.toMatchObject({ name: 'ApiError', status });
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(getItem).not.toHaveBeenCalled();
  });

  it('rejects network failure without falling back to local Pro status', async () => {
    const proRepository = await loadApiPro();
    fetcher.mockRejectedValue(new TypeError('offline'));
    await expect(proRepository.getStatus()).rejects.toMatchObject({ name: 'ApiError', status: 0 });
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(getItem).not.toHaveBeenCalled();
  });

  it('rejects invalid server JSON without falling back to local Pro status', async () => {
    const proRepository = await loadApiPro();
    fetcher.mockResolvedValue(new Response('invalid', { status: 200 }));
    await expect(proRepository.getStatus()).rejects.toMatchObject({ name: 'ApiError', status: 502 });
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(getItem).not.toHaveBeenCalled();
  });
});
