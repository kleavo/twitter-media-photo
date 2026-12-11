const test = require('node:test');
const assert = require('node:assert');
const {
  isMediaTabHref,
  findProfileAnchor,
  resolveMediaTabHref,
  shouldIntercept,
  buildPhotoUrl,
  toAbsoluteUrl,
} = require('../src/lib');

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

test('findProfileAnchor: 从同栏 tab 中提取用户主页用户名和锚点位置', () => {
  const tabs = [
    { tagName: 'BUTTON', href: null, ariaHaspopup: 'menu', ariaSelected: 'true' },
    { tagName: 'A', href: '/jun_daniell/with_replies', ariaHaspopup: null, ariaSelected: 'false' },
    { tagName: 'A', href: '/jun_daniell/reposts', ariaHaspopup: null, ariaSelected: 'false' },
    { tagName: 'BUTTON', href: null, ariaHaspopup: 'menu', ariaSelected: 'false' },
  ];
  assert.deepStrictEqual(findProfileAnchor(tabs), { username: 'jun_daniell', index: 1 });
  assert.strictEqual(findProfileAnchor([{ tagName: 'A', href: '/notifications/mentions' }]), null);
});

test('resolveMediaTabHref: 兼容新版 <button role="tab"> 媒体 tab', () => {
  const newTabs = [
    { tagName: 'BUTTON', href: null, ariaHaspopup: 'menu', ariaSelected: 'true' },
    { tagName: 'A', href: '/jun_daniell/with_replies', ariaHaspopup: null, ariaSelected: 'false' },
    { tagName: 'A', href: '/jun_daniell/reposts', ariaHaspopup: null, ariaSelected: 'false' },
    { tagName: 'A', href: '/jun_daniell/subs', ariaHaspopup: null, ariaSelected: 'false' },
    { tagName: 'BUTTON', href: null, ariaHaspopup: 'menu', ariaSelected: 'false' },
    { tagName: 'A', href: '/jun_daniell/articles', ariaHaspopup: null, ariaSelected: 'false' },
  ];
  // 点击「媒体」按钮 → 解析出 /jun_daniell/media
  assert.strictEqual(resolveMediaTabHref(newTabs, 4), '/jun_daniell/media');
  // 点击「帖子」按钮（锚点之前）→ 不拦截
  assert.strictEqual(resolveMediaTabHref(newTabs, 0), null);
  // 点击「回复」「转帖」「订阅」「文章」→ 不拦截
  assert.strictEqual(resolveMediaTabHref(newTabs, 1), null);
  assert.strictEqual(resolveMediaTabHref(newTabs, 2), null);
  assert.strictEqual(resolveMediaTabHref(newTabs, 3), null);
  assert.strictEqual(resolveMediaTabHref(newTabs, 5), null);
});

test('resolveMediaTabHref: 已选中的带下拉菜单媒体 tab 不拦截，保留视频/图片/直播切换', () => {
  const activeNewTabs = [
    { tagName: 'BUTTON', href: null, ariaHaspopup: 'menu', ariaSelected: 'false' },
    { tagName: 'A', href: '/jun_daniell/with_replies', ariaHaspopup: null, ariaSelected: 'false' },
    { tagName: 'A', href: '/jun_daniell/reposts', ariaHaspopup: null, ariaSelected: 'false' },
    { tagName: 'BUTTON', href: null, ariaHaspopup: 'menu', ariaSelected: 'true' },
  ];
  assert.strictEqual(resolveMediaTabHref(activeNewTabs, 3), null);

  const activeOldTabs = [
    { tagName: 'A', href: '/yue3621', ariaHaspopup: null, ariaSelected: 'false' },
    { tagName: 'A', href: '/yue3621/media', ariaHaspopup: 'menu', ariaSelected: 'true' },
  ];
  assert.strictEqual(resolveMediaTabHref(activeOldTabs, 1), null);
});

test('resolveMediaTabHref: 兼容旧版或未登录态 <a role="tab" href="/user/media">', () => {
  const oldTabs = [
    { tagName: 'A', href: '/amiesdeli', ariaHaspopup: null, ariaSelected: 'true' },
    { tagName: 'A', href: '/amiesdeli/with_replies', ariaHaspopup: null, ariaSelected: 'false' },
    { tagName: 'A', href: '/amiesdeli/media', ariaHaspopup: null, ariaSelected: 'false' },
  ];
  assert.strictEqual(resolveMediaTabHref(oldTabs, 2), '/amiesdeli/media');
  assert.strictEqual(resolveMediaTabHref(oldTabs, 0), null);
});

test('resolveMediaTabHref: 非用户主页的 tablist 不误拦截', () => {
  const nonProfileTabs = [
    { tagName: 'BUTTON', href: null, ariaHaspopup: 'menu', ariaSelected: 'true' },
    { tagName: 'BUTTON', href: null, ariaHaspopup: 'menu', ariaSelected: 'false' },
  ];
  assert.strictEqual(resolveMediaTabHref(nonProfileTabs, 1), null);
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
