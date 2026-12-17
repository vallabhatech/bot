# Version 1 checkpoint

Date: 2026-12-17
Extension version: 1.1.1 (Version 1)
Snapshot branch: `checkpoint/v1`

This checkpoint includes the generated mint heart-and-eraser logo, 16/32/48/128-pixel PNG extension icons, popup branding, live run-limit progress, recent-batch visualization, long-run resource fixes, offline tests, and CI packaging.

The patch version advances from 1.1.0 to 1.1.1; it does not downgrade an installed extension. Original MIT attribution remains unchanged. No new permissions or automation behavior changes are introduced by this branding patch.

## Restore or install this snapshot

Download the ZIP for `checkpoint/v1`, extract it, and load its directory through Chrome/Edge's Load unpacked control. To preserve existing local counters, overwrite the existing installation directory and Reload rather than uninstalling. Do not replace files during an active removal batch; pause first.

The commit at the head of this checkpoint branch records the complete source snapshot. Future feature development should continue on other branches, leaving this checkpoint unchanged.

## Validation boundary

Syntax checks, unit tests, and offline browser tests cover the code. Icon paths and exact PNG dimensions are validated during unit tests. Tests do not log into Instagram or prove complete historical like removal.
