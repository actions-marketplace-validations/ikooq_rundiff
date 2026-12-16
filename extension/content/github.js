/**
 * Where RunDiff attaches to GitHub's run pages. Only these selectors know
 * GitHub's markup; when one stops matching, the button is simply not shown
 * and the popup still works.
 */
export const HOST_ATTRIBUTE = 'data-rundiff';

/**
 * Just before the header's action area ("Re-run jobs" and its menu when
 * signed in, "Sign in to view logs" otherwise), as a sibling in the header's
 * flex row, so GitHub's own elements are neither moved nor restyled.
 */
export function findButtonSlot(doc) {
  const actions = doc.querySelector('page-header .PageHeader-titleBar > .PageHeader-actions');
  return actions?.parentElement ? { parent: actions.parentElement, before: actions } : null;
}

/**
 * Above the "Workflow run summary" box on a run's summary page; at the top of
 * the content column on a job page; null when neither exists.
 */
export function findPanelSlot(doc) {
  const summary = doc.querySelector('[role="region"][aria-label="Workflow run summary"]');
  if (summary?.parentElement) return { parent: summary.parentElement, before: summary };
  const content = doc.querySelector('.PageLayout-content');
  if (content) return { parent: content, before: content.firstChild };
  return null;
}

/** The turbo frame that holds a repository page, observed instead of the whole document. */
export function findObservedRoot(doc) {
  return doc.querySelector('turbo-frame#repo-content-turbo-frame') ?? doc.querySelector('main') ?? null;
}

/** Parses #rgb, #rrggbb, or #rrggbbaa. */
function hexLuminance(value) {
  const match = /^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.exec(value.trim());
  if (!match) return null;
  let hex = match[1];
  if (hex.length === 3) hex = [...hex].map(char => char + char).join('');
  const [r, g, b] = [0, 2, 4].map(index => parseInt(hex.slice(index, index + 2), 16) / 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function rgbLuminance(value) {
  const match = /^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/i.exec(value.trim());
  if (!match) return null;
  const [r, g, b] = match.slice(1, 4).map(part => Number(part) / 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/**
 * 'dark' or 'light', from the background GitHub actually paints, so every
 * GitHub theme (light, dark, dimmed, high contrast, or following the system)
 * is matched without reading its settings.
 */
export function detectTheme(doc, win) {
  try {
    const styles = win.getComputedStyle(doc.documentElement);
    const primer = styles.getPropertyValue('--bgColor-default');
    const luminance = (primer ? hexLuminance(primer) : null) ?? rgbLuminance(win.getComputedStyle(doc.body ?? doc.documentElement).backgroundColor);
    if (luminance !== null) return luminance < 0.4 ? 'dark' : 'light';
  } catch { /* Fall through to the system preference. */ }
  return win.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}
