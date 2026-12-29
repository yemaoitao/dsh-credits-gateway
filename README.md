# dsh-credits-gateway

把 **TRAE CN** 与 **WorkBuddy CN** 账号里的积分额度，接入 DeepSeek Harness（DSH）作为可选的模型提供方。

插件在本机运行一个仅监听回环地址的网关，并在 DSH 设置页提供账号管理和连接测试面板。

> [!WARNING]
> 本项目是非官方项目，使用时可能违反平台服务条款，并带来限流、要求重新登录、撤销凭据、限制功能、封禁账号或损失积分的风险。**没有技术能保证账号不被风控。** 建议只使用小号或备用账号，控制使用频率，不要用于重要账号、敏感数据或违规用途；需要稳定服务时请使用官方 API。使用本项目即表示你自行承担相关风险。

## 功能

- 将 TRAE CN 与 WorkBuddy CN 的积分额度分别作为 DSH 模型提供方。
- 在设置页添加、测试、启用/停用、删除账号，查看积分余额和使用统计。
- 支持文本、图片、流式 / 非流式响应、思考内容、工具调用和用量信息。
- 支持手动签到和自动签到（自动签到默认开启，可在面板关闭）。
- 模型名称显示对应的积分倍率（以版本内置的模型清单为准）。

## 环境要求

- DeepSeek Harness Web `0.4.0-rc.1`（`engines.dsh` 为 `^0.4.0-rc.1`）
- Node.js 22 或更新版本
- 可用的 TRAE CN / WorkBuddy CN 账号，以及用于登录的浏览器
- 不需要 `npm install`，运行时没有外部 npm 依赖

## 安装

1. 克隆仓库：

   ```powershell
   git clone https://github.com/yemaoitao/dsh-credits-gateway.git
   ```

2. 在 DSH Web 的插件页添加克隆下来的 `dsh-credits-gateway` 目录，并确认启用。
3. 刷新 DSH 页面，打开 **设置 → DSH Credits Gateway**。
4. 在对应平台卡片点击 **“添加账号”** 完成浏览器登录。
5. 在模型选择器选择 **Trae CN 积分** 或 **WorkBuddy 积分**，再选择模型。

## 模型提供方

| 平台 | DSH 模型提供方 | 本机地址 |
|---|---|---|
| TRAE CN | `trae-cn-credits`（Trae CN 积分） | `http://127.0.0.1:9230/v1` |
| WorkBuddy CN | `workbuddy-credits`（WorkBuddy 积分） | `http://127.0.0.1:9231/v1` |

## 账号与隐私

- 可复用本机 DSH 环境中已有的平台登录状态，也可通过面板添加账号；仓库不包含任何账号或凭据。
- 添加账号后，凭据只保存在本机，不会提交到仓库或写入日志。
- 对话内容、图片和账号凭据只会发送到对应平台以完成请求；项目没有自带遥测服务。
- 本地网关只监听回环地址，但没有额外的调用方鉴权；同机其他进程可以调用它并消耗账号积分，请勿将它暴露到公网或转发给其他人。
- 删除账号会移除本机保存的对应凭据，操作不可恢复。

## 已知限制

- 平台接口、模型清单、上下文窗口和积分倍率都可能随时变化。
- 目前支持 TRAE CN 与 WorkBuddy CN（`copilot.tencent.com`）；其他地区版本未必兼容。
- 本项目的账号安全、可用性和合规性均不作保证。遇到限流、登录失效或风控提示时，请停止重试并检查账号状态。
- 本项目与 ByteDance、TRAE、Tencent、WorkBuddy、CodeBuddy、DeepSeek 没有关联，相关名称和商标归各自权利人所有。

## 许可

本项目以 MIT License 发布，见 [LICENSE](LICENSE)。第三方组件及其许可声明见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) 与 [LICENSES](LICENSES/)。
