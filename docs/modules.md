# 功能模块说明

> 本文按页面梳理当前已接入的业务模块，包括路由、权限、页面能力与接口对应关系。
>
> 接口字段级约定以 [EC API 接口详细契约](./server/ec-api-contract-detail.md) 为准；权限细节见 [角色权限矩阵](./server/ec-role-permission-matrix.md)；工程约定见 [架构与开发指南](./architecture.md)。

## 1. 菜单与路由总览

| 菜单 | 路由 | 页面组件 | 页面权限（`meta.permission`） | 缓存 |
|---|---|---|---|---|
| — | `/user/login` | `views/user/Login.vue` | 公开 | — |
| — | `/404` | `views/exception/404.vue` | 公开 | — |
| Dashboard | `/home` | `views/home/Home.vue` | `home` | `keepAlive` |
| Available HOST | `/available-host/list` | `views/host/AvailableHostList.vue` | `table` | `keepAlive` |
| Available HOST 详情 | `/available-host/detail?host_id=` | `views/host/HostDetail.vue` | `table` | —（隐藏路由） |
| Pending HOST | `/pending-host/list` | `views/host/PendingHostList.vue` | `table` | `keepAlive` |
| Pending HOST 详情 | `/pending-host/detail?id=` | `views/host/PendingHostDetail.vue` | `table` | —（隐藏路由） |
| OTA Management | `/ota-management` | `views/ota/OtaManagement.vue` | `table` | `keepAlive` |
| Alert Config | `/alert-config` | `views/alert-config/AlertConfig.vue` | `alert-config` | `keepAlive` |
| Account Management | `/account-management/list` | `views/account-management/AccountList.vue` | `account-management` | `keepAlive` |

角色与页面的可见关系：

| 页面 | Admin | Lab Tech | Viewer |
|---|---|---|---|
| Home | ✓ | ✓ | ✓ |
| Available HOST | ✓ | ✓ | ✓ |
| Pending HOST | ✓ | ✓ | ✓ |
| OTA Management | ✓ | ✓ | ✓ |
| Alert Config | ✓ | — | — |
| Account Management | ✓ | — | — |

> 页面权限控制的是“菜单入口与路由注册”；页面内按钮另由 `v-action` 控制，详见 §9 与权限矩阵。

## 2. 登录页 `/user/login`

**能力**

- 账号 + 密码登录，支持“记住密码”（用户名/密码明文保存在 localStorage）。
- 登录成功后优先跳回 `?toPath=` 指定页面，否则进入 `/`（重定向到 `/home`）。
- 登录失败展示后端 `message`（如账号密码错误、账号禁用、登录锁定）。

**接口**

| 功能 | 方法 | 路径 |
|---|---|---|
| 管理员登录 | POST | `/api/v1/auth/admin/login` |

登录响应写入：

| 存储 | 内容 |
|---|---|
| `Access-Token` | access token |
| `Refresh-Token` | refresh token（7 天） |
| `Current-User` | `{ name, role, avatar }`，刷新页面后据此还原角色与路由 |
| Vuex `user` | `token`、`refreshToken`、`name`、`roles` |

**注意事项**

- 登录页保留模板的“邮箱/用户名自动判断”：输入内容匹配邮箱正则时提交 `email` 字段，否则提交 `username`。后端契约只接受 `username`，建议后续统一。
- `Logout` 只做前端清理，不调用 `/api/v1/auth/logout`。
- 模板的二次验证（TwoStepCaptcha）组件仍在，但当前不会实际弹出。

## 3. Dashboard `/home`

**能力**

- HOST 指标区：两行四列，共 8 张指标卡：
  - Total Hosts、Idle Hosts、Occupied Hosts、Offline Hosts
  - Pending Hosts、Occupied Timeout Alerts、Offline Timeout Alerts、Hardware Update Timeout Alerts
- 点击指标卡跳转对应列表页并携带筛选条件：
  - Host 类指标 → `/available-host/list?host_state=...`
  - Pending → `/pending-host/list?host_state=`
- Alerts 卡片：
  - 筛选：All / Occupied Timeout / Offline Timeout / Hardware Update Timeout；
  - 服务端分页，页大小 10，触底加载下一页；
  - 按告警类型拼句：占用、离线、硬件未同步；
  - 点击主机名进入 Available HOST 详情。
