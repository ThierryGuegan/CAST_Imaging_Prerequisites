---
name: cast-imaging-prerequisites
description: Audit and fix a section of cast-imaging-requirements-builder.html, the interactive CAST Imaging deployment-requirements builder in this repo — or build cast-imaging-requirements-builder.html from scratch if it's missing or you're asked to rebuild/regenerate/recreate it. Use this whenever the user says "check the network ports for X", "check the hardware sizing for X", "check X" for any platform/scenario/section of the tool (docker, podman, kubernetes, windows, authentication, MCP, source code access, email, extensions, database, HTTPS, etc.), asks you to review, audit, verify, or double-check part of the requirements builder against CAST's documentation, or asks you to build/rebuild/regenerate/scaffold/recreate the tool (including "build a new cast-imaging-requirements-builder.html from scratch"). Also use it any time you're about to edit cast-imaging-requirements-builder.html's JS logic for correctness, since it captures both the tool's architecture and the verify-fix-test-ship loop this repo expects.
---

# CAST Imaging tool audit

## Goal

This tool derives recommendations from CAST Imaging's published documentation structure and
standard CAST deployment practices — that sentence is cast-imaging-requirements-builder.html's own validation notice to its
users, and it is the bar every claim in the file has to clear. This skill's job is to keep that
promise true: every fact the tool asserts (a port, a supported engine, a mandatory-vs-optional
label, a component name) should trace back to a CAST doc, a directly-confirmed correction, or a
clearly-labeled inference — never to an invented plausible-sounding detail. When you can't verify
something, the fix is to say so in the tool's own text (see the "not independently verified"
precedent already in the file), not to silently assert it.

cast-imaging-requirements-builder.html is a single-file, client-side requirements builder: a questionnaire on the left (platform, scenario, topology, database hosting, egress, auth, integrations...) drives JS in `render()` that generates sizing tables, a network-port/FQDN matrix, and prerequisite checklists on the right. Every section is supposed to react correctly to every combination of answers. Because it's one big file that's grown incrementally, the most valuable thing you can do when asked to "check X" is hunt for places where a row or number reflects a *stale* assumption instead of the *current* combination of answers on screen.

This is a repeatable audit-and-fix loop, not a one-off task — apply it fresh each time, even for a topic you've checked before, since fixes elsewhere in the file can introduce new inconsistencies.

**Auditing the whole tool** ("audit", "check everything"): run it as four independent read-only passes in parallel — (1) sizing/topology/diagram, (2) network ports/egress/integrations/source access, (3) database/reverse proxy/HTTPS/auth/checklist, (4) workstation/UI/print/export/robustness — each reporting "real bugs" separately from "needs user input", then consolidate, fix the confirmed bugs, and put the judgement calls (a fact the user supplied, a decision about wording or scope, anything only backed by a search snippet) to the user rather than deciding for them. Follow it with a **second pass aimed at the first pass's own diff** — it reliably finds regressions. Record every answer the user gives in `references/documentation-map.md` so the next audit doesn't re-ask.

## 0. Building cast-imaging-requirements-builder.html from scratch

If cast-imaging-requirements-builder.html doesn't exist, or you've been asked to rebuild/regenerate/recreate it, don't start
from a blank page and improvise the architecture — read `references/architecture-spec.md` first.
It documents the layout, the questionnaire sections, the state model, the `has*(a)` predicate
pattern, the sizing and ports-matrix data shapes, and the confidence-labeling convention this tool
has converged on through many audit passes. Building to that spec means your first draft starts
from the same discipline an audit would otherwise have to impose after the fact.

A from-scratch build is not exempt from anything below — steps 1 through 6 still apply to what you
just wrote. Treat your own new file exactly like a section under audit: verify its claims against
`references/documentation-map.md`, hunt it for the same bug shapes in step 3, and run the same
Playwright regression sweep in step 5 before shipping. The spec describes *shape*; it doesn't
replace fact-checking the *content* you fill that shape with.

## 1. Read before you judge

