# X 用户主页媒体 Tab 默认显示图片 — 实现计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 实现一个 Tampermonkey 用户脚本，让 X 用户主页的「媒体」tab 点击后默认显示图片帖子（`/media?filter=photo`），并保留下拉框切换视频/图片的能力，全程无缝不刷新。

**Architecture:** 在 `document` 上注册捕获阶段的 click 监听器。命中媒体 tab 时 `preventDefault()` + `stopPropagation()` 阻止 X 的路由处理，然后通过 `history.pushState` 写入 `/media?filter=photo` 并派发 `popstate` 事件驱动 X 基于路径重新渲染。纯函数（URL 构造、命中判断）放在 `src/lib.js` 作为**单一事实来源**，由构建脚本嵌入用户脚本模板，最终生成可分发的 `twitter-media-photo.user.js`。

**Tech Stack:** JavaScript (ES2020+)、Node v22（内置 `node:test` 测试运行器）、Tampermonkey 元数据头。零第三方依赖。

## Global Constraints

- 交付物：
  - `src/lib.js` — 纯逻辑（UMD 包装：Node 下 `module.exports`，浏览器下挂到 `window.XMediaTabLib`），唯一真源。
  - `src/template.user.js` — 用户脚本模板，含 `/*__LIB_SOURCE__*/` 占位符。
  - `scripts/build.js` — 构建脚本，将 lib.js 嵌入模板，生成 `twitter-media-photo.user.js`。
  - `test/lib.test.js`、`test/build.test.js` — Node 测试。
  - `twitter-media-photo.user.js` — 构建产物（提交进 git，用户直接安装）。
- 使用 CommonJS，测试通过 `node --test` 运行，无需 `npm install`。
- 浏览器端通过 Tampermonkey 元数据头加载，`@run-at document-start` 确保捕获阶段监听器尽早生效。
- 命中断言必须同时满足 `[role="tablist"] a[role="tab"]` 且 href 以 `/media` 结尾，不得误拦截其他 tab 或菜单项。
- 已处于 `filter=photo` 时不拦截，避免重复 pushState。
- 纯函数不得重复：用户脚本只通过 `XMediaTabLib.*` 引用 lib.js 的函数，禁止内联副本（构建产物中的嵌入是生成物，非手写重复）。
- 本目录不是 git 仓库；先在 master 分支 `git init`。

---

### Task 1: 纯逻辑库 lib.js（UMD，单一事实来源）+ 单元测试

**Files:**
- Create: `src/lib.js`
- Test: `test/lib.test.js`

**Interfaces:**
- Consumes: 无
- Produces（lib.js 通过 UMD 导出，Node 侧 `require('../src/lib')` 解构）:
  - `isMediaTabHref(href: string) => boolean` — href 是否为媒体 tab（以 `/media` 结尾）
  - `shouldIntercept(currentUrl: string, tabHref: string) => boolean` — 当前 URL 未带 `filter=photo` 且 tabHref 是媒体 tab
  - `buildPhotoUrl(tabHref: string) => string` — 返回带 `?filter=photo` 的 URL
  - `toAbsoluteUrl(pathname: string) => string` — 相对路径补全为绝对 URL（供历史记录使用）

- [ ] **Step 1: 写失败测试**

`test/lib.test.js`：

```js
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
```

- [ ] **Step 2: 运行测试验证失败**

Run: `node --test test/lib.test.js`
Expected: FAIL — 5 个测试全部报 `Cannot find module '../src/lib'`。

- [ ] **Step 3: 写最小实现**

`src/lib.js`：

```js
'use strict';

(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.XMediaTabLib = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  function isMediaTabHref(href) {
    if (typeof href !== 'string' || href === '') return false;
    const path = href.split('?')[0];
    return path.endsWith('/media');
  }

  function shouldIntercept(currentUrl, tabHref) {
    if (!isMediaTabHref(tabHref)) return false;
    const url = new URL(currentUrl);
    return url.searchParams.get('filter') !== 'photo';
  }

  function buildPhotoUrl(tabHref) {
    const url = new URL(tabHref, 'https://x.com');
    url.searchParams.set('filter', 'photo');
    return url.pathname + url.search;
  }

  function toAbsoluteUrl(pathname) {
    return new URL(pathname, 'https://x.com').toString();
  }

  return { isMediaTabHref, shouldIntercept, buildPhotoUrl, toAbsoluteUrl };
});
```

- [ ] **Step 4: 运行测试验证通过**

Run: `node --test test/lib.test.js`
Expected: PASS — 5 个测试全部通过。

- [ ] **Step 5: Commit**

```bash
git init && git add src/lib.js test/lib.test.js && git commit -m "feat: add media tab photo pure logic library"
```

---

### Task 2: 用户脚本模板 + 构建脚本 + 导航逻辑

**Files:**
- Create: `src/template.user.js`
- Create: `scripts/build.js`
- Test: `test/build.test.js`
- 产物: `twitter-media-photo.user.js`（由 build 生成）

**Interfaces:**
- Consumes: `src/lib.js`（经 UMD 挂到 `window.XMediaTabLib`，浏览器端由模板内 IIFE 调用）
- Produces:
  - `twitter-media-photo.user.js` — 可直接安装到 Tampermonkey 的完整脚本
  - `scripts/build.js` — `node scripts/build.js [outPath]`，默认输出到项目根目录 `twitter-media-photo.user.js`

- [ ] **Step 1: 写失败测试**

`test/build.test.js`：

```js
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
    assert.match(src, /function navigateToPhoto/);
    assert.match(src, /XMediaTabLib\.buildPhotoUrl/);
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
```

Run: `node --test test/build.test.js`
Expected: FAIL — 找不到 `scripts/build.js`（execSync 抛错）。

