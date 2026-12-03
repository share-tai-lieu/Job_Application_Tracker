import test from 'node:test';
import assert from 'node:assert/strict';
import { validateDevelopmentTarget } from './seed.mjs';

const valid = { DATABASE_URL: 'postgresql://user:password@127.0.0.1:55439/jobtrack_dev', DEV_ACCOUNT_EMAIL: 'dev@example.invalid' };

test('Developer seed requires a local named database, a target account and explicit confirmation', () => {
  assert.equal(validateDevelopmentTarget(valid, true), 'dev@example.invalid');
  assert.throws(() => validateDevelopmentTarget(valid, false));
  assert.throws(() => validateDevelopmentTarget({ ...valid, NODE_ENV: 'production' }, true));
  for (const url of ['postgresql://user:password@production.example/jobtrack_dev', 'postgresql://user:password@127.0.0.1/jobtrack', 'postgresql://user:password@127.0.0.1/jobtrack_dev?host=production.example', 'https://127.0.0.1/jobtrack_dev']) {
    assert.throws(() => validateDevelopmentTarget({ ...valid, DATABASE_URL: url }, true));
  }
});
