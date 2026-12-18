/**
 * The only messages that cross between the GitHub page, the popup, and the
 * background worker. Every message is checked for its exact keys and types.
 * A page can name a run and an operation, never a URL to request: the worker
 * builds every GitHub API path itself from the parsed run.
 */
import { canonicalRunUrl } from './urls.js';

export const PORT_NAME = 'rundiff-analysis';
export const MODES = Object.freeze(['history', 'previous', 'baseline']);
/** Port modes: the panel's modes, and 'pair' for two runs the person selected (`baselineUrl` is the other run). */
export const PORT_MODES = Object.freeze([...MODES, 'pair']);
export const REQUESTS = Object.freeze(['baseline:get', 'baseline:set', 'baseline:clear', 'app:open']);
export const TAB_COMMANDS = Object.freeze(['panel:analyze', 'panel:close', 'page:state']);
export const MAX_STRING = 512;
/** A result is a few kilobytes; anything near this is refused, not shown. */
export const MAX_VIEW_BYTES = 256 * 1024;
const REQUEST_ID = /^[A-Za-z0-9-]{8,64}$/;

const isPlainObject = value => value !== null && typeof value === 'object' && !Array.isArray(value) &&
  Object.getPrototypeOf(value) === Object.prototype;

/** True when `message` is a plain object with the required keys, optional ones, and nothing else. */
export function hasExactKeys(message, required, optional = []) {
  if (!isPlainObject(message)) return false;
  const keys = Object.keys(message);
  return required.every(key => Object.hasOwn(message, key)) && keys.every(key => required.includes(key) || optional.includes(key));
}

const fail = error => ({ ok: false, error });
const runUrl = value => (typeof value === 'string' && value.length <= MAX_STRING ? canonicalRunUrl(value) : null);

export function newRequestId() {
  return globalThis.crypto.randomUUID();
}

/** A message on the analysis port from a page or the popup. */
export function validatePortMessage(message) {
  if (!isPlainObject(message)) return fail('Message must be an object.');
  if (message.type === 'cancel') {
    if (!hasExactKeys(message, ['type', 'requestId']) || !REQUEST_ID.test(String(message.requestId))) return fail('Malformed cancel.');
    return { ok: true, value: { type: 'cancel', requestId: message.requestId } };
  }
  if (message.type !== 'start') return fail('Unknown message type.');
  if (!hasExactKeys(message, ['type', 'requestId', 'url', 'mode'], ['swap', 'baselineUrl'])) return fail('Unexpected message fields.');
  if (typeof message.requestId !== 'string' || !REQUEST_ID.test(message.requestId)) return fail('Malformed request id.');
  if (!PORT_MODES.includes(message.mode)) return fail('Unknown analysis mode.');
  if (message.swap !== undefined && typeof message.swap !== 'boolean') return fail('Malformed swap flag.');
  if (message.swap && message.mode !== 'baseline') return fail('Only a baseline comparison can be swapped.');
  const url = runUrl(message.url);
  if (!url) return fail('Not a GitHub Actions run URL.');
  if ((message.mode === 'pair') !== Object.hasOwn(message, 'baselineUrl')) return fail('A pair needs exactly one other run.');
  if (message.mode !== 'pair') return { ok: true, value: { type: 'start', requestId: message.requestId, url, mode: message.mode, swap: message.swap === true } };
  const baselineUrl = runUrl(message.baselineUrl);
  if (!baselineUrl) return fail('Not a GitHub Actions run URL.');
  if (baselineUrl === url) return fail('Choose two different runs.');
  return { ok: true, value: { type: 'start', requestId: message.requestId, url, mode: 'pair', swap: false, baselineUrl } };
}

/** A one-shot request to the worker. */
export function validateRequest(message) {
  if (!isPlainObject(message) || !REQUESTS.includes(message.type)) return fail('Unknown request.');
  switch (message.type) {
    case 'baseline:get':
    case 'baseline:clear':
      return hasExactKeys(message, ['type']) ? { ok: true, value: { type: message.type } } : fail('Unexpected request fields.');
    case 'baseline:set': {
      if (!hasExactKeys(message, ['type', 'url'])) return fail('Unexpected request fields.');
      const url = runUrl(message.url);
      return url ? { ok: true, value: { type: message.type, url } } : fail('Not a GitHub Actions run URL.');
    }
    case 'app:open': {
      if (!hasExactKeys(message, ['type', 'url'], ['baselineUrl'])) return fail('Unexpected request fields.');
      const url = runUrl(message.url);
      const baselineUrl = message.baselineUrl === undefined ? null : runUrl(message.baselineUrl);
      if (!url || (message.baselineUrl !== undefined && !baselineUrl)) return fail('Not a GitHub Actions run URL.');
      return { ok: true, value: { type: message.type, url, baselineUrl } };
    }
    default:
      return fail('Unknown request.');
  }
}

/** A command the worker or popup sends to the content script of a tab. */
export function validateTabCommand(message) {
  if (!isPlainObject(message) || !TAB_COMMANDS.includes(message.type)) return fail('Unknown command.');
  if (message.type === 'panel:analyze') {
    if (!hasExactKeys(message, ['type'], ['mode']) || (message.mode !== undefined && !MODES.includes(message.mode))) return fail('Malformed command.');
    return { ok: true, value: { type: message.type, mode: message.mode ?? null } };
  }
  return hasExactKeys(message, ['type']) ? { ok: true, value: { type: message.type } } : fail('Malformed command.');
}

/** A message the worker sends back on the analysis port. */
export function validateWorkerMessage(message) {
  if (!isPlainObject(message) || typeof message.requestId !== 'string' || !REQUEST_ID.test(message.requestId)) return fail('Malformed reply.');
  if (message.type === 'progress') {
    return hasExactKeys(message, ['type', 'requestId', 'text']) && typeof message.text === 'string' && message.text.length <= MAX_STRING
      ? { ok: true, value: message } : fail('Malformed progress.');
  }
  if (message.type === 'error') {
    const error = message.error;
    return hasExactKeys(message, ['type', 'requestId', 'error']) && hasExactKeys(error, ['title', 'message', 'kind', 'retry']) &&
      [error.title, error.message, error.kind].every(text => typeof text === 'string' && text.length <= 2 * MAX_STRING) &&
      typeof error.retry === 'boolean'
      ? { ok: true, value: message } : fail('Malformed error.');
  }
  if (message.type === 'result') {
    if (!hasExactKeys(message, ['type', 'requestId', 'view']) || !isPlainObject(message.view)) return fail('Malformed result.');
    let size;
    try { size = JSON.stringify(message.view).length; } catch { return fail('Malformed result.'); }
    if (size > MAX_VIEW_BYTES) return fail('Result too large.');
    return { ok: true, value: message };
  }
  return fail('Unknown reply type.');
}
