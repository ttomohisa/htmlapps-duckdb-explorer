# DuckDB Explorer

[![GitHub Pages](https://github.com/ttomohisa/htmlapps-duckdb-explorer/actions/workflows/deploy-pages.yml/badge.svg)](https://github.com/ttomohisa/htmlapps-duckdb-explorer/actions/workflows/deploy-pages.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Single HTML](https://img.shields.io/badge/distribution-single%20HTML-0ea5e9)](https://ttomohisa.github.io/htmlapps-duckdb-explorer/)

[English README](README.md)

手元の DuckDB ファイルを開いて、テーブルの中身を見たり、読み取り専用の SQL を実行したりできます。別のファイルと構造を見比べたり、同じ注文番号の1件に絞って変更を確かめたりできます。アプリは HTML 1枚で動き、データベースを外部に送りません。

## 🚀 デモ

### [GitHub PagesでDuckDB Explorerを開く](https://ttomohisa.github.io/htmlapps-duckdb-explorer/)

Web版で読み込むのはアプリの HTML です。選んだデータベースは、HTML に同梱した DuckDB-Wasm が端末内で読み取ります。

[![注文サンプルを paid で絞り込み、一致した値を表示したPC画面](assets/screenshot.png)](https://ttomohisa.github.io/htmlapps-duckdb-explorer/)

サンプルの `main.orders` で `paid` を検索した画面です。該当する注文が50件に絞られ、各行の `paid` に色が付きます。スマートフォンでは一致した列をカード内に優先して表示します。[スマートフォンでの表示例](assets/screenshot-mobile.png)

## 主な機能

- **データベース概要** — テーブルを開く前にschema、table、view、列数、推定行数、ファイルサイズ、DuckDBバージョンを確認
- **読み取り専用データ閲覧** — 100行ずつ、最初・前・次・最後のページへ移動、検索、列フィルタ、ソート、LIST / STRUCT / MAPなどの詳細表示
- **必要な列だけ分析** — NULL、ユニーク数推定、数値統計、日付範囲、文字列長、よくある値を明示操作で確認
- **読み取り専用SQL** — `SELECT` / `WITH` / `VALUES` / `SHOW` / `DESCRIBE` / `DESC` / `EXPLAIN`を1文ずつ実行。SELECT系結果は最大1,000行
- **データ辞書HTML** — 渡したいテーブルやビューだけを選び、列名・型・NULLの可否をまとめて保存。ビューのSQLや分析結果を含む詳細な辞書も作れます
- **DB構造比較** — 2つのDuckDBファイルについてschema / table / view / 列定義（列順を含む） / view SQL / 推定行数の差分を比較。全行の変更を探すのではなく、必要な1件はキーを指定して別に見比べられます
- **日本語 / 英語** — PC / スマートフォン対応
- **完全ローカル処理** — 配布HTMLに必要なruntimeを内包し、実行時CSPは`connect-src 'none'`

## すぐ使う

### Web版

[GitHub Pages版](https://ttomohisa.github.io/htmlapps-duckdb-explorer/)を開くだけで利用できます。インストールや登録は不要です。

### オフラインで使う

[最新の GitHub Release](https://github.com/ttomohisa/htmlapps-duckdb-explorer/releases/latest) から HTML を1つダウンロードし、Chrome または Edge で開きます。通常版と自己展開版には同じアプリとランタイムが入っています。注文データのサンプルも入っています。ダウンロードしたファイルの SHA-256 は添付の `SHA256SUMS.txt` で確認できます。

### 正式リリースと同じ単一HTMLをビルドする

Windowsで以下を実行します。

```bat
build-standalone.bat
```

このリリース準備フローでは、

1. PowerShell構文とrepository contractを確認
2. 固定したnpm依存lockを検証
3. 2つのDuckDB回帰fixtureを生成
4. `ttomohisa/htmlapps-duckdb-wasm-builder` **v0.1.2 GitHub Release**から固定済み`explorer-minimal` artifactを取得
5. Release ZIPのSHA-256、matched API / EH Worker / WASMのSHA-256、Builder manifest、browser smoke test結果を再検証
6. `dist/index.html` / `dist/index.self-extract.html`を生成
7. 生成物が固定Builder runtimeを使用し、実行時外部通信を許可していないことを確認

まで行います。

取得するBuilder Release URLとSHA-256は[`duckdb-wasm-runtime.lock.json`](duckdb-wasm-runtime.lock.json)に固定しています。初回ビルド時は固定依存とBuilder Release artifactの取得にネットワークを使います。以後はcacheを再利用できます。

生成した`dist/index.html`は`file://`で直接開け、実行時はネットワーク接続なしで利用できます。

## 使い方

[PCの起動画面を見る](assets/start-desktop.png)。操作や注意事項は右上の「？」から確認できます。バージョン、ライセンス、ビルド日時（UTC）はヘルプの末尾にあります。

1. 「ファイルを選択…」から自分の `.duckdb` / `.db` を開くか、画面にドロップします。「サンプルDBを開く」を選ぶと、同梱の注文テーブル `main.orders` が直接開きます。
2. 自分のファイルを開くと、**概要**にテーブルとビューが並びます。
3. `/` キーでテーブル・ビューの検索欄を開きます。`main.orders` のようにスキーマ名を含めて検索でき、Enter で先頭の候補を開くと値の検索欄に移ります。
4. 値の検索欄に `paid` と入力すると、全列を対象に行を絞り込み、一致箇所を強調表示します。金額の上下限や期間はフィルタで指定できます。列見出し、またはスマートフォンの「並べ替え」で表示順を変えられます。
5. 列の型は**列**で確認できます。NULL の数やよく出る値を知りたいときだけ、その列を分析します。
6. **SQL**では注文金額の合計などを `SELECT` で集計できます。元のデータは変更しません。
7. **概要**から、データ辞書の保存や、別のDBとの構造・レコードの比較ができます。

先頭100行を表示してから、必要なときに「件数を集計」または最後のページを選べます。日付と日時はセル・SQL結果・CSV・JSONで同じ形式を使います。注文日時の例は `2025-01-01T11:00:00` です。タイムゾーン付きタイムスタンプはUTCの `Z` 付きで表示します。`TIME WITH TIME ZONE` 型の元の時差を確認するには、SQLで `CAST(列名 AS VARCHAR)` を使います。

### CSV / JSON

結果の下にある「書き出す」から CSV または JSON を選びます。ページ移動と件数の集計も同じ場所で操作できます。

データ閲覧からのCSV / JSON保存は、読み込みに成功した現在のページだけが対象です。ページ移動・検索・フィルタ・並べ替えの処理中、読み込み失敗後、該当行がない場合は保存できません。日本語と英語を切り替えても、読み込み状態やエラーを保持します。失敗した場合は一覧から同じテーブルやビューを選び直して再読み込みできます。巨大なテーブル全体を意図せずブラウザーのメモリへ展開しないための仕様です。検索・読み込み中はページ移動できません。JSON保存とレコード詳細では、`__proto__`などの列名や入れ子のキーも保持します。

DECIMALは表示・詳細・CSV保存で精度と小数桁数を保持し、JSONでは文字列として保存します。入れ子のLIST / ARRAY / STRUCT / MAPにも対応します。BLOBは従来どおりバイナリとして扱います。

### 読み取り専用SQL

SQL は1文ずつ実行します。使えるのは `SELECT`、`WITH`、`VALUES`、`SHOW`、`DESCRIBE` / `DESC`、`EXPLAIN` です。先頭に `EXPLAIN` がある場合も「実行計画」を押せます。`SELECT 1 AS load` や `ORDER BY delete` のように、コマンドと同じ単語を別名や列名に使えます。名前の解釈があいまいな場合はダブルクォートで囲んでください。

データベースは読み取り専用で開きます。書き込み、テーブルや設定の変更、別の DB の接続、複数文の実行に加え、外部ファイルを読む `read_csv`、拡張機能を追加する `install_extension`、動的に SQL を実行する `query` などの呼び出しも実行前に拒否します。データ検索や SQL の結果が0行のときは、CSV・JSON に書き出せません。

SQL の履歴は保存されません。別のデータベースを開いたり、ページを再読み込みしたりすると消えます。

### データ辞書HTML

列の一覧を誰かに渡すときは、概要の「共有用の辞書」を開き、必要なテーブルやビューだけにチェックを付けて「HTMLを保存」を押します。最初はどれも選ばれていません。保存した `dictionary.html` はオフラインでも読めます。HTML に入るのは、選んだテーブル・ビューの名前（スキーマ名を含む）と、各列の名前・型・NULLの可否です。元のファイル名、件数、既定値、ビューのSQL、分析結果、実際の値は HTML の中にも残りません。たとえば ENUM 型は、選択肢の値まで載せずに型名だけを載せます。テーブル名や列名自体を外に出せない場合は、選択から外してください。

[テーブルを選ぶ画面](assets/dictionary-selection-ja.png) ／ [保存した辞書](assets/dictionary-report-ja.png)

自分で詳しく調べるときは、従来のデータ辞書も使えます。こちらにはファイル情報、列の既定値、ビューのSQL、今回実行した列分析が入ります。テーブルを丸ごと書き出すものではありませんが、既定値や分析の「よくある値」から実データが分かる場合があります。

### DB構造比較

2つ目のファイルは**概要**の比較ボタンから選びます。作業画面にドロップすると、比較ではなく、開いているデータベースの切り替えになります。構造比較では、各行の値ではなくテーブルや列の定義を読み取ります。続けて別の比較を試して失敗した場合、残っている結果には前回の比較であることが表示されます。

### 同じキーの1件を見比べる

「注文番号1の内容はどう変わった？」というときは、比較先のファイルを開いて「キーで1件を比較」を展開します。変更前は最初に開いたファイル、変更後は比較先です。対象はスキーマ名とテーブル名が両方のファイルで同じテーブルで、ビューは選べません。[変更前](test-data/browser-kitty-sample.duckdb)と[変更後](test-data/browser-kitty-sample-after.duckdb)のサンプルなら、テーブルに `main.orders`、キーに `order_id` を選んで `1` を入力してください。`status` は `paid` から `shipped` へ、`subtotal` は `24.35` から `20.00` へ変わっています。

キーは両方にある列から選びます。DuckDBが文字列として表示する値と完全に一致するものを探すので、英字の大小や空白も区別します。空文字を探すときは値を空欄にし、SQLのNULLを探すときはNULLの指定を使います。両方で1件ずつ見つかったときだけ、違いのある列が並びます。長い値も全体を比較しますが、極端に長い値は一部だけを表示します。該当なしと、同じキーが複数あって1件に絞れない場合は区別します。全行の差分を探す操作ではなく、元のファイルも変更しません。[注文番号1の比較画面](assets/record-lookup-ja.png)

## DuckDB-Wasm runtimeの出所

正式リリースではWASMファイルだけを取り出してnpm版Workerなどと混ぜません。`htmlapps-duckdb-wasm-builder` v0.1.2が同一buildとして生成した以下のmatched setを使います。

- `duckdb-browser.cjs`
- `duckdb-browser-eh.worker.js`
- `duckdb-eh.wasm`

GitHub Release ZIP自体のSHA-256を固定し、展開後もBuilder manifest、verification、browser smoke test、manifest hash、3ファイルすべてのSHA-256を再確認してから埋め込みます。

このGitHubアクセスは**ビルド時だけ**です。完成したDuckDB Explorerの実行時通信方針は変わらず、`connect-src 'none'`です。

Builder開発時は`build-standalone.ps1 -DuckDBWasmArtifactDir ...`でローカルartifactを明示できますが、正式CIとGitHub Pagesは`prepare-release.ps1`経由で固定したGitHub Releaseを使用します。

## GitHub Pages

GitHub Pages workflowもローカル正式ビルドと同じ`prepare-release.ps1`を使うため、固定したBuilder Release runtimeで生成されます。

1. リポジトリの **Settings → Pages → Build and deployment → Source** で **GitHub Actions** を選びます。
2. レビュー済みの PR を `main` にマージします。未タグの版を初めて Pages に載せる場合は、`main` から手動実行できます。手動実行では Release は作りません。

詳細は[docs/GITHUB_PAGES.ja.md](docs/GITHUB_PAGES.ja.md)を参照してください。

## 開発・ビルド構成

```text
.
├─ src/index.template.html
├─ dependencies.json
├─ dependencies.lock.json
├─ duckdb-wasm-runtime.lock.json        # Builder Releaseとhashを固定
├─ build-standalone.bat                 # 正式版と同じWindows build入口
├─ build-standalone.ps1                 # 低レベル開発用build engine
├─ test-data/
├─ scripts/
│  ├─ prepare-release.ps1
│  ├─ fetch-duckdb-wasm-runtime.ps1
│  ├─ verify-custom-duckdb-wasm.ps1
│  └─ check-release.ps1
├─ assets/
│  ├─ favicon.svg
│  ├─ screenshot.png
│  ├─ screenshot-en.png
│  ├─ screenshot-mobile.png
│  └─ start-desktop.png
└─ dist/
```

正式版確認・生成では`build-standalone.bat`を使ってください。内部では`prepare-release.ps1`を通り、固定したBuilder runtimeでbuildします。低レベルの開発用途では`build-standalone.ps1`を直接利用できます。

固定build inputを再取得する場合:

```bat
build-standalone.bat -ForceDownload
```

## プライバシー / 実行時通信

選んだ DB ファイルや検索語、フィルタ、SQL、実行履歴と結果は外部へ送りません。アクセス解析や利用状況の送信もありません。

実行時CSPは`connect-src 'none'`です。アプリが保存するのは表示言語だけです。ブラウザーで保存が許可されていなくても、その場で言語を切り替えられます。

npmやBuilder GitHub Releaseからの取得はビルド時処理であり、ユーザーがDuckDBファイルを扱う実行時処理とは分離されています。

## 制限

- DuckDBファイルは編集しません。
- 閲覧画面のCSV / JSON保存は現在表示中のpageのみです。
- SELECT系SQL結果の表示/保存は最大1,000行です。
- キーを指定する比較は1件ずつです。全行の追加・更新・削除を一覧にはしません。
- 列分析は自動全列scanではなく、明示的に選んだ列だけです。
- 詳細なデータ辞書には、実行した列分析の「よくある値」が入る場合があります。共有用の辞書には入りません。
- DuckDB version差やoptional extensionに依存するDBはブラウザー版で開けない場合があります。
- 大きなDBや重いview、検索、列分析、比較はCPU / memoryを多く使う場合があります。
- ダウンロードした HTML を直接開いたとき（`file://`）、ブラウザーによっては選んだファイルを読み取れないことがあります。その読み取りエラー（`NotReadableError`）に限り、32 MiB 以下ならメモリにコピーして読み取り専用で開き直します。これより大きい場合はコピーせず停止します。Chrome / Edge、または HTTPS 版で同じファイルを選び直してください。**32 MiB は通常のファイルサイズ上限ではありません。**
- 主対象はChrome / Edgeです。Firefox / Safariはbest-effortです。

## 依存関係

| Library / runtime | Version | License | 用途 |
| --- | ---: | --- | --- |
| DuckDB-Wasm API baseline | 1.32.0 | MIT | ブラウザーAPI互換性 |
| `htmlapps-duckdb-wasm-builder` `explorer-minimal` | v0.1.2 | DuckDB-Wasm / DuckDB由来 | 正式版で使うmatched API / EH Worker / WASM |
| `apache-arrow` | 17.0.0 | Apache-2.0 | Arrow結果のbrowser-side処理 |

詳細は[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)を参照してください。

## マージ後の自動リリース

リリース用の PR を `main` にマージすると通常版と自己展開版の HTML を一度だけビルドし、GitHub Pages に配置します。リリースする版では `app.config.json` のバージョンを上げ、`CHANGELOG.md` に同じ版の変更点を書きます。Pages の公開元は **GitHub Actions** に設定し、リリースを公開するジョブに書き込み権限が必要です。

Pages 上の両ファイルがビルド結果と一致したら、マージコミットに対応する `vMAJOR.MINOR.PATCH` タグで GitHub Release を公開します。配布物は HTML 2点と `SHA256SUMS.txt` です。ZIP はありません。

ビルドが成功して公開だけが失敗した場合は、**失敗したジョブだけ**を再実行してください。最初と同じファイルとビルド日時を使えます。文書だけのマージや手動実行で、タグが付いた版の Pages を別のビルドで上書きすることはありません。既存タグや同名の配布ファイルが一致しない場合も公開しません。

## リリース確認

リリース用 PR のマージ前に、`app.config.json` のバージョンが公開済みの版より新しく、変更履歴の見出しと一致することを確認します。`build-standalone.bat -ForceDownload` を実行し、[リリースチェックリスト](RELEASE_CHECKLIST.md)と[オフライン検証手順](VERIFY_OFFLINE.md)で動作を確認してください。

## Contributing

bug report / feature proposalはGitHub Issuesで受け付けます。[CONTRIBUTING.md](CONTRIBUTING.md)を参照してください。

## License

Copyright © 2026 ttomohisa

[MIT License](LICENSE)

### 表示状態の回帰テスト

Node.js 18 以降で、リポジトリのルートから `node --test` を実行します。リリースビルドはテンプレート、生成した両形式の HTML、ルートの配布用コピー `duckdb-explorer.html` を検証します。PR のブラウザーテストでは Chromium のデスクトップ幅とスマートフォン幅で実際の DuckDB ファイルを開き、検索、書き出し、SQL、構造比較、オフラインでのサンプル読み込みを確認します。

## バージョンとライセンス

ヘルプの「アプリ情報」で、このファイルの版、生成日時（UTC）、本体のライセンス全文とソースコードの入手先を確認できます。画面幅が820px以下のときも同じ場所から開けます。「バージョン情報をコピー」に含まれるのは公開ビルド情報だけです。入力内容やファイル名は含みません。同梱ソフトウェア・素材の利用条件は、各項目の原文と帰属表示をご確認ください。

## アクセシビリティ

スクリーンリーダーでテーブルとビューの一覧を識別でき、操作結果の通知も受け取れます。ナビゲーションの読み上げ名は選択した言語に合わせて切り替わります。
