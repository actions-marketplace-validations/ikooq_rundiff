import test from 'node:test';
import assert from 'node:assert/strict';
import { buildHistoryShareUrl, buildShareUrl, normalizePublicRunUrl, parseShareParams } from '../../src/ui/share.js';

const BASELINE = 'https://github.com/actions/runner/actions/runs/47853886128/attempts/1';
const CANDIDATE = 'https://github.com/actions/runner/actions/runs/47853886128/attempts/2';

test('buildShareUrl works for local root and GitHub Pages /rundiff/ subpath', () => {
  const local = buildShareUrl('http://127.0.0.1:4173/?old=1#hash', BASELINE, CANDIDATE);
  assert.ok(local);
  const localParsed = new URL(local);
  assert.equal(localParsed.origin, 'http://127.0.0.1:4173');
  assert.equal(localParsed.pathname, '/');
  assert.equal(localParsed.hash, '');
  assert.equal(localParsed.searchParams.get('baseline'), BASELINE);
  assert.equal(localParsed.searchParams.get('candidate'), CANDIDATE);
  assert.deepEqual([...localParsed.searchParams.keys()], ['baseline', 'candidate']);

  const pages = buildShareUrl('https://ikooq.github.io/rundiff/', BASELINE, CANDIDATE);
  assert.ok(pages);
  const pagesParsed = new URL(pages);
  assert.equal(pagesParsed.origin, 'https://ikooq.github.io');
  assert.equal(pagesParsed.pathname, '/rundiff/');
  assert.equal(pagesParsed.searchParams.get('baseline'), BASELINE);
  assert.equal(pagesParsed.searchParams.get('candidate'), CANDIDATE);
});

test('buildShareUrl rejects invalid, non-github, or credentialed URLs', () => {
  assert.equal(buildShareUrl('https://ikooq.github.io/rundiff/', 'http://github.com/o/r/actions/runs/1', CANDIDATE), null);
  assert.equal(buildShareUrl('https://ikooq.github.io/rundiff/', 'https://user:pass@github.com/o/r/actions/runs/1', CANDIDATE), null);
  assert.equal(buildShareUrl('https://ikooq.github.io/rundiff/', 'https://example.com/o/r/actions/runs/1', CANDIDATE), null);
  assert.equal(buildShareUrl('https://ikooq.github.io/rundiff/', 'https://github.com/o/r/actions/runs/0', CANDIDATE), null);
  assert.equal(buildShareUrl('https://ikooq.github.io/rundiff/', 'https://github.com/o/r/actions/runs/9007199254740992', CANDIDATE), null);
  assert.equal(buildShareUrl('https://ikooq.github.io/rundiff/', 'https://github.com/%2F/r/actions/runs/1', CANDIDATE), null);
  assert.equal(buildShareUrl('https://ikooq.github.io/rundiff/', '', CANDIDATE), null);
});

test('parseShareParams decodes valid params and safely ignores malformed or overly long ones', () => {
  const shareUrl = buildShareUrl('https://ikooq.github.io/rundiff/', BASELINE, CANDIDATE);
  const parsed = parseShareParams(new URL(shareUrl).search);
  assert.deepEqual(parsed, {
    baselineUrl: BASELINE,
    candidateUrl: CANDIDATE,
    mode: 'pair',
    hadInvalid: false,
    demo: null,
  });

  const malicious = '?baseline=' + encodeURIComponent('<img src=x onerror=alert(1)>') + '&candidate=' + encodeURIComponent(CANDIDATE);
  const parsedMalicious = parseShareParams(malicious);
  assert.equal(parsedMalicious.baselineUrl, null);
  assert.equal(parsedMalicious.candidateUrl, CANDIDATE);
  assert.equal(parsedMalicious.hadInvalid, true);

  const tooLong = '?baseline=' + encodeURIComponent('https://github.com/o/r/actions/runs/' + '1'.repeat(600));
  const parsedLong = parseShareParams(tooLong);
  assert.equal(parsedLong.baselineUrl, null);
  assert.equal(parsedLong.hadInvalid, true);

  assert.deepEqual(parseShareParams(''), { baselineUrl: null, candidateUrl: null, mode: 'pair', hadInvalid: false, demo: null });
});

test('history share URL contains only mode and public candidate and rejects synthetic or hostile runs', () => {
  const link = buildHistoryShareUrl('https://ikooq.github.io/rundiff/?old=1#section', CANDIDATE);
  const url = new URL(link);
  assert.equal(url.pathname, '/rundiff/');
  assert.deepEqual([...url.searchParams.keys()], ['mode', 'candidate']);
  assert.deepEqual(parseShareParams(url.search), { baselineUrl: null, candidateUrl: CANDIDATE, mode: 'history', hadInvalid: false, demo: null });
  assert.equal(buildHistoryShareUrl(url.href, 'https://github.com/example/rundiff-demo/actions/runs/1'), null);
  assert.equal(buildHistoryShareUrl(url.href, '<img src=x onerror=alert(1)>'), null);
  assert.equal(parseShareParams('?mode=history&candidate=%3Cscript%3E').hadInvalid, true);
  assert.equal(parseShareParams(`?mode=history&candidate=${encodeURIComponent(CANDIDATE)}&baseline=${encodeURIComponent(BASELINE)}`).hadInvalid, true);
});

test('normalizePublicRunUrl strips trailing slash and rejects ports', () => {
  assert.equal(
    normalizePublicRunUrl('https://github.com/owner/repo/actions/runs/123/'),
    'https://github.com/owner/repo/actions/runs/123'
  );
  assert.equal(
    normalizePublicRunUrl('https://github.com:443/owner/repo/actions/runs/123'),
    'https://github.com/owner/repo/actions/runs/123'
  );
  assert.equal(
    normalizePublicRunUrl('https://github.com:8443/owner/repo/actions/runs/123'),
    null
  );
});

test('duplicate share parameters are ignored with a warning', () => {
  const duplicateBaseline = parseShareParams(`?baseline=${encodeURIComponent(BASELINE)}&baseline=${encodeURIComponent(CANDIDATE)}&candidate=${encodeURIComponent(CANDIDATE)}`);
  assert.deepEqual(duplicateBaseline, { baselineUrl: null, candidateUrl: CANDIDATE, mode: 'pair', hadInvalid: true, demo: null });

  const duplicateMode = parseShareParams(`?mode=history&mode=pair&candidate=${encodeURIComponent(CANDIDATE)}`);
  assert.deepEqual(duplicateMode, { baselineUrl: null, candidateUrl: CANDIDATE, mode: 'pair', hadInvalid: true, demo: null });
});
