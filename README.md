# dsh-credits-gateway

把 **TRAE CN（trae.cn）** 与 **WorkBuddy CN（CodeBuddy / copilot.tencent.com）** 账号里的积分额度，接入成 DeepSeek Harness（DSH）可直接使用的模型提供方。

插件在本机启动两个仅监听 `127.0.0.1` 的 OpenAI 兼容网关，并在 DSH 设置页提供账号、余额、签到和连接测试面板。

> [!WARNING]
> 这不是官方开放 API。项目通过本地反向代理复用账号凭据，调用官方客户端的私有接口；部分兼容处理会改写请求以通过 WorkBuddy 的渠道校验。这些做法可能违反平台服务条款，并带来限流、强制重新登录、撤销 token、限制功能、封禁账号或损失积分的风险。**没有技术可以保证账号不被风控。** 建议只使用小号或备用账号，控制频率，不要用于重要账号、敏感数据或违规用途；需要稳定服务时请使用官方 API。使用本项目即表示你自行承担相关风险。

## 功能

| 平台 | DSH 模型提供方 | 本机 OpenAI 兼容地址 | 上游接口 | 模型数 |
|---|---|---|---|---|
| TRAE CN | `trae-cn-credits`（Trae CN 积分） | `http://127.0.0.1:9230/v1` | 官方桌面端 v5：`POST /api/agent/v5/generate` | 25 |
| WorkBuddy CN | `workbuddy-credits`（WorkBuddy 积分） | `http://127.0.0.1:9231/v1` | OpenAI 兼容：`POST /v2/chat/completions` | 23 |

- **统一账号面板**：在 DSH 设置页为两个平台添加、测试、启用/停用、删除账号，查看积分余额和使用统计。
- **浏览器 OAuth 添加账号**：无需复制 token。TRAE 通过官方登录页回调写入 DSH 凭据库；WorkBuddy 通过官方插件登录流程写入 DSH 凭据库。WorkBuddy 桌面端的新版凭据经过加密，推荐使用面板的“添加账号”。
- **自动读取已有账号**：可读取 DSH credentials 中 `TRAE_ACCOUNT_*`、`BUDDY_ACCOUNT_*`，以及 Our Free Model（OFM）`channel-pack/state.json` 中的账号引用。OFM 不是必需依赖。
- **稳定账号优先**：成功后继续使用当前成功账号；只有请求失败或需要切换时才尝试下一个账号。面板不显示主用标记或切换按钮。
- **Token 自动续期**：到期前自动刷新，401 时尝试刷新并重试一次；刷新结果写回 DSH 凭据库。
- **积分与倍率**：模型显示名带有编写该版本时从平台目录读取的积分倍率快照，例如 TRAE 的 `DeepSeek-V4.1-Flash-1214 (×0.12)`、WorkBuddy 的 `DeepSeek-V4.1-Flash (×0.11)`。倍率不是运行时实时更新；平台调整后需要更新代码中的模型清单与倍率。
- **流式 / 非流式、思考内容、工具调用、用量**：两个平台都支持 OpenAI Chat Completions 形式；WorkBuddy 上游仅支持流式，网关会在需要时于本机聚合为普通 JSON 响应。
- **图片输入**：TRAE 25 个模型中有 23 个多模态，`glm-5.3` 和 `DeepSeek-V4-Pro-Official` 为纯文本；图片先上传到 TRAE 对象存储再以 `image_id` 传给 v5。WorkBuddy 当前 23 个模型均支持图片并透传 `image_url`。DSH 中直接选择带图片能力的模型并附加图片，无需额外配置。
- **余额、测试与签到**：平台测试会清空该平台余额缓存并强制刷新；账号测试只针对该账号；成功请求会清除“最近错误”。自动签到默认开启，启动后检查一次，之后每天在北京时间 08:00–22:00 随机时间签到一次，每个账号每天最多一次，可在面板关闭。

## 环境要求

- DeepSeek Harness Web，`engines.dsh` 声明为 `^0.4.0-rc.1`（当前在 `0.4.0-rc.1` 上验证）
- Node.js 22 或更新版本（当前在 Node.js 24 上验证）
- 可用的 TRAE CN / WorkBuddy CN 账号，以及用于 OAuth 的浏览器
- 无需 `npm install`，运行时没有外部 npm 依赖

## 安装

1. 克隆仓库：

   ```powershell
   git clone https://github.com/yemaoitao/dsh-credits-gateway.git
   ```

