/**
 * The made-up repository of the offline examples. Kept apart from the example
 * data so that code which only needs to recognize an example link loads none.
 */
export const SYNTHETIC_REPOSITORY = 'example/rundiff-demo';

export function isSyntheticDemoUrl(value) {
  if (typeof value !== 'string') return false;
  try {
    const url = new URL(value);
    return url.hostname === 'github.com' && url.pathname.startsWith(`/${SYNTHETIC_REPOSITORY}/actions/runs/`);
  } catch { return false; }
}
