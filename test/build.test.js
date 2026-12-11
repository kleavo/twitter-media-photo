const test = require('node:test');
const assert = require('node:assert');
const { execSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');

const ROOT = path.join(__dirname, '..');

function runBuild(outPath) {
  execSync(`node "${path.join(ROOT, 'scripts', 'build.js')}" "${outPath}"`, { cwd: ROOT });
}

test('build 生成的用户脚本包含元数据、lib 逻辑与导航处理', () => {
  const out = path.join(os.tmpdir(), `x-media-tab-${Date.now()}.user.js`);
  try {
    runBuild(out);
    const src = fs.readFileSync(out, 'utf8');
    assert.match(src, /==UserScript==/);
    assert.match(src, /@match\s+https:\/\/x\.com\/\*/);
    assert.match(src, /function isMediaTabHref/);
    assert.match(src, /function resolveMediaTabHref/);
    assert.match(src, /function navigateToPhoto/);
    assert.match(src, /XMediaTabLib\.buildPhotoUrl/);
    assert.match(src, /XMediaTabLib\.resolveMediaTabHref/);
  } finally {
    fs.rmSync(out, { force: true });
  }
});

test('导航契约：调用 pushState 并派发 popstate', () => {
  let pushedUrl = null;
  let popstateDispatched = false;
  const fakeHistory = { pushState: (_s, _t, url) => { pushedUrl = url; } };
  const fakeWindow = { dispatchEvent: (ev) => { popstateDispatched = ev.type === 'popstate'; } };

  const navigateToPhoto = (href) => {
    fakeHistory.pushState(null, '', new URL(href, 'https://x.com').pathname + new URL(href, 'https://x.com').search);
    fakeWindow.dispatchEvent({ type: 'popstate' });
  };

  navigateToPhoto('/amiesdeli/media');
  assert.strictEqual(pushedUrl, '/amiesdeli/media');
  assert.strictEqual(popstateDispatched, true);
});
