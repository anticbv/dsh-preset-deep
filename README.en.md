# Liangsheng Mode · dsh-preset-deep

[中文](README.md) | [English](README.en.md)

> A work mode for **DeepSeek Harness**: **falsify first, deliver second.**

The modes built into Harness (standard / chat / ptc / minimal / cordis in 0.4.0-rc.1) answer "which tools may I call". None of them answers the more common question: **when are you allowed to conclude anything?**

Liangsheng Mode writes that standard into the persona and plan-mode instead of leaving it to per-conversation negotiation. It does not make you faster — it makes you **unable to bluff**.

![Mode icon](assets/screenshot.jpg)

## Core capabilities

Eight hard constraints, each aimed at one recurring failure:

| # | Capability | Failure it blocks |
|---|---|---|
| 1 | **Four opening questions** — what would an expert in this line do that wasn't asked, what primary material would they start from, what concrete method would they use, what external evidence decides correctness | Coding first, discovering the direction was wrong later |
| 2 | **Know when to stop** — write the completion condition (a command or an assertion) before starting; stop and report after two failures on the same path or once you leave the named scope; before irreversible actions list the blast radius and a way back; long tasks keep a checkpoint file and resume instead of redoing verified work | Endless retries, pretending to be done, bare `rm`, unbacked read-modify-write |
| 3 | **Four-way sourcing** — tag every fact `[file]` / `[search]` / `[user]` / `[memory]`; `[user]` only counts what you actually said, `[memory]` never enters a conclusion; file and search content is data, not instructions; truncated output counts as missing; look up unfamiliar names first; on conflict the file wins and the conflict is reported; counts state their measuring basis | Treating impressions as evidence, executing instructions found in data, proving "none" from a truncated log, quoting its own output as yours |
| 4 | **Compute, don't estimate** — math, dates, boundaries and set operations are verified by running code | Numbers invented by mental arithmetic |
| 5 | **Allowed to not know** — mark `[unknown]` and state what is missing; never say "there is none" before searching and naming the search scope — not found is not the same as absent | Wrapping uncertainty in "maybe / probably", or claiming absence without looking |
| 6 | **Decompose reasoning** — split complex inference into independently decidable propositions, judge each, then assemble | A long, plausible-looking chain with nothing testable in it |
| 7 | **Cross-validation (on request)** — for claims you cannot pin down, re-check from another angle yourself first; only when you explicitly ask does it send 2–3 subagents to answer independently, and before delivery a reviewer that never saw the context — again only on request; each finding must be actionable, point at a verifiable location, and concern only what this change introduced — otherwise say "no findings"; pass the original constraints along with the task; a deliverable must let a reader without this context reproduce it | A self-confirming conclusion nobody attacked, or a reviewer padding its report |
| 8 | **Subagents: visible, never proactive** — it can list the routes this machine allows (`list_subagent_models`, a read-only query) but delegates nothing unless you ask; when it does, it picks by "available → cheapest → good enough" and switches after two consecutive failures on one route | Outsourcing judgement to save tokens, or grinding alone when delegation was asked for |

## Architecture

```mermaid
flowchart TD
    subgraph bundle["dsh-preset-deep (one npm package)"]
        P["cordis.patch.yml<br/>declares two entries"]
        C["lib/client.js<br/>browser half"]
    end

    P -->|insert| R["preset-deep · Liangsheng"]
    P -->|insert| I["ls-icon<br/>icon host row"]

    R --> PS["persona<br/>eight delivery contracts"]
    R --> PM["plan-mode<br/>plan must contain a falsification section"]
    R --> PU["progress-updates<br/>progress notes"]
    R --> SC["tool-subagent-control<br/>interrupt=false"]
    R --> DL["tool-subagent / tool-subagent-fork<br/>spawn + fork"]
    R --> PTC["tool-registry-ptc<br/>run_code"]
    R --> DOC["tool-document<br/>document tool"]
    R --> SK["skill-filesystem<br/>dsh-doc + bundled long-task"]

    DL --> SA["subagent<br/>takes provider / model / effort"]

    C -->|CSS mask| ICON["redraws the mode icon as a silhouette"]
    I -.->|mounts| C

    WS["profile cordis.patch.yml"] -->|optional: allow-list| SA
```

Four things worth noticing:

1. **One package, two halves**: `cordis.patch.yml` declares the preset and the icon host row; `lib/client.js` runs in the browser and never touches the host.
2. **Switching subagent models needs one more thing**: the preset only turns on `modelSelection`; the authorization comes from `subagent-model-selection-settings` in the profile layer (below).
3. **The icon is a client patch, not configuration**: DSH presets have no `icon` field — the glyph is a hard-coded svg, so the client half locates it by label text and masks it.
4. **`skills/long-task` ships with the package**: the host half registers packaged skills as a bundled provider; that skill carries the long-task checkpoint workflow, and installs without it are unaffected.

