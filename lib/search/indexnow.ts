import 'server-only';
import { isSiteIndexingEnabled } from '@/lib/site-indexing';
import { getSiteUrl } from '@/lib/site-url';

/**
 * IndexNow tells Bing, and the search engines that share its submissions, that a page changed, so a
 * new car is crawled within minutes instead of whenever the sitemap is read again. Google does not
 * use it. The key is public by design: search engines check that the site serves it at
 * /{key}.txt (public/), which proves the submission comes from the site's owner.
 */
export const INDEXNOW_KEY = 'e4fafb4efd976214dcda08cf0fe14ea8';

const INDEXNOW_ENDPOINT = 'https://api.indexnow.org/indexnow';
const TIMEOUT_MS = 5_000;

/**
 * Submits site paths that were added, changed or taken off sale. Only the indexable production
 * site submits. A failure is logged and never thrown: the sitemap still lists every active car.
 */
export async function notifyIndexNow(paths: string[]) {
  if (!paths.length || !isSiteIndexingEnabled()) return;
  const siteUrl = getSiteUrl();
  try {
    const response = await fetch(INDEXNOW_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify({
        host: siteUrl.host,
        key: INDEXNOW_KEY,
        urlList: paths.map(path => new URL(path, siteUrl).toString()),
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) console.error(JSON.stringify({ event: 'indexnow_rejected', httpStatus: response.status }));
  } catch {
    console.error(JSON.stringify({ event: 'indexnow_failure' }));
  }
}
