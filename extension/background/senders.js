/** Who may talk to the background worker. */
import { classifyPage } from '../shared/urls.js';

/**
 * 'extension' for the extension's own pages (popup, options), 'github' for its
 * content script in the top frame of a github.com tab, and null for anything
 * else, including other extensions and web pages.
 */
export function senderKind(sender, runtime) {
  if (!sender || !runtime || sender.id !== runtime.id) return null;
  const root = runtime.getURL('');
  if (typeof sender.url === 'string' && sender.url.startsWith(root)) return 'extension';
  if (sender.tab && sender.frameId === 0 && typeof sender.url === 'string' && classifyPage(sender.url).kind !== 'foreign') return 'github';
  return null;
}
