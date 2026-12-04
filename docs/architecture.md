# 项目架构与开发指南

> 适用代码：`package.json` 版本 `3.0.4`（Vue 2 分支）
>
> 相关文档：[功能模块说明](./modules.md) · [角色权限矩阵](./server/ec-role-permission-matrix.md) · [前端开发指南](./server/ec-frontend-guide.md) · [EC API 接口契约](./server/ec-api-contract-detail.md)

## 1. 项目定位

本项目是 **xCopilot Backend 管理后台**（EC Admin），基于 [Ant Design Vue Pro](https://github.com/vueComponent/ant-design-vue-pro) 二次开发，用于管理测试主机（HOST）池：

- Dashboard 看板与告警动态
- Available HOST（可用主机）列表与详情
- Pending HOST（待审批主机）审批
- OTA Management（安装包版本发布）
- Alert Config（告警阈值与邮件通知配置）
- Account Management（账号与角色管理）

原模板中的仪表盘、表单页、结果页等 demo 已移除或未挂载路由，详见 [模块文档的遗留页面](./modules.md#10-未挂载与遗留内容)。

## 2. 技术栈

| 分类 | 选型 |
|---|---|
| 框架 | Vue 2（`package.json` 声明 `^2.6.14`，锁文件实际安装 2.7.16） |
| UI | [ant-design-vue](https://github.com/vueComponent/ant-design-vue) 1.7.x + `@ant-design-vue/pro-layout` 1.0.x |
| 路由 | Vue Router 3，`history` 模式 |
| 状态 | Vuex 3 |
| 请求 | axios 0.26（统一封装于 `src/utils/request.js`） |
| 国际化 | vue-i18n 8（当前仅注册 `en-US`） |
| 构建 | `@vue/cli-service` 5 + webpack 5 + Less |
| 规范 | ESLint（standard + vue/strongly-recommended）、Stylelint、lint-staged、husky、commitlint |
| 图表/编辑器 | 模板自带的 viser-vue、quill、wangEditor 等仍保留在依赖中，业务页面未使用 |

## 3. 目录结构

```text
ant-design-vue-pro/
├── config/                 # webpack 主题插件配置（themePluginConfig / plugin.config）
├── deploy/                 # nginx / caddy 部署示例
├── docs/                   # 项目文档（本目录）
│   └── server/             # 后端接口契约与前端对接文档
├── public/                 # 静态资源、首屏 loading
├── sample/                 # 模板示例代码（未参与构建）
├── src/
│   ├── api/                # 按业务域拆分的接口函数
│   ├── assets/             # 图片、图标等静态资源
│   ├── components/         # 通用组件（STable、MultiTab、GlobalHeader、Charts 等）
│   ├── config/             # defaultSettings（标题/主题）、router.config（路由与菜单）
│   ├── core/               # 启动初始化、按需加载、v-action 等指令
│   ├── layouts/            # BasicLayout / UserLayout / RouteView / PageView / BlankLayout
│   ├── locales/            # 语言包（当前仅 en-US 生效）
│   ├── mock/               # 模板自带 mock（入口已在 main.js 注释，不启用）
│   ├── router/             # vue-router 实例、动态路由生成器（实验性，未启用）
│   ├── store/              # Vuex modules、状态字典、mixin
│   ├── utils/              # request / roles / filter / hwInfoUtils 等工具
│   ├── views/              # 业务页面
│   ├── App.vue
│   ├── global.less         # 全局布局与滚动样式
│   ├── main.js             # 应用入口
│   └── permission.js       # 路由守卫 + ROLE_CONFIG（权限唯一入口）
├── tests/                  # 单测（jest）
├── vue.config.js           # 端口、代理、主题、svg loader 等构建配置
└── package.json
```

## 4. 本地开发

### 4.1 环境与命令

Node.js（建议 18 LTS）+ pnpm。仓库包含 `pnpm-lock.yaml`；pnpm 使用严格嵌套的 `node_modules`，**凡是被配置文件或源码直接 import 的包，必须在 `package.json` 中显式声明**，不能依赖间接依赖。

```bash
pnpm install        # 安装依赖
pnpm serve          # 开发服务器，默认 http://localhost:3000
pnpm build          # 生产构建（输出 dist/）
pnpm build:preview  # preview 模式构建（VUE_APP_PREVIEW=true）
pnpm lint           # ESLint + Stylelint 自动修复
pnpm test:unit      # Jest 单测
```

### 4.2 环境变量

| 文件 | 作用 | 关键变量 |
|---|---|---|
| `.env` | 生产构建默认值 | `NODE_ENV=production`、`VUE_APP_API_BASE_URL=/api`、`PUBLIC_PATH=/ec-admin/` |
| `.env.development` | 开发模式覆盖 | `NODE_ENV=development`、`VUE_APP_API_BASE_URL=/api` |
| `.env.preview` | 预览模式覆盖 | `VUE_APP_PREVIEW=true`、`VUE_APP_API_BASE_URL=/api` |

- `VUE_APP_API_BASE_URL` 作为 axios 的 `baseURL`。
- `PUBLIC_PATH` 作为 webpack `publicPath`（生产默认部署在 `/ec-admin/` 子路径）。
- `VUE_APP_PREVIEW=true` 时启用主题色替换插件，并显示 SettingDrawer（预览/开发环境）。

### 4.3 请求前缀与开发代理（重要）

当前代码存在 **双 `/api` 前缀** 的组合关系，排查接口 404 时先看这里：

1. axios `baseURL = VUE_APP_API_BASE_URL = /api`；
2. `src/api/*.js` 中的 `url` 又以 `/api/v1/...` 开头；
3. axios 拼接后实际请求路径为 `/api/api/v1/...`；
4. `vue.config.js` 的开发代理匹配 `/api`，并通过 `pathRewrite: { '^/api': '' }` **去掉第一层 `/api`**，转发到后端即 `/api/v1/...`。

开发代理目标在 [vue.config.js](../vue.config.js) 的 `devServer.proxy` 中配置（当前为 `http://192.168.101.55:8000`），联调时按实际后端地址修改。

> 生产部署时，需要由网关/反向代理做等价转发；或者将 `VUE_APP_API_BASE_URL` 置空并同步调整代理规则，否则会出现双 `/api` 前缀。详见 [前端开发指南 §1.3](./server/ec-frontend-guide.md#13-请求前缀与代理)。

## 5. 运行时架构

### 5.1 启动链路

`src/main.js` 依次完成：

1. 引入 `core-js` / `regenerator-runtime` polyfill；
2. 创建 Vue 实例，挂载 `router`、`store`、`i18n`；
3. `created: bootstrap` 从本地存储恢复布局设置、token、refreshToken、语言；
4. `Vue.use(VueAxios)`，把 axios 实例挂到 `Vue.$http` / `this.$http`；
5. 注册 `pro-layout`、`page-header-wrapper` 等全局组件；
6. 引入 `./permission` 注册路由守卫、`./utils/filter` 注册全局过滤器、`./global.less` 全局样式。

`mock` 入口在 `main.js` 中已注释，开发和生产都直接请求真实后端。

### 5.2 路由体系

- 路由分两部分，定义在 [router.config.js](../src/config/router.config.js)：
  - `constantRouterMap`：免登录路由（`/user/login`、`/404`）；
  - `asyncRouterMap`：业务路由（`/home`、`/available-host`、`/pending-host`、`/ota-management`、`/alert-config`、`/account-management`）。
- 路由实例使用 `history` 模式，`base = process.env.BASE_URL`（见 [router/index.js](../src/router/index.js)）。
- Vuex 使用 **静态路由模式**（`store/index.js` 引入 `static-router`）；`async-router.js` 与 `router/generator-routers.js` 是模板保留的“后端下发菜单”实验方案，当前未启用。
- 登录守卫在 [permission.js](../src/permission.js) 中：
  1. 无 token → 跳登录页，并携带 `redirect`；
  2. 有 token 但 `roles` / `addRouters` 为空（首次登录、刷新、换账号）→ 从 `ROLE_CONFIG` 取当前角色配置，写入 `roles/actions/info`，再 `GenerateRoutes` 过滤路由表；
  3. `resetRouter()` 重置 matcher，避免退出/过期后重复添加路由；
  4. 逐条 `router.addRoute` 后放行，并处理 `toPath/redirect`。
- `meta.keepAlive` 控制页面缓存；`meta.hidden` + 路由级 `hidden` 控制详情页不进菜单；`hideChildrenInMenu` 让带子路由的菜单按单项渲染。

### 5.3 权限模型

权限唯一入口是 `src/permission.js` 的 `ROLE_CONFIG`：

```js
Admin:    { pages: ['home', 'table', 'account-management', 'alert-config'], actions: ['*'] }
Lab Tech: { pages: ['home', 'table'], actions: ['host:vnc', 'host:disable', 'host:offline', 'host:approve', 'host:email'] }
Viewer:   { pages: ['home', 'table'], actions: [] }
```

- **页面权限**：路由 `meta.permission` 与角色的 `pages` 求交集；未授权路由不注册，直接输入 URL 会落到 404。OTA 页面复用 `table` 权限。
- **按钮权限**：`v-action:模块:操作` 指令（定义见 [core/directives/action.js](../src/core/directives/action.js)）在元素插入时判断，无权限直接从 DOM 移除；JS 中可用 `hasAction()`。
- **角色名归一化**：忽略大小写、空格、`-`、`_`，兼容后端返回 `admin` / `LabTech` / `lab_tech` 等写法。
- **数据级显隐**：`roleMixin`（[utils/roles.js](../src/utils/roles.js)）提供 `isAdmin/isLabTech/isViewer`，用于密码列/密码字段等展示控制。
- 后端 403 才是最终强制层，前端显隐只负责体验。完整矩阵见 [角色权限矩阵](./server/ec-role-permission-matrix.md)。

> 注意：未匹配到角色时 `getRoleConfig` 会兜底为 `Admin`。新增后端角色时必须同步补充 `ROLE_CONFIG`，否则会按管理员放行。

### 5.4 状态管理

Vuex modules 见 `src/store/modules/`：

| module | 关键状态 | 说明 |
|---|---|---|
| `app` | layout、theme、color、multiTab、lang 等 | 布局与主题设置，持久化到 localStorage |
| `user` | `token`、`refreshToken`、`name`、`roles`、`actions`、`info` | 登录态、角色、按钮权限 |
| `permission` | `routers`、`addRouters` | 常量路由 + 按角色过滤后的动态路由 |

本地存储键定义在 [mutation-types.js](../src/store/mutation-types.js)：`Access-Token`、`Refresh-Token`、`Current-User`、`Remember-Me-Username/Password` 等。

登录动作 `user/Login` 会：

1. 调用 `POST /api/v1/auth/admin/login`；
2. 清空旧的动态路由 `SET_ROUTERS []`；
3. 保存 access/refresh token 与 `Current-User`（`name/role/avatar`）；
4. 写入 `name`、`roles`。

退出动作 `user/Logout` 只做前端清理（token、角色、按钮权限、动态路由、`Current-User`），**没有调用后端登出接口**。

### 5.5 请求、认证与错误处理

请求封装在 [utils/request.js](../src/utils/request.js)：

- `baseURL = process.env.VUE_APP_API_BASE_URL`，默认超时 6s（OTA 上传单独放宽到 120s）。
- 请求拦截器：
  - 固定写入 `Accept-Language: en-US`；
  - 有 token 时写入 `Authorization: Bearer <token>`。
- 响应拦截器：直接返回 `response.data`（HTTP 响应体），页面拿到的不是 axios 原始响应。
- 401 处理：
  - 仅当 `error_code === 'UNAUTHORIZED'` 且未重试过时，使用 refreshToken 静默换取新 token；
  - 刷新期间其他请求进入队列，刷新成功后统一重放；
  - 刷新失败或非 `UNAUTHORIZED` 的 401 → `signOut()`：提示、清 token、跳登录页并携带当前路径。
- 业务错误由页面自行提示，约定优先展示后端 `error.response.data.message`。

> 响应结构注意：契约文档描述统一信封 `{ code, message, data }`，但当前页面存在两种消费方式——部分页面直接读返回体，部分页面读 `res.data`。接入新接口前请以实际响应为准，详见 [前端开发指南 §2.4](./server/ec-frontend-guide.md#24-页面接入现状返回结构差异)。

### 5.6 国际化

- 默认语言 `en-US`，`src/locales/index.js` 当前只注册了 `en-US`；`zh-CN` 语言包文件存在但未注册。
- 菜单、面包屑、登录页使用 `$t(...)`；业务页面（HOST/OTA/账号等）文案以英文硬编码为主。
- 如需启用中文：在 `locales/index.js` 的 `messages` 中注册 `zh-CN`，并确保 `loadLanguageAsync` 能动态加载对应语言包。

## 6. 页面开发约定

### 6.1 列表页（STable）

`src/components/Table`（注册为 `s-table`）是带分页/多选/加载态的表格封装。约定：

- `data` 必须是返回 Promise 的函数（接口函数本身即可）；
- `dataBefore(params)`：把通用分页参数 `pageNo/pageSize` 转成契约的 `page/page_size`，剔除空字符串/`undefined`/`null`，数字枚举（如 `host_state`）转 `Number`；
- `dataAfter(res)`：把接口响应映射为 `{ pageNo, totalCount, data }`；
- `rowKey` 必填；操作列用 `scopedSlots`；
- 刷新用 `this.$refs.table.refresh(true)`（重置到第一页）；
- 清空选择用 `this.$refs.table.clearSelected()`；
- `loadData` 有幂等保护：上一次请求未返回前，重复的 Search/翻页会被忽略。

### 6.2 布局与滚动（global.less）

[global.less](../src/global.less) 把 pro-layout 的内容区固定为视口高度：

```text
.ant-pro-page-header-wrap        height: 100%; display: flex; overflow: hidden
  .ant-pro-page-header-wrap-children-content  height: calc(100% - 24px)
    .ant-card                    height: 100%
      .ant-card-body             height: 100%; display: flex; flex-direction: column
        .table-wrapper           flex: 1; overflow-y: auto   ← 列表页滚动容器
```

因此：

- **列表页** 依赖 `s-table` 渲染出的 `.table-wrapper` 自动滚动，不要移除该容器；
- **纯表单页/详情页** 没有 `.table-wrapper`，内容超出视口会被裁剪。通用修复方式是在页面根类的 scoped 样式中让页面自身滚动：

```less
.alert-config {
  height: calc(100vh - 64px) !important;
  display: block !important;
  overflow-y: auto !important;
}
```

Home、OTA、Alert Config 均使用这种覆盖方式；新增纯表单页时请一并处理。

### 6.3 表单

- 使用 ant-design-vue 1.x 的 `a-form` + `v-decorator`，在 `beforeCreate` 中 `this.$form.createForm(this)`。
- GET 回填表单时，用 `a-spin` 包住表单，**不要用 `a-card :loading`**：骨架屏会卸载表单，导致 `v-decorator` 字段尚未注册就 `setFieldsValue`，出现 "You cannot set a form field before rendering..."。Alert Config 页面注释已记录该坑。
- 长约束/引导文案放在 `a-form-item` 的 `extra`，不要塞进 `placeholder`。

### 6.4 交互与错误提示

- 二次确认统一用 `this.$confirm`，`onOk` 返回 Promise：请求成功才关弹窗，失败保持弹窗可重试，并自动进入 OK 按钮 loading。
- 错误文案优先取服务端 `message`，例如：

```js
const getErrMsg = (e, fallback) =>
  (e && e.response && e.response.data && e.response.data.message) || fallback
```

### 6.5 详情页

- 详情页路由参数不统一：Available HOST 详情用 `?host_id=`，Pending HOST 详情用 `?id=`，跳转时按对应页面约定传参。
- 同一路由组件复用时（仅 query 变化），在 `watch` 中监听对应 query 字段并重新拉取详情。
- 面包屑使用 `breadcrumbItemRender` 自定义：末级显示纯文本，非末级用 `router-link`（history 模式下不能用默认 `#/x` 链接）。

## 7. 构建与部署

- `pnpm build` 执行 `vue-cli-service build --no-module`，产物在 `dist/`，`productionSourceMap: false`。
- `publicPath` 取 `process.env.PUBLIC_PATH`，生产 `.env` 为 `/ec-admin/`。
- 构建时注入全局常量 `APP_VERSION`、`GIT_HASH`、`BUILD_DATE`（`DefinePlugin`）。
- SVG：`?inline` 走 `vue-svg-loader` 作为组件，其余走普通 file-loader。
- 预览模式：`VUE_APP_PREVIEW=true` 时追加主题色替换插件；BasicLayout 在开发/预览环境显示 SettingDrawer。
- 部署示例：
  - [Dockerfile](../Dockerfile)：`nginx` 镜像 + `dist/` + [deploy/nginx.conf](../deploy/nginx.conf)（SPA fallback）；
  - [deploy/caddy.conf](../deploy/caddy.conf)：Caddy 版本；
  - [wrangler.jsonc](../wrangler.jsonc)：模板自带的 Cloudflare Pages 预览配置，业务部署一般不用。
- `vue.config.js` 中 CDN externals 代码已保留但未启用。

## 8. 代码规范与提交

- ESLint：`plugin:vue/strongly-recommended` + `@vue/standard`；生产环境禁止 `debugger`，允许 `console`。
- Stylelint：`stylelint-config-standard` + `recess-order` + `css-modules`。
- 提交前：`lint-staged` 对 `*.js` / `*.vue` / `*.less` 执行 lint 修复。
- 提交信息：`commitlint` 校验，允许 `feat/fix/docs/style/refactor/test/chore/revert`；`commitizen` 已配置。
- `husky install` 由 `prepare` 脚本执行。

## 9. 已知差异与技术债

以下问题来自当前代码与契约文档的对照，修改相关功能前请先确认：

1. **响应结构不统一**：Home、Alert Config、Account、OTA result、Pending 硬件历史直接消费返回体；Host/Pending 列表与主详情、OTA 版本列表读取 `res.data`。契约写的是统一信封，实际联调需逐接口核对。
2. **启用主机端点**：`api/host.js` 的 `enableHost` 仍请求 `PUT /api/v1/host/admin/host/enable`，而契约 §3.2 已明确停用恢复走 `POST /admin/appr-host/approve { host_ids:[id] }`，原 `/enable` 端点已删除。该入口目前基本不可达（Available 列表不含 state=7），但仍属遗留。
3. **审批角色**：契约 §4.2 写审批通过仅 `admin`；前端 `ROLE_CONFIG` 给 `Lab Tech` 也配置了 `host:approve`，按钮会显示。需要确认后端灰度期是否放行，或收紧前端配置。
4. **401 清理不完整**：`signOut()` 只清 token，未清 `roles/actions/addRouters`；同会话切换账号时依赖登录流程清空路由表，刷新页面后由守卫重建。若要彻底避免越权，建议 `signOut` 复用 `Logout` 的完整清理。
5. **登录参数**：登录页沿用模板逻辑，输入邮箱格式时提交 `email` 字段，非邮箱才提交 `username`；后端契约只接受 `username`，建议统一为 `username`。
6. **模板遗留**：`src/mock/`、`src/api/manage.js`、`src/api/login.js` 的旧接口、`views/result`、`views/exception/403|500`、`sample/` 均未参与业务路由；根目录 `README.md` / `README.zh-CN.md` 仍是官方模板说明。
7. **列表字段差异**：账号列表代码使用 `created_time/last_login_time`，契约 §6 写的是 `create_time`；OTA 版本列表代码列取 `conf_ver/artifactory_path`，接口注释写 `version/file_name`。联调时以实际响应为准并回写文档。

## 10. 相关文档

- [功能模块说明](./modules.md)
- [角色权限矩阵](./server/ec-role-permission-matrix.md)
- [前端开发指南](./server/ec-frontend-guide.md)
- [EC API 接口详细契约](./server/ec-api-contract-detail.md)
- [首屏加载动画](./add-page-loading-animate.md)
- [Webpack 包分析](./webpack-bundle-analyzer.md)
