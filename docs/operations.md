# Development and operations

## Checks

Use Node.js 26 or later locally. Run:

```sh
npm run ci
```

The same check runs in `GAS CI` on pull requests to `main` and pushes to `main`. It does not need GitHub Secrets and does not contact Google or LINE.

## Change and review flow

1. Create or update a GitHub Issue with scope and acceptance criteria.
2. Implement the change on a task-specific branch, add or update local regression tests, and update relevant documentation.
3. Before opening a PR, review the full diff, run `npm run ci`, and complete available end-to-end checks. Include results and any checks needing owner access in the PR.
4. Open a PR to `main` linked to the Issue. Wait for `GAS CI` and review its result. The assistant does not merge; the repository owner decides when to merge.
5. Before merge, complete all agreed end-to-end checks. For checks requiring the owner's phone, accounts, or live GAS/LINE access, provide steps and support the owner while they run them. Do not report these as complete until verified.
6. After the owner merges GAS source, `GAS Deploy` validates, uploads the complete GAS source set, creates a new version, and updates the existing web app deployment. Check that run and verify the affected behavior through the normal app.

Merging GAS source to `main` is production deployment. The owner's merge is the production approval point. The existing deployment ID is used so the webhook URL stays unchanged. The workflow does not modify Spreadsheet data, Script Properties, or time-driven triggers.

## End-to-end verification boundary

Local CI uses GAS stubs and does not reach GAS, Google Sheets, LINE, or Cloudflare. It verifies code paths that can be simulated in the repository, but does not prove live webhook, trigger, permission, or Spreadsheet behavior. For changes affecting those integrations, maintain an explicit checklist in the PR. If live verification requires the owner's device or credentials, leave merge pending until the owner completes those steps with assistance. Never place tokens, IDs, or private data in Issues, PRs, or logs.

## Manual deployment fallback

`GAS Deploy` can be started manually from GitHub Actions on `main`. `confirm_upload` defaults to `false`; set it to `true` only when intending to update the live GAS deployment. This uses the same validation and upload steps as the automatic path.

## GitHub Actions Secrets

The deployment workflow expects these repository secrets; their values are intentionally not documented here:

- `CLASP_SCRIPT_ID`
- `CLASP_DEPLOYMENT_ID`
- `CLASPRC_JSON`

Do not put credentials or IDs in this repository. Never run clasp pull/push from a development machine. `GAS Deploy` stages only the checked-in GAS source directories, excluding the local `20270101/` copy and Cloudflare source.

## If a deployment fails

1. Open the failed `GAS Deploy` run and identify whether validation, clasp upload, or existing-deployment update failed.
2. Do not retry a partially failed deployment blindly. Check the run logs and correct the configuration or source first.
3. If the upload succeeded but deployment update failed, the active web app still points at its prior version. Re-run `GAS Deploy` after confirming the secrets and deployment ID.
4. To revert an application change, revert the source commit through a reviewed pull request. The normal merge flow will validate and deploy the reverted source.
