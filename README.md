# Usako GAS

LINE Bot and scheduled jobs running on Google Apps Script. The bot uses the existing LINE Messaging API integration and Google Spreadsheet; this repository does not provision a replacement database or service.

## Source layout

- `main.js`, `classes/`, and `tasks/` are the Apps Script source.
- `appsscript.json` is the Apps Script manifest.
- `20270101/` is a local reference copy of the deployed project. It is intentionally excluded from Git and CI uploads. The current root source contains later fixes that are not in that snapshot.
- [Architecture and data layout](docs/architecture.md) describes the current code paths and Spreadsheet tabs.
- [Development and operations](docs/operations.md) describes tests, secrets, and automatic deployment.
- [AGENTS.md](AGENTS.md) contains persistent implementation guidance for contributors and coding agents.

## Local checks

Requires Node.js 26 or later. These checks run locally and do not connect to Apps Script or LINE:

```sh
npm run ci
```

## CI and Apps Script upload

`GAS CI` checks JavaScript syntax, manifest JSON, and date-boundary regression tests on pull requests and every push to `main`. `GAS Deploy` runs after GAS source changes reach `main`; it repeats the checks before upload. Documentation, test, and workflow-only changes do not deploy. A manual run of `GAS Deploy` from `main` is also available and requires `confirm_upload` to be `true`.

Changes are tracked in Issues and proposed through task-specific Pull Requests. The repository owner reviews and merges; the assistant does not merge. Before a PR, the full diff, CI, and available end-to-end checks are reviewed and reported. Complete all agreed end-to-end checks before merge. Checks requiring live GAS, LINE, or the owner's device are documented with steps and remain pending until verified. See [development and operations](docs/operations.md).

Configure these GitHub Actions repository secrets before using the upload action:

- `CLASP_SCRIPT_ID`: Script ID of the existing GAS project.
- `CLASP_DEPLOYMENT_ID`: Deployment ID of the existing LINE webhook web app. This lets clasp update that deployment while keeping its URL.
- `CLASPRC_JSON`: contents of the authorized clasp `.clasprc.json` for an account that can edit that project. Treat it as a credential and rotate it if exposed.

The deploy workflow stages only `appsscript.json`, `main.js`, `classes/`, and `tasks/` for `clasp push`, then updates the existing web app deployment with a new version. It does not pull from GAS, create a new deployment, or change the LINE webhook URL. `clasp push` replaces the remote script project's source with the staged files, so keep the GAS source set complete.

Enable the Apps Script API for the Google account used by clasp. The workflow updates the existing web app deployment only; it does not create or modify time-driven triggers, Script Properties, or spreadsheets. The deployment update keeps the existing LINE webhook URL.

## Cloudflare / MCP work

The former `feature/cloudflare-mcp` Worker/D1 code was an undeployed experiment and is discarded as an implementation base. [ADR-0001](docs/decisions/ADR-0001-housework-mcp-boundary.md) defines a clean Claude-facing MCP Worker and dedicated GAS adapter, isolated from the existing LINE bot. The Cloudflare branch is reset to this `main`-based tree before implementation; no existing LINE GAS source or deployment is replaced.
