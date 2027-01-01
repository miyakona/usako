# Usako GAS

LINE Bot and scheduled jobs running on Google Apps Script. The bot uses the existing LINE Messaging API integration and Google Spreadsheet; this repository does not provision a replacement database or service.

## Source layout

- `main.js`, `classes/`, and `tasks/` are the Apps Script source.
- `appsscript.json` is the Apps Script manifest.
- `20270101/` is a local reference copy of the deployed project. It is intentionally excluded from Git and CI uploads. The current root source contains later fixes that are not in that snapshot.

## Local checks

Requires Node.js 26 or later. These checks run locally and do not connect to Apps Script or LINE:

```sh
npm test
```

## CI and Apps Script upload

GitHub Actions checks JavaScript syntax, manifest JSON, and the GAS date-boundary regression tests on pull requests. Changes to GAS source merged or pushed to `main` run the same checks and automatically upload the source and update the existing web app deployment. Documentation, tests, and workflow-only changes do not deploy. A manual `workflow_dispatch` run from `main` is also available and requires `confirm_upload` to be `true`.

Configure these GitHub Actions repository secrets before using the upload action:

- `CLASP_SCRIPT_ID`: Script ID of the existing GAS project.
- `CLASP_DEPLOYMENT_ID`: Deployment ID of the existing LINE webhook web app. This lets clasp update that deployment while keeping its URL.
- `CLASPRC_JSON`: contents of the authorized clasp `.clasprc.json` for an account that can edit that project. Treat it as a credential and rotate it if exposed.

The workflow stages only `appsscript.json`, `main.js`, `classes/`, and `tasks/` for `clasp push`, then updates the existing web app deployment with a new version. It does not pull from GAS, create a new deployment, or change the LINE webhook URL.

Enable the Apps Script API for the Google account used by clasp. The workflow updates the existing web app deployment only; it does not create or modify time-driven triggers, Script Properties, or spreadsheets.

## Cloudflare / MCP work

Cloudflare Worker and D1 code is kept on the `feature/cloudflare-mcp` branch for future MCP work. The `main` branch is for the GAS application.
