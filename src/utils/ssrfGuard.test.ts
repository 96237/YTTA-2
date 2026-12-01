import test from 'node:test';
import assert from 'node:assert/strict';
import { isPrivateOrReservedIp, validateExternalTargetUrl } from './ssrfGuard';

test('isPrivateOrReservedIp blocks loopback, private, and link-local addresses', () => {
  assert.equal(isPrivateOrReservedIp('127.0.0.1'), true);
  assert.equal(isPrivateOrReservedIp('10.0.0.5'), true);
  assert.equal(isPrivateOrReservedIp('172.16.4.2'), true);
  assert.equal(isPrivateOrReservedIp('192.168.1.10'), true);
  assert.equal(isPrivateOrReservedIp('169.254.169.254'), true);
  assert.equal(isPrivateOrReservedIp('::1'), true);
  assert.equal(isPrivateOrReservedIp('::ffff:127.0.0.1'), true);
  assert.equal(isPrivateOrReservedIp('fe80::1'), true);
  assert.equal(isPrivateOrReservedIp('8.8.8.8'), false);
  assert.equal(isPrivateOrReservedIp('93.184.216.34'), false);
});

test('validateExternalTargetUrl allows public HTTP/HTTPS and blocks internal targets', () => {
  assert.equal(validateExternalTargetUrl('https://en.wikipedia.org/wiki/HTTP').ok, true);
  assert.equal(validateExternalTargetUrl('http://localhost:3000').ok, false);
  assert.equal(validateExternalTargetUrl('http://127.0.0.1:8080/admin').ok, false);
  assert.equal(validateExternalTargetUrl('http://169.254.169.254/latest/meta-data/').ok, false);
  assert.equal(validateExternalTargetUrl('file:///etc/passwd').ok, false);
  assert.equal(validateExternalTargetUrl('https://user:pass@example.com').ok, false);
});