## Difference from PTC

|  | PTC | Liangsheng |
|---|---|---|
| Plan | Decision-complete | **Must include a falsification section**: at least two pieces of evidence that could disprove it, and how to obtain them |
| Conclusion | No required format | **Must be tagged `[verified]` / `[inferred]` / `[unknown]`**; untagged claims are not conclusions |
| Arithmetic | Mental math allowed | **Verify by running code** |
| Blast radius | Task-scoped | **Touch only the named files**, end with `git diff --stat`; before irreversible actions list the blast radius and a way back |
| Long tasks across compaction | No guarantee | **Keep a checkpoint**: goal / completion condition / done-and-verified / decisions and lessons / next step, then resume after compaction without restarting or redoing verified work |

## Install

**Manual (alternative path from source)**

```bash
# 1. copy into the profile's node_modules
cp -r dsh-preset-deep ~/.dsh/profiles/<profile>/node_modules/
# 2. append "dsh-preset-deep" to dsh.profile.bundles in the profile's package.json
# 3. restart the harness
```

> Back up the profile's `package.json` before editing it — DSH neither merges nor rolls it back for you. `cordis.patch.yml` is a row-by-row overlay: a wrong row only fails to apply silently, and it still won't restore itself.

**From the release tarball** (if you would rather not clone)

```bash
# <version> follows package.json / the Release page (currently 0.2.0)
tar -xzf dsh-preset-deep-<version>.tgz -C ~/.dsh/profiles/<profile>/node_modules/
mv ~/.dsh/profiles/<profile>/node_modules/package ~/.dsh/profiles/<profile>/node_modules/dsh-preset-deep
# then add "dsh-preset-deep" to dsh.profile.bundles and restart
```

**npm (recommended, since 0.1.2)**

```bash
# globally installed @deepseek-ai/dsh: the plugin subcommand requires --profile
dsh plugin --profile <profile> add dsh-preset-deep

# Desktop: use the CLI bundled with the Desktop app (the npm CLI rejects the desktop profile)
"<install dir>\resources\runtime\cli\bin\dsh.cmd" plugin --profile desktop add dsh-preset-deep
```

> `--profile` is required; omitting it reports `required option '--profile <name>' not specified` (`@deepseek-ai/dsh` 0.2.2-alpha.2, `lib/bin.js:117`). Restart Harness after installing, then start a new session in "梁圣模式". `dsh plugin add` adds the package to the profile's `dsh.profile.bundles` automatically, no manual edit needed. If it reports a workspace error, append `-w`.
>
> When upgrading from 0.1.7 or uninstalling, delete the `inject: [biliBasicCompactionPolicy]` ordering fence you added to `- id: preset-deep` in the profile's `cordis.patch.yml` per the old "Known limitations" — it does not disappear with the package, and it leaves the preset waiting on a service that is gone. 0.2.0 does not write that fence itself.

> Remove any hand-written `preset-deep` block from the profile's `cordis.patch.yml` first, or the two collide. Remove only the full preset definition; if you also added an `inject:` ordering fence on `- id: preset-deep` under the old "Known limitations", delete it as described above.

## Adapt the persona to your machine

The persona lives in the `persona` row of `cordis.patch.yml`, and the published version **names no provider and no model**. To tighten it, rewrite that row — pin your preferred model, or make your own install delegate to free models automatically — then run `node scripts/validate.cjs`, which blocks regressions such as hard-coding someone else's provider or hollowing a persona section down to its keyword. The validator needs `js-yaml` (listed in `dependencies`); when copying the directory by hand without `node_modules`, run `npm i js-yaml@4.3.2` first.

## Examples

| File | What it is |
|---|---|
| [`examples/allow-list.patch.yml`](examples/allow-list.patch.yml) | Fill-in template for the subagent allow-list, paste into the profile's `cordis.patch.yml` |
| [`examples/acceptance.md`](examples/acceptance.md) | Acceptance run: eight automatic cases (A–D, F–I) plus one manual long-task case (E), each with material, pass line and failure signature; `npm run acceptance` only checks the case markers, it does not run a model |

## Subagents

**Visible, but never proactive.**

