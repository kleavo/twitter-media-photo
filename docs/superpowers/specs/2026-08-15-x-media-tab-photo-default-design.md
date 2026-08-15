# X 用户主页媒体 Tab 默认显示图片 — 设计文档

日期：2026-08-15

## 背景与目标

在 X（Twitter）用户主页上，「媒体」tab（地址 `/media`）默认只显示视频帖子。
需求：点击媒体 tab 后，直接显示图片帖子（`/media?filter=photo`），同时保留通过下拉框切回「视频」的能力。

约束条件：
- 必须是无缝切换，不允许整页刷新。
- 对所有用户主页生效（不限特定用户）。
- 保留下拉框「视频/图片」的切换能力。

## 问题根因

`dom.html` 分析结果：
- 媒体 tab 是 `nav[role="navigation"]` 内的 `<a role="tab" href="/{username}/media">`。
- X 的点击处理器读取的是 **React 虚拟 DOM 中的 props**，而非 DOM 上的 `href` 属性。
- 点击后 X 会用虚拟 DOM 重新渲染整个 tab 栏，手动修改的 `href` 属性会被覆盖。

因此「直接修改媒体 tab 的 href」在机制上不可行。

## 方案：拦截点击 + 重写导航

捕获阶段拦截媒体 tab 的点击，阻止 X 自身路由处理，然后自己发起到 `filter=photo` 的导航。

### 导航触发机制（主方案）

1. `document` 上注册**捕获阶段**的 `click` 监听器。
2. 命中条件：`e.target.closest('[role="tablist"] a[role="tab"]')`，且该 tab 的 `href` 是媒体 tab（以 `/media` 结尾），且当前 URL 尚未带 `filter=photo`。
3. 命中后：
   - `e.preventDefault()` + `e.stopPropagation()` 阻止 X 的路由逻辑。
   - 构造 `history.pushState(null, '', href + '?filter=photo')`。
   - 派发 `window.dispatchEvent(new PopStateEvent('popstate'))`，触发 X 基于路径的重新渲染。
4. X 检测到路径为 `/media?filter=photo` 后，会自动将媒体 tab 重命名为「图片」并加载图片流。

### 下拉框切换能力保留

下拉框中的「视频」「图片」选项是菜单项（`[role="menuitem"]`），不是 tab 锚点。
拦截器只匹配 `[role="tablist"] a[role="tab"]`，因此用户仍可通过下拉框自由切换视频/图片，互不干扰。

### 备选机制（若 X 不响应合成 popstate）

实现时先验证主方案。若派发的 `popstate` 未被 X 的路由响应，退路：
- **备选 1**：点击拦截后不 `preventDefault`，改用 MutationObserver 在每次 tab 栏重渲染后立即把媒体 tab 的 `href` 重新写回带 `filter=photo` 的形式，再验证 X 是否读取 DOM href。
- **备选 2**：合成一个带正确 href 的临时锚点插入 DOM 并触发其 click。

## 边界情况

- 已经处于 `filter=photo` 时再次点击媒体 tab：命中条件排除，不做拦截，避免重复 pushState。
- 非媒体 tab（帖子/回复/转帖）点击：命中条件排除，完全不影响。
- 下拉框「视频」点击：菜单项不匹配拦截器，正常导航回 `/media` 显示视频。
- 非用户主页页面（首页、单条推文等）：通过 `href` 以 `/media` 结尾 + `[role="tablist"]` 双重条件约束，避免误拦截。

## 错误处理

- 若捕获阶段监听器与其他脚本/浏览器扩展冲突：改为在 tab 锚点上直接绑定监听器（需应对重渲染导致监听器丢失，配合 MutationObserver 重挂）。
- 若 `history.pushState` 因同源策略等原因失败：回退为不做任何拦截，保持 X 默认行为（显示视频），不产生错误。

## 测试

- 打开任意用户主页，点击「媒体」tab → 应无缝显示图片帖子，tab 名变为「图片」。
- 点击下拉框「视频」→ 应切回视频帖子。
- 点击下拉框「图片」→ 应切回图片帖子。
- 帖子/回复/转帖 tab 点击不受影响。
- 刷新页面后行为恢复为 X 默认（直接访问 `/media` 显示视频），点击 tab 时仍走拦截逻辑。

## 范围界定

- 仅包含上述点击拦截逻辑。
- 不新增自定义 tab。
- 不修改 X 的其他 UI。
