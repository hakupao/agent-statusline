<div align="center">

# agent-statusline

**Your model, git, context, cache, limits and cost, in three colourful rows.**

A status line for [Claude Code](https://code.claude.com). One file, no dependencies.

[![test](https://github.com/hakupao/agent-statusline/actions/workflows/test.yml/badge.svg)](https://github.com/hakupao/agent-statusline/actions/workflows/test.yml)
![Node.js 18+](https://img.shields.io/badge/Node.js-18%2B-a6e3a1?labelColor=1e1e2e)
![Dependencies: 0](https://img.shields.io/badge/dependencies-0-89b4fa?labelColor=1e1e2e)
[![MIT](https://img.shields.io/badge/license-MIT-cba6f7?labelColor=1e1e2e)](LICENSE)

**English** · [简体中文](README.zh.md) · [日本語](README.ja.md)

<img src="assets/hero.png" alt="Three-row status line under the Claude Code prompt: model and git on the first row, context and cache on the second, usage limits and cost on the third" width="900">

</div>

## How to use

Paste this into Claude Code:

```text
Read https://raw.githubusercontent.com/hakupao/agent-statusline/main/INSTALL.md and install this status line for me.
```

Claude checks your setup, installs the script, tests it, and asks whether the icons look right. Your settings are backed up first, and only the `statusLine` key changes. If you already have a status line, Claude asks before replacing it.

To **update**, paste the same sentence again. To **uninstall**, say "Run `statusline-install.mjs --uninstall` in my Claude Code config folder", and your previous status line comes back.

## What it shows

| Row | Segments |
|---|---|
| **1 · Where you are** | model, effort, thinking and fast mode · folder · git branch and changes · worktree · pull request and review state · agent · vim mode · output style · session name |
| **2 · This conversation** | context used · prompt cache hit rate and time left · lines added and removed |
| **3 · Limits and cost** | 5-hour and 7-day limits with reset times · spend limit · cost · time, and API time |

Segments without data stay hidden.

| Git sign | Meaning | Git sign | Meaning |
|:---:|---|:---:|---|
| `+` | staged | `✖` | conflicts |
| `●` | changed | `↑` `↓` | ahead, behind |
| `?` | untracked | `≡` | stashes |

> [!NOTE]
> The `ctx` percentage counts towards auto-compact, as in `/context`. When that differs from the full window, both are shown: `48% 191k · 19% of 1M`.

## Fits your terminal

On narrow windows, segments shrink and the least important ones disappear, so rows never wrap. No Nerd Font? Use `--no-icons`.

<div align="center">
<img src="assets/variants.png" alt="The same status line with plain symbols, at 80 columns, and at 50 columns" width="900">
</div>

- **Systems:** Windows, macOS and Linux.
- **Terminals:** any terminal that runs Claude Code, including the ones built into VS Code, JetBrains IDEs and other editors. Terminals without 24-bit colour get the closest 256 colours. The colours are made for dark backgrounds.
- **Not covered:** chat panels and desktop apps that don't show Claude Code's terminal interface.

## Install by hand

You need [Node.js](https://nodejs.org) 18 or later, and a [Nerd Font](https://www.nerdfonts.com) if you want the icons.

```sh
git clone https://github.com/hakupao/agent-statusline
cd agent-statusline
node scripts/preview.mjs   # see it in your terminal first
node install.mjs
```

| Option | Effect |
|---|---|
| `--no-icons` | plain symbols; `--icons` switches back |
| `--replace` | replace a status line that something else installed |
| `--uninstall` | remove it and restore the previous one |

## Make it yours

Everything is in `statusline.mjs` in your Claude Code config folder, usually `~/.claude`. Ask Claude for what you want, for example "make the status line blue and drop the version number", or edit it yourself:

- **Colours** are the `C` object at the top.
- **Segments** are built in `rows()`. The first number in `seg(…)` says how long a segment survives when space runs out.
- **Colour depth** is detected. To set it, add `--color=truecolor`, `--color=256` or `--color=none` to the command in `settings.json`. `NO_COLOR` works too.

## Good to know

- **Privacy:** the script reads what Claude Code gives it and runs `git status`. It makes no network requests.
- **Tokens:** a status line runs locally and uses none.
- **Orca:** the [Orca](https://github.com/stablyai/orca) app uses the status line command to read usage limits. This script passes the data on, so that keeps working.

## Ideas for later

More themes, and support for other coding agents such as Codex and Antigravity.

## License

[MIT](LICENSE)
