# Publishing `@asteby/metacore-*` packages

End-to-end guide for releasing packages from this monorepo. Changesets and GitHub Actions automate publication where npm policy permits; staged releases require a maintainer to approve them.

> **Release safety:** `scripts/publish-staged.mjs` checks the exact version at the public npm registry, verifies the packed archive against npm’s SHA-512 integrity and checks that the tarball is accessible, with bounded retries after `npm publish`. A successful command alone is not proof of publication. Only a verified direct publication can create a local git tag and emit `New tag:` for changesets/action to push.
>
> npm may require a staged release. Staged packages and known stage conflicts are reported as pending, with no tag; the job exits nonzero until the release is public. A failed `npm stage list` means its status is unknown, not that no stage exists. The script can still try publishing: npm rejects a duplicate staged version with 409, which is reported as pending. A new package is blocked when an internal workspace dependency's current version is not yet public, even if an older dependency could satisfy its range.
>
> `NPM_STAGE_TOKEN` is provided only to the staging fallback, not to the direct publish or `npm stage list`. OIDC supports publish and stage publish, but npm does not support OIDC for stage list or approval. See [npm trusted publishing](https://docs.npmjs.com/trusted-publishers/).
>
> Re-running after approval recognizes the public version but does not invent a tag: it cannot prove which commit produced an already published tarball. A maintainer must verify its origin and create the tag at the original release commit. Existing incorrect tags are not modified automatically.

## Table of contents

- [TL;DR](#tldr)
- [Prerequisites](#prerequisites)
- [The release workflow](#the-release-workflow)
- [Approving staged packages](#approving-staged-packages)
- [Durable alternative: trusted publishing (OIDC)](#durable-alternative-trusted-publishing-oidc)
- [Authoring a changeset](#authoring-a-changeset)
- [Pre-releases (next / beta / rc)](#pre-releases-next--beta--rc)
- [Linked and ignored packages](#linked-and-ignored-packages)
- [Troubleshooting](#troubleshooting)
- [References](#references)

## TL;DR

1. Change code in `packages/*`.
2. Run `pnpm changeset` and pick the bump (patch / minor / major) per affected package.
3. Commit the generated `.changeset/*.md` alongside your code in a PR.
4. When your PR merges to `main`, the **Release npm packages** workflow opens (or updates) a `chore(release): version packages` PR.
5. Merging that "Version Packages" PR triggers `scripts/publish-staged.mjs`: it attempts direct publication and verifies it on npm; if npm requires staging, a maintainer approves the staged version with 2FA (see [Approving staged packages](#approving-staged-packages)).
6. Renovate bots in consumer host applications pick up the new versions and open PRs. Patch / minor bumps auto-merge; majors await human review.

## Prerequisites

- Configure the npm trusted publisher for `release-npm.yml` and the permitted operations. If using the token-based staging fallback, configure `NPM_TOKEN` with appropriate staging permission; it is not used for the direct publish or stage-list check.
- **Repo permissions:** the workflow declares `contents: write`, `pull-requests: write`, and `id-token: write`. Make sure "Allow GitHub Actions to create and approve pull requests" is enabled in repo Settings → Actions → General.
- **pnpm 10+** locally (matches CI). The root `packageManager` field is authoritative.
- **Node.js 20+** locally.

## The release workflow

File: [`.github/workflows/release-npm.yml`](../.github/workflows/release-npm.yml).

It runs on every push to `main`:

- If the push **contains** `.changeset/*.md` files not yet versioned, [`changesets/action@v1`](https://github.com/changesets/action) opens or updates a single PR titled `chore(release): version packages` whose diff bumps `package.json` versions and moves the changesets into `CHANGELOG.md`.
- If the push **is** that PR being merged (so no changesets are left), the action runs `node scripts/publish-staged.mjs`. It checks each public version on the public registry, packs with pnpm, tries direct OIDC publication, and uses staged publication only when npm requires it. Unconfirmed versions, pending stages and errors make the job fail; verified direct publications can still be tagged by changesets/action.

The action reads [`.changeset/config.json`](../.changeset/config.json) for scope, access (`public`), linked packages, and base branch.

## Approving staged packages

1. Check the workflow summary. `Preparados` and `Ya tenian etapa pendiente` are **not published**; npm approval is still required. A 409 explicitly reporting a previously staged version also appears as pending, even if stage listing failed. The job remains red while pending or unverified.
2. Review and approve at <https://www.npmjs.com> → *Staged Packages*, or use an interactive maintainer session with `npm stage list <pkg>` and `npm stage approve <stageId>`. Approval can require 2FA. Do not provide credentials to CI logs or scripts.
3. Re-run the workflow after approval to confirm registry visibility and continue dependent packages. A package already public is skipped; it is not tagged automatically because its originating commit cannot be inferred safely. Verify the artifact and original release commit before creating any missing tag. Never delete or move an existing tag as part of this recovery.

**Unconfirmed after `npm publish`:** a success exit code followed by persistent 404 or registry errors is reported as a failure, with no tag and no automatic staging retry. Investigate npm's staging queue, registry state and CI logs before retrying. An existing incorrect git tag or GitHub Release also needs separate manual review.

Locally: `pnpm release:stage -- --dry-run` (or `DRY_RUN=1`) lists what would be staged without staging anything.

## Durable alternative: trusted publishing (OIDC)

npm [trusted publishing](https://docs.npmjs.com/trusted-publishers) lets the workflow authenticate with a short-lived OIDC identity instead of a stored token. Direct publishing still depends on each package’s trusted-publisher and npm policy; some configurations require staging and approval. The workflow already has `permissions: id-token: write`. Per package (all `@asteby/metacore-*`):

1. npmjs.com → the package → *Settings* → *Trusted publisher* → GitHub Actions: organization/user `asteby`, repository `metacore-sdk`, workflow filename `release-npm.yml` (no environment unless one is added).
2. Configure the trusted publisher for each package; check npm’s current rules for configuring new packages.
3. No hace falta tocar el workflow: el script ya intenta OIDC primero. Con `scripts/npm-trust-all.sh` se configuran los paquetes (usa `--allow-stage-publish` ademas de `--allow-publish`). npm CLI >= 11.5.1 es requisito (el workflow instala npm 11) y la provenance se genera sola.
4. Once every package is configured, delete the `NPM_TOKEN` secret and keep `scripts/publish-staged.mjs` only as a fallback.

## Authoring a changeset

```bash
pnpm changeset
```

Pick:

- **Which packages changed.** Space to toggle, enter to confirm.
- **Bump level.**
  - `patch` — bug fix, docs, internal refactor with no API change.
  - `minor` — new backwards-compatible feature.
  - `major` — breaking change. Triggers consumer-side human review via Renovate.
- **Summary.** Goes straight into the CHANGELOG. Write it for humans, not for git history. Imperative voice ("add", "fix", "remove"), one line, ideally under 80 chars.

Commit the generated `.changeset/*.md` in the same PR as your code. Reviewers eyeball both the change and the bump.

## Pre-releases (next / beta / rc)

Use the `pre` mode when you want to ship from `main` without going stable:

```bash
pnpm changeset pre enter next
pnpm changeset        # author changeset as usual
# ...merge PRs to main, each publishes as e.g. 0.3.0-next.0, 0.3.0-next.1
pnpm changeset pre exit
```

While in pre mode the release workflow publishes with the `next` dist-tag, so `pnpm add @asteby/metacore-ui@next` opts in. Exit pre mode before the stable release PR.

For an isolated channel (e.g., `beta`), use `pnpm changeset pre enter beta`.

## Linked and ignored packages

`.changeset/config.json` configures two important constraints:

- `linked: [["@asteby/metacore-ui", "@asteby/metacore-theme"]]` — UI and theme **must** version together. They share a design contract; bumping one alone breaks consumers.
- `ignore: []` — every public package participates in the publish flow. (Past constraint: `starter-core` and `create-metacore-app` were marked `private` and ignored; both are now public.)

Do not edit these without understanding the downstream effect on consumers.

## Troubleshooting

- **"Version Packages" PR never opens.** No unversioned `.changeset/*.md` files on `main`. Run `pnpm changeset` and push.
- **Publish step shows `E_STAGE_REQUIRED`, `E403` or `E404`.** Check the complete npm error and publishing permissions. A staged version requires approval in *Staged Packages*; an authentication or registry error alone does not prove one exists.
- **`npm stage list` fails with 401.** The workflow does not pass `NPM_STAGE_TOKEN` to this command, and npm does not support OIDC for stage list. This error does not establish whether the staging secret is valid. Inspect stages using a maintainer session; diagnose publish and stage-publish errors separately.
- **Publish succeeds for some packages but skips others.** Check the package's `"private": true` flag and that `.changeset/config.json` `ignore` array doesn't list it.
- **Linked packages drifted.** `@asteby/metacore-ui` and `@asteby/metacore-theme` must bump together. The `linked` array enforces this — don't remove it without understanding the downstream effect on consumers.
- **`pnpm install` fails in CI with `ERR_PNPM_LOCKFILE_BROKEN`.** The lockfile is regenerated via `--frozen-lockfile=false`. If it persists, delete `pnpm-lock.yaml` locally, reinstall, commit.
- **Version Packages PR has merge conflicts with `pnpm-lock.yaml`.** Close it. The next push to `main` regenerates a clean one.
- **Consumer app didn't get a Renovate PR.** Confirm the consumer's `renovate.json` matches [`renovate-consumer-template.json`](./renovate-consumer-template.json) and that Renovate is installed on the consumer repo (`github.com/apps/renovate`).

## References

- Changesets docs: <https://github.com/changesets/changesets>
- changesets/action: <https://github.com/changesets/action>
- Consumer Renovate template: [`renovate-consumer-template.json`](./renovate-consumer-template.json)
- Consumer integration guide: [`CONSUMER_GUIDE.md`](./CONSUMER_GUIDE.md)