`references/sources.md` lists every CAST page read, its status (verbatim or summary) and its "Updated" date. `references/decisions.md` is the short list of maintainer decisions (and the questions still open) — read it first and never re-flag a decision on it.

Find every place in cast-imaging-requirements-builder.html that touches the topic you were asked about — the questionnaire HTML, the relevant part of `render()` or `buildPortRows()`, and any shared helpers it calls (`hasAnalysis`, `hasViewer`, `hasNeo4j`, `coreComponentList`, etc.). Don't just read the one line that looks relevant; read how that value flows in from `state()` and out into the displayed HTML. Most real bugs here are about *wiring*, not facts: a row that's missing a condition it should have, or built from the wrong variable.

## 2. Verify against the primary source, but don't let a dead end stop you

**How pages are read now.** `doc.castsoftware.com` is reachable through the `web-fetch` agent (a direct `WebFetch` from the main session may still be refused). Ask for `offset=80000` (the first 40–100 kB of every page is navigation), then 100000 / 120000 until the footer; the tool's own summary replaces raw text after about 40 kB, so insist on raw text and have the agent report which character ranges were only summarised. Tell the agent to put the **complete report in its final message** (a report that says "see above" is lost) and to list keys, ports and commands one by one instead of quoting blocks (quotes are capped at ~125 characters). Parallelise: one agent per area. Then record every page in `references/sources.md` (status V / S / P and the page's "Updated" date) and the findings in `documentation-map.md`. Anything you can't re-find on the current page must be written as "an earlier version of CAST's documentation said…", never attributed to a page you can't cite.

The older note below still applies when a page cannot be fetched at all:

The user's info comes from `doc.castsoftware.com`. In this environment that domain is blocked at the network egress level for direct fetch — expect `WebFetch` to fail with `EGRESS_BLOCKED` on every attempt, not just some. Don't waste more than one try confirming that before falling back to `WebSearch`, which reaches the same content via cached snippets and usually surfaces enough to work with.

Don't guess which doc page might be relevant — `references/documentation-map.md` maps every
section of cast-imaging-requirements-builder.html to the specific `doc.castsoftware.com` page(s) that should back its
claims (plus which pages are already cited as live links inside the file itself). Read it before
searching so you're verifying against the right page on the first try, not a plausible-sounding
wrong one.

Hold every claim to a clear bar:
- **Confirmed** — a page read verbatim (or a search snippet) states it directly, and `sources.md` says which page. Fine to assert as fact.
- **Reasonable inference** — implied by confirmed facts plus general technical knowledge (e.g., rootless Podman can't bind privileged ports — that's general Linux behavior, not something you need CAST to confirm). Fine to include, but say why you believe it.
- **Unverifiable** — you can't find it and it's not inferable. Don't guess a number or invent a port. Either leave it out, or state clearly in the tool's own text that it's unconfirmed and link the doc page to check (the tool already has precedent for this — search for "not independently verified" or "not confirmed"). When a CAST page gives a version floor or an older-release variant ("3.6.6 or later", "in 3.6.8 and earlier…"), keep only what applies to the current release (3.6.9) — the maintainer removed every such qualifier on 2026-12-02. These labels stay **inline**, next to the statement (a `.hint` span); the generated document has no "Points to confirm with CAST" summary box any more (maintainer decision, 2026-12-02) — do not re-add one.

The user sometimes hands you facts directly (exact port numbers, component names) rather than asking you to search. Treat that as ground truth and skip the search step — but still sanity-check it against how the rest of the file is wired (does this port belong on one row or several? does it need gating like the others?).

## 3. Hunt for these specific bug shapes

These are the categories that have repeatedly turned out to hide real bugs in this file. Check all of them for the section you're auditing, not just the one the user named:

