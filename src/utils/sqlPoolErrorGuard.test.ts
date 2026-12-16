import assert from 'node:assert/strict';
import test from 'node:test';
import { isExpectedIdlePoolDisconnect } from './sqlPoolErrorGuard';

test('detects pg-pool idle connection termination from Cloud SQL scale-to-zero', () => {
  assert.equal(
    isExpectedIdlePoolDisconnect(
      new Error('Connection terminated unexpectedly')
    ),
    true
  );
  assert.equal(
    isExpectedIdlePoolDisconnect(
      Object.assign(new Error('admin shutdown'), { code: '57P01' })
    ),
    true
  );
  assert.equal(
    isExpectedIdlePoolDisconnect(
      Object.assign(new Error('reset'), { code: 'ECONNRESET' })
    ),
    true
  );
});

test('preserves non-idle errors as unexpected', () => {
  assert.equal(
    isExpectedIdlePoolDisconnect(new Error('password authentication failed')),
    false
  );
  assert.equal(
    isExpectedIdlePoolDisconnect(
      Object.assign(new Error('syntax error'), { code: '42601' })
    ),
    false
  );
  assert.equal(isExpectedIdlePoolDisconnect(null), false);
});
