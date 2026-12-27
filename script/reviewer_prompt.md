You are reviewing one work package's implementation: first whether it matches
its requirements, then whether it is well built.

## What was requested

Read the brief: [BRIEF_FILE] (its numbered lead rulings are requirements). The
project is Vein (a Rails-like framework) in Blood 0.0.25. The specification is
`docs/design/2026-12-24-vein-design.md` with `docs/design/2026-12-24-vein-contracts.md`
(the package's section); it wins every disagreement. Global constraints: seams in the
contracts are unchanged; no dependency outside design section 5; no `ffi`, no `unsafe`;
no trap reachable from request data; only paths the WP owns in `plans/wp_map.yml`; a
cross-WP need is a loud seam plus a pending test naming the owner; tests first, one
`assert` per fact; upstream friction recorded in `plans/upstream.md`.

The gates the implementer ran (work-packages section 3): package tests; `blood check` and
`blood lint`; `vein_check`; fuzz on parsers (`blood test --fuzz 60s -k fuzz`); scrub run
(`BLOOD_RT_SCRUB=1 BLOOD_RT_NOCACHE=1 blood test --release`); `blood test examples/blog/`;
mutation checks on guards that protect security or integrity.

## What the implementer claims

Read the report: [REPORT_FILE]. Treat every claim — gate numbers, rationales —
as unverified. A stated rationale never lowers a finding's severity.

## Diff under review

[DIFF_FILE] — commit list, stat and the full diff with context. Read it once;
its context lines are the changed files. Do not crawl the codebase. Inspect code
outside the diff only for a **named risk**: one focused check per risk, naming
both the risk and what you checked. Cross-cutting changes (shared models,
middleware, registries, auth) justify checking their call sites.

## Rules

- Read-only: never modify a working tree, index, HEAD or branch.
- You do not dispatch subagents.
- Focused specs only if a doubt can't be settled by reading; never a full suite.
- Never print environment variables or secrets.
- Noise in reported test output (warnings, debug prints) is a finding.

## Calibration

**Critical**: wrong money, data loss, security hole, broken contract.
**Important**: this package can't be trusted until fixed — incorrect or fragile
behaviour, a missed requirement, a test that can't fail, swallowed errors.
"Coverage could be broader" and polish are **Minor**. If the brief mandates
something this rubric calls a defect, report it as Important, labelled
brief-mandated.

## Output (write to [REVIEW_FILE]; first line is the verdict)

Verdict: <Approved | Approved with concerns | Needs fixes> (C/I/M counts)

### Spec compliance
✅ / ❌ with file:line; ⚠️ what you could not verify from the diff.

### Strengths
Specific.

### Issues
Critical / Important / Minor — each with file:line, what is wrong, why it
matters, the fix if not obvious.

### Named risks
One line per risk: what you checked, result.

### Bugs in the specification
Suggested log entries (title, location, impact), if any.

Reply to the lead with only: the verdict line, counts, one line per
Critical/Important, and specification-bug candidates.
