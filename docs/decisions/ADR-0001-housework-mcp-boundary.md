# ADR-0001: Claude向け家事MCPの境界と初期機能

- 状態: 提案（Issue #32 のPRレビュー待ち）
- 日付: 2027-01-01
- 対象: Cloudflare上のリモートMCPと、既存Google Spreadsheetへの家事報告
- 先行条件: このADR承認後に限り、MCP実装Issueへ進む

## 背景

本番アプリのLINE BotはGoogle Apps Script（GAS）で稼働し、Google Spreadsheetを家事・家計データの保存先として使う。Cloudflare Worker/D1の既存試作はMCPではなく、LINE webhook処理とD1を持つ別実験である。MCP導入でLINE webhook URL、GASのLINE処理、Spreadsheetの既存タブ/列を置き換えない。

コードからは家事報告が `家事代_今月` のB:Fを使い、家事項目の参照に `支払金テーブル` を使うことが分かる。実シートのヘッダー、フォームの入力規則、書き込み時の全列形式はリポジトリから確定できない。実データには接続しない。

オーナーは、利用先がClaudeスマートフォンアプリからのリモートMCP接続であることを確認した。オーナーの現在の無料プラン環境ではカスタムMCPを1つだけ設定できるため、初期機能は1つのMCPエンドポイント配下にまとめる。この環境条件はアカウント/プランに関するオーナー確認であり、一般的なプラン仕様としては扱わない。

## 決定

### 実装の起点と分離

1. 現在の `feature/cloudflare-mcp` にあるWorker/LINE/D1試作コードは再利用しない。MCP実装用のクリーンなブランチは、GASの `main` を起点に作る。
2. 既存CloudflareブランチはこのADRでは削除・書き換えない。後続Issueを整理した上で、オーナーのレビューを経て移行する。
3. Cloudflare WorkerはClaudeスマートフォンアプリからHTTPSで接続するリモートMCPとし、MCP transportはStreamable HTTPを採用する。初期機能は1つのMCPサーバー設定だけで使えるよう、承認済みhousework toolsを単一エンドポイントにまとめる。LINE webhookのroute、返信、D1はMCP Workerに含めない。
4. MCPからSpreadsheetへ直接Google Sheets APIで接続せず、既存LINE GASプロジェクトとも分けた専用GASアダプターを置く。アダプターをGAS Webアプリとして別デプロイし、既存LINEのソース、URL、deployment ID、triggers、Script Propertiesには触れない。
5. アダプターは許可済みの家事操作だけを実装し、対象タブと必要列をコードで固定する。任意のSpreadsheet ID、タブ名、A1範囲、数式、SQL相当の入力は受け付けない。Spreadsheetのレイアウトは変更しない。
6. アダプターの実環境デプロイ前に、オーナーが実シートの列形式とGoogle Formの書き込み結果を照合する。照合が終わるまで実データへの書き込みを試さない。

### 初期MCPツール

| Tool | 入力の最小スキーマ | 出力 | 境界 |
|---|---|---|---|
| `record_housework_report` | `performed_by: person1 | person2`、`housework: string`（許可表に一致）、`performed_on: YYYY-MM-DD`、`request_id: UUID` | `{status, request_id, performed_on}`。1件だけ既存の月次シート形式へ追記。報告者は明示指定する |
| `list_housework_reports` | `from/to: YYYY-MM-DD`、任意の `performed_by`。期間は最大1か月 | `{items: [{performed_by, housework, performed_on}], truncated}`、最大100件 | 確認用の限定読み取り。支払額、個人ID、他タブ、全件無制限取得は返さない |

- `request_id` は意図的な1回の報告に対する安定した冪等性キーとし、Worker→GASの通信nonceとは分ける。同一ID/同一入力の再送は二重追記せず、同一ID/異なる入力は拒否する。保存方法と失敗後の照合をローカルテストで確認する。
- MCP認証済みユーザーと、報告対象者は別の情報である。モデルに報告者を推測させず、必ず引数で選ばせる。
- 既存行の編集・削除は初期範囲外。新規追記が安定した後、誤記訂正など必要性を確認して個別Issueにする。
- ClaudeのUIが書き込み前に確認を出す場合でも、それをサーバー側の認可・入力検証の代わりにしない。

### 認証と秘密情報

1. ClaudeスマートフォンアプリからMCP Workerへの認証はMCP HTTP authorization仕様に沿ったOAuth 2.1とする。Cloudflare Workers OAuth ProviderとGoogleログインを候補とする。実装Issueでは、対象アプリでOAuth round tripとremote Streamable HTTP接続を実機確認し、token audience/scopeも検証する。候補方式はその確認が終わるまで確定扱いにしない。
2. WorkerからGASアダプターへはHTTPSの署名付きリクエストを使う。署名には時刻と試行ごとに異なるnonceを含め、期限検証とnonce再利用拒否を実装する。安定したrequest_idは冪等性照合に別途使う。共有鍵はWorker SecretとアダプターのScript Propertiesへ登録し、URL queryへ入れない。
3. 未認証、期限切れ、不正署名、範囲外引数はデータ処理前に拒否する。認証されない場合はMCP tool一覧・呼び出しを許可しない。
4. Workerは個人名、LINE user ID、メッセージ本文、家事報告内容、token、署名をログへ出さない。運用ログはtool名、成否、status、相関IDに限る。GASアダプターも同じ方針とする。
5. Google Sheets APIの資格情報をWorkerへ持たせない。専用GASアダプターは実装上の操作を絞るが、GAS実行アカウント自体の権限を完全なタブ単位IAM境界とみなさない。コードレビュー、専用プロジェクト、Script Properties、最小のアカウント権限を使う。

