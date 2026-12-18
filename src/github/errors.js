/**
 * An error that says what went wrong by its kind, never by its wording:
 * 'network' (no answer), 'invalid' (an answer RunDiff cannot use), 'changed'
 * (the run changed while it was read), 'too-large', 'rate-limit', or
 * 'pull-request' (a pasted link to a pull request, not a run). HTTP
 * answers carry their status instead.
 *
 * `advice` is what a person can do next in the web app, such as opening the
 * offline example. It is kept apart from `message`, which says only what
 * happened, so the Action, the extension, and a terminal can give their own.
 */
export function githubError(kind, message, extra = {}) {
  return Object.assign(new Error(message), { kind, ...extra });
}

/** The message with its advice, as the web app shows it. */
export function messageWithAdvice(error, fallback = 'Something went wrong.') {
  const message = error instanceof Error || typeof error?.message === 'string' ? String(error.message) : fallback;
  const advice = typeof error?.advice === 'string' && error.advice ? error.advice : '';
  return advice ? `${message} ${advice}` : message;
}
