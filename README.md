<p align="center"><img src="icons/logo.png" width="112" alt="Like Remover heart and eraser logo"></p>

# Instagram Like Remover

**Clear your own post and reel likes. Watch each batch. Stay in control.**

A local Chrome / Edge extension for Instagram’s **Your activity → Likes** page. It selects posts, confirms Unlike, and checks the visible result before updating its counters. Your account stays in place.

![Extension checks](https://github.com/vallabhatech/bot/actions/workflows/ci.yml/badge.svg)
![Manifest V3](https://img.shields.io/badge/Chrome%20%2F%20Edge-Manifest%20V3-167457)
![MIT license](https://img.shields.io/badge/license-MIT-blue)

![Progress dashboard with illustrative data](docs/dashboard.svg)

*Illustrative dashboard, not a real account result. The installed popup uses live local run data.*

## Version 1 checkpoint

The branded V1 checkpoint uses extension version **1.1.1**, retaining the 1.1 progress dashboard and behavior. See [checkpoint notes](CHECKPOINT_V1.md) and [change log](CHANGELOG.md). A dedicated `checkpoint/v1` branch preserves this snapshot.

To apply the new icon, update files in your **existing extension folder**, then click **Reload** on the extension card. Reload Instagram too. Do not uninstall if you want to retain local progress. Chrome controls its extension ID and developer inspection rows.

## Install in two minutes

1. [Download this repository](https://github.com/vallabhatech/bot/archive/refs/heads/main.zip) and extract it, or clone it:
   ```bash
   git clone https://github.com/vallabhatech/bot.git
   ```
2. Open `chrome://extensions` or `edge://extensions` and enable **Developer mode**.
3. Choose **Load unpacked** → the extracted `bot` folder containing `manifest.json`.
4. Log in to Instagram yourself. Set its interface language to **English**.
5. Open [your Likes page](https://www.instagram.com/your_activity/interactions/likes/), then reload that tab.
6. Pin the extension. Set **Run limit = 20** for a small first run, then press **Start**.

No build, API key, separate login, or subscription is needed. Node.js is only needed for development tests. To update, replace the files, reload the extension on the extensions page, and reload Instagram.

## What you can see

| Dashboard | Meaning |
| --- | --- |
| This run | Removals observed since Start; Resume retains this count |
| Browser total | Observed removals across runs in this extension installation, **not per account** |
| Progress bar | Percentage of the configured run limit; unlimited runs have no percentage |
| Recent batches | Last 30 verified batch sizes, oldest to newest; hover for count/time |
| Status and message | Current action or the reason your run needs attention |

The chart and counters survive closing the popup. They live in local extension storage. The chart records only counts and timestamps, not usernames or post URLs.

## Controls and settings

| Control | Behavior |
| --- | --- |
| Start | New run; resets this-run count and chart, keeps browser total |
| Pause | Ends at a safe point; a batch already submitted finishes verification first |
| Resume | Continues the paused run, including pending-batch reconciliation |
| Stop | Ends the run; a later Start still checks an unresolved batch first |

| Setting | Default | Range / meaning |
| --- | --- | --- |
| Posts per batch | 20 | 1–100; the site may allow fewer |
| Delay range | 3–8 seconds | 1–600 seconds; applies before Unlike and between batches |
| Run limit | 0 | 0 = unlimited; otherwise cap removals in this run |

Settings changes apply at the next batch. Toolbar badges show the running count, `||` for paused, `!` for a problem, or `✓` for a finished run.

### For a large history (100k+)

Use resumable sessions and verify a small batch first. There is **no guaranteed safe speed or completion time**. Increasing batch size does not bypass Instagram’s limits. If Instagram displays a restriction or verification challenge, the extension pauses; handle it in Instagram before resuming. Do not keep retrying a restriction.

**“No more posts found” only describes the current Likes view.** Filters, unavailable posts, loading behavior, and changes to Instagram can limit coverage. It does not certify that every historical like is gone. Comment likes and story likes are outside this tool’s scope.

## How the run works

```mermaid
flowchart TD
  A[Start or resume] --> B{Unresolved batch?}
  B -->|Yes| C[Check fresh list]
  B -->|No| D[Select a bounded batch]
  C --> D
  D --> E{Selection count matches?}
  E -->|No| P[Pause with explanation]
  E -->|Yes| F[Save pending checkpoint]
  F --> G[Unlike and confirm]
  G --> H{Removal observed?}
  H -->|No or warning| P
  H -->|Yes| I[Update counters and chart]
  I --> J{Run limit or list end?}
  J -->|No| D
  J -->|Yes| K[Finish]
```

The content script controls the page. The popup sends commands and renders local state. The service worker updates the badge and detects interrupted tabs. After 45 minutes of page age, the existing refresh mechanism reloads between batches and attempts to resume. A manual reload, closed tab, or browser restart pauses the run.

## Reliability and performance

- Pending batch identifiers are saved **before** Unlike; uncertain outcomes are reconciled against a freshly loaded list.
- Selection is checked against Instagram’s own counter. Warnings, unexpected dialogs, missing controls, and challenges pause execution.
- Image-presence checks scan the page once using a `Set`, including interrupted-batch recovery.
- Cosmetic selection messages are limited to four writes per second; durable checkpoints remain immediate.
- Timer MessageChannel ports close when their delay ends, avoiding accumulation during long sessions.
- Batch history is capped at 30 entries. Duplicate protection retains the most recent 5,000 thumbnail identifiers; it is **not** an unlimited historical deduplication guarantee.
- The SVG chart redraws only when batch history changes, not on every status message.

Thumbnail filenames are identifiers inferred from the UI, not authoritative Instagram post IDs. Recovery and counts are observations of the page, not server audit records. Keep the tab visible when it needs to load more posts; background tabs may operate on smaller batches.

## Troubleshooting

| Symptom | Next step |
| --- | --- |
| No reachable Likes tab | Open the Likes link and reload after installation/update |
| Layout or selection mismatch | Check English language and page location; report layout changes |
| Unresolved batch | Reload the Likes page, then Resume so it can inspect a fresh list |
| Rate limit / CAPTCHA / login | Stop automation and handle the message in Instagram |
| Slow or waiting in background | Bring the Likes tab to the foreground |
| Empty chart after update | Older versions did not record batch samples; new verified batches populate it |
| Counts differ between devices | Storage and totals are local to this browser installation |

## Develop and verify

Node.js **22+** is required for development. No runtime dependencies are shipped in the extension.

```bash
npm ci
npx playwright install chromium
npm run check
npm test
npm run test:browser
```

To use an existing Chromium executable on Linux:

```bash
CHROME=/usr/bin/chromium npm run test:browser
```

On Windows PowerShell:

```powershell
$env:CHROME = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
npm run test:browser
```

Unit tests cover invalid settings, 100k progress, bounded telemetry, timer resource cleanup, and single-pass image scans. Browser tests run the actual content/popup scripts with a mocked Chrome API and a fake Likes page: batch selection/confirmation, final partial batch, rate-limit pause, pause/resume, and live chart updates. They do not log in or contact Instagram. They are **not a live Instagram or packaged-extension integration test**.

GitHub Actions runs these checks and uploads an installable ZIP after they pass. Extract that ZIP before using Load unpacked.

| File | Responsibility |
| --- | --- |
| `content.js` | Selection, checkpointing, verification, timing, recovery |
| `background.js` | Badge, interrupted tab detection, planned refresh |
| `shared.js` | Settings validation and bounded chart data |
| `popup.html`, `popup.css`, `popup.js` | Accessible controls and progress visualization |
| `test/` | Unit tests and offline browser fixtures |
| `.github/workflows/ci.yml` | Checks and extension ZIP artifact |

## Privacy, scope, and attribution

The extension declares only the `storage` permission and injects its scripts only on `https://www.instagram.com/*`. It does not send its own analytics or external API requests. Instagram itself performs the network requests caused by UI actions. Local storage contains settings, progress, recent batch counts/timestamps, and thumbnail identifiers needed for recovery. Uninstalling removes that local state.

Based on [H K’s Instagram Unliker](https://github.com/h-kakar11/INSTAGRAM-UNLIKER). The original **MIT license and copyright notice are preserved** in [LICENSE](LICENSE). Improvements in this repository add progress visualization, performance fixes, and reproducible tests.

Not affiliated with Instagram or Meta. Automated actions can trigger account restrictions; the tool cannot guarantee account safety or complete historical removal.
