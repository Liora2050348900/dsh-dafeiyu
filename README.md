# dsh-dafeiyu · 大肥鱼桌宠（DeepSeek Harness 插件版）

*已停止维护 —— 面向旧版 DeepSeek Harness，不保证兼容当前版本。*

把桌面宠物「大肥鱼桌宠」接入 DeepSeek Harness：在 `dsh web` 侧边栏提供「大肥鱼桌宠」入口，点击弹出控制面板——**启动/停止桌宠、查看与管理今日任务**（勾选完成 / 新增 / 删除，长期计划自动并入）。同时提供 `dafeiyu_pet` 智能体工具，模型可直接查询状态、启动/停止桌宠、查看今日任务。

数据与「应用版」共用同一份 `data/*.json`，两边操作实时互通。

## 结构

```
dsh-dafeiyu/
├── package.json        # dsh.bundle.patch + dsh.client 声明
├── cordis.patch.yml    # 把插件行插入 profile 插件栈
├── lib/
│   ├── index.js        # 宿主（cordis）插件：路由/工具/通告/设置
│   ├── client.js       # 浏览器半区：侧边栏入口 + 控制面板
│   ├── routes.js       # /api/dsh-dafeiyu/* 路由族（loopback-only）
│   ├── launcher.js     # 解析/拉起/停止桌宠进程（exe 或 pythonw）
│   ├── tasks.js        # 读写应用版 data/*.json（同一格式）
│   └── http-utils.js   # 共享 HTTP 助手
└── assets/icon.svg
```

## 安装

前置：已安装并运行 `dsh web`；Node.js ≥ 22.19；本机已有「大肥鱼桌宠」应用版（插件负责启动它）。

```powershell
# 从插件目录安装（会自动加入 dsh.profile.bundles）
# 把 <你的路径> 换成你本机 dsh-dafeiyu 的实际目录
dsh plugin --profile web add "<你的路径>\dsh-dafeiyu"

# 重启 dsh web 使插件生效
dsh web
```

刷新浏览器，侧边栏出现「大肥鱼桌宠」入口。

> 提示：
> - 路径里**不要有空格**（pnpm 会把空格拆断参数）。若路径含空格，先建一个无空格的 junction 再安装：
>   ```powershell
>   New-Item -ItemType Junction -Path "C:\dsh-dafeiyu" -Target "<你的路径>\dsh-dafeiyu"
>   dsh plugin --profile web add "C:\dsh-dafeiyu"
>   ```
> - 插件需要知道桌宠应用目录：默认读取插件目录下的 `local.json`（内容形如 `{"appPath": "C:/path/to/大肥鱼桌宠"}`），也可在 DSH 设置面板里配置 `appPath`。

> 开发期热挂载（dsh web 保持运行）：把包 junction 到
> `<profile>\node_modules\dsh-dafeiyu`，并在 `<profile>\cordis.patch.yml`
> 插入：
> ```yaml
> - insert:
>     - id: dafeiyu
>       name: 'dsh-dafeiyu'
> ```
> 刷新页面即生效；不要与上面的 bundle 安装叠加（会重复行 id）。

## 使用

- **侧边栏「大肥鱼桌宠」**：点击展开控制面板 → 启动/停止桌宠、今日任务管理。
- **Agent**：对话中说「启动桌宠 / 大肥鱼 / 今日任务」，模型调用 `dafeiyu_pet` 工具。
- **设置**：DSH 设置面板可配置 `appPath`（桌宠应用目录）、`exePath`（打包的 exe，留空自动探测）、`pythonwPath`。

## API（loopback-only）

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | /api/dsh-dafeiyu/status | 状态（supported/running/pid/exeAvailable） |
| POST | /api/dsh-dafeiyu/launch | 启动桌宠 |
| POST | /api/dsh-dafeiyu/stop | 停止桌宠 |
| GET | /api/dsh-dafeiyu/today | 今日任务 + 长期计划 |
| POST | /api/dsh-dafeiyu/toggle | { taskId } 勾选/取消 |
| POST | /api/dsh-dafeiyu/add | { name, importance } 新增 |
| POST | /api/dsh-dafeiyu/remove | { taskId } 删除 |

## License

MIT
