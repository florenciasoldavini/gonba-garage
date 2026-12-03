import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { afterEach, describe, it, vi } from 'vitest';
import { INDEXNOW_KEY, notifyIndexNow } from '@/lib/search/indexnow';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('notifyIndexNow', () => {
  it('submits absolute URLs of the production site', async () => {
    vi.stubEnv('SITE_INDEXING_ENABLED', 'true');
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'https://gonbagarage.com.ar');
    const fetch = vi.fn(async () => new Response(null, { status: 202 }));
    vi.stubGlobal('fetch', fetch);

    await notifyIndexNow(['/vehiculos/toyota-sw4-mla1']);

    assert.equal(fetch.mock.calls.length, 1);
    const [url, init] = fetch.mock.calls[0];
    assert.equal(url, 'https://api.indexnow.org/indexnow');
    assert.deepEqual(JSON.parse(init.body), {
      host: 'gonbagarage.com.ar',
      key: INDEXNOW_KEY,
      urlList: ['https://gonbagarage.com.ar/vehiculos/toyota-sw4-mla1'],
    });
  });

  it('submits nothing while the site is not indexable', async () => {
    vi.stubEnv('SITE_INDEXING_ENABLED', 'false');
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);

    await notifyIndexNow(['/vehiculos/toyota-sw4-mla1']);

    assert.equal(fetch.mock.calls.length, 0);
  });

  it('never throws when the submission fails', async () => {
    vi.stubEnv('SITE_INDEXING_ENABLED', 'true');
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => Promise.reject(new Error('offline'))),
    );
    vi.spyOn(console, 'error').mockImplementation(() => {});

    await notifyIndexNow(['/vehiculos/toyota-sw4-mla1']);
  });

  it('is served by the site as the key file', async () => {
    assert.equal(await readFile(new URL(`../../public/${INDEXNOW_KEY}.txt`, import.meta.url), 'utf8'), INDEXNOW_KEY);
  });
});
