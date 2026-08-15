const test = require('node:test');
const assert = require('node:assert');
const { isMediaTabHref, shouldIntercept, buildPhotoUrl, toAbsoluteUrl } = require('../src/lib');

test('isMediaTabHref: 识别媒体 tab', () => {
  assert.strictEqual(isMediaTabHref('/amiesdeli/media'), true);
  assert.strictEqual(isMediaTabHref('/amiesdeli/media?filter=photo'), true);
});

test('isMediaTabHref: 拒绝其他 tab 和菜单项', () => {
  assert.strictEqual(isMediaTabHref('/amiesdeli'), false);
  assert.strictEqual(isMediaTabHref('/amiesdeli/with_replies'), false);
  assert.strictEqual(isMediaTabHref('/amiesdeli/reposts'), false);
  assert.strictEqual(isMediaTabHref(''), false);
});

test('shouldIntercept: 仅拦截未带 filter=photo 的媒体 tab', () => {
  assert.strictEqual(shouldIntercept('https://x.com/amiesdeli', '/amiesdeli/media'), true);
  assert.strictEqual(shouldIntercept('https://x.com/amiesdeli/media', '/amiesdeli/media'), true);
  assert.strictEqual(shouldIntercept('https://x.com/amiesdeli/media?filter=photo', '/amiesdeli/media'), false);
  assert.strictEqual(shouldIntercept('https://x.com/amiesdeli', '/amiesdeli/reposts'), false);
});

test('buildPhotoUrl: 追加 filter=photo 并复用已有查询参数', () => {
  assert.strictEqual(buildPhotoUrl('/amiesdeli/media'), '/amiesdeli/media?filter=photo');
  assert.strictEqual(buildPhotoUrl('/amiesdeli/media?x=1'), '/amiesdeli/media?x=1&filter=photo');
  assert.strictEqual(buildPhotoUrl('/amiesdeli/media?filter=photo'), '/amiesdeli/media?filter=photo');
});

test('toAbsoluteUrl: 相对路径转绝对 URL', () => {
  assert.strictEqual(toAbsoluteUrl('/amiesdeli/media?filter=photo'), 'https://x.com/amiesdeli/media?filter=photo');
});
