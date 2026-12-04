# EC 管理后台角色 × 页面 × 按钮权限矩阵

> 本文是前端显隐规则的源码说明，与 [EC API 接口详细契约](./ec-api-contract-detail.md) 配套使用。
>
> 代码入口：
> - 角色与页面/按钮配置：[`src/permission.js`](../../src/permission.js) → `ROLE_CONFIG`
> - 路由页面权限：[`src/config/router.config.js`](../../src/config/router.config.js) → `meta.permission`
> - 按钮指令：[`src/core/directives/action.js`](../../src/core/directives/action.js)
> - 数据级角色判断：[`src/utils/roles.js`](../../src/utils/roles.js)
>
> 更新依据：当前仓库代码（`3.0.4`）。若与契约冲突，在下方“已知差异”中单独标注。

## 1. 角色定义

| 展示名 | 后端取值（登录响应 `role`） | 归一化后 | 说明 |
|---|---|---|---|
| Admin | `admin` | `Admin` | 全部页面 + 全部按钮 |
| Lab Tech | `labtech` | `Lab Tech` | 主机日常操作，无账号管理、无告警配置 |
| Viewer | `viewer` | `Viewer` | 只读，无任何按钮权限 |

角色名归一化规则：忽略大小写、空格、`-`、`_`，因此 `admin` / `Admin`、`lab_tech` / `LabTech` / `Lab Tech` 都能匹配。

> 未匹配到任何角色时，`getRoleConfig` 会兜底为 `Admin`。新增后端角色时必须同步补充 `ROLE_CONFIG`，否则会被当作管理员。

## 2. 页面权限矩阵

页面权限由 `ROLE_CONFIG[role].pages` 与路由 `meta.permission` 求交集决定；未授权路由不会注册，直接输入 URL 会落到 404。

| 页面 | 路由 | `meta.permission` | Admin | Lab Tech | Viewer |
|---|---|---|---|---|---|
| Dashboard | `/home` | `home` | ✓ | ✓ | ✓ |
| Available HOST 列表 | `/available-host/list` | `table` | ✓ | ✓ | ✓ |
| Available HOST 详情 | `/available-host/detail` | `table` | ✓ | ✓ | ✓ |
| Pending HOST 列表 | `/pending-host/list` | `table` | ✓ | ✓ | ✓ |
| Pending HOST 详情 | `/pending-host/detail` | `table` | ✓ | ✓ | ✓ |
| OTA Management | `/ota-management` | `table` | ✓ | ✓ | ✓ |
| Alert Config | `/alert-config` | `alert-config` | ✓ | — | — |
| Account Management | `/account-management/list` | `account-management` | ✓ | — | — |
| 登录页 | `/user/login` | 公开 | ✓ | ✓ | ✓ |

### 2.1 页面可见性 ≠ 接口可读性

以下接口后端允许所有角色读取，但前端菜单只对 Admin 开放：

| 接口 | 后端读权限 | 前端页面 |
|---|---|---|
| `GET /host/admin/host/alert-config` | Admin / Lab Tech / Viewer | Alert Config 菜单仅 Admin |
| `GET /host/admin/host/stats` | 三角色 | Dashboard 三角色可见 |
| `GET /host/admin/host/alerts` | 三角色 | Dashboard 三角色可见 |

如果后续要让 Lab Tech/Viewer 查看告警配置，只需把 `alert-config` 加入对应角色的 `pages`，无需改接口。

## 3. 按钮权限矩阵

按钮权限由 `v-action:模块:操作` 声明，无权限时元素在插入阶段被移除。

### 3.1 Available HOST 列表

| 操作 | `v-action` | Admin | Lab Tech | Viewer | 后端接口 |
|---|---|---|---|---|---|
| View | 无（始终显示） | ✓ | ✓ | ✓ | `GET /host/admin/host/detail` |
| Disable | `host:disable` | ✓ | ✓ | — | `PUT /host/admin/host/disable` |
| Go Offline | `host:offline` | ✓ | ✓ | — | `POST /host/admin/host/force-offline` |