## 無料枠と運用上限

- Cloudflare Workers FreeとWorkers KVの無料枠内での利用を前提とする。現在の公式上限はWorkersが1日100,000リクエスト、KVが1日100,000 read / 1,000 writeで、無料枠上限に達した操作は失敗する。Paid planへの自動移行や有料リソースの追加はしない。上限は変更され得るため、デプロイ前に再確認する。
- Google Apps Scriptの標準実行枠を使い、専用アダプターの実行量を小さく保つ。GASの利用枠・最大実行時間に達したときはエラーとして扱い、リトライで二重登録しない。
- Google Sheets APIはこの案では呼び出さない。Anthropic Messages APIのMCP Connectorもサーバー側では呼ばず、既存のClaudeクライアントから接続する。API従量課金やCloudflare Workers Paidを構成要件にしない。
- Cloudflare Workers/KVの無料枠・上限は[公式Workers料金](https://developers.cloudflare.com/workers/platform/pricing/)と[公式KV制限](https://developers.cloudflare.com/kv/platform/limits/)を参照。Google Sheets APIを将来比較する場合、そのAPI自体は[追加料金なし](https://developers.google.com/workspace/sheets/api/limits)だが、Spreadsheet全体への権限付与範囲を別途評価する。

## 主要リスクと対応

| リスク | 対応 |
|---|---|
| 実シートの列やForm入力規則がコード推定と異なる | 本番接続・deploy前にオーナーがヘッダー/サンプル行を照合。fixtureだけで自動テストする |
| 通信タイムアウト後の再送で同じ報告が重複する | request ID、GAS側排他、重複照合を実装し、同一ID再送テストを通す |
| GASアダプターの不備がSpreadsheetを誤更新する | 固定した1操作・固定タブ・型/値検証・変更前後のfixtureテストを行い、書き込み対象外の操作を持たせない |
| Claudeクライアント間でOAuth/MCP対応差がある | #34でClaudeスマートフォンアプリを対象としてOAuth/MCP接続を検証する。Inspectorやfixtureの成功は実アプリ接続の代替にせず、端末・アカウントが必要な確認はオーナーが実施する |
| 無料枠/クォータ変更や過剰なtool呼び出し | deploy前に現行値を確認し、一覧上限・入力/本文サイズ・実行回数を制限。枠超過はfail closed |
| 既存LINE Botへの回帰 | 既存GASプロジェクトとCloudflare LINE試作を変更・移植しない。MCPローカルテストでは外部サービスをstub化する |

## 段階

1. 本ADRをレビューする。#33以降のIssueを「クリーンなMCP Worker」「GASアダプター」「家事報告追記」「Claude OAuth」「ローカルCI/E2E」に合わせて更新する。
2. Cloudflare試作ブランチの既存コードを持ち込まずにMCP Workerを実装し、認証なしでは応答しないことをローカルテストする。
3. GASアダプターをstub/fake Spreadsheetで作り、列境界、入力検証、冪等性、エラー時の再送をテストする。
4. MCP toolを繋ぎ、Worker runtimeとMCP client fixtureによる正常/異常E2E、ログ検査をCIに入れる。
5. オーナーが列形式、GASデプロイ設定、Cloudflare/Claude接続の許容範囲を確認してから、個別のPRと承認手順で実環境確認を行う。GAS mainと既存LINE deploymentはオーナーのレビュー/merge以前に変更しない。

## 検証レイヤー

結果は次のレイヤーに分けてIssueとPRに記録する。

1. **ローカル/CI**: fixture、stub、Worker runtimeでprotocol、validation、認証境界、冪等性を再現する。外部サービスへの接続は行わない。
2. **Claude実機**: Claudeスマートフォンアプリから非本番endpointへ接続し、OAuthとtool discovery/callを確認する。ローカルテストの成功をこの結果として報告しない。アカウントや端末が必要ならオーナー手順を提示し、結果が返るまで未確認とする。
3. **Spreadsheet統合**: 使い捨てのテストSpreadsheetで読み書きと再送を確認する。実シートの列形式と対象行はオーナーが確認するまで本番接続しない。
4. **本番利用**: 上記結果と環境をオーナーが確認してから、別途明示した手順で承認する。コードmergeやdry-runだけで本番動作確認済みとはしない。

PRの確認結果には、どのレイヤーを実施したかと未実施の確認を明記する。

## 公式仕様

- [MCP Authorization](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization)
- [MCP Streamable HTTP transport](https://modelcontextprotocol.org/specification/2026-07-28/basic/transports/streamable-http)
- [Cloudflare Workers OAuth Provider](https://developers.cloudflare.com/agents/model-context-protocol/protocol/authorization/)