2. 在 DSH Web 打开插件页，选择添加本地插件，指向克隆下来的 `dsh-credits-gateway` 目录，并确认启用。
3. 刷新 DSH 页面。打开 **设置 → DSH Credits Gateway**，在对应平台卡片点击 **“添加账号”** 完成浏览器登录。
4. 在模型选择器选择 **Trae CN 积分** 或 **WorkBuddy 积分**，再选择模型。

端口被占用时，可修改 `cordis.patch.yml` 中的 `port`（TRAE）和 `workbuddyPort`（WorkBuddy），并同步修改对应模型提供方的 `baseURL`。

## 使用说明

- **账号来源**：
  - TRAE：`$DSH_HOME/channel-pack/state.json` 中 `provider: "trae"` 的账号，凭据 `TRAE_ACCOUNT_*`；也可通过面板添加。
  - WorkBuddy：`provider: "buddy"`（兼容 `workbuddy` / `codebuddy`）的账号，凭据 `BUDDY_ACCOUNT_*`；也会扫描凭据库中这类前缀的引用。
  - 通过面板添加的账号直接保存在 DSH credentials 中。凭据只发送给对应的平台接口，不会写入仓库、日志或面板 API 响应。
- **本机占位凭据**：DSH 的模型提供方要求 API Key 引用，插件会自动写入占位值 `TRAE_CN_PROXY_KEY=trae-cn-local` 和 `WORKBUDDY_PROXY_KEY=workbuddy-local`。网关本身不校验调用方的 API Key，请勿将端口暴露到公网。
- **删除账号**：会通过 DSH credentials 服务移除对应凭据；如账号行也存在于 OFM 的 `channel-pack/state.json`，会同时移除对应引用。该操作不可恢复。
- **持久化状态**：签到记录、账号启停和内部选择状态保存在 `$DSH_HOME/dsh-credits-gateway.json`。首次启动时会读取旧版 `trae-cn-proxy.json` 并迁移到新文件名。
- **设置页 API**：`/plug-trae-cn/status`、`/account`、`/test`、`/test-account`、`/checkin`、`/checkin-config`、`/trae-login/start|status`、`/workbuddy-login/start|status`、`/delete-account`、`/reset-stats`，由 DSH Web 服务鉴权。

## 配置结构

- `index.js`：Host 端，两个本机 OpenAI 兼容网关、账号发现与续期、签到、余额缓存及设置页 API。
- `client.js`：DSH 设置页 UI。
- `cordis.patch.yml`：插件行、两个 `llm-pi-ai` provider 行和模型清单。
- `vendor/v5bridge.mjs`、`vendor/agentv3.mjs`、`vendor/v5template.json`：TRAE v5 协议桥接代码，来自第三方 MIT 项目。
- `THIRD_PARTY_NOTICES.md`、`LICENSES/`：第三方许可与声明。

## 已知限制与安全提示

- 上游使用私有接口，随时可能变更或拒绝第三方请求；模型清单、上下文窗口与倍率也会随平台更新而过时。TRAE 在 v5 桥接层将展平后的 prompt 控制在约 180k token，上下文声明为 180000。WorkBuddy 声明实际模型窗口，但过大的单次请求仍可能被上游拒绝。
- WorkBuddy 的 `11128` 渠道校验兼容处理包括改写特定系统提示、在拒绝后降级重试，并处理工具描述。这会提高平台风控识别的可能性；插件不会自动禁用账号，遇到 `401`、`429`、`4011`、`11128` 等信号时应停止重试并检查账号状态。
- 网关只监听回环地址且不验证调用方，本机其他进程可以调用它并消耗账号积分。
- 自动签到、多账号共用同一出口 IP、长期高频调用都会形成可识别的使用特征；随机签到时间只能减少时间规律，不能消除风险。
- WorkBuddy 支持范围为 CN（`copilot.tencent.com`）；国际版 `workbuddy-ai` 暂未提供模型声明。旧账号的 refresh token 过期后需要重新登录。
- 本项目与 ByteDance、TRAE、Tencent、WorkBuddy、CodeBuddy、DeepSeek 没有关联。相关名称和商标归各自权利人所有。
- 本项目不提供任何形式的可用性、账号安全或合规保证。使用前请阅读并遵守平台的服务条款和当地法律。

## 许可

本项目以 MIT License 发布，见 `LICENSE`。第三方组件及其许可声明见 `THIRD_PARTY_NOTICES.md` 与 `LICENSES/`。
