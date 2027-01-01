# Architecture and data layout

## Production request flow

```text
LINE Messaging API
  → GAS web app doPost(e)
    → postback: handlePostback_ → Housework / AccountBook
    → message: handleMessage_ → command routing
      → Purchase / Chat / Housework / AccountBook
    → LineMessagingApi → LINE reply or push endpoint
```

The entry point is `main.js`. Feature classes and batch jobs call `SpreadsheetApp` directly. `LineMessagingApi` sends HTTP requests through `UrlFetchApp`. Script Properties supply the LINE token, Spreadsheet URL, user IDs and names, form links, graph links, and images.

`appsscript.json` sets V8, `Asia/Tokyo`, and the web app access/execution configuration. The repository does not contain the deployed trigger definitions, current Script Properties, or live Spreadsheet contents. Schedule comments in `tasks/` are intended schedules, not verification of the live triggers.

## Spreadsheet tabs used by code

Column meanings below are inferred from the ranges/indexes used in the source. They have not been checked against live Spreadsheet headers. Preserve existing tab names and layouts unless the owner approves a coordinated data migration.

| Tab | Source usage |
|---|---|
| `家事代_今月` | B:F rows for housework reports and notification status; batches archive the tab under `家事代_YYYYMM` |
| `買い出しリスト` | A item, B completion marker |
| `うさこの言葉` | A contains candidate random replies |
| `家計簿_今月` | A:E variable costs: payer, year, month, category, amount |
| `家計簿_固定費` | A:C fixed-cost category, amount, payer |
| `家計簿_サマリ` | A contains category names; later columns contain month summaries and formulas |
| `支払金テーブル` | Housework payment lookup table used by the weekly summary |

## Batch functions

Apps Script time-driven triggers call top-level functions in `tasks/`:

- `noticeTrashday`, `deletePurchased`, `noticePaymentDay`
- `remindExpenseEntry`, `accountBookSummary`
- `noticeInputDoneHouseworks`, `remindInputDoneHouseworks`, `notifyHouseworkSummary`, `archiveHouseworks`

Some jobs clear, archive, or mark Spreadsheet rows after processing. Changes to these side effects need focused tests and careful review. Do not test by invoking a live trigger from CI.

## Separate Claude MCP service

The planned remote MCP service serves the Claude smartphone app and remains separate from production LINE handling. It uses one MCP endpoint for the initial housework tools, the existing Google Spreadsheet as the datastore, and a dedicated GAS adapter rather than direct Worker-to-Sheet access. It does not use the old Worker/D1 experiment as an implementation base. See [ADR-0001](decisions/ADR-0001-housework-mcp-boundary.md) for the architecture, assumptions, and verification requirements.

## Current test boundary

`npm run ci` parses the manifest, checks GAS JavaScript syntax, and runs local regression tests for calendar boundaries and the `NoticePaymentDay` message. Tests use Node's VM with stubbed GAS globals. They do not connect to GAS, Google Sheets, LINE, Cloudflare, or the Claude smartphone app. Local results must not be reported as live client or spreadsheet verification.
