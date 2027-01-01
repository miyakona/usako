# Usako GAS

LINE Bot and scheduled jobs running on Google Apps Script. The bot uses the existing LINE Messaging API integration and Google Spreadsheet; this repository does not provision a replacement database or service.

## Source layout

- `main.js`, `classes/`, and `tasks/` are the Apps Script source.
- `appsscript.json` is the Apps Script manifest.
- `20270101/` is a local reference copy of the deployed project. It is intentionally excluded from Git and CI uploads. The current root source contains later fixes that are not in that snapshot.

## Local checks

Requires Node.js 22 or later. These checks run locally and do not connect to Apps Script or LINE:

```sh
npm test
```

## CI and Apps Script upload

GitHub Actions checks JavaScript syntax, manifest JSON, and the GAS date-boundary regression tests on pull requests and pushes to `main`. Upload is a separate, manual `workflow_dispatch` action and only runs from `main` after the validation job passes.

Configure these GitHub Actions repository secrets before using the upload action:

- `CLASP_SCRIPT_ID`: Script ID of the existing GAS project.
- `CLASP_DEPLOYMENT_ID`: Deployment ID of the existing LINE webhook web app. This lets clasp update that deployment while keeping its URL.
- `CLASPRC_JSON`: contents of the authorized clasp `.clasprc.json` for an account that can edit that project. Treat it as a credential and rotate it if exposed.

The workflow stages only `appsscript.json`, `main.js`, `classes/`, and `tasks/` for `clasp push`, then updates the existing web app deployment with a new version. It does not pull from GAS, create a new deployment, or change the LINE webhook URL. Review the source and confirm the workflow's `confirm_upload` input before running it.

Enable the Apps Script API for the Google account used by clasp. The workflow uploads script source to the existing project; it does not create or modify time-driven triggers, Script Properties, spreadsheets, or deployments.

## Cloudflare / MCP work

The current `feature/cloudflare-mcp` Worker/D1 prototype is not the source for the MCP implementation and is not deployed. [ADR-0001](docs/decisions/ADR-0001-housework-mcp-boundary.md) proposes a clean Cloudflare Worker MCP, separate from the existing LINE bot, with housework report tools and a dedicated GAS adapter. The implementation branch will start from `main` after the ADR is reviewed; this PR does not delete or rewrite the existing prototype.