- Pending Approvals 卡片：
  - 筛选：All / Hardware Change / Forced Offline / Activation；
  - 服务端分页，页大小 20，触底加载下一页；
  - 点击主机名进入 Pending HOST 详情。

**接口**

| 功能 | 方法 | 路径 | 关键参数 |
|---|---|---|---|
| 看板统计 | GET | `/api/v1/host/admin/host/stats` | 无 |
| 告警列表 | GET | `/api/v1/host/admin/host/alerts` | `type=all/occupied/offline/hw_stale/pending`、`kind`（仅 pending）、`page`、`page_size` |

**字段与口径**

- `stats` 还会返回 `locked`（锁定中），当前页面未单独展示该卡。
- `type=all` 合并 `occupied + offline + hw_stale`，**不包含 pending**。
- `duration_hours` 由前端格式化为 `Xh YYm`；`since` 格式化为 `YYYY-MM-DD HH:mm:ss`。
- 告警类型 `hw_stale` 在前端统一映射为 `hardware`。

## 4. Available HOST

### 4.1 列表 `/available-host/list`

**搜索条件**

| 控件 | 参数 | 说明 |
|---|---|---|
| Hostname | `hostname` | 模糊 |
| IP | `ip` | 模糊 |
| Status | `host_state` | 精确，int `0..4`；空串表示 All |
| User | `use_by` | 占用者模糊 |
| MAC（展开后） | `mac` | 模糊 |
| MachineGuid（展开后） | `mg_id` | 模糊 |

> 接口还支持 `username`（主机账号）过滤，页面暂未提供输入框。

**列表列**

Host ID、Hostname、IP、Status、User、MAC、Machine Guid、Occupied Duration、Action。

- Status 使用 `stateDict` 映射颜色与文案（Free/Locked/Occupied/Running/Offline）。
- Occupied Duration 由 `occupied_since` 与当前时间计算，仅 state 1/2/3 有值。

**行操作**

| 操作 | 权限标识 | 说明 |
|---|---|---|
| View | 无（所有角色） | 跳转 `/available-host/detail?host_id=...` |
| Disable | `host:disable` | `PUT /api/v1/host/admin/host/disable`；state 1/3 时禁用该链接 |
| Go Offline | `host:offline` | `POST /api/v1/host/admin/host/force-offline`；state 4 时禁用；非 FREE 态会转为待审批申请 |

**接口**

| 功能 | 方法 | 路径 |
|---|---|---|
| 主机列表 | GET | `/api/v1/host/admin/host/list` |

**交互细节**

- 页面为 `keepAlive`；从 Dashboard 带 query 进入时，`created/activated` 会回显筛选并刷新。
- `host_state` 从 URL 读取时需从字符串转数字。

### 4.2 详情 `/available-host/detail?host_id=`

**页面结构**

1. Host Information：Hostname、IP、MAC、MachineGuid、Port、Password、Last Modified、Last Refresh。
2. Usage Information：User、TC ID、Occupied At、Duration、Last Connected。
3. Hardware Information 页签：
   - JSON 视图：可展开/收起的 JSON 树；
   - Compare 视图：按硬件信息第一层级分区（revision/mainboard/hsio/memory/security/soc 等）左右对比，绿=新增、红=删除、黄=修改；
   - 支持 Expand All / Collapse All。
4. Execution Logs 页签：服务端分页表格（Date/Time/Execute tc_id/User/Status/Notes）。

**页头操作**

| 操作 | 权限标识 | 说明 |
|---|---|---|
| realvnc | `host:vnc` | 打开弹窗，按 `host_id` 拉取凭证；支持复制地址/账号/密码，并通过 `com.realvnc.vncviewer.connect://` 协议拉起客户端 |
| Disable / Enable host | `host:disable` | 共用 `PUT /host/disable`；`appr_state=0` 时走启用分支（当前代码请求 `/host/enable`，见注意事项） |
| Go offline | `host:offline` | `POST /host/force-offline`，非 FREE 态转为待审批 |
| Update Password | `host:password` | `PUT /host/password`，弹窗要求原密码 + 两次新密码 |

**接口**