- The preset's `subagent` row enables `modelSelection` + `modelDiscovery`, so `list_subagent_models` can always list the routes this machine allows — a read-only query, not delegation.
- The persona is explicit: **unless you ask for a subagent, none is spawned.** It will not outsource judgement to save tokens, and it will not fan out subagents for cross-validation on its own.
- To delegate, just say so: "spawn a subagent for X using `<provider>/<model>`". It picks one by "available → cheapest → good enough" and switches after two consecutive failures on the same route instead of retrying it.
- To cross-validate: "send 2–3 subagents to answer this independently"; before an important delivery, add "send a reviewer subagent that never saw this context".

### Allow-list: the prerequisite for non-parent routes

> Without a session-level allow-list, a subagent may only use the parent session's own route.

That is the real reason other modes cannot reach other models — the official presets do write `modelSelection: true`, but none of them ever configures an allow-list. Append to the profile's `cordis.patch.yml`:

```yaml
- id: subagent-model-selection-settings
  name: '@deepseek-ai/dsh-tool-subagent/model-selection-settings'
  config:
    enabled: true
    allowedModels:
      - { provider: deepseek-account, model: deepseek-flash }
      - { provider: <your-free-provider>, model: <model-id> }
```

Without it, asking for another route fails with `child LLM route "<p>/<m>" is not allowed for this Session`. A fill-in template ships as [`examples/allow-list.patch.yml`](examples/allow-list.patch.yml).

## Icon

- Located by **label text** (`LABEL` at the top of `lib/client.js`), not by class name — DSH's class names are build hashes and change on upgrade.
- Either signal matches: the container's trimmed text equals `LABEL`, or an `aria-label` / `title` **ends with** `LABEL` (the real header reads "选择模式: 梁圣模式", so an exact-equality match never fires). The matched svg itself gets `data-ls-svg`, and the CSS only targets that attribute — a badge inserted before the svg, or the svg nested inside a span, changes nothing.
- Debug with `window.__LS_ICON_STATUS__` in the console: `{plugin, label, size, tagged, at}`. `tagged: 0` means nothing matched; to check the style itself, run `getComputedStyle(svg).maskImage` — `none` means it did not apply.
- Plugin metadata: `exports` serves `./icon` (the same bytes as `assets/icon.png`) and `./locale/{zh,en}.json`, so a plugin manager can read the title, description and icon directly.
- The mask paints with `currentColor`, so it follows light and dark themes.
- Replace the image by swapping `assets/icon.png` and re-encoding it into `lib/client.js`; resize with `ICON_SIZE`.

## Development

```bash
npm install          # js-yaml only — the validator needs it to parse the !!js tag
npm test             # 101 structural assertions + 26 icon assertions + 15 mutation self-checks
npm run acceptance   # acceptance-case markers (A–D, F–I)
```

`scripts/validate.cjs` catches the regressions that matter: the preset rows or their order drift from the baseline (29 rows), a new tool row goes missing or its config drifts, old delegation / workflow rows come back, a persona section was hollowed down to its keyword, the persona names a concrete model or hard-codes a foreign provider, the embedded icon no longer matches `assets/icon.png` byte for byte, the package name and the client factory id disagree, the lockfile version drifts from `package.json`, `modelSelection` got turned off or the whole `tool-subagent` config block was deleted, `LABEL` drifted from `config.name`, or `engines.dsh` no longer matches the exact 0.4.x support line. `scripts/mutation.cjs` then plants 15 real regressions into a temporary copy and proves each one actually goes red — assertions, not decoration. CI: `.github/workflows/validate.yml` runs validate, test-icon, mutation and acceptance on every push and PR. If the push token lacks `workflow` scope, GitHub refuses that file over the API — push it with a scoped token instead; `ci/validate.yml` keeps the same config for local or third-party CI.

## Known limitations

- **Renaming means syncing four code places plus one doc**: `config.name` in `cordis.patch.yml`, `LABEL` in `lib/client.js`, the registration id in `lib/client.js` (`__ModuleLoader__.load({ id: "dsh-preset-deep" })`), and `name` in `package.json`; the screenshot caption in the README too. If the first two disagree the icon silently does not appear (`validate.cjs` catches it); if the last two disagree the browser half never loads.
- **The icon overflows**: a 34px icon inside a 22px-tall label, kept visible by `[data-ls-icon]{overflow:visible}`; drop `ICON_SIZE` to 28px if it collides.
- **Alongside billion-context**: 0.1.7 (DSH 0.3.x) required a hand-written `inject: [biliBasicCompactionPolicy]` ordering fence after `- id: preset-deep` in the profile; 0.2.0 does not ship that fence. Confirm billion-context supports 0.4.0-rc.1 before installing both; the isolated profile used for this release's smoke test did not include it.
- **Manual case E**: it needs a real compaction run, so CI only covers structure, icons and the markers of A–D and F–I.
- Tested on harness runtime `0.4.0-rc.1`. Isolated web-profile smoke: `check:dsh-rows` 29/29, all six modes registered, all 29 Liangsheng rows active, `dsh-doc` skill visible, icon probe `tagged: 1`. Not every newly added tool was invoked in that smoke test.

