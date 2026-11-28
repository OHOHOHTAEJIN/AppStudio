---
name: ecc-project-quality
description: Apply ECC-derived project-specific verification, performance measurement and quality regression review before changes, PRs and releases.
---
# ECC-derived quality workflow (project-local adaptation)
Upstream: https://github.com/affaan-m/ECC (MIT). Original verification-loop blob 32c1c5da8b6a6bb504396874c750cf34c98ad15c. Adapted as instructions, not an upstream installer; no external hooks, MCP, paid services, or executable code are enabled. Upstream sources are reference only; review before importing any additional content.
## Required verification loop
1. Inspect existing main, worktree, open PRs, actual CI definitions, project policy and changed files. Record baseline before behavior changes; no overwriting concurrent work.
2. Build, type/static analysis, lint, tests (including changed-path regression), security review, and diff review. Run actual existing project commands; capture exit status, counts and logs without secrets. Report PASS/FAIL/NOT RUN/N/A individually. A failed required check blocks release. Fix and rerun; do not disable existing tests to pass. No invented results.
3. Measure before/after with same workload, environment, data window, build mode, sample count and instrument. Record commit/version, timestamp, units, sample size, p50/p95 or rate where applicable, raw evidence link and change; missing values are NOT MEASURED. For rates provide numerator/denominator; no fabricated baseline. Isolate improvement from unrelated changes when possible.
4. Review functional, security and performance regressions; use independent review when available. Existing CI/approval requirements remain. Only merge/deploy after relevant checks pass. Distinguish PR, main, CI, deployment and target acceptance; never claim device/production acceptance without evidence. No external secret transfer or unreviewed dependency/hook.
5. In every report list before/after, evidence, blockers and next action; prioritize measured regressions. Retain baseline and previous report for comparison.

## Baseline
Pre-adoption main commit: b9c485d31738af46653824711d2cd273dbc6ed88. Runtime baseline is NOT MEASURED until evidence is collected; do not treat this SHA as a metric.
## Reviewed reference sections (upstream blob identifiers)
make-interfaces-feel-better@e589f3f30312ac4e522dfbdd3e592862f69fd008; dart-flutter-patterns@f9835833d3adfe930689b270cd0b55be413c5e07; security-review@5331996fcfd853e883962f76771a665549c2cdf3
## Project-specific checks
- UI: optical alignment, consistent nested radii, readable text/numbers, touch targets, loading/error/empty states, screen sizes, accessibility and contrast. Capture before/after screenshots on matched devices.
- Flutter: use existing state/navigation architecture; guard async lifecycle and scoped rebuilds. Verify mosaic/redaction output does not expose original pixels or metadata; do not transmit private photos. Verify work hours/pay math and boundary cases; no silent permission expansion.
- Measure cold/warm startup, frame timing/jank, APK size by ABI/build mode, test pass counts, crashes, accessibility findings, memory where accessible; compare identical device and build mode.
- Gates: existing Flutter analyze/test/build, widget tests for changed screens, image export and calculator regressions, Android release verification, distinct device acceptance.