- **Missing gates.** A row or section appears regardless of `platform`/`scenario`/`topology`/`dbHosting` when it should only apply to some of them. Cross-check against `hasAnalysis(a)`, `hasViewer(a)`, `hasDashboards(a)`, `hasNeo4j(a)` — a row about analysis, source code, or the Viewer that isn't gated on the matching `has*()` helper is a strong signal something's wrong.
- **Terminology drift.** VM language ("host", "machine", "node") surviving in a spot that's actually about Kubernetes pods, or vice versa. Check whether the section already has an `isK8s`/`unitWord`/`coreWord`-style variable elsewhere that this spot should be reusing instead of a hardcoded string.
- **Self-contradiction.** A hardcoded number in a table that violates a floor or rule stated in a callout elsewhere in the same section (e.g., a sizing row below the disk/RAM minimum the tool itself claims to enforce). Search for related callouts/constraints before trusting a hardcoded value.
- **Vague or duplicated source/purpose text.** A row whose `src` is generic ("CAST Imaging") when a specific component is more accurate and more consistent with neighboring rows (`imaging-services`, `analysis-node`, `SSO Service`, `imaging-viewer`...). If two rows share a purpose but one is more specific, prefer the specific one and ask whether the vague one should be split or removed.
- **Silent conflation.** A single row bundling several distinct options as if all were simultaneously required (e.g., listing three alternative SMTP ports as "needed" instead of "pick one").
- **Gating on the answer instead of the effect.** A multi-machine requirement (shared storage, inter-node firewall paths, UID alignment, "every machine" rows) gated on `a.topology === 'multi'` appears even when the scenario has nothing to move off the core node. Use `hasDistributedNodes(a)` / `needsSharedStorage(a)`, and check the Kubernetes variant separately — the same requirement often differs there (RWX storage only for several analysis-node pods).
- **Positional or stale identifiers.** Checklist ticks keyed by `group + index` jumped to a different item whenever an answer added or removed one; an id that survives a change of *meaning* (`pg-hosting` going from co-located to managed) keeps a tick that no longer applies. Items need stable ids, and the id should include the answer the wording depends on.
- **Mixed numbering schemes.** In results text "Section N" means a results section and the questionnaire is "question N". A reference that uses the other scheme points at the wrong place (the authentication *question* once read as "Section 7", which is the MCP/checklist section). Grep both `Section \d` and `question \d` after any renumber or reference edit.
- **Regressions from your own fix.** A second audit of a large fix PR found: an advice sentence about port 8090 that was wrong in the first place, a gate moved too far (the tester → Gateway line disappeared in headless scenarios), a removed-on-request callout reintroduced, labels that overflowed the viewBox, and lines crossing boxes. After a big fix, audit the diff itself (`git diff <before> <after> -- cast-imaging-requirements-builder.html`) before calling it done.
- **Diagram/text mismatch.** The architecture diagram (`buildArchitectureDiagram(a)`) omits a connection, port, or component that a table, callout, or note elsewhere in the same file confirms exists — or draws a connection with more confidence (solid, same color as confirmed routes) than the text next to it claims. This was the single most common bug shape found auditing the diagram box-by-box: the Extend Local Server appeared with no inbound connection at all, the shared-storage box's own caption said "including the core node" while no line to the core node existed, Control Panel's confirmed port range (`8098–2381`) was silently truncated to `8098` in three of four places it appeared, and — the largest instance — Gateway/imaging-services had no connection to PostgreSQL at all despite `buildPortRows()` having had an unconditional row for exactly that connection the whole time. When auditing the diagram, don't just check that a box exists and its own label is right — trace every row in `componentRows`/`buildPortRows()` that mentions the component and confirm each one has a corresponding line in the diagram, not just the ones that were obviously due for an update.