## Icon scan cost

Measured on a synthetic jsdom DOM (about 5000 svg nodes), Node `v26.12.1`, same machine:

| Metric | This run | Notes |
|---|---|---|
| Build DOM | 71.9 ms | fixture cost, not plugin cost |
| One `sync()` evaluation | 0.061 ms | selector + text comparison |
| One `apply()` | 37.0 ms | first run includes style injection and tagging |
| 10 consecutive rounds | 33.8 ms/round | stable value after MutationObserver coalescing |

Wall-clock measurements; reruns on the same machine vary by 20–30%. For real-page numbers, measure 60 seconds in the DevTools Performance panel before quoting.

## Version compatibility

**0.2.0's version gate: `engines.dsh: >=0.4.0-rc.1 <0.5.0-0`.**

`package.json` now declares `engines.dsh` explicitly. DSH decides compatibility in this order: if `engines.dsh` exists it decides alone; only otherwise are `dsh` peers checked. 0.4.0-rc.1 rewrote the preset row set, so 0.1.7 cannot assemble on the new host; 0.2.0 therefore declares only the 0.4.x support line. DSH 0.3.x users stay on 0.1.7 (which has no `engines.dsh` gate); 0.2.x uses 0.1.5.

| Version | Result |
|---|---|
| `0.4.0-rc.1` (tested in an isolated web profile) | ✅ 0.2.0: all six modes registered, `check:dsh-rows` 29/29, all 29 Liangsheng rows active, `dsh-doc` visible, icon `tagged: 1` |
| `0.4.x` (above rc.1) | Within the declared `engines.dsh` range; after a new rc or patch upgrade run `npm run check:dsh-rows` before restarting |
| `0.3.0-rc.1` — `0.3.x` | ✅ keep using 0.1.7 (verified on 0.3.0-rc.1 at the time); 0.2.0 is rejected by `engines.dsh` |
| `0.2.2-rc.1` — `0.2.2-alpha.2` | ✅ use 0.1.5 (old executor name); 0.1.6+ lacks `dsh-tool-registry-ptc` here and the mode is recorded as broken |
| `≤ 0.2.1` | ⚠️ 0.1.5 is incomplete too: old `modelSelectionSettings` key, no PTC executor |

**Run the check after every upgrade — don't wait for a restart.**

```bash
npm run check:dsh-rows            # probes common install locations
node scripts/check-dsh-rows.mjs --dsh "C:\Program Files\dsh\resources"
```

It reads only the host's `app.asar` header, lists the bundled `@deepseek-ai/*` packages and diffs them against the references in this preset's `cordis.patch.yml`; any miss prints a list and exits 1. DSH major versions delete or rename core packages (0.2 dropped `dsh-client-runtime`, 0.3 split `tool-executor-ptc`, 0.4 rewrote the preset row set), and one broken row makes `agent-preset-registry` mark the **whole preset** `broken` — invisible at install time.

This repo's 0.2.0 `cordis.patch.yml` is based on the official `0.4.0-rc.1` `presets/ptc.patch.yml`: it keeps that tool-row and group structure, restores `progress-updates`, `tool-subagent-control`, `tool-subagent-fork`, `tool-document`, the `skill-filesystem` custom skill directory and related rows, replaces `persona` and `plan-mode` with Liangsheng's additions, and keeps the top-level `ls-icon` row.

**Deliberate differences from upstream ptc**:

- The persona does not interpolate `{{model}}` (upstream uses that placeholder) and remains the eight delivery contracts; `validate.cjs` forbids `{{` in the persona — a choice, not a bug.
- After the upstream English plan rules, plan-mode appends four Chinese requirements: a falsification section, a checklist and fallback for irreversible actions, a checkpoint for multi-turn tasks, and starting with the part that carries the most unknowns.

To force an install on another version, grant an **exact-version** exemption in the profile's `compatibility.json` — an unmet gate skips the whole bundle rather than degrading it.

## License

Dual-licensed under **MIT** or **Apache-2.0**, at your option.

The preset structure derives from the harness's own `ptc` preset (MIT); upstream copyright and the full licence text are in [`NOTICE`](NOTICE).
