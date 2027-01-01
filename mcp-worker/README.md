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