- **Provider leakage.** Text naming another cloud provider's page or product on EKS / AKS / GKE (Azure text on GKE, "EKS and GKE pages" on every flavour, a hard-coded provider list). `tests/sweep.js` carries a leak check; extend it when you add provider text.
- **Text naming a component the scenario excludes.** analysis-node without analysis, `viewer-neo4j` / Neo4j without a Viewer, an embedded PostgreSQL pod with an external database, Gatekeeper in the Kubernetes sizing. `tests/facts.js` has an "excluded component" check; gate the text on `hasAnalysis` / `hasViewer` / `hasNeo4j` / `a.dbHosting` or drop it.
- **Index-based mapping.** Anything that pairs two lists of controls by position (the checklist export once did) breaks the day an interactive control is added; key by `data-check-key` / id.
- **Answers persist.** The questionnaire is saved in the browser on every change and restored at load (a share link wins); **Reset answers** goes back to the HTML defaults. A new control inside `#form-pane` with a `name`/`id` is covered automatically; its default is the `checked` attribute / `value` in the HTML, so set that, not a default in JS. Tests that need a clean state must reset or set every answer they rely on.
- **Prerequisites, not installation steps.** The tool lists what must be ready *before* the installation. Commands, script order, package downloads, "X deployed" or "Deploy X" belong to CAST's installation pages, not here (maintainer, 2026-12-02); keep only the prerequisite they imply (a hostname rule, an open port, free disk). Phases: *decide* = values to choose, *prepare* = what must exist beforehand (downloads, hosts, firewall, storage, workstations), *install* = configuration files / variables filled in on install day, *after* = post-install settings.
- **Answers from CAST support, CAST texts and maintainer facts.** When the maintainer pastes a support answer or a CAST requirements text (e.g. the CAST Operator environment), it is Confirmed; when they state a fact the text leaves out (e.g. "OS du poste Operator : Windows"), it is a maintainer decision. Either way: apply it everywhere the fact appears (callouts, ports, diagram, values.yaml / worksheet, checklist, the pages-disagree box), drop the matching entry from `pagesDisagree(a)` and from the open questions, and record it in `decisions.md`, `documentation-map.md` and the matching table of `sources.md` (support answers / CAST texts pasted by the maintainer); keep what the text does not state flagged as such (e.g. the CAST mail-service hosts) — credited to "CAST support" or to the CAST text (or to the maintainer for a decision), never to a page.
- **Unverifiable attribution.** A statement credited to a CAST page that no longer says it (e.g. "the hardware page says only SMB") — re-find it or reword it.
- **Hidden state.** A control hidden by a rule (`data-rp` cards, the MCP checkbox, `dbTls`) must leave no effect: gate it in `state()` or the text, and reset or ignore it on import.

## 4. Fix it

Edit cast-imaging-requirements-builder.html directly. Keep changes scoped to what the audit actually found — don't refactor unrelated code or invent new features while you're in there. When a fix affects wording used in multiple places (e.g., a shared label), check whether other rows reference the same concept and keep them consistent.

## 5. Test before you trust it

Playwright + Chromium are pre-installed for this: `NODE_PATH=/opt/node22/lib/node_modules node -e "..."` with `chromium.launch({executablePath:'/opt/pw-browsers/chromium'})`. Every fix needs the first two of these (and the third whenever the diagram, print or export is involved):

