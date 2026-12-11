# XuanBaoAI Windows 桌宠 V2：深深角色包适配

基于你提供的 `Shenshen-Default-Pet-Pack.zip` 适配，**已经包含真实角色贴图和原始 manifest**。

## 使用
1. 把 `XuanBaoAI.DesktopPet` 放到现有 `XuanBaoAI.Api` 目录下（不覆盖 Web/API）。
2. 在 Windows PowerShell 进入该目录，运行 `dotnet build`，然后 `dotnet run`。
3. 默认加载 `Assets/Pet/pet.manifest.json` 和 `Assets/Pet/assets/spritesheet-v2.png`。
4. 左键点击播放 jumping，拖动移动，右键可恢复位置或退出；空闲随机挥手。

## 实现
- 读取作者原版 `pet.manifest.json`，按 8 列、11 行、192×208 单格裁切。
- 使用每个动画独立的 `frameDurationsMs`、`loop`、`returnTo`，不再使用演示帧号。
- 校验贴图 SHA-256 和尺寸；不需要 Live2D/Cubism。
- 目前为独立桌宠 V2，尚未连接 AI 或 TTS。

## 许可
角色美术来源：schrieeeffer/shenshen-codex-pet，相关视觉素材按 `Assets/Pet/ASSET_LICENSE.md` 的非商业及署名条件使用，代码与素材许可不同。不要未经授权用于商业用途。

## 验证限制
已检查上传 ZIP 的贴图哈希与 manifest 一致，未在 Windows/.NET 环境实际编译运行。若编译失败，请提供完整错误信息。

## V3：连接现有 AI 后端
- 右键桌宠 → AI 聊天，打开独立聊天窗口。
- 调用现有 `GET http://localhost:5055/api/model` 获取默认服务商和模型。
- 调用现有 `POST http://localhost:5055/api/chat` 发送对话；不用重复配置 API Key。
- AI 请求时切换 review 动画，失败时切换 failed 动画。
- 暂时是非流式聊天，无 TTS；聊天历史仅保存在窗口内存，不写入 SQLite。
- 先在另一个 CMD 中启动 API：在 XuanBaoAI.Api 根目录运行 `dotnet run --launch-profile http`。
- 关闭聊天窗口会取消正在进行的请求。

## V4：网页与桌宠共用 SQLite 会话
- WPF 初始化时从 `/api/history/sessions` 选取最近一个**同服务商、同模型**的会话，并加载 `/messages`。
- 如果没有匹配会话，首次发送时创建新会话。
- WPF 消息通过后端历史接口保存，Angular 网页刷新会话列表后可查看。
- 网页新增消息后，桌宠点击“同步网页记录”刷新。暂时没有实时推送。
- API Key 仍由后端管理，不在桌宠中保存。
- 本版暂不加入 TTS；请求是非流式。
- 注意：同一会话两端同时发送可能产生上下文竞态，建议避免并发发送。
