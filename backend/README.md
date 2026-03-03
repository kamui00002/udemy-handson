# Backend (Azure Functions)

Event Grid トリガーで Blob ストレージの PDF を処理し、Cosmos DB に登録する Python Azure Functions です。

## 開発コンテナーで使う場合

リポジトリを **backend フォルダをルートにして**「Reopen in Container」で開くと:

- **postCreateCommand** で `.venv` 作成と `pip install -r requirements.txt` が自動実行され、コンテナ内の Linux 用に pymupdf などが入ります。
- **forwardPorts: 7071** で Azure Functions のポートがフォワードされます。
- **Azure Functions Core Tools (`func`)** はイメージに含まれないため、コンテナ内で次のいずれかでインストールしてください。
  - **Homebrew:** `eval "$(/home/linuxbrew/.linuxbrew/bin/brew shellenv)"` のあと `brew tap azure/functions && brew install azure-functions-core-tools@4`。PATH を通すため `echo 'eval "$(/home/linuxbrew/.linuxbrew/bin/brew shellenv)"' >> ~/.bashrc` を実行しておくと便利です。
  - **npm:** `npm install -g azure-functions-core-tools@4`（Node が入っている場合）。

起動は「ローカル実行」の手順と同じです。VS Code のタスクは `workspaceFolder` が backend になるため、そのまま F5 や `func start` が使えます。

## ローカル実行

### 1. 仮想環境の準備

```bash
python3 -m venv .venv
source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt
```

### 2. 起動方法

**VS Code から:**  
F5 または「Run and Debug」→「Attach to Python Functions」で `func host start` が走り、デバッグできます。  
`.vscode/tasks.json` で `PYTHONPATH` を設定済みです（Python 3.11 想定）。  
仮想環境が 3.14 の場合は `tasks.json` の `python3.11` を `python3.14` に変更してください。

**ターミナルから:**

```bash
source .venv/bin/activate
PYTHONPATH="$(pwd)/.venv/lib/python3.11/site-packages:$(pwd)/python-packages" func start
```

### 3. Event Grid のローカルテスト

`testpost/evgrid.http` で HTTP リクエストを送れます。

- **URL は小文字の `eventgrid` にすること:**  
  `http://localhost:7071/runtime/webhooks/eventgrid?functionName=EventGridTrigger`  
  （大文字 `EventGrid` だと 404 になる場合があります）
- ヘッダー: `Content-Type: application/json`, `aeg-event-type: Notification`
- 関数が起動している状態で「Send Request」を実行

## Azure へのデプロイ（func-rag-udemy-standard1）

### VS Code からデプロイする場合

1. Azure 拡張機能で Function App `func-rag-udemy-standard1` を右クリック → **Deploy to Function App**
2. デプロイが失敗したら「出力」パネルの「Azure Functions」ログでエラー内容を確認

### デプロイ失敗時の確認事項

| 確認項目 | 内容 |
|---------|------|
| **Python バージョン** | Azure の Function App の「設定」→「全般」で、ローカルの Python と一致しているか（例: 3.11） |
| **リモートビルド** | `.vscode/settings.json` の `azureFunctions.scmDoBuildDuringDeployment: true` で、Azure 側で `pip install -r requirements.txt` が実行されます。失敗する場合は [Azure ポータル](https://portal.azure.com) → 該当 Function App → 「デプロイ センター」→「ログ」でビルドエラーを確認 |
| **pymupdf** | Azure のランタイムは Linux のため、Azure 上でビルドすれば Linux 用のバイナリが入ります。ローカルでしかビルドしていないと本番で `invalid ELF header` になることがあります |
| **アプリ設定** | `local.settings.json` の値（`AZURE_OPENAI_*`, `BLOB_CONNECTION`, Cosmos 接続など）を Azure の「設定」→「アプリケーションの設定」に登録する |

### よくあるエラー

- **404 (Event Grid):** ローカルテスト時は URL を `.../eventgrid?functionName=...`（小文字）にすること
- **ModuleNotFoundError (pymupdf 等):** ローカルは `PYTHONPATH` または VS Code タスクの環境変数。Azure はリモートビルドまたはビルドログで依存関係エラーを確認
- **Deploy Failed:** 出力の「Azure Functions」で詳細を確認。Python バージョン不一致やリモートビルドの失敗が多いです
- **MissingDeploymentConfigException (deployment > storage):** 次の「デプロイ用ストレージの App Setting」を参照
- **Local python version '3.14.0' is different from...:** 次の「Python バージョンを合わせる」を参照

### デプロイ用ストレージの App Setting

`func azure functionapp publish` で次のエラーが出る場合:

```text
MissingDeploymentConfigException: functionAppConfig > deployment > storage is missing following configurations:
AppSetting name set in authentication > value does not exist.
```

この Function App はデプロイ先として **ストレージ Blob** を使っており、接続文字列を App Setting で参照しています。

1. [Azure ポータル](https://portal.azure.com) → Function App **func-rag-udemy-standard1** → **設定** → **環境変数**（アプリケーションの設定）
2. **+ 新しいアプリケーション設定** をクリック
3. **名前:** `DEPLOYMENT_STORAGE_CONNECTION_STRING`
4. **値:** デプロイ用 Blob コンテナが含まれるストレージアカウントの**接続文字列**  
   （`app.json` の `deployment.storage.value` で使っているストレージ `saragudemystandard1` の接続文字列。ストレージアカウント → **アクセスキー** から取得）
5. **OK** → **保存** してから再デプロイ

### Python バージョンを合わせる

Azure の Function App は **Python 3.11** で設定されています。ローカルが 3.14 だと警告・不整合の原因になります。

**推奨: ローカルを 3.11 に合わせる**

```bash
# pyenv を使う場合
pyenv install 3.11.9
pyenv local 3.11.9
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

その後 `func azure functionapp publish func-rag-udemy-standard1` を再実行。

**Azure を 3.14 にする場合（プレビュー利用時）**

Azure ポータルで Function App → **設定** → **全般** からランタイムを 3.14 に変更できる場合のみ。未対応ならローカルを 3.11 に合わせてください。

## 環境変数（local.settings.json）

- `AZURE_OPENAI_ENDPOINT`, `AZURE_OPENAI_API_KEY`
- `BLOB_CONNECTION`（ストレージ接続文字列）
- Cosmos DB 用の接続情報（`cosmos_service` で使用）

本番では Azure の「アプリケーションの設定」に同じキーで登録してください。
