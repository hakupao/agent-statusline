<div align="center">

# agent-statusline

**模型、git、上下文、缓存、额度和花费，三行彩色信息一眼看完。**

给 [Claude Code](https://code.claude.com) 用的状态栏。只有一个文件，没有依赖。

[![test](https://github.com/hakupao/agent-statusline/actions/workflows/test.yml/badge.svg)](https://github.com/hakupao/agent-statusline/actions/workflows/test.yml)
![Node.js 18+](https://img.shields.io/badge/Node.js-18%2B-a6e3a1?labelColor=1e1e2e)
![依赖：0](https://img.shields.io/badge/dependencies-0-89b4fa?labelColor=1e1e2e)
[![MIT](https://img.shields.io/badge/license-MIT-cba6f7?labelColor=1e1e2e)](LICENSE)

[English](README.md) · **简体中文** · [日本語](README.ja.md)

<img src="assets/hero.png" alt="Claude Code 输入框下方的三行状态栏：第一行是模型和 git，第二行是上下文和缓存，第三行是额度和花费" width="900">

</div>

## 怎么用

把这句话粘贴到 Claude Code：

```text
Read https://raw.githubusercontent.com/hakupao/agent-statusline/main/INSTALL.md and install this status line for me.
```

Claude 会检查环境、安装脚本、测试一遍，再问你图标显示是否正常。它会先备份你的设置，而且只改 `statusLine` 这一项。如果你已经有状态栏，它会先问你要不要替换。

**更新**：再粘贴一次同样的话。**卸载**：对 Claude 说“运行 Claude Code 配置目录里的 `statusline-install.mjs --uninstall`”，原来的状态栏会恢复。

## 显示什么

| 行 | 内容 |
|---|---|
| **1 · 当前位置** | 模型、effort、thinking、fast 模式 · 目录 · git 分支和改动 · worktree · PR 和审查状态 · agent · vim 模式 · 输出风格 · 会话名 |
| **2 · 当前会话** | 上下文用量 · 缓存命中率和剩余时间 · 增删行数 |
| **3 · 额度和花费** | 5 小时和 7 天额度及重置时间 · 消费上限 · 花费 · 会话时长和 API 时长 |

没有数据的部分会自动隐藏。

| git 标记 | 含义 | git 标记 | 含义 |
|:---:|---|:---:|---|
| `+` | 已暂存 | `✖` | 冲突 |
| `●` | 已修改 | `↑` `↓` | 领先、落后远端 |
| `?` | 未跟踪 | `≡` | stash |

> [!NOTE]
> `ctx` 的百分比表示离自动压缩还有多远，和 `/context` 一致。如果它和占完整窗口的比例不同，两个数都会显示：`48% 191k · 19% of 1M`。

## 适应你的终端

窗口变窄时，内容会缩短，次要的部分会先隐藏，不会折行。没有 Nerd Font 的话，用 `--no-icons`。

<div align="center">
<img src="assets/variants.png" alt="同一个状态栏的普通符号版、80 列版和 50 列版" width="900">
</div>

- **系统**：Windows、macOS、Linux。
- **终端**：能运行 Claude Code 的终端都可以，包括 VS Code、JetBrains 等编辑器的内置终端。不支持 24 位色的终端会改用最接近的 256 色。配色是按深色背景设计的。
- **不包括**：不显示 Claude Code 终端界面的聊天面板和桌面应用。

## 手动安装

需要 [Node.js](https://nodejs.org) 18 或更新版本。想显示图标，还需要一款 [Nerd Font](https://www.nerdfonts.com)。

```sh
git clone https://github.com/hakupao/agent-statusline
cd agent-statusline
node scripts/preview.mjs   # 先在自己的终端里看看效果
node install.mjs
```

| 选项 | 作用 |
|---|---|
| `--no-icons` | 使用普通符号；`--icons` 换回图标 |
| `--replace` | 替换其他工具装的状态栏 |
| `--uninstall` | 卸载，并恢复原来的状态栏 |

## 改成你喜欢的样子

所有内容都在 Claude Code 配置目录（通常是 `~/.claude`）的 `statusline.mjs` 里。可以直接告诉 Claude 你想要什么，比如“状态栏改成蓝色系，去掉版本号”，也可以自己改：

- **颜色**：文件开头的 `C` 对象。
- **内容**：在 `rows()` 里。`seg(…)` 的第一个数字越大，空间不够时保留得越久。
- **色彩深度**：自动检测。想手动指定，就在 `settings.json` 的命令后面加上 `--color=truecolor`、`--color=256` 或 `--color=none`。也支持 `NO_COLOR`。

## 其他说明

- **隐私**：脚本只读取 Claude Code 传给它的数据，并运行 `git status`，不会发起网络请求。
- **Token**：状态栏在本地运行，不消耗 token。
- **Orca**：[Orca](https://github.com/stablyai/orca) 通过状态栏命令读取用量。这个脚本会把数据转给它，所以不受影响。

## 以后可能会做

更多主题，以及支持 Codex、Antigravity 等其他编程 agent。

## 许可证

[MIT](LICENSE)