| 功能 | 方法 | 路径 |
|---|---|---|
| 主机详情 | GET | `/api/v1/host/admin/host/detail?host_id=` |
| VNC 凭证 | GET | `/api/v1/host/admin/host/{host_id}/vnc-credentials` |
| 停用 | PUT | `/api/v1/host/admin/host/disable` |
| 启用（遗留） | PUT | `/api/v1/host/admin/host/enable` |
| 强制下线 | POST | `/api/v1/host/admin/host/force-offline` |
| 修改主机密码 | PUT | `/api/v1/host/admin/host/password` |
| 执行日志 | GET | `/api/v1/host/admin/host/exec-logs` |

**字段与权限**

- 密码按角色由后端下发：Admin 明文、Lab Tech 掩码、Viewer 不下发；前端空值展示 `-`。
- 硬件 JSON 经 `getDMRInfo` 归一化后展示；当前版本取 `hw_info_current`，上一版本取 `hw_info_previous`。
- 详情页支持同一路由切换 `host_id` 时重新拉取。

**注意事项**

- “启用”目前调用 `PUT /host/enable`，与契约“启用走 approve 共用接口”不一致；且 Available 列表不包含 state=7 的停用主机，该入口通常不可达。
- 停用后页面返回 Available 列表；启用后停留当前页刷新。

## 5. Pending HOST

### 5.1 列表 `/pending-host/list`

**搜索条件**

| 控件 | 参数 | 说明 |
|---|---|---|
| Hostname | `hostname` | 模糊 |
| IP | `host_ip` | 模糊 |
| Status | `host_state` | 精确：5=Pending Activation、6=Hardware Modification、7=Manually Disabled、8=Updating |

> 接口还支持 `user`、`mac`、`mg_id` 过滤，页面暂未提供输入框。

**列表列**

Host ID、Hostname、IP、Status、Submission Time、Action。

**多选与批量审批**

- 仅 `diff_state=1`（版本变更）的行可勾选，内容变更行置灰；
- Shift 连选后再过滤一次，确保批量审批只包含版本变更行；
- 批量审批调用 `POST /appr-host/approve`，`{ host_ids, diff_type: 1 }`。

**操作按钮**

| 操作 | 权限标识 | 说明 |
|---|---|---|
| Batch Approve Version Upgrade | `host:approve` | 批量审批版本升级 |
| Maintain Notification Email | `host:email` | 打开弹窗，先 GET 当前邮箱，再 POST 保存（两次输入需一致） |
| Approve Enable | `host:approve` | 单行审批，`diff_type` 取行内 `diff_state` |
| View | 无（所有角色） | 跳转 `/pending-host/detail?id=...` |
| Delete | `host:delete` | `DELETE /api/v1/host/admin/host/{host_id}`，逻辑删除 |

**接口**

| 功能 | 方法 | 路径 |
|---|---|---|
| 待审批列表 | GET | `/api/v1/host/admin/appr-host/list` |
| 审批通过 | POST | `/api/v1/host/admin/appr-host/approve` |
| 查询维护邮箱 | GET | `/api/v1/host/admin/appr-host/maintain-email` |
| 保存维护邮箱 | POST | `/api/v1/host/admin/appr-host/maintain-email` |

### 5.2 详情 `/pending-host/detail?id=`

**页面结构**

- 头部信息：Hostname、IP、MAC、MachineGuid、Port、Password、Status。
- 操作：Approve Enable（`host:approve`）。
- Hardware Information：硬件变更历史列表，列为 Update Time、Reviewer、Review Time、Review Status、Action。
  - Review Status 对应 `sync_state`：0 `--`、1 Pending Review、2/4 Approved、3 Failed。
- 硬件审核详情弹窗：
  - 左侧 Historical Data（上一次审批通过），右侧 Current Data（本次更新）；
  - 按硬件 JSON 第一层级分区折叠，标题展示 `+新增 / ~修改 / -删除` 数量；
  - 底部仅 Cancel，只读查看。

**接口**

| 功能 | 方法 | 路径 |
|---|---|---|
| 待审批详情 | GET | `/api/v1/host/admin/appr-host/detail?host_id=` |
| 硬件变更历史 | GET | `/api/v1/host/admin/host/{host_id}/hw-records` |
| 按记录取硬件版本 | GET | `/api/v1/host/admin/appr-host/hw/{hw_rec_id}` |
| 审批通过 | POST | `/api/v1/host/admin/appr-host/approve` |

**交互细节**

- 详情页参数是 `?id=`（注意与 Available 详情的 `?host_id=` 不同）。
- 审批成功后主机移出待审批池，返回 `/pending-host`。
- 密码展示：Admin 明文，其他角色掩码。

