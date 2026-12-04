# EC 管理后台前端开发指南

> 本文面向参与 EC 管理后台（本仓库）前端开发与联调的同学，约定路由、权限、请求、列表、布局与部署方式。
>
> 相关文档：
> - [EC API 接口详细契约](./ec-api-contract-detail.md)（字段级细节；**冲突时以契约为准**）
> - [角色 × 页面 × 按钮权限矩阵](./ec-role-permission-matrix.md)
> - [项目架构与开发指南](../architecture.md)
> - [功能模块说明](../modules.md)

## 1. 基础约定

### 1.1 技术栈与目录

Vue 2 + Vue Router 3 + Vuex 3 + ant-design-vue 1.x + `@ant-design-vue/pro-layout`，构建为 `@vue/cli-service` 5 + webpack 5。目录说明见 [架构文档 §3](../architecture.md#3-目录结构)。

业务接口统一放在 `src/api/`，按业务域拆分：

| 文件 | 业务域 |
|---|---|
| `api/index.js` | 登录、刷新 token、主机列表/详情（部分旧封装） |
| `api/host.js` | Available HOST 列表/详情/停用/下线/密码/VNC/日志 |
| `api/appr-host.js` | Pending HOST 列表/详情/审批/维护邮箱/硬件版本 |
| `api/ota.js` | OTA 版本列表/上传/发布/推送结果 |
| `api/alert-config.js` | 告警阈值配置 |
| `api/account.js` | 账号管理 |

### 1.2 环境与启动

```bash
pnpm install
pnpm serve    # http://localhost:3000
pnpm build
```

Node.js 建议 18 LTS。pnpm 严格依赖，源码直接 import 的包必须在 `package.json` 显式声明。

### 1.3 请求前缀与代理

当前请求路径的拼接链路：

```text
axios baseURL (/api)  +  api url (/api/v1/...)  =  /api/api/v1/...
开发代理 pathRewrite '^/api' → ''                =  /api/v1/...（转发给后端）
```

- `VUE_APP_API_BASE_URL=/api`（`.env` / `.env.development` / `.env.preview`）；
- `src/api/*.js` 的 `url` 以 `/api/v1` 开头；
- 开发代理在 [vue.config.js](../../vue.config.js) 的 `devServer.proxy`，目标地址需按联调环境修改。

**部署注意**：生产构建同样会请求 `/api/api/v1/...`。网关/反向代理必须做等价的一层 `/api` 去除；或者把 `VUE_APP_API_BASE_URL` 置空并同步调整代理，避免双前缀 404。

### 1.4 枚举字典（契约引用落点）

> 接口契约中“见前端指南 §1.4”的枚举统一在此维护。新增枚举时请同步更新本节与 `src/store/dict.js`。

#### host_state（主机状态）

| 值 | 文案 | 含义 | 出现范围 |
|---|---|---|---|
| 0 | Free | 空闲 | Available |
| 1 | Locked | 锁定 | Available |
| 2 | Occupied | 已占用 | Available |
| 3 | Running | 执行中 | Available |
| 4 | Offline | 离线 | Available |
| 5 | Pending Activation | 待激活 | Pending |
| 6 | Hardware Modification | 硬件变更 | Pending |
| 7 | Manually Disabled | 手动停用 | Pending |
| 8 | Updating | 升级中 | Pending / 前端字典 |

- Available 列表筛选/返回：`0..4`；
- Pending 列表筛选/返回：`5..8`；
- 前端颜色/文案映射见 [`src/store/dict.js`](../../src/store/dict.js)。

#### appr_state（审批/启用状态）

| 值 | 含义 |
|---|---|
| 0 | 已停用 |
| 1 | 已启用 |

#### diff_state（变更类型）

| 值 | 含义 |
|---|---|
| 1 | 版本变更 |
| 2 | 内容变更 |
| 3 | 异常（硬件历史记录过滤用） |

批量审批只允许 `diff_state=1` 的行；单行审批把行内 `diff_state` 作为 `diff_type` 传给后端。

#### sync_state（硬件记录同步状态）

| 值 | 含义 | 前端展示 |
|---|---|---|
| 0 | 空 | `--` |
| 1 | 待同步 / 待审核 | Pending Review |
| 2 | 生效 / 已通过 | Approved |
| 3 | 失败 | Failed |
| 4 | 审批通过 | Approved |

#### 告警类型与待审批类型

| 字段 | 取值 | 说明 |
|---|---|---|
| `alerts.type` | `all` / `occupied` / `offline` / `hw_stale` / `pending` | `all` 合并前三类，不含 pending |
| `alerts.kind` | `Activation` / `Hardware Change` / `Forced Offline` / `Unknown` | 仅 `type=pending` 生效 |
| 前端展示 | `hw_stale` 统一映射为 `hardware` | 图标/文案见 `Home.vue` |

#### OTA

| 字段 | 取值 | 说明 |
|---|---|---|
| `app_key` | `agent` / `ek` / `dmr_config` | 页签 key |
| `app_state` | 0/1 待升级、2 已升级、3 失败 | 推送结果 |
| `state` | 如 `Push Failed` | 失败明细行状态 |

#### 账号角色

| 后端值 | 前端展示 |
|---|---|
| `admin` | Admin |
| `labtech` | Lab Tech |
| `viewer` | Viewer |

### 1.5 时间与分页

- **时间**：HTTP 响应中的时间字段统一 `YYYY-MM-DD HH:mm:ss`（契约 §0.2）；前端用 moment 格式化，空值展示 `-`。WS/Agent 协议时间戳仍为 ISO 8601，不沿用此格式。
- **分页出参**：统一 `{ list, page, page_size, total }`；主机列表也有 `{ hosts, page, total }` 形态，以实际接口为准。
- **分页入参**：`page`（默认 1）、`page_size`（默认 10/20，最大 100）。
- **前端表格**：`s-table` 内部使用 `pageNo/pageSize`，通过 `dataBefore/dataAfter` 转换，见 §4。

## 2. 请求与认证

### 2.1 请求头

| Header | 说明 |
|---|---|
| `Authorization` | `Bearer <access_token>`，由请求拦截器自动写入 |
| `Accept-Language` | 当前代码固定 `en-US`；后端按此返回错误文案 |
| `X-User-Info` | **禁止前端传递**，网关会剥离；仅网关→服务注入 |
| `X-Plugin-User` | 仅浏览器插件使用，管理后台不涉及 |

### 2.2 Token 与 401 刷新

- 登录返回 access token（24h）与 refresh token（7d）；
- 请求遇到 401 时：
  1. 仅当 `error_code === 'UNAUTHORIZED'` 且该请求未重试过，进入刷新流程；
  2. 使用本地 `Refresh-Token` 调 `POST /api/v1/auth/refresh`，响应取 `access_token/refresh_token`；
  3. 刷新期间其他 401 请求进入队列，成功后带新 token 重放；
  4. 刷新失败或非 `UNAUTHORIZED` 的 401 → `signOut()`，清 token、跳登录页并携带当前路径。
- 刷新接口本身也失败时，排队请求统一 reject，避免悬挂。

> 当前 `signOut()` 只清理 token，不清 `roles/actions/addRouters`；换账号时依赖登录流程清空路由表。详见 [架构文档 §9](../architecture.md#9-已知差异与技术债)。

### 2.3 响应解包与错误

- 响应拦截器返回 `response.data`，即 HTTP 响应体；
- 契约信封为 `{ code, message, data }`，`code` 是业务码（如 53009），不是 HTTP 状态码；
- 页面一般不判断 `code`，而是依赖 HTTP 状态码 + 后端 `message`；
- 错误提示统一优先取 `e.response.data.message`，无则用兜底文案。

### 2.4 页面接入现状（返回结构差异）

当前代码里存在两种消费方式，接入新接口时务必先确认实际响应：

| 页面/功能 | 代码消费方式 | 说明 |
|---|---|---|
| 登录 | `response.data` | 取信封的 `data`（token/role 等） |
| Dashboard stats/alerts | 直接消费返回体 | `data.total`、`data.list` |
| Available 列表 | `res.data.page/total/hosts` | 信封内分页 |
| Available 详情 / 执行日志 | `res.data` | `host_details || payload`、`logs || list` |
| Pending 列表 | `res.data.page/total/hosts` | 信封内分页 |
| Pending 详情 | `res.data` | 信息表 |
| 硬件变更历史 | 直接消费返回体 | `list/page/total` |
| OTA 版本列表 | `res.data` | 数组或 `data.releases` |
| OTA 推送结果 | 直接消费返回体 | `{ version, stats, hosts }` |
| Alert Config | 直接消费返回体 | 全量 9 字段 |
| Account 列表 | 直接消费返回体 | `page/total/list` |

**建议**：新接接口时先 `console.log` 完整响应，确认是“信封”还是“已解包”，再写 `dataAfter`；不要默认所有接口结构一致。

## 3. 路由与权限

- 页面权限：`ROLE_CONFIG[role].pages` ↔ 路由 `meta.permission`；
- 按钮权限：`v-action:模块:操作` ↔ `ROLE_CONFIG[role].actions`；
- 数据级权限：`roleMixin` 的 `isAdmin/isLabTech/isViewer`；
- 新增页面/角色/按钮的步骤见 [权限矩阵 §5](./ec-role-permission-matrix.md#5-实现方式与扩展步骤)。

示例：

```html
<!-- 无权限时元素直接移除 -->
<a-button v-action:account:add @click="handleAdd">Add Account</a-button>
<a v-action:host:delete @click="handleDelete(record)">Delete</a>
```

```js
import { roleMixin } from '@/utils/roles'
export default {
  mixins: [roleMixin],
  computed: {
    passwordDisplay () {
      return this.isAdmin ? this.hostInfo.password : '******'
    }
  }
}
```

## 4. 列表页规范

列表页统一使用 `s-table`（`src/components/Table`）：

```html
<s-table
  ref="table"
  rowKey="host_id"
  :columns="columns"
  :data="fetchList"
  :dataBefore="listReq"
  :dataAfter="listRes"
  :params="queryParam"
  showPagination="auto"
/>
```

```js
// 请求前：通用分页 → 契约分页；剔除空值；数字枚举转换
listReq (params) {
  params.page = params.pageNo
  params.page_size = params.pageSize
  delete params.pageNo
  delete params.pageSize
  Object.keys(params).forEach(key => {
    if (params[key] === '' || params[key] === undefined || params[key] === null) {
      delete params[key]
    }
  })
  if (params.host_state !== undefined) params.host_state = Number(params.host_state)
},

// 响应后：接口结构 → s-table 结构
listRes (res) {
  return {
    pageNo: res.data.page,
    totalCount: res.data.total,
    data: res.data.hosts
  }
}
```

约定：

- `data` 必须是返回 Promise 的函数；
- `rowKey` 必填；
- 刷新：`this.$refs.table.refresh(true)`；清空选择：`this.$refs.table.clearSelected()`；
- `params` 变化后需手动 `refresh`；
- `loadData` 自带幂等保护（请求未返回时忽略重复触发）与“空页自动回退上一页”；
- 操作列用 `scopedSlots`，用 `v-action` 控制按钮显隐。

## 5. 布局与滚动

`global.less` 把 pro-layout 内容区固定为视口高度，只有 `.table-wrapper` 内部滚动。因此：

- 列表页（`s-table`）默认可用，不要移除 `.table-wrapper`；
- 纯表单页/详情页需要在页面根类上覆盖，让页面自身滚动：

```less
.alert-config {
  height: calc(100vh - 64px) !important;
  display: block !important;
  overflow-y: auto !important;
}
```

- 表单 GET 回填时用 `a-spin` 包裹，不要用 `a-card :loading`（骨架屏会卸载表单，导致 `v-decorator` 字段未注册、`setFieldsValue` 报错）。

## 6. 表单与交互

- `a-form` + `v-decorator`，在 `beforeCreate` 中 `this.$form.createForm(this)`；
- 长约束文案放 `a-form-item` 的 `extra`，`placeholder` 只留简短提示；
- 二次确认使用 `$confirm`，`onOk` 返回 Promise，让 OK 按钮自动 loading、失败可重试：

```js
this.$confirm({
  title: 'Delete Account',
  content: `Are you sure to delete ${record.user_account}?`,
  onOk () {
    return deleteAccount(record.id).then(() => {
      that.$message.success('Deleted')
      that.$refs.table.refresh()
    }).catch(e => {
      that.$message.error(getErrMsg(e, 'Delete failed'))
      return Promise.reject(e)
    })
  }
})
```

- 错误文案优先取后端 `message`。

## 7. 国际化

- 当前只注册 `en-US`，业务文案以英文硬编码为主；
- 菜单、面包屑、登录页使用 `$t(...)`；
- 新增中文需在 `src/locales/index.js` 注册 `zh-CN`，并保证 `loadLanguageAsync` 可加载对应文件；
- 请求头 `Accept-Language` 目前固定 `en-US`，不会跟随界面语言变化。

## 8. 构建与部署

```bash
pnpm build          # 生产构建，dist/
pnpm build:preview  # VUE_APP_PREVIEW=true
```

- `publicPath = process.env.PUBLIC_PATH`，生产 `.env` 为 `/ec-admin/`；
- 构建注入 `APP_VERSION`、`GIT_HASH`、`BUILD_DATE`；
- `productionSourceMap: false`；
- Docker 部署使用 [Dockerfile](../../Dockerfile) + [deploy/nginx.conf](../../deploy/nginx.conf)（SPA fallback）；
- 再次强调：生产网关需处理 `/api/api/v1` 的双前缀，或调整 `VUE_APP_API_BASE_URL`。

## 9. 接入新接口检查清单

- [ ] 确认接口路径、方法、角色权限（对照契约与权限矩阵）；
- [ ] 确认响应是“信封”还是“已解包”，再写 `dataAfter`；
- [ ] 分页参数 `page/page_size`、响应 `{ list/page/page_size/total }` 是否对齐；
- [ ] 数字枚举是否从 URL/表单字符串转成了 `Number`；
- [ ] 空查询条件是否剔除；
- [ ] 错误提示是否优先展示后端 `message`；
- [ ] 页面是否需要 `keepAlive`、从 URL query 回显筛选；
- [ ] 按钮是否加 `v-action`，并同步 `ROLE_CONFIG`；
- [ ] 纯表单页/详情页是否处理了自身滚动；
- [ ] 表单回填是否使用 `a-spin` 而非 `a-card :loading`；
- [ ] 新增字段/枚举是否回写到本文 §1.4 与契约文档。
