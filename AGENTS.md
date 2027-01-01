# Repository guidance

## Product and source of truth

- The production app is Google Apps Script (GAS). `main.js`, `classes/`, `tasks/`, and `appsscript.json` are its complete source set.
- `main` is the production GAS line. Cloudflare Worker/D1 exploration stays on `feature/cloudflare-mcp`; it is not a replacement for the LINE bot and must not be merged wholesale into `main`.
- `20270101/` is an ignored local reference copy. The root source includes later fixes; never overwrite root files from that snapshot as a batch.
- Preserve the existing LINE webhook URL, Script Properties, time-driven triggers, spreadsheets, and sheet names. These runtime settings are not represented completely in Git.

## Implementation workflow

- Communicate with the repository owner in Japanese by default, including progress updates, questions, Issues, Pull Requests, and verification reports, unless the owner asks for another language.
- Before implementing a task, create or update a GitHub Issue that records scope and acceptance criteria. Work on a task-specific branch and open a Pull Request that links the Issue.
- Do not commit directly to `main`, merge a Pull Request, or trigger production deployment on the owner's behalf. The repository owner reviews and merges PRs after reviewing the change and verification report.
- Before opening a PR, perform a self-review of the complete diff, run `npm run ci`, and carry out the available end-to-end checks. Record each check and its result in the PR.
- Before the owner merges, all agreed end-to-end checks must be complete. If a check needs the owner's phone, account, or live GAS/LINE access, provide exact steps and wait for the owner to run it; help diagnose any result before merge.
- Make changes in small, reviewable commits. Continue independent implementation and documentation work without pausing for routine design choices; ask only when behavior or an external side effect cannot be inferred safely.
- Keep domain logic testable without SpreadsheetApp, UrlFetchApp, or a live GAS project. CI must not access LINE or Google services.
- Follow the [LINE Messaging API reference](https://developers.line.biz/ja/reference/messaging-api/) when changing LINE API calls.
- Run `npm run ci` before committing. Update docs when behavior, data layout, configuration, or release steps change.
- Use Node.js 26 in CI. Node 26 is the workflow/test runtime; GAS itself runs on the V8 runtime declared in `appsscript.json`.
- Do not add paid services as a prerequisite. Keep Google Sheets as the existing application datastore.

## Deployment and secrets

- A pull request to `main` runs `GAS CI`. A push to `main` that changes GAS source runs `GAS Deploy`, which validates, stages only the complete GAS source set, pushes it with clasp, and updates the existing web app deployment. Since the owner merges, only the owner's merge decision starts that production path.
- Do not run `clasp pull` or upload directly from a development environment. Do not create a new deployment or change the LINE webhook URL.
- `GAS Deploy` is a production operation. Its automatic trigger is an explicit project setting: merging GAS source to `main` updates the live existing deployment. Manual dispatch requires `confirm_upload: true`.
- Never read, print, commit, or copy credential values. `.clasp.json`, `.clasprc.json`, Script IDs, Deployment IDs, and Script Properties must not be committed. Configure CI credentials as GitHub Actions Secrets.
- Keep `20270101/` local and excluded from the staged deploy source. `clasp push` replaces the remote script source with the staged files.

## Cloudflare / MCP direction

- The target user is the owner using the Claude smartphone app with a remote MCP server. The owner reports that the current free-plan environment allows one custom MCP configuration, so the first release must fit behind one configured MCP endpoint.
- Keep the MCP service separate from the LINE bot and use the existing Spreadsheet only through a dedicated GAS adapter. Do not reuse or wholesale merge the old Worker/D1 experiment.
- Follow [ADR-0001](docs/decisions/ADR-0001-housework-mcp-boundary.md) for transport, OAuth, narrow housework tools, data boundaries, cost, and verification layers.
- Local Worker tests and CI do not prove Claude app compatibility or spreadsheet behavior. Record app/device and live-service verification separately, and wait for owner-run checks when required.
- Any write tool must require explicit intent and narrow, validated inputs. Do not expose the anonymous LINE webhook as an MCP tool endpoint.
