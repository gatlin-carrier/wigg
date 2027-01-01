import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const read = (name) => JSON.parse(readFileSync(new URL('../' + name, import.meta.url), 'utf8'));

test('the iOS release builds and submits the same WIGG version to its App Store record', () => {
  const { expo } = read('app.json');
  const eas = read('eas.json');
  assert.equal(expo.version, '1.0.0');
  assert.equal(read('package.json').version, expo.version);
  assert.equal(read('package-lock.json').packages[''].version, expo.version);
  assert.equal(expo.scheme, 'wigg');
  assert.equal(expo.ios.bundleIdentifier, 'app.wigg');
  assert.equal(eas.submit.production.ios.ascAppId, '6854869488');
  assert.equal(eas.build.production.autoIncrement, true);
  assert.match(expo.extra.eas.projectId, /^[a-f\d-]{36}$/);
});