### 3.2 Available HOST 详情

| 操作 | `v-action` | Admin | Lab Tech | Viewer | 后端接口 |
|---|---|---|---|---|---|
| realvnc | `host:vnc` | ✓ | ✓ | — | `GET /host/admin/host/{id}/vnc-credentials` |
| Disable / Enable host | `host:disable` | ✓ | ✓ | — | `PUT /host/admin/host/disable`（启用分支见 §6） |
| Go offline | `host:offline` | ✓ | ✓ | — | `POST /host/admin/host/force-offline` |
| Update Password | `host:password` | ✓ | — | — | `PUT /host/admin/host/password` |
| 查看 Hardware / Logs | 无 | ✓ | ✓ | ✓ | `GET /host/detail`、`GET /host/exec-logs` |

### 3.3 Pending HOST 列表

| 操作 | `v-action` | Admin | Lab Tech | Viewer | 后端接口 |
|---|---|---|---|---|---|
| Batch Approve Version Upgrade | `host:approve` | ✓ | ✓ | — | `POST /host/admin/appr-host/approve` |
| Maintain Notification Email | `host:email` | ✓ | ✓ | — | `GET/POST /host/admin/appr-host/maintain-email` |
| Approve Enable | `host:approve` | ✓ | ✓ | — | `POST /host/admin/appr-host/approve` |
| View | 无 | ✓ | ✓ | ✓ | `GET /host/admin/appr-host/detail` |
| Delete | `host:delete` | ✓ | — | — | `DELETE /host/admin/host/{id}` |

### 3.4 Pending HOST 详情

| 操作 | `v-action` | Admin | Lab Tech | Viewer | 后端接口 |
|---|---|---|---|---|---|
| Approve Enable | `host:approve` | ✓ | ✓ | — | `POST /host/admin/appr-host/approve` |
| 查看硬件历史 / 审核详情 | 无 | ✓ | ✓ | ✓ | `GET /host/{id}/hw-records`、`GET /appr-host/hw/{hw_rec_id}` |

### 3.5 OTA Management

| 操作 | `v-action` | Admin | Lab Tech | Viewer | 后端接口 |
|---|---|---|---|---|---|
| New Version | `ota:new` | ✓ | — | — | `POST /host/admin/ota/upload` |
| Publish | `ota:push` | ✓ | — | — | `POST /host/admin/ota/deploy` |
| Retry | `ota:retry` | ✓ | — | — | `POST /host/admin/ota/deploy`（带 `host_ids`） |
| 查看版本/推送结果 | 无 | ✓ | ✓ | ✓ | `GET /ota/releases`、`GET /ota/deploy/result` |

### 3.6 Alert Config

| 操作 | `v-action` | Admin | Lab Tech | Viewer | 后端接口 |
|---|---|---|---|---|---|
| Save | 无（页面仅 Admin） | ✓ | — | — | `PUT /host/admin/host/alert-config` |
| Reset | 无（页面仅 Admin） | ✓ | — | — | 无（本地回显） |

> 页面本身未加 `v-action`，可见性由路由权限 `alert-config` 保证；后端 PUT 仍会强制 admin。

### 3.7 Account Management

| 操作 | `v-action` | Admin | Lab Tech | Viewer | 后端接口 |
|---|---|---|---|---|---|
| Add Account | `account:add` | ✓ | — | — | `POST /auth/admin/users` |
| View / Edit | 无（页面仅 Admin） | ✓ | — | — | `PUT /auth/admin/users/{id}` |
| Delete | `account:delete` | ✓ | — | — | `DELETE /auth/admin/users/{id}` |

> 页面权限 `account-management` 仅 Admin，所以 Lab Tech/Viewer 实际看不到该页面；按钮标识仍保留，便于后续放开页面。

## 4. 数据级权限

除按钮显隐外，部分字段按角色差异化下发/展示：

