# GitHub Pages公開ガイド

DuckDB Explorerには `.github/workflows/deploy-pages.yml` が含まれており、固定依存から単一HTMLを再ビルドして `dist/` をGitHub Pagesへ公開します。

## 初回設定

1. リポジトリの **Settings → Pages** を開きます。
2. **Build and deployment** の **Source** を **GitHub Actions** にします。
3. レビュー済みの PR を `main` にマージします。未タグの版を初めて Pages に載せる場合は `main` から手動実行できます。手動実行では Release は作りません。

このワークフローは `scripts/prepare-release.ps1` を実行し、固定した DuckDB ランタイムで通常版と自己展開版の HTML をビルド・検証します。成功後にリポジトリの Pages 設定を確認し、有効な場合は既存タグとの整合を確認したうえで `dist/` を公開します。文書だけのマージや手動実行でビルド日時が変わっても、タグが付いている版の Pages を上書きすることはありません。`main` でバージョンを上げた場合は、このビルドの両方の HTML を GitHub Release にも使います。Pages で公開中の両ファイルと照合してからマージコミットのタグと配布ファイルを公開します。Pages のデプロイ成功だけではリリース完了とは判断できません。

## 公開URL

`https://ttomohisa.github.io/htmlapps-duckdb-explorer/`

## 完全ローカル処理について

GitHub Pages版を開くときは最初のHTML取得が発生します。読み込み後、ユーザーが選択したDuckDBファイルはブラウザ内で処理され、アプリから外部へアップロードされません。生成HTMLは `connect-src 'none'` を使用し、アプリの実行時処理で外部HTTP / HTTPS / WebSocket接続を行いません。

ネットワークを完全に切って使う場合は、生成済みの `dist/index.html` を直接開いてください。

## トラブルシューティング

Pages 公開後にリリースのジョブだけが失敗した場合は、その実行の**失敗したジョブだけ**を再実行します。最初からビルドし直すとビルド日時が変わり、公開途中の配布ファイルと一致しなくなることがあります。タグの付け替えは不要です。

workflowでPages未設定と表示された場合は初回設定を確認し、workflowを再実行してください。ビルドに失敗した場合はWindowsで `build-standalone.bat` を実行し、最初に報告されたrelease / build checkを修正してから再度公開します。
