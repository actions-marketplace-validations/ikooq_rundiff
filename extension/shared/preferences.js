/**
 * Settings, kept in `storage.local` on this device. Nothing here identifies a
 * person, a repository, or a page that was visited.
 */
export const PREFERENCES_KEY = 'preferences';

export const DEFAULT_PREFERENCES = Object.freeze({
  /** Show "Analyze with RunDiff" in the header of run and job pages. */
  showButton: true,
  /** What "Analyze" compares the run with first. */
  defaultMode: 'history',
  /** Open "What stands out" in the panel without a click. */
  expandDetails: false,
  /**
   * Read each run's workflow file from raw.githubusercontent.com to warn when a
   * job name hides matrix values that changed. Off until the person turns it on.
   */
  matrixCheck: false,
});

const CHOICES = { defaultMode: ['history', 'previous'] };

/** Known keys with valid values; anything else falls back to the default. */
export function normalizePreferences(value) {
  const input = value !== null && typeof value === 'object' && !Array.isArray(value) ? value : {};
  const result = { ...DEFAULT_PREFERENCES };
  for (const [key, fallback] of Object.entries(DEFAULT_PREFERENCES)) {
    const candidate = input[key];
    if (typeof fallback === 'boolean') result[key] = typeof candidate === 'boolean' ? candidate : fallback;
    else result[key] = CHOICES[key].includes(candidate) ? candidate : fallback;
  }
  return result;
}

export async function readPreferences(storage) {
  try {
    const stored = await storage.get(PREFERENCES_KEY);
    return normalizePreferences(stored?.[PREFERENCES_KEY]);
  } catch {
    return { ...DEFAULT_PREFERENCES };
  }
}

export async function writePreferences(storage, value) {
  const normalized = normalizePreferences(value);
  await storage.set({ [PREFERENCES_KEY]: normalized });
  return normalized;
}