| 数据 | Admin | Lab Tech | Viewer | 实现位置 |
|---|---|---|---|---|
| HOST 密码（Available 详情） | 后端下发明文 | 后端下发掩码 | 后端不下发（null） | 后端 §3.3 + `HostDetail.passwordDisplay` |
| HOST 密码（Pending 详情） | 明文 | 掩码 | 掩码 | 后端 §4.3 + `PendingHostDetail.passwordDisplay` |
| 账号列表 Password 列 | 显示掩码 | 显示掩码 | 不渲染该列 | `AccountList.columns` + 后端不下发 |
| 账号编辑密码字段 | 可编辑 | 固定掩码 | 不显示 | `AccountList.showPasswordFields` |

> 数据级判断使用 `roleMixin` 的 `isAdmin/isLabTech/isViewer`；页面不要自己解析 token 或硬编码角色字符串。

## 5. 实现方式与扩展步骤

### 5.1 配置文件

```js
// src/permission.js
export const ROLE_CONFIG = {
  Admin:    { pages: ['home', 'table', 'account-management', 'alert-config'], actions: ['*'] },
  'Lab Tech': { pages: ['home', 'table'], actions: ['host:vnc', 'host:disable', 'host:offline', 'host:approve', 'host:email'] },
  Viewer:   { pages: ['home', 'table'], actions: [] }
}
```

### 5.2 新增页面

1. 在 `router.config.js` 给路由加 `meta.permission: ['xxx']`；
2. 在 `ROLE_CONFIG[role].pages` 中加入 `xxx`；
3. 如需详情页，按现有模式加 `hidden: true` 的子路由；
4. 验证：切换角色登录，确认菜单与直接输入 URL 的行为一致。

### 5.3 新增按钮

1. 在模板上加 `v-action:模块:操作`（或 `v-action="'模块:操作'"`）；
2. 在 `ROLE_CONFIG[role].actions` 中给对应角色加入该标识；
3. JS 中需要判断时使用 `hasAction('模块:操作')` 或 `roleMixin.hasAction`；
4. 同步确认后端接口的角色强制，避免“前端显示但后端 403”。

### 5.4 后端灰度期

契约 §0.3 写明 `REQUIRE_ROLES_ENFORCE=false`（当前）时，后端角色不匹配只记录 WARNING、不拦截。因此：

- **前端显隐是当前唯一的实际访问控制**，必须按本矩阵实现；
- 后端强制开启后，前端显隐仍作为体验层保留；
- 新增角色/按钮时不能只改后端，必须同步修改 `ROLE_CONFIG`。

## 6. 已知差异与待确认

| 项 | 前端现状 | 契约/后端 | 建议 |
|---|---|---|---|
| 审批通过 `host:approve` | Admin + Lab Tech 可见 | §4.2 标注 `POST /appr-host/approve` 为 admin | 确认灰度期是否允许 Lab Tech；若不允许，从 `Lab Tech.actions` 移除 `host:approve` |
| 维护通知邮箱 `host:email` | Admin + Lab Tech 可见 | §4.2 保存邮箱为 admin | 同上；或后端放开 labtech 并更新契约 |
| 启用主机 | 详情页复用 `host:disable`，Lab Tech 也会看到按钮 | §3.2 原 `/enable` 已删除，启用走 approve；且 Enable 仅 admin | 启用分支单独加 admin 判断，并将 `enableHost` 改走 `POST /appr-host/approve { host_ids:[id] }` |
| 启用按钮文案 | 详情页按钮文案固定为 `Disable host`，`appr_state=0` 时实际执行启用 | — | 按 `appr_state` 切换 `Disable host` / `Enable host` 文案 |
| Alert Config 页面 | 仅 Admin 菜单可见 | GET 三角色可读 | 若产品要求三角色可查看，放开页面权限即可 |
| OTA 页面 | 三角色可见（`table`） | releases 三角色可读，写操作 admin | 与现状一致，无需调整 |
| 角色兜底 | 未匹配角色 → Admin | — | 新增角色必须先改 `ROLE_CONFIG`，否则会误放行 |
