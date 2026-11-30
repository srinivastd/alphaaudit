# AlphaAudit roadmap

First draft for [alphaaudit.net](https://alphaaudit.net). The git history is short (the repo starts in April 2026 and is mostly edits to one HTML file), so the principles below are read off the live page and off [PR #2](https://github.com/srinivastd/alphaaudit/pull/2). The owner should correct them before treating this file as settled.

Merging to `main` auto-deploys to Vercel production. This document does not authorize a merge.

## Vision and non-goals

AlphaAudit scores public market predictions by named experts and influencers against what the market did. Where a 13F or an equivalent holdings file exists, a call is also marked aligned or divergent from the disclosed book. The public site is a static dashboard: a leaderboard, a timeline, a profile, and the rule that produced the score.

Principles:

1. **The ledger is the product.** A prediction is a sourced quote, an instrument, a date, a direction, and a status. Commentary is secondary to the row.
2. **One scoring function.** A hit is a move of more than 10% in the predicted direction, inside 12 calendar months, anniversary included. `lib/scoring.js` (added in PR #2) is that rule. Anything that sets or updates a status uses it. The page counts the stored status. An editorial exception is a field on the row, visible in review.
3. **Publish by reviewed diff.** A crawler may propose a call. A pull request publishes it. Production changes only when the owner merges to `main`.
4. **Static unless a milestone says otherwise.** The site has no build, no API keys in git, and no Vercel project-setting edits as a side effect of a content change.
5. **A visitor can trace a score.** Every status on the dashboard comes from `data/predictions.json` and the rule above. Handwritten percentages that disagree with the ledger get replaced.

Non-goals:

- Trading signals, portfolio advice, or an affiliation with anyone the site tracks.
- A general web crawler. Sources are an allowlist the owner chooses.
- Publishing Macro Edge. The tab is a finished index of The Asymmetric Edge Substack, hidden on purpose in `81eb2fb`. It is a separate promo, and it stays hidden.
- A visual rewrite, a framework migration, or accounts and comments.
- Bulk-rescoring the historical ledger inside an unrelated pull request. Stored `status` is the published verdict until the outcome-resolution milestone changes specific rows.

## Current state

`main` (`81eb2fb`) is `index.html`, a two-line README, and `.gitignore`. Experts and predictions are inline in the page. The hero still says "117+". Public tabs are Dashboard, Experts, Timeline, Head-to-Head, and Methodology. The Profile tab starts hidden and appears when an expert card is opened. Macro Edge is `display: none`. Vercel serves the repo as static files. There are no tests and no CI.

[PR #2](https://github.com/srinivastd/alphaaudit/pull/2) (`cursor/extract-data-and-scoring-2f87`, open, not merged) is the baseline the milestones below start after:

- `data/experts.json` and `data/predictions.json` at `schemaVersion: 1`. Ten experts, 127 predictions. The page fetches both. The hero count, expert count, and year span come from the files.
- `lib/scoring.js` exports `classifyOutcome`, `summarize`, and `rankExperts`. `npm test` runs 26 tests on Node's built-in runner. `.github/workflows/test.yml` runs that on pull requests.
- The dashboard still counts the stored `status`. `classifyOutcome` is the rule for a new call. Dates are display strings (`Apr 2011`). Rows have no stable id, no source URL, no `predictedDirection`, and no numeric return.
- Insight cards are still handwritten. On this data the stated accuracies disagree with `summarize`: Druckenmiller 67% vs 62%, Lee 64% vs 60%, Gundlach 60% vs 58%, Burry 15% vs 14%. The Wood card states no percentage.
- Head-to-head matchups (four pairs) and the annual-returns series stay in `index.html`. Opening a profile reads `ANNUAL_RETURNS[id]` and will throw if that entry is missing.
- The timeline expert filter is filled from the expert list. Leaderboard, grid, and profile stats already follow the JSON.
- No build, no environment variables, no API keys. The Vercel preview is on the PR.

## Milestones

Do these after PR #2 is merged, in this order, one pull request each. Milestone 5 is blocked on the owner. The others are not.

Two decisions are open. PR #2 does not choose them:

- **SocialCrawl allowlist.** The sources under discussion are X, YouTube, and TikTok. The owner says which of those are in. News sites, archived posts, and 13Fs stay manual, as the methodology page already describes them.
- **Ingestion transport.** A webhook the crawler calls, or a Vercel cron that pulls. One of those.

### 1. Data freshness

**Goal.** A visitor can see when the ledger last changed, and the insight numbers match `summarize`.

**Depends on.** PR #2 merged.

**Blocked.** No.

**In scope.**

- A document-level `updatedAt` (`YYYY-MM-DD`) on both JSON files, set to the same date, shown on the dashboard or the methodology page. Keep `schemaVersion` at 1 if the prediction and expert records are unchanged.
- The accuracy figures in the insight cards are produced from `summarize`, or those sentences stop stating a percentage. The stale claims go away: Druckenmiller 67%, Lee 64%, Gundlach 60%, Burry 15%.
- Tests fail when `updatedAt` is missing or malformed, when the two files disagree, or when those four claims remain. The check targets the insight copy. The Wood annual-returns note still contains the characters `-67%` and must keep passing.

**Out of scope.** Rescoring any row. Changing Vercel cache headers (the page already fetches with `cache: no-store`). Macro Edge. Rewriting the qualitative sentences beyond the percentages.

**Acceptance.**

- `npm test` passes, including the checks above.
- On the Vercel preview, the printed date matches `updatedAt`, and any accuracy figure still shown on an insight card equals that expert's leaderboard row.

**Preview.** Open the preview dashboard. Compare each insight figure to the leaderboard. Confirm Macro Edge is still absent from the nav, including the mobile burger.

### 2. Adding an expert

**Goal.** A new person appears on the leaderboard, the experts grid, the timeline filter, and a profile from `data/experts.json` and their predictions, without a new code branch per person.

**Depends on.** PR #2. Independent of milestone 1, but do not edit the insight cards in both PRs at once. If both are open, land milestone 1 first.

**Blocked.** No. Shipping a real person waits on the owner naming them. A mechanism-only PR is complete without a new public expert.

**In scope.**

- Profile rendering tolerates a missing `ANNUAL_RETURNS` entry: the header, stats, and prediction list still render, and the returns chart is omitted. Today `rd.fund` throws.
- A fixture test builds a synthetic expert (no dedicated CSS variable, no annual-returns entry) and checks that `rankExperts` includes them and that the profile-data helper does not require the returns table.
- README steps for a new expert match the code: unique `id`, required fields, predictions whose `expert` matches, a `cssVar` only when a new color is wanted (the page already falls back to `--color-primary`), then `npm test`.
- If the owner names a person in the PR: add that expert and their calls, with each `status` set using `classifyOutcome`, and include an `ANNUAL_RETURNS` entry only when the owner supplies the series.

**Out of scope.** Crawling their accounts (milestone 5). Shareable profile URLs (milestone 3). New head-to-head pairs. Inventing annual-return numbers. The four curated matchups stay as they are.

**Acceptance.**

- `npm test` covers the synthetic expert and the missing-returns path.
- Existing ten experts still resolve in the data tests.
- If a real expert was added: the preview experts heading shows the new count, the card opens a profile, and the returns chart appears only when a series was supplied.

**Preview.** Experts tab, then one existing profile (Druckenmiller) to confirm the returns chart is unchanged. If a new expert was added, open that card and the timeline filter. Burger menu lists the same public tabs. Macro Edge stays hidden.

### 3. Per-expert pages

**Goal.** Each expert has a URL that opens their profile on load, so the profile can be shared.

**Depends on.** PR #2, for stable ids. Milestone 2 should land first so a new id does not throw on a missing returns entry.

**Blocked.** No.

**In scope.**

- `/?expert=<id>` on `index.html` opens that profile and shows the profile tab. The card click updates the URL. Back to the experts grid clears it.
- An unknown id or a missing parameter leaves the dashboard up and does not leave an empty profile tab visible.
- The parser lives where Node can test it (`lib/`, or a small module the page imports). Tests cover a known id, an unknown id, a missing parameter, and a round trip from id to URL and back.

**Out of scope.** One HTML file per expert, a client router, Open Graph images, and any change to the profile layout. Macro Edge.

**Acceptance.**

- `npm test` covers the parser cases above.
- Preview URLs behave as follows: `/?expert=druck` shows Stan Druckenmiller without a prior click; `/?expert=nope` shows the dashboard with the profile tab hidden; `/` matches the current default.

**Preview.** Exercise those three URLs on the Vercel preview, desktop width. Repeat `/?expert=druck` at a narrow width and confirm the burger still opens the public tabs plus the now-visible profile tab.

### 4. Outcome resolution and scoring updates

**Goal.** Given a numeric return, `classifyOutcome` proposes a status, and a reviewed edit updates the row the leaderboard counts.

**Depends on.** PR #2. Does not depend on ingestion.

**Blocked.** No. A scheduled live price feed would be blocked on the webhook-or-cron decision. This milestone does not add that feed.

**In scope.**

- A stable `id` on every prediction. That changes the record shape, so bump `schemaVersion` to 2 in both JSON files, in the `index.html` check, and in the tests, in this same PR.
- Fields the resolver reads: `madeOn` (`YYYY-MM-DD`), `predictedDirection` (`up` or `down`), and an optional decimal `realizedReturn` (`0.18` means +18%). Rows missing those fields are left exactly as stored.
- A dry-run function (script or `lib/` export) that prints `{id, from, to}` and writes nothing unless the author passes an explicit write flag while preparing the PR. CI runs the dry-run on fixtures and does not touch the network.
- Tests: +18% up inside the window becomes `correct`; the 12-month anniversary matches the existing scoring tests; a missing `realizedReturn` does not change `status`; `asOf` before `madeOn` throws.
- Apply the resolver to production rows only for ids the owner lists in the PR. Every other stored `status` stays as it was.

**Out of scope.** Yahoo Finance or any other price client. A cron. Changing the 10% threshold or the 12-month window. Generating `outcome` sentences.

**Acceptance.**

- `npm test` passes, including the dry-run cases, and fails if the file, the page, and the tests disagree on `schemaVersion`.
- The PR description lists every production id whose `status` changed, with the old status, the new status, `madeOn`, `asOf`, direction, and `realizedReturn`. An empty list is valid.
- On the preview, leaderboard percentages match `summarize` of the updated file. Unchanged rows match the PR #2 preview.

**Preview.** Dashboard leaderboard and one changed profile, if any row changed. Timeline, filtered to the status that row moved to, includes it. Methodology still describes the same 10% and 12-month rules.

### 5. Automated prediction ingestion

**Goal.** New public calls from allowed sources arrive as review candidates. They do not become published predictions on their own.

**Depends on.** PR #2. Milestone 4 should land first so a candidate can carry the same `id`, `madeOn`, and `predictedDirection` fields. Until then, candidates live in a separate file the page does not fetch.

**Blocked.** Yes. Do not open the PR until the owner has written down both decisions: which of X, YouTube, and TikTok are on the SocialCrawl allowlist, and whether ingestion is a webhook or a Vercel cron. Either transport needs a Vercel project change (environment variables, plus a cron or a route). The owner accepts that change in the PR before merge. Secrets stay in Vercel, never in git. This is the one milestone allowed to touch Vercel settings, and only for the chosen transport.

**In scope, once unblocked.**

- `data/sources.json`: expert id, source (only values the owner approved), and the handle. A fixture item from any other source is rejected.
- Candidates in `data/inbox.json`, or a PR that only adds inbox rows. Each candidate has a source URL, an observed timestamp, an expert id, a quote excerpt, and a proposed ticker. No candidate is stored as `correct` or `wrong`.
- The public page does not fetch the inbox. A test asserts that.
- Dedup by source URL. The same fixture URL twice yields one row.
- The crawler client is an interface. CI uses a fixture and makes no network call.

**Out of scope.** Auto-merging to `main`. Scoring the candidate (that is milestone 4, after a person reviews it). Following links off the allowlist. Putting TikTok, YouTube, or X credentials in the repo. Macro Edge.

**Acceptance.**

- `npm test` covers allowlist rejection, URL dedup, and "the page does not fetch the inbox."
- CI has no secrets.
- The PR states the allowlist and the transport the owner chose.
- The preview dashboard still shows only `data/predictions.json`. Candidate text is absent from the public pages.

**Preview.** Load the dashboard, experts, timeline, and methodology. Counts match `predictions.json`. View source or the network panel: no request for `data/inbox.json`. Macro Edge stays hidden. No new third-party script on the page.

## How agents work this roadmap

- One milestone per pull request. Branch from current `main` after PR #2 has merged. Never push to `main`.
- `npm test` on the pull request must pass. Keep the workflow, and do not drop a failing test to get there.
- The PR description checks off every acceptance criterion, with the command output or the preview URL that shows it. An unchecked criterion means the milestone is unfinished.
- The owner is the only person who merges. Merging publishes the site.
- A milestone marked blocked stays unstarted until the owner records the decision. Do not pick the allowlist or the transport.
- Leave the Macro Edge button at `display: none`.
- Leave Vercel project settings alone, except inside milestone 5 after the owner has chosen the transport.
- If a change belongs to a different milestone, put it in that milestone's PR. Update this file in the same PR when a milestone has to split.
- This is a draft. The owner can reorder, drop, or rewrite a milestone. Agents follow the file as it stands on `main` after that edit.

## Left for a later draft

These are real gaps and they are not milestones yet: generating the four head-to-head blurbs from the ledger, moving the annual-returns series out of `index.html`, and any decision to show Macro Edge. Add them here only after the owner asks.
