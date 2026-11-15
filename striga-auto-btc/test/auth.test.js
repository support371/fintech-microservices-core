/**
 * Auth middleware tests.
 * Run: node test/auth.test.js
 */

process.env.STRIGA_BASE_URL = 'https://www.sandbox.striga.com/api/v1';
process.env.STRIGA_API_KEY = 'test-api-key';
process.env.STRIGA_API_SECRET = 'test-api-secret';
process.env.STRIGA_SERVICE_API_KEY = 'correct-service-key-12345';

const { requireApiKey } = require('../middleware/auth');

let passed = 0;
let failed = 0;

function assert(label, condition) {
  if (condition) {
    console.log(`  PASS: ${label}`);
    passed++;
  } else {
    console.error(`  FAIL: ${label}`);
    failed++;
  }
}

function mockReq(headers = {}) {
  return { headers };
}

function mockRes() {
  const res = {
    statusCode: null,
    body: null,
    status(code) { res.statusCode = code; return res; },
    json(data) { res.body = data; return res; },
  };
  return res;
}

console.log('Auth Middleware Tests\n');

// Test 1: missing API key returns 401
(function testMissingApiKey() {
  const req = mockReq({});
  const res = mockRes();
  let nextCalled = false;
  requireApiKey(req, res, () => { nextCalled = true; });
  assert('Missing key → 401', res.statusCode === 401);
  assert('Missing key → error message', res.body?.error === 'Missing API key');
  assert('Missing key → next not called', !nextCalled);
})();

// Test 2: wrong API key returns 403
(function testWrongApiKey() {
  const req = mockReq({ 'x-api-key': 'wrong-key' });
  const res = mockRes();
  let nextCalled = false;
  requireApiKey(req, res, () => { nextCalled = true; });
  assert('Wrong key → 403', res.statusCode === 403);
  assert('Wrong key → error message', res.body?.error === 'Invalid API key');
  assert('Wrong key → next not called', !nextCalled);
})();

// Test 3: correct API key calls next()
(function testCorrectApiKey() {
  const req = mockReq({ 'x-api-key': 'correct-service-key-12345' });
  const res = mockRes();
  let nextCalled = false;
  requireApiKey(req, res, () => { nextCalled = true; });
  assert('Correct key → next called', nextCalled);
  assert('Correct key → no status set', res.statusCode === null);
})();

// Test 4: empty string API key returns 401
(function testEmptyApiKey() {
  const req = mockReq({ 'x-api-key': '' });
  const res = mockRes();
  let nextCalled = false;
  requireApiKey(req, res, () => { nextCalled = true; });
  assert('Empty key → 401', res.statusCode === 401);
  assert('Empty key → next not called', !nextCalled);
})();

// Test 5: key with different length is rejected (timing-safe comparison handles length mismatch)
(function testDifferentLengthKey() {
  const req = mockReq({ 'x-api-key': 'short' });
  const res = mockRes();
  let nextCalled = false;
  requireApiKey(req, res, () => { nextCalled = true; });
  assert('Short key → 403', res.statusCode === 403);
  assert('Short key → next not called', !nextCalled);
})();

// Test 6: unconfigured server key returns 500
(function testMissingServerKey() {
  const saved = process.env.STRIGA_SERVICE_API_KEY;
  delete process.env.STRIGA_SERVICE_API_KEY;

  const req = mockReq({ 'x-api-key': 'any-key' });
  const res = mockRes();
  let nextCalled = false;
  requireApiKey(req, res, () => { nextCalled = true; });
  assert('No server key → 500', res.statusCode === 500);
  assert('No server key → auth not configured msg', res.body?.error === 'Auth not configured');
  assert('No server key → next not called', !nextCalled);

  process.env.STRIGA_SERVICE_API_KEY = saved;
})();

console.log(`\nResults: ${passed} passed, ${failed} failed`);
process.exit(failed > 0 ? 1 : 0);