1. **A targeted check** — render the specific rows/tables your fix touches, across the combinations that exercise the new condition (e.g., if you gated something on `hasAnalysis(a)`, check it with a scenario that has analysis and one that doesn't).
2. **A full sweep for regressions** — `node tests/sweep.js` (`--quick` for CI) and `node tests/features.js` in the repo run the combinations below, the garbage/duplicate-id scan, a cross-provider leak check and the export features (set `CHROMIUM_PATH=/opt/pw-browsers/chromium`; `NODE_PATH=/opt/node22/lib/node_modules` if playwright isn't installed locally). Extend them when you add a rule. Manually: — loop over platform × k8sProvider (radio names `platform`, `k8sProvider`; OpenShift is Kubernetes + provider `openshift`) × scenario × topology (add dbHosting/egress/auth/certSource/reverseProxy when the fix touches those), clicking through the relevant inputs, with `page.on('pageerror', ...)` and `page.on('console', msg => msg.type()==='error' ...)` counters. Zero errors is the bar; don't ship on a hunch. Also scan each rendered `#results-content` for `undefined`, `NaN`, `[object` and duplicate `data-check-key` values — a sweep with zero JS errors can still print garbage or collide checklist ids. (Single-choice questions are radio groups: set one with `$eval('input[name=scenario][value=full]', e=>{e.checked=true; e.dispatchEvent(new Event('change',{bubbles:true}))})`, text inputs like `#clientProject` with `fill()`. `#neo4jDedicated` is hidden unless topology is multi and the scenario has the Viewer: set it with `$eval(... e.checked=v; e.dispatchEvent(new Event('change',{bubbles:true})))` rather than `check()`.)
3. **A look at the diagram.** For anything touching `buildArchitectureDiagram`, screenshot `.arch-diagram-frame` for a few combinations (a full + MCP + multi + air-gapped one, a headless one, a Kubernetes one) in dark *and* light theme and actually read them: label overlaps, clipped boxes and lines crossing boxes are invisible to every other check. Also check print (`page.emulateMedia({media:'print'})`) and the checklist HTML export (`acceptDownloads` + `waitForEvent('download')`) when you touch anything visible in either.

Print the rendered table/section text for a couple of representative combinations so you can eyeball the actual wording, not just the error count — a fix can run error-free and still read wrong.

## 6. Ship it: commit, catch the branch up, then PR

Before committing, run the whole suite from the repo root: `node tests/syntax.js`, `node tests/lint.js`, `node tests/sweep.js` (`--quick` is the CI version), `node tests/facts.js`, `node tests/features.js`, `node tests/consistency.js`, `node tests/profiles.js`, `node tests/a11y.js`, `node tests/diagram.js` (`npm test` runs the quick set; `npm run test:full` the long sweeps). Set `CHROMIUM_PATH=/opt/pw-browsers/chromium` and `NODE_PATH` to a folder holding `playwright`, `eslint`, `globals` and `axe-core` (`npm install` in the repo, or a scratch folder). **`tests/profiles.js` snapshots eight realistic profiles: when your change legitimately alters the generated text, read the diff of `tests/snapshots/` and refresh it with `node tests/profiles.js --update` in the same commit.** New checklist ids go into `CHECKLIST_PHASES` (an unlisted id lands in "prepare"). Add a line to the in-page `CHANGELOG` together with the `TOOL_VERSION` bump, and record the decision in `references/decisions.md`.

If your fix changed any fact the tool asserts (a port, a label, a version, a gating condition —
anything a reader would act on), bump `TOOL_VERSION` near the top of the `<script>` block to
today's date before committing. It's the footer's "Tool content last updated" marker, and it
exists so a reader can tell how stale the content might be — it goes stale itself the moment a
real fix ships without updating it. Skip the bump only for changes that don't touch content (CSS,
refactors, comments).

Work happens on the existing branch for this task (check `git branch` / recent commits if unsure which one). Commit with a message that explains *why* the change matters, ending with:

```
<the attribution lines your session instructions specify — e.g. Co-Authored-By and Claude-Session>
```

Before opening a PR, this repo has a real quirk worth knowing: PRs here tend to get merged (auto-merge or a very fast manual merge) within moments of opening — sometimes before you've finished pushing related follow-up commits. So every time, before opening a PR:

```bash
git fetch origin main
git log --oneline origin/main..HEAD   # anything here is genuinely unmerged
```

If your branch has diverged from `origin/main` (which it will, once a previous PR merged), reconcile with a real merge rather than a fast-forward or force-push — `git merge origin/main -m "..."` — then push. Only open a new PR if `origin/main..HEAD` still shows commits; if a previous PR already swallowed everything, there's nothing to open. This isn't optional bookkeeping — skipping it means work silently never reaches `main`.

GitHub access in cloud sessions: the GitHub MCP tools may be retired — then open and merge with `gh api` REST (`gh api repos/<owner>/<repo>/pulls -f title=… -f head=<branch> -f base=main -F body=@body.md`, then `gh api -X PUT repos/<owner>/<repo>/pulls/<n>/merge -f merge_method=merge -f sha=<full 40-char head sha>`); `gh pr …` porcelain (GraphQL) is refused.

Write the PR body to actually explain the bug and the fix (what was wrong, why it mattered, how you verified it), not just "fixed X" — future readers of this repo's PR history are relying on it, since this tool keeps evolving section by section.