## 6. OTA Management `/ota-management`

**页面结构**

- 三个页签，页签 key 即接口 `app_key`：`agent`、`ek`、`dmr_config`。
- 左侧版本列表：Version、Installation Package、MD5、Current。
  - Current 行高亮并展示 `Current` 标签；
  - 非 Current 行展示 Publish 按钮。
- 右侧当前版本推送详情：
  - 概览：To Upgrade / Upgraded / Failed；
  - 失败明细：Host Name、State、Action；`retryable` 行展示 Retry。

**操作**

| 操作 | 权限标识 | 说明 |
|---|---|---|
| New Version | `ota:new` | 选择安装包 + 填写版本号（`x.y.z`），multipart 上传 |
| Publish | `ota:push` | 将指定版本发布为当前版本 |
| Retry | `ota:retry` | 对单台失败主机定向重推 |

> OTA 页面本身复用 `table` 页面权限，所有角色可见；按钮权限目前只有 Admin（`actions: ['*']`）拥有。

**接口**

| 功能 | 方法 | 路径 | 关键参数/说明 |
|---|---|---|---|
| 版本列表 | GET | `/api/v1/host/admin/ota/releases` | `app_key` |
| 上传安装包 | POST | `/api/v1/host/admin/ota/upload` | `FormData: file, app_key, conf_ver, conf_name`；超时 120s |
| 发布/重推 | POST | `/api/v1/host/admin/ota/deploy` | 发布：`release_id + conf_ver + conf_name + conf_url + conf_md5`；重推：`release_id + app_key + host_ids` |
| 推送结果 | GET | `/api/v1/host/admin/ota/deploy/result` | `app_key`；当前版本最近一次推送 |

**字段与口径**

- 版本列表代码列取 `conf_ver` / `artifactory_path`，发布确认文案取 `version`；接口注释写的是 `version/file_name`，联调时以实际响应为准。
- 上传时前端额外提交 `conf_ver` / `conf_name`（`conf_name = ${appKey}-${confVer}`），而契约写“版本号与 MD5 由服务端解析”，需与后端确认是否忽略或校验。
- 推送结果结构按 `{ version, stats: { to_upgrade, upgraded, failed }, hosts: [...] }` 消费；`app_state`：0/1 待升级、2 已升级、3 失败。
- 当前版本从未推送过时 `deploy/result` 可能返回 404，页面视为“暂无推送记录”，不提示错误。
- 切换页签时用请求前的 `appKey` 与当前页签比对，避免慢请求覆盖新页签数据。

## 7. Alert Config `/alert-config`

**能力**

- 查看/修改四类超时阈值、邮件通知开关、重复间隔、离线抄送、收件人域白名单。
- 保存后服务端即时生效（影响 Dashboard stats/alerts）。
- Reset 回显最近一次 GET/PUT 的完整配置。

**配置项**

| 字段 | 范围 | 默认值 | 说明 |
|---|---|---|---|
| `occupied_timeout_hours` | 1–72 | 4 | 占用超时 |
| `offline_timeout_hours` | 1–720 | 24 | 离线超时 |
| `hardware_timeout_hours` | 1–720 | 48 | 硬件未同步超时 |
| `lock_timeout_hours` | 1–72 | 2 | 锁定/空闲占用超时（邮件） |
| `notify_enabled` | bool | true | 邮件通知总开关 |
| `notify_repeat_hours` | 1–168 | 24 | 重复通知最小间隔 |
| `notify_offline_to_user` | bool | true | 离线告警是否抄送最近使用人 |
| `offline_user_window_hours` | 1–720 | 24 | 抄送窗口（离线前 N 小时内有占用才抄送） |
| `allowed_email_domains` | 非空数组 | `["intel.com"]` | 收件人域白名单 |

**接口**

| 功能 | 方法 | 路径 | 权限 |
|---|---|---|---|
| 查询配置 | GET | `/api/v1/host/admin/host/alert-config` | 三角色可读 |
| 保存配置 | PUT | `/api/v1/host/admin/host/alert-config` | 仅 admin |

**交互细节**

