# X Media Tab Photo Default

让 X（Twitter）用户主页的「媒体」tab 点击后默认显示图片帖子（`/media?filter=photo`），而不是默认的视频帖子。

## 功能

- 点击用户主页的「媒体」tab → 无缝显示该用户的图片帖子，tab 自动重命名为「图片」
- 保留下拉框切换「视频 / 图片」的能力
- 帖子、回复、转帖等其他 tab 完全不受影响
- 对所有用户主页生效，无需整页刷新

## 安装

1. 安装 [Tampermonkey](https://www.tampermonkey.net/) 浏览器扩展
2. 新建用户脚本，将 `twitter-media-photo.user.js` 的内容粘贴进去并保存
3. 打开任意用户主页，点击「媒体」tab 验证效果

## 开发

```
.
├── twitter-media-photo.user.js   # 构建产物，直接安装到 Tampermonkey
├── src/
│   ├── lib.js                    # 纯逻辑库（UMD：Node 导出 / 浏览器挂 window.XMediaTabLib）
│   └── template.user.js          # 用户脚本模板，含 /*__LIB_SOURCE__*/ 占位符
├── scripts/
│   └── build.js                  # 构建脚本：将 lib.js 嵌入模板生成产物
└── test/
    ├── lib.test.js               # 纯逻辑单元测试
    └── build.test.js             # 构建与导航契约测试
```

修改 `src/` 下的源码后，重新生成产物：

```bash
node scripts/build.js
```

运行测试（Node v22+，零依赖）：

```bash
node --test
```

## 工作原理

点击媒体 tab 时，脚本在**捕获阶段**拦截该点击并阻止 X 自身的路由处理，然后通过 `history.pushState` 写入带 `filter=photo` 的 URL，并派发 `popstate` 事件驱动 X 基于路径重新渲染。因为 X 的路由器读取的是 React 虚拟 DOM 而不是 `<a>` 的 `href` 属性，所以直接修改 tab 的 `href` 是无效的——必须拦截点击事件自行导航。

纯逻辑（URL 构造、命中判断）集中在 `src/lib.js`，保证单一事实来源，由构建脚本嵌入产物，避免手写重复。

## 已知行为

- 当媒体 tab 已处于图片视图时再次点击，会切回视频视图（X 原生行为）
- 若 X 的前端路由机制变更导致不再响应 `popstate` 事件，需要在 `src/template.user.js` 的 `navigateToPhoto` 中改用 `window.location.assign(url)`（会变为整页刷新）

## 文档

- [设计文档](docs/superpowers/specs/2026-08-15-x-media-tab-photo-default-design.md)
- [实现计划](docs/superpowers/plans/2026-08-15-x-media-tab-photo-default.md)
