<div align="center">

# agent-statusline

**モデル、git、コンテキスト、キャッシュ、利用上限、コストを、カラフルな 3 行で。**

[Claude Code](https://code.claude.com) 用のステータスラインです。ファイルは 1 つ、依存パッケージはありません。

[![test](https://github.com/hakupao/agent-statusline/actions/workflows/test.yml/badge.svg)](https://github.com/hakupao/agent-statusline/actions/workflows/test.yml)
![Node.js 18+](https://img.shields.io/badge/Node.js-18%2B-a6e3a1?labelColor=1e1e2e)
![依存パッケージ: 0](https://img.shields.io/badge/dependencies-0-89b4fa?labelColor=1e1e2e)
[![MIT](https://img.shields.io/badge/license-MIT-cba6f7?labelColor=1e1e2e)](LICENSE)

[English](README.md) · [简体中文](README.zh.md) · **日本語**

<img src="assets/hero.png" alt="Claude Code の入力欄の下に表示される 3 行のステータスライン。1 行目はモデルと git、2 行目はコンテキストとキャッシュ、3 行目は利用上限とコスト" width="900">

</div>

## 使い方

次の一文を Claude Code に貼り付けてください。

```text
Read https://raw.githubusercontent.com/hakupao/agent-statusline/main/INSTALL.md and install this status line for me.
```

Claude が環境の確認、インストール、動作テストを行い、最後にアイコンが正しく見えるかを質問します。設定ファイルは事前にバックアップされ、変更されるのは `statusLine` だけです。すでに別のステータスラインがある場合は、置き換える前に確認します。

**更新**するときは、同じ文をもう一度貼り付けてください。**アンインストール**するときは、「Claude Code の設定フォルダーにある `statusline-install.mjs --uninstall` を実行して」と Claude に頼んでください。元のステータスラインに戻ります。

## 表示内容

| 行 | 内容 |
|---|---|
| **1 · 現在の場所** | モデル、effort、thinking、fast モード · フォルダー · git のブランチと変更 · worktree · PR とレビュー状況 · agent · vim モード · 出力スタイル · セッション名 |
| **2 · この会話** | コンテキスト使用量 · キャッシュのヒット率と残り時間 · 追加・削除した行数 |
| **3 · 上限とコスト** | 5 時間・7 日間の利用上限とリセットまでの時間 · 支出上限 · コスト · 経過時間と API 時間 |

データがない項目は表示されません。

| git の記号 | 意味 | git の記号 | 意味 |
|:---:|---|:---:|---|
| `+` | ステージ済み | `✖` | コンフリクト |
| `●` | 変更あり | `↑` `↓` | リモートより進んでいる・遅れている |
| `?` | 未追跡 | `≡` | stash |

> [!NOTE]
> `ctx` の割合は、`/context` と同じく自動圧縮までの使用率です。ウィンドウ全体に対する割合と異なる場合は、`48% 191k · 19% of 1M` のように両方を表示します。

## ターミナルに合わせて調整

幅が狭いときは各項目が短くなり、優先度の低いものから消えるので、行が折り返されることはありません。Nerd Font がない場合は `--no-icons` を使ってください。

<div align="center">
<img src="assets/variants.png" alt="同じステータスラインの通常記号版、80 桁版、50 桁版" width="900">
</div>

- **OS**: Windows、macOS、Linux。
- **ターミナル**: Claude Code が動くターミナルならどれでも使えます。VS Code や JetBrains 製 IDE などの内蔵ターミナルも含みます。24 ビットカラーに対応していない場合は、最も近い 256 色で表示します。配色は暗い背景向けです。
- **対象外**: Claude Code のターミナル画面を表示しないチャットパネルやデスクトップアプリ。

## 手動インストール

[Node.js](https://nodejs.org) 18 以降が必要です。アイコンを表示するには [Nerd Font](https://www.nerdfonts.com) も必要です。

```sh
git clone https://github.com/hakupao/agent-statusline
cd agent-statusline
node scripts/preview.mjs   # まず自分のターミナルで見た目を確認
node install.mjs
```

| オプション | 動作 |
|---|---|
| `--no-icons` | 通常の記号を使う。`--icons` でアイコンに戻す |
| `--replace` | ほかのツールが入れたステータスラインを置き換える |
| `--uninstall` | 削除して、元のステータスラインに戻す |

## カスタマイズ

すべて Claude Code の設定フォルダー（通常は `~/.claude`）の `statusline.mjs` に入っています。「ステータスラインを青系にして、バージョン番号を消して」のように Claude に頼むことも、自分で編集することもできます。

- **色**: ファイル冒頭の `C` オブジェクト。
- **項目**: `rows()` の中で組み立てています。`seg(…)` の最初の数字が大きいほど、幅が足りないときも長く残ります。
- **色数**: 自動で判定します。指定する場合は、`settings.json` のコマンドの末尾に `--color=truecolor`、`--color=256`、`--color=none` のいずれかを追加してください。`NO_COLOR` にも対応しています。

## 補足

- **プライバシー**: Claude Code から渡されたデータを読み、`git status` を実行するだけです。ネットワーク通信は行いません。
- **トークン**: ステータスラインはローカルで動くため、トークンを消費しません。
- **Orca**: [Orca](https://github.com/stablyai/orca) はステータスラインのコマンドを使って利用状況を取得します。このスクリプトがデータを引き渡すので、そのまま使えます。

## 今後のアイデア

テーマの追加と、Codex や Antigravity などほかのコーディングエージェントへの対応。

## ライセンス

[MIT](LICENSE)
