<div align="center">

<img src="./icon.png" width="84" height="84" alt="Octop Board Icon" />

# Octop Board

**[Octop](https://github.com/TencentCloud/Octop) 向けマルチエージェント統合コントロールパネル・セッション監視・非同期タスクボード・音声アナウンス拡張機能**

[![Release](https://img.shields.io/github/v/release/ideshun/octop-board?style=flat-square)](https://github.com/ideshun/octop-board/releases)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg?style=flat-square)](./LICENSE)
[![Python](https://img.shields.io/badge/Python-3.11+-3776AB?style=flat-square&logo=python&logoColor=white)](https://www.python.org/)
[![Zero-Patch Extension](https://img.shields.io/badge/Octop-octop.extensions-000000?style=flat-square)](https://github.com/TencentCloud/Octop)

[English](./README.md) | [简体中文](./README.zh-CN.md) | 日本語

</div>

---

## 概要

**Octop Board** は、**Octop** 本体コードを一切変更せずに導入できるサーバー拡張機能およびエージェント用ツールセットです。非同期タスクボード、全エージェントのリアルタイムセッション監視、AI タスク分解・文章推敲、イベント駆動の音声アナウンスを単一の操作画面に統合します。

> **設計思想**：Hermes Agent のタスクキュー・自動トリアージ分解や、OpenClaw エコシステムのマルチエージェント運用ダッシュボードといった先進的な設計知見を参考にしつつ、Octop 標準の `octop.extensions`、JWT 認証、`AppRuntime`、`VoiceManager` にネイティブ適合させました。

### プレビュー

![Octop Board プラグインアプリ プレビュー](https://raw.githubusercontent.com/ideshun/octop-board/main/docs/screenshots/octop-board-plugin-app.png)

---

## 主な機能

- **本体無改変のネイティブプラグインアプリ統合**：`plugin.yaml` に `apps: [board]`（単一ファイル同梱のサンドボックス `iframe` アプリ）を宣言し、標準 Octop へ一切パッチを当てずにサイドバー「アプリ → ボード」（`/apps/board/board`）へ統合。カスタムナビゲーションやアプリ単位の権限管理に対応しつつ、従来の `/board/` 直接アクセスも維持します。ワンタイム WS チケット（`/api/board/ws-ticket`）と差分ポーリング自動フォールバック（`/api/board/sync`）により安定したリアルタイム同期を実現します。
- **7 カラム非同期タスクボード＆AI トリアージ分解**：
  - 視認性の高い **2 段グリッド表示**（上段：`Triage / Todo / Ready / In Progress`、下段：`Review / Blocked / Done`、各列独立スクロール・単段切替・ドラッグ＆ドロップ対応）。
  - `Triage` カラムの大きな目標を AI が依存関係付きの子タスクへ自動分解。
  - タスク説明の **AI 推敲**、プロバイダー別モデル選択、Markdown プレビュー、レビュー時の読み取り専用保護＆指示付き再割り当てに対応。
  - 各カードは標準の Octop Dashboard スレッドに紐づき、実行履歴を完全投影して `/chat/{agentId}/{threadId}` からそのまま引き継ぎ可能です。
- **リアルタイム・セッション監視＆テレメトリ**：全エージェントの稼働状況、進行中および最近の会話一覧、トークン消費量、Cron 稼働状況を一元把握し、任意の会話からワンクリックでタスクカード化できます。
- **イベント駆動の音声アナウンス**：Octop サーバー側 TTS（`POST /api/voice/tts`）を優先利用し、未設定時や障害時はブラウザの Web Speech API へ自動フォールバック。エージェント別ボイス指定、P0/P1/P2 優先度制御、バースト統合ウィンドウ、静音時間帯に対応します。

---

## インストール

### 1. Octop Marketplace からインストール（推奨）

Octop のプラグインマーケットから **Board** をインストールします。同梱の `requirements.txt` により、対応する [`octop-board`](https://pypi.org/project/octop-board/) Python バックエンドが Octop の環境へ自動インストールされます。初回インストールまたはバックエンド更新後は Octop を再起動し、**`http://<Octopホスト>:<ポート>/board`** を開いてください。

手動インストールする場合は、Octop と同じ Python 仮想環境に拡張機能をインストールします：

```bash
# PyPI からインストール（手動インストールの推奨方法）
uv pip install --python /path/to/octop/.venv/bin/python octop-board==0.3.1

# GitHub Release の Wheel からインストール
uv pip install --python /path/to/octop/.venv/bin/python --no-deps \
  https://github.com/ideshun/octop-board/releases/download/v0.3.1/octop_board-0.3.1-py3-none-any.whl

# ローカルソースからの開発インストール
uv pip install --python /path/to/octop/.venv/bin/python --no-deps -e ./octop-board
```

手動でバックエンドをインストールした後は Octop を再起動してください。

### 2. プラグインアプリ＆エージェント用ツールプラグインのインストール（推奨）

サイドバーの「アプリ → ボード」（`/apps/board/board`）を有効化するとともに、`board_list / board_show / board_create / board_comment / board_block / board_complete` の 6 ツールをエージェントへ提供します。

- **ダッシュボードから**：**管理 → プラグイン → URL からインストール** に [Releases](https://github.com/ideshun/octop-board/releases) の `octop-board-plugin-v0.3.1.zip` を指定します。
- **CLI から**：
  ```bash
  octop plugin install ./octop-board --force
  ```

---

## 設定と環境変数

**管理 → プラグイン → ボード → 設定** から運用パラメータを設定できます（`~/.octop/board.config.json` に保存。優先順位：**環境変数 > 設定ファイル > デフォルト**）。サイドバー配置やアクセス権限は Octop 標準のカスタムナビゲーションおよびロール権限で管理します。

| 設定項目 / 環境変数 | 説明 | デフォルト | 反映 |
| --- | --- | --- | --- |
| `OCTOP_BOARD_POLL_SECONDS`（`poll_seconds`） | バックグラウンドディスパッチャーのポーリング間隔（秒） | `3.0` | 即時ホットリロード |
| `OCTOP_BOARD_DB`（`db_path`） | SQLite データベースファイルの保存先 | `~/.octop/board.db` | 再起動が必要 |

---

## コミュニティ・お問い合わせ

QQ グループ：

- **Harness 交流**：`1032295728`
- **Octop 交流 & フィードバック**：`967323892`

---

## ライセンス

[MIT License](./LICENSE)