- 前端按整数范围做前置校验，后端非法时返回 422 `ALERT_CONFIG_INVALID`，页面展示后端 `message`。
- 域白名单保存前会去 `@`、转小写、去空、去重。
- `notify_enabled=false` 时禁用重复间隔输入；`notify_offline_to_user=false` 时禁用抄送窗口输入。
- 表单用 `a-spin` 包裹，避免骨架屏卸载表单导致回填失败。
- 页面菜单仅 Admin 可见；GET 接口本身允许三角色，属于“接口权限宽于页面权限”。

## 8. Account Management `/account-management/list`

**能力**

- 按 Username（模糊）、Role（admin/labtech/viewer）查询账号。
- 新增账号、查看/编辑账号、删除账号。

**列表列**

ID、Username、Role、Password、Create Time、Last Login、Action。

- Password 列：Admin/Lab Tech 请求时显示后端掩码；Viewer 请求时后端不下发，列不渲染。
- Role 用标签颜色区分：admin、labtech、viewer。

**新增/编辑弹窗**

| 模式 | 可编辑字段 | 说明 |
|---|---|---|
| 新增 | Username、Role（默认 viewer）、Password、Confirm Password | 密码 ≥8 位，且同时包含大写、小写、数字 |
| 查看/编辑（View） | Username/Role 只读；Admin 可修改密码 | 编辑提交只发送 `{ password }`；Lab Tech 密码显示固定掩码；Viewer 不显示密码字段 |

- 账号名不可修改；唯一性由后端校验。
- 改密/改角色/禁用后，该用户即时失效需重新登录。

**删除**

- 二次确认；前端先拦截“删除当前登录账号”，后端还会校验不能删自己、不能删最后一个启用 admin。

**接口**

| 功能 | 方法 | 路径 |
|---|---|---|
| 账号列表 | GET | `/api/v1/auth/admin/users` |
| 新建账号 | POST | `/api/v1/auth/admin/users` |
| 编辑账号 | PUT | `/api/v1/auth/admin/users/{user_id}` |
| 删除账号 | DELETE | `/api/v1/auth/admin/users/{user_id}` |

> 契约中的“重置密码”`POST /auth/admin/users/{user_id}/reset-password` 当前页面未使用；编辑弹窗通过 PUT 修改密码。
>
> 列表代码使用 `created_time/last_login_time` 字段，契约 §6 写的是 `create_time/last_login_time`，联调时需确认。

## 9. 公共机制

### 9.1 分页

- 契约分页出参：`{ list, page, page_size, total }`（主机相关接口也有 `{ hosts, page, total }` 形态）。
- `s-table` 内部参数：`pageNo/pageSize` → `dataBefore` 转为 `page/page_size`；`dataAfter` 转回 `{ pageNo, totalCount, data }`。
- 空字符串、`undefined`、`null` 的查询条件会被剔除；状态枚举按契约转数字。

### 9.2 错误提示

页面统一优先展示服务端 `message`，例如：

- 422：参数校验、密码强度、邮箱不一致、配置越界；
- 403：无权限；
- 404：记录不存在；
- 409：重复的强制下线审批。

### 9.3 状态字典

`src/store/dict.js` 定义 `host_state` 的颜色与文案，`src/views/host/JsonView.vue`、`jsonDiff.js` 负责硬件 JSON 展示与差异统计。完整枚举见 [前端开发指南 §1.4](./server/ec-frontend-guide.md#14-枚举字典契约引用落点)。

### 9.4 版本与时间

- 构建版本号、Git Hash、构建时间通过 `APP_VERSION/GIT_HASH/BUILD_DATE` 注入。
- 业务时间统一用 moment 格式化；占位时长按“当前时间 - 起始时间”前端计算。

## 10. 未挂载与遗留内容

| 内容 | 状态 |
|---|---|
| `views/result/Success.vue`、`views/result/Error.vue` | 模板结果页，未挂载业务路由 |
| `views/exception/403.vue`、`500.vue` | 存在但路由仅注册了 404 |
| `src/mock/` | 模板 mock 数据，入口已注释 |
| `src/api/manage.js`、`src/api/login.js` 旧接口 | 模板遗留，业务未使用 |
| `src/router/generator-routers.js`、`store/modules/async-router.js` | 后端动态菜单实验方案，未启用 |
| `sample/OpenVNCModal.vue` | 示例代码，不参与构建；Vue 3 语法 |
| 根目录 `README.md` / `README.zh-CN.md` | 仍为 ant-design-vue-pro 官方模板说明，与当前业务不一致 |