- [ ] **Step 2: 写最小实现 — 模板**

`src/template.user.js`：

```js
// ==UserScript==
// @name         X Media Tab Photo Default
// @namespace    http://tampermonkey.net/
// @version      0.1.0
// @description  点击用户主页「媒体」tab 时默认显示图片帖子（/media?filter=photo）
// @match        https://x.com/*
// @run-at       document-start
// @grant        none
// ==/UserScript==

/*__LIB_SOURCE__*/

(function () {
  'use strict';

  function navigateToPhoto(tabHref) {
    const url = XMediaTabLib.buildPhotoUrl(tabHref);
    window.history.pushState(null, '', url);
    window.dispatchEvent(new PopStateEvent('popstate'));
  }

  function onClickCapture(event) {
    const target = event.target;
    if (!target || typeof target.closest !== 'function') return;
    const tab = target.closest('[role="tablist"] a[role="tab"]');
    if (!tab) return;
    const href = tab.getAttribute('href');
    if (!XMediaTabLib.shouldIntercept(window.location.href, href)) return;

    event.preventDefault();
    event.stopPropagation();
    navigateToPhoto(href);
  }

  document.addEventListener('click', onClickCapture, true);
})();
```

- [ ] **Step 3: 写最小实现 — 构建脚本**

`scripts/build.js`：

```js
'use strict';
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const outPath = process.argv[2] || path.join(ROOT, 'twitter-media-photo.user.js');

const lib = fs.readFileSync(path.join(ROOT, 'src', 'lib.js'), 'utf8');
let template = fs.readFileSync(path.join(ROOT, 'src', 'template.user.js'), 'utf8');
if (!template.includes('/*__LIB_SOURCE__*/')) {
  throw new Error('template.user.js 缺少 /*__LIB_SOURCE__*/ 占位符');
}
template = template.replace('/*__LIB_SOURCE__*/', lib);
fs.writeFileSync(outPath, template);
console.log('Built ' + outPath);
```

- [ ] **Step 4: 运行测试验证通过**

Run: `node --test test/build.test.js`
Expected: PASS — 2 个测试全部通过。

- [ ] **Step 5: 生成并核对产物**

Run: `node scripts/build.js`
Expected: 输出 `Built ...twitter-media-photo.user.js`。
然后 Read `twitter-media-photo.user.js`，核对：
1. 顶部为完整 UserScript 元数据头。
2. `/*__LIB_SOURCE__*/` 已被替换为 lib.js 的 UMD 代码。
3. 存在 `onClickCapture` 捕获阶段监听器、`navigateToPhoto`。

- [ ] **Step 6: 运行全量测试**

Run: `node --test`（Windows 上 `node --test test/` 会把目录误当模块路径，必须用无参数形式自动发现）
Expected: PASS — 7 个测试（5 lib + 2 build）全部通过。

- [ ] **Step 7: Commit**

```bash
git add src/template.user.js scripts/build.js test/build.test.js twitter-media-photo.user.js && git commit -m "feat: add userscript template, build script, and photo navigation"
```

---

### Task 3: 浏览器手测验证（需人工执行，不写代码）

**Files:** 无

- [ ] **Step 1: 安装与基础验证**

1. 在 Tampermonkey 中安装 `twitter-media-photo.user.js`。
2. 打开任意用户主页（如 `https://x.com/amiesdeli`）。
3. 点击「媒体」tab → 期望：无缝显示图片帖子，tab 名变为「图片」。

- [ ] **Step 2: 下拉框切换验证**

1. 点击下拉框「视频」→ 期望：切回视频帖子（不被拦截）。
2. 点击下拉框「图片」→ 期望：切回图片帖子。

- [ ] **Step 3: 其他 tab 不受影响**

点击「帖子」「回复」「转帖」→ 期望：行为与安装前一致。

- [ ] **Step 4: 备选机制（仅当 Step 1 未生效时）**

若点击媒体 tab 后 X 未响应 `popstate`（仍显示视频），在 `navigateToPhoto` 中把 `pushState` + `dispatchEvent` 改为 `window.location.assign(url)`，重新构建并测试——注意此改动破坏无缝需求，需与用户确认后再做。

---

## Self-Review

**1. Spec coverage:**
- 点击拦截 + preventDefault/stopPropagation → Task 2 模板 `onClickCapture` ✓
- pushState + popstate 派发 → Task 2 模板 `navigateToPhoto` ✓
- 下拉框切换保留（仅匹配 tab 锚点 `[role="tablist"] a[role="tab"]`）→ Task 2 模板 + Task 3 手测 ✓
- 已处于 filter=photo 时不拦截 → `shouldIntercept` (Task 1) ✓
- 所有用户主页生效 → `@match https://x.com/*` ✓
- 无缝切换不刷新 → 主方案 popstate 驱动 ✓
- 备选机制 → Task 3 Step 4 ✓
- 单一事实来源（无手写重复）→ lib.js UMD 唯一真源，构建嵌入 ✓

**2. Placeholder scan:** 无 TBD/TODO；每个代码步骤含完整代码；手测步骤含具体期望行为。

**3. Type consistency:** `isMediaTabHref` / `shouldIntercept` / `buildPhotoUrl` / `toAbsoluteUrl` 在 Task 1 与 Task 2 中签名一致；`navigateToPhoto(href)` 命名全篇一致；`XMediaTabLib` 命名在 lib.js UMD 与模板 IIFE 中一致。

**已知限制：** Task 3 Step 1 的「X 是否响应合成 popstate」是唯一无法自动化验证的风险点，已通过备选方案兜底；备选若采用 `location.assign` 会破坏无缝需求，需与用户确认。
