# AlphaAudit

AlphaAudit ([alphaaudit.net](https://alphaaudit.net)) is a static research dashboard that tracks public market predictions from high-profile commentators and compares them with what the market actually did. Where a 13F or other public holdings file exists, each call is also marked as aligned or divergent from the portfolio.

The site is a single page, `index.html`, with inline CSS and a small script. Chart.js is loaded from jsDelivr. Vercel Web Analytics is the only other third-party script. There is no build step and no API key.

## Data

Experts and predictions are JSON files, schema version 1:

- [`data/experts.json`](data/experts.json)
- [`data/predictions.json`](data/predictions.json)

The page fetches both when it loads (`cache: no-store`, matching the no-cache meta tags on the HTML). Head-to-head blurbs and the annual-returns series stay in `index.html`. They are presentation copy, not the prediction ledger.

`schemaVersion` is `1`. Bump it if you change the shape of a record, and update the check in `index.html` in the same change.

### Expert

| Field | Meaning |
| --- | --- |
| `id` | Stable slug used by predictions (`burry`, `lee`, …) |
| `name` | Display name |
| `handle` | Public handle or usual venue |
| `initials` | Two letters for the avatar |
| `style` | Short label (for example `Perma-Bull`) |
| `cssVar` | Color token already defined in the page CSS (`--c-burry`) |
| `has13F` | Whether a 13F or equivalent holdings file is available |

### Prediction

| Field | Meaning |
| --- | --- |
| `expert` | Expert `id` |
| `date` | Display date, such as `Mar 2024` or `Q2 2025` |
| `year` | Sort year for the timeline |
| `title` | Short description of the call |
| `quote` | The public wording, including quotation marks if you want them shown |
| `outcome` | What happened, in a sentence |
| `ticker` | Instrument the call is judged against (`SPX`, `TSLA`, `CPI`, …) |
| `mktReturn` | Short return label shown in the timeline |
| `returnClass` | `pos`, `neg`, or `neutral` (colors the return label) |
| `status` | `correct`, `wrong`, `mixed`, or `ongoing` |
| `portfolioAlign` | `true` when the disclosed book agreed with the public call |

The page counts the stored `status`. It does not rescore old rows. Set `status` with the rules below when you add or edit a call.

## Scoring

[`lib/scoring.js`](lib/scoring.js) is the rule set. The page uses `summarize` and `rankExperts`. `classifyOutcome` is there for scoring a new call.

A move counts only if it is **more than 10%** in the predicted direction. The window is **12 calendar months**, inclusive of the anniversary. The next day is outside the window. Month-ends clamp (29 Feb 2024 plus 12 months is 28 Feb 2025).

| Status | Rule |
| --- | --- |
| `correct` | Price moved more than 10% in the predicted direction on or before the 12-month anniversary. A hit can settle early. |
| `wrong` | Price moved the other way, or the window closed without a move of more than 10% in the predicted direction. |
| `mixed` | The direction was right only after 12 months, or only part of the thesis materialized. |
| `ongoing` | Fewer than 12 months have passed and the call is not settled, or it is explicitly still developing. |

`realizedReturn` is a decimal return of the asset (`0.18` means +18%). `predictedDirection` is `"up"` or `"down"`. For a down call, a negative asset return is a hit.

Strict accuracy is `correct / (correct + wrong + mixed)`, ongoing calls excluded, rounded to the nearest percent. Broad accuracy counts mixed calls as hits in the numerator. An expert with fewer than 5 settled calls is `insufficientSample` on the stats object. The page does not draw a separate badge for that flag.

Check a borderline call before you commit the status:

```bash
node --input-type=module -e "
import { classifyOutcome } from './lib/scoring.js';
console.log(classifyOutcome({
  madeOn: '2024-03-01',
  asOf: '2024-11-01',
  predictedDirection: 'up',
  realizedReturn: 0.18
}));
"
```

## Add a prediction

1. Append an object to the `predictions` array in `data/predictions.json`. `expert` must match an `id` in `data/experts.json`. Add the expert first if they are new, including a color token in `index.html` if you introduce a new `cssVar`.
2. Set `status` with the rules above.
3. Run `npm test`.
4. Open a pull request. Do not push to `main`.

The hero count, expert count, and year span are filled from these files. You do not edit those numbers in the HTML.

## Tests

```bash
npm test
```

That runs Node's built-in test runner (`node --test`) on `test/`. There are no npm dependencies. GitHub Actions runs the same command on pull requests (`.github/workflows/test.yml`).

## Run locally

The page fetches the JSON, so opening `index.html` as a file will not load the data. Serve the repo root:

```bash
python3 -m http.server 8765
```

Then open [http://localhost:8765](http://localhost:8765).

## Deploy

Vercel serves this repository as a static site and auto-deploys `main`. `index.html`, `data/`, and `lib/` are all public files. No build command, no environment variables, and no API keys. Do not change the Vercel project settings as part of a content or code change. Merging to `main` is what publishes.

## Hidden tabs

**Profile** starts off the nav (`display: none`) and appears when you open an expert. That button is the profile view. It is not unused code.

**Macro Edge** is a finished index of posts from [The Asymmetric Edge](https://asymmetricedgebets.substack.com) Substack. The tab was hidden on purpose (commit `81eb2fb`). The markup and styles are complete, and `showPage('macro')` renders the page. It stays hidden because it is a separate promo, not part of the prediction audit, and the cards are handwritten. New essays are not pulled from a feed. To publish the tab, remove `style="display:none"` from the Macro Edge button in the nav. Nothing else in that page is unfinished.
