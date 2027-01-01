# Usako Housework MCP Worker

Cloudflare WorkerのMCP専用routeです。既存のGAS LINE Bot、Spreadsheet、D1、Cloudflare LINE試作とは接続していません。

## ローカル確認

Node.js 26を使います。ここで動かすWorkerはローカルのworkerd runtimeで、Cloudflare本番へ接続・deployしません。

```sh
npm ci
npm test
npm run dev
```

endpointは `http://localhost:8787/mcp` です。現在はMCP protocolのroute骨組みのみで、toolは登録されていません。認証実装（#34）が終わるまで公開deployしないでください。

Originヘッダーは、設定がある場合に `MCP_ALLOWED_ORIGINS` のカンマ区切り完全一致で検証します。空の設定ではOriginヘッダーなしの要求だけを受け付けます。Claudeアプリが送るOrigin値は#34で実機確認してから設定してください。
