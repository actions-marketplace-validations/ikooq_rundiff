/**
 * Two context-menu items on links to GitHub Actions runs, shown only on
 * github.com pages. The link is checked again with the run URL parser before
 * anything happens.
 */
import { canonicalRunUrl } from '../shared/urls.js';
import { saveBaseline } from './baseline.js';

export const MENU_ITEMS = Object.freeze([
  { id: 'rundiff-set-baseline', title: 'Save run as RunDiff baseline' },
  { id: 'rundiff-open-app', title: 'Open run in RunDiff' },
]);
const LINKS = ['https://github.com/*/actions/runs/*'];
const PAGES = ['https://github.com/*'];

export function installMenus(api) {
  if (!api.contextMenus) return;
  api.contextMenus.removeAll(() => {
    for (const item of MENU_ITEMS) {
      api.contextMenus.create({ ...item, contexts: ['link'], targetUrlPatterns: LINKS, documentUrlPatterns: PAGES }, () => void api.runtime.lastError);
    }
  });
}

/** Handles a click; the page itself is told nothing. */
export async function handleMenuClick(api, info, tab, { openApp } = {}) {
  const url = canonicalRunUrl(info?.linkUrl ?? '');
  if (!url) return { ok: false };
  if (info.menuItemId === 'rundiff-set-baseline') {
    await saveBaseline(api.storage.session, url);
    return { ok: true };
  }
  if (info.menuItemId === 'rundiff-open-app' && openApp) return openApp({ url, baselineUrl: null }, { tab });
  return { ok: false };
}
