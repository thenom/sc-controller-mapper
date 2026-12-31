# AGENTS.md — Star Citizen Keybinding Management Suite

## 1. Project Overview & Purpose

This project is a high-performance web-based Keybinding Management Suite designed specifically for Star Citizen's CryEngine-derived XML input architecture. It addresses critical limitations of the in-game keybinding interface:

1. **The 4-Device Limitation**: Star Citizen's console command `pp_resortdevices` cannot remap setups with more than 4 connected input devices (common in complex HOTAS/HOSAS/pedal setups). This suite bypasses that limitation by rewriting `jsX_` prefixes at the XML AST level.
2. **Lossless XML Parsing & Round-Tripping**: Preserves `<options>` blocks (inversions, product GUIDs, deadzones), along with primary `<rebind>` and additive `<addbind>` inputs.
3. **Intelligent Conflict Detection**: Distinguishes between harmless overlaps in mutually exclusive flight/ground modes and fatal collisions using temporal state machine analysis (`multiTap`, `activationMode`, Master Modes SCM/NAV).
4. **Hardware Listening & Browser-to-XML Pairing**: HTML5 Gamepad API listener (`useGamepadListener.ts`, `useBrowserGamepads.ts`, `devicePairing.ts`) that auto-matches distinct peripherals by VID/PID or product name and provides one-click "Identify / Press Button" pairing for identical dual sticks—ensuring physical presses emit the correct XML `jsX_` prefix instead of assuming `gamepad.index + 1 === jsX`.
5. **Native Go Extraction Daemon (`sc-daemon`)**: Direct Zip64 central directory streamer and CryEngine cipher decryptor to extract default bindings and localization strings directly from Star Citizen's 90GB+ `Data.p4k` archive without high RAM consumption.
6. **WebMCP Browser AI Agent Integration (`useWebMCP.ts`)**: Exposes 9 structured, JSON-Schema-typed tools on `document.modelContext` / `navigator.modelContext` so browser-embedded AI agents can audit conflicts, search the 50-map catalog, find unused stick buttons, re-index `jsX_` devices, and modify bindings client-side without fragile DOM scraping.
7. **Interactive Visual Joystick Binding Charts (`JoystickVisualMapModal.tsx`, `joystickLayouts.ts`, `visualChartBindings.ts`)**: Per-device visual hardware binding diagrams accessible from every card in `DeviceRack`, featuring transparent real-hardware photography cutouts (and multi-section collages for dense throttles) with dynamically measured SVG leader lines pointing from physical buttons, triggers, hats, switches, and axes to color-coded Star Citizen bindings (13 hardware templates: VKB Gladiator NXT EVO R/L/Omni Left & Right OTA, VIRPIL Constellation ALPHA Right & Left, Thrustmaster HOTAS Warthog Stick & Throttle, Thrustmaster T.16000M FCS & TWCS Throttle, Logitech/Saitek X56 Rhino Stick & Dual Throttle, and Saitek Pro Flight Rudder Pedals).
8. **Mix-and-Match Rig Combiner & Modular Role Profiles (`ProfileCombiner.ts`, `ModuleValidator.ts`, `RigCombiner.tsx`, `ExtractModuleModal.tsx`)**: Single-device normalized role modules (`js1_`) backed by electrical `hardwareFamily` equivalence (e.g., VKB EVO Left ↔ Omni-Throttle OTA with toggleable ergonomics/axis adaptations), live **Imported Workspace → Rig Combiner Sync** (auto-synced on XML import + 1-click `Sync Active Workspace`, surfacing imported sticks as `Custom (Imported)` slots so pilots can audit Flight Readiness, swap individual controllers for starter modules, or add newly acquired hardware while preserving keyboard/mouse/gamepad bindings and exact Windows DirectInput product strings), strict Completeness Gate enforcement (≥80% role coverage + core essentials, 100% live catalog & DirectInput validity, 0 Fatal conflicts; WIPs restricted to private Local Drafts), `<addbind>` overlap merging paired with `ConflictResolver` multi-device/dual-axis Warning diagnostics, and a pluggable `ModuleCatalogProvider` ready for Day-2 community storage.

Detailed specifications, mathematical formulas, and cipher routines are documented in [docs/ARCHITECTURE_BLUEPRINT.md](docs/ARCHITECTURE_BLUEPRINT.md).

---

## 2. Monorepo Architecture

The repository is organized as an npm workspace monorepo:

```
sc-mapping/
├── AGENTS.md                     # Agent context & architectural guidelines (this file)
├── .env.example                  # Sanitized local config template (copy to git-ignored .env.local)
├── README.md                     # High-level overview & quickstart
├── CONTRIBUTING.md               # Open source contributor setup & PR guidelines
├── TODO.md                       # Project backlog & deferred enhancements
├── Dockerfile                    # Multi-stage unprivileged Nginx container build
├── docker-compose.yml            # Self-hosted Nginx container definition
├── playwright.config.ts          # Playwright E2E configuration & Vite preview server
├── docs/
│   ├── ARCHITECTURE_BLUEPRINT.md # Full 40KB system specification, rules, and cipher specs
│   ├── PROJECT_STATE.md          # Production system status & component overview
│   └── BOOTSTRAP_WALKTHROUGH.md  # Implementation log of initial bootstrap
├── sample-data/                  # Offline sample XML profiles and localization fixtures
│   ├── dual_vkb_evo_hosas.xml    # Dual VKB Gladiator EVO profile (HOSAS)
│   ├── hotas_t16000m.xml         # Thrustmaster T.16000M + TWCS profile
│   ├── warthog_hotas_saitek_pedals.xml # Thrustmaster Warthog HOTAS + Saitek Rudder Pedals profile
│   └── sample_global.ini         # Extracted localization tokens
├── packages/
│   ├── shared-types/             # TypeScript AST interfaces, conflict models, hardware & module types
│   │   └── src/                  # actionmaps.ts, conflicts.ts, hardware.ts, localization.ts, modules.ts
│   ├── parser/                   # Non-destructive XML DOM Parser, Serializer & Profile Combiner (@xmldom/xmldom)
│   │   └── src/                  # ActionMapsParser.ts, ActionMapsExporter.ts, CatalogManager.ts, LocalizationMerger.ts, ProfileCombiner.ts
│   └── resolver/                 # Intelligent Conflict Detection Engine & Module Completeness Gate
│       └── src/                  # ConflictResolver.ts, ExclusionMatrix.ts, TemporalEvaluator.ts, RedundancyEvaluator.ts, ModuleValidator.ts
├── apps/
│   └── web/                      # React 18 / Vite Web Application
│       ├── public/               # images/hardware/* (transparent real-hardware PNG cutouts + ATTRIBUTION.md), data/, game-data.json, guides.html, privacy.html, sitemap.xml
│       └── src/
│           ├── components/       # WorkspaceBar.tsx, DeviceRack.tsx, RigCombiner.tsx, ExtractModuleModal.tsx, JoystickVisualMapModal.tsx, HardwareInspector.tsx, ConflictViewer.tsx, BindingTable.tsx, GuideOverlayModal.tsx, DomainArchitectureDiagram.tsx, etc.
│           ├── data/             # joystickLayouts.ts (hardware visual chart & family registry), starterModules.ts (verified Day-1 role modules), referralCodes.ts
│           ├── hooks/            # useGamepadListener.ts, useBrowserGamepads.ts, useWebMCP.ts
│           ├── utils/            # devicePairing.ts (orphan discovery & VID/PID pairing), visualChartBindings.ts, gamepadHatDecoder.ts, moduleCatalogProvider.ts, profileNameValidation.ts
│           └── App.tsx           # Main workspace UI
├── e2e/                          # Playwright End-to-End browser UX test suite
│   ├── app-workflow.spec.ts      # Core user journey tests (presets, matrix, modals, XML export)
│   └── advanced-workflows.spec.ts # Deep E2E tests (unbinds, chords, swap exports, Hardware Studio, Gamepad API pairing, Visual Map inline edits)
├── infra/                        # OpenTofu infrastructure as code
│   └── tofu/                     # Cloudflare Pages, DNS & Zero Trust Access configuration
├── scripts/                      # Pre-commit security gates and developer utilities
│   └── block-sensitive-files.sh  # Pre-commit sensitive file gate
└── daemon/                       # Go extraction daemon (sc-daemon)
    ├── main.go                   # CLI and HTTP server
    └── pkg/                      # p4k extraction, locator, parser, cache
```

---

## 3. Core Technical Invariants

When modifying or extending this codebase, adhere to these domain invariants:

### A. `<rebind>` vs. `<addbind>` & Unbind Invariants
- Star Citizen XML distinguishes between `<rebind>` (which replaces an engine default) and `<addbind>` (which binds an additional concurrent input).
- Actions store inputs in an array `BindingInput[]` where each entry has `bindType: 'rebind' | 'addbind'`.
- Never collapse or discard `addbind` nodes during parsing or serialization.
- **Unbind & Default Fallback Invariant**: In CryEngine's input architecture, an action omitted from `actionmaps.xml` inherits its default binding from `defaultProfile.xml`. When an action's inputs are cleared (`inputs: []`), the exporter **must emit an explicit `<rebind input=""/>`** node rather than omitting the action, ensuring Star Citizen does not revert to the default. The parser must preserve `<rebind input=""/>` as an intentional unbind and not drop it.

### B. Hardware Prefix Fidelity & Chord Syntax
- Device inputs are prefixed (e.g. `kb1_`, `mo1_`, `gp1_`, `js1_`, `js2_`...).
- Device instance numbers are 1-based (`js1`, `js2`, etc.).
- **Chorded Modifiers**: Star Citizen XML formats chorded inputs with modifiers:
  - Joystick chords place modifiers before the device prefix: e.g. `lalt+js1_button5` or `lctrl+lalt+js2_button3`.
  - Keyboard chords can appear as `kb1_lalt+c` or `lalt+c`.
  - Input parsing (`ActionMapsParser.parseInputDescriptor`) must isolate chord modifiers (`['lalt']`), physical device prefix (`js1`), and physical key (`button5`), ensuring that UI binding editors (`BindingEditorModal`), conflict resolution, and device re-indexing accurately detect physical devices and keys.

### C. Conflict Evaluation Pipeline & Priority Hierarchy
Conflicts are rated across a 4-tier severity spectrum:
- `Severity 0 (None)`: Non-overlapping operational contexts (e.g. `spaceship_movement` vs `player_input_onfoot`), mutually exclusive cockpit **Operator Modes** (`spaceship_weapons`, `spaceship_missiles`, `spaceship_mining`, `spaceship_salvage`, `spaceship_scanning`), mode toggles (`v_toggle_mining_mode` vs `v_toggle_salvage_mode`), or isolated Master Modes (`SCM` weapons vs `NAV` quantum spool).
- `Severity 1 (Warning)`: Contextual overlap, latency penalty, or multi-device action overlap:
  - *Rule A*: `double_tap` vs `press` (~250ms buffer latency).
  - *Rule B*: `multiTap="2"` vs `multiTap="1"` (~250ms buffer latency on single-tap while engine checks for double-tap; standard pattern for ATC / Target pins).
  - *Rule C*: `hold` vs `press` on non-destructive commands.
  - *Multi-Device `<addbind>` Overlap*: `dual_axis_overlap` (same action bound to continuous analog axes across 2+ joysticks—warns about resting sensor drift / axis fighting) and `multi_device_action` (same action bound across 2+ joysticks via `<addbind>`—safe if intentional, e.g. redundant Spacebrake, or narrowable to one slot in Rig Combiner).
- `Severity 2 (Fatal)`: Concurrent or destructive execution:
  - *Direct Action Collision*: Identical activation mode and tap count inside concurrent contexts.
  - *Rule C Escalation*: `hold` vs `press` sharing an input where one action is destructive (`v_eject`, `v_self_destruct`, `v_jettison_cargo`, `player_suicide`).
- `Severity 3 (Redundant / Obsolete)`: Subsumed functionality or legacy version deprecation:
  - *Rule R1 (Subsumed Action Redundancy)*: Sharing an input where one command functionally encompasses the other (e.g. `v_flightready` + `v_power_set_on`, `v_open_all_doors` + `v_unlock_all_doors`).
  - *Rule R2 (Current Version Deprecation)*: Mappings for flight or combat systems that were removed or superseded in modern Star Citizen builds (e.g. legacy cruise control `v_ifcs_toggle_cruise_control`, legacy speed limiter reset, legacy quantum mode toggles, legacy PIP toggles).
- **Severity Ranking & Audit Sorting Hierarchy**:
  - The enum numeric values (`Redundant = 3`, `Fatal = 2`) do **not** reflect conflict severity precedence.
  - Conflict precedence is strictly: **Fatal (Severity 2) > Warning (Severity 1) > Redundant (Severity 3) > None (Severity 0)** via `ConflictResolver.getSeverityPriority()`.
  - Pairwise action evaluation (`evaluateActions`) on multi-input actions must not abort early on Redundant before checking all input pairs for higher-priority Fatal collisions.
  - Conflict reports (`auditDocument`) must sort Fatal collisions before Warnings, and Warnings before Redundancies.

### D. Device Re-Indexing, Orphan Discovery, Pairing & Options Fidelity
- Swapping device numbers in `DeviceRack` must update `<options>` instance attributes AND rewrite all matching `jsX_` prefixes across all actions during export.
- **Orphan `jsX_` Discovery**: `resolveDocumentJoysticks()` (`apps/web/src/utils/devicePairing.ts`) must synthesize cards for any `jsX_` instances referenced in `<actionmap>` bindings that lack an explicit `<options type="joystick">` block so they are visible, swappable, and flagged in `DeviceRack`.
- **Browser-to-XML Gamepad Pairing**: Never treat HTML5 `gamepad.index + 1` as Star Citizen's DirectInput `jsX` order when pairing data is available. `autoPairBrowserGamepads()` auto-matches unambiguous VID+PID / product names and keeps identical dual sticks ambiguous until identified via "Identify / Press Button" or manual slot selection; the active pairing must be applied consistently in `useGamepadListener`, `BindingEditorModal`, and `HardwareInspector`.
- **Clear Swap Preview State**: When `hardwareMapping` has active swaps, the UI must clearly distinguish Original XML IDs from Export Target IDs across `BindingTable`, `HardwareInspector`, and `ConflictViewer` via the Staged Device Swap banner and Export ID preview toggle.
- **Lossless Options Round-Tripping**: `<options type="joystick">` elements configure hardware devices. Parsers and exporters must preserve and round-trip:
  - Axis inversions: `<flight_move_pitch invert="1"/>` or `<invert axis="pitch" val="1"/>`
  - Axis deadzones: `deadzone="0.05"`
  - Axis sensitivities: `sensitivity="1.25"`
  - Product GUIDs (`ProductGUID`) and device names (`Product`)

### E. OpenTofu Compliance & Secret Safety
- When working with `.tf` files, **always** use the `tofu` CLI binary (OpenTofu).
- The infrastructure resides in `infra/tofu/` and manages Cloudflare Pages, custom domain DNS CNAME mapping (`scbind.com`), and Cloudflare Zero Trust staged access gating.
- Maintain strictly local state (`backend "local"` targeting `tofu.tfstate`), and never commit `.tfstate`, `*.tfvars`, or cloud credentials to Git.
- Pass secrets (such as `CLOUDFLARE_API_TOKEN`) via environment variables, and mark sensitive variables (`cloudflare_account_id`, `cloudflare_zone_id`, `allowed_ips`, `allowed_emails`) with `sensitive = true` to mask outputs in logs and terminals.
- Pre-commit enforcement (`scripts/block-sensitive-files.sh` and `gitleaks`) actively prevents committing sensitive files even when force-added.

### F. Daemon-Managed Catalog, Case-Sensitivity & Game Metadata Extraction
- **Rule of Dynamic Sourcing (No Hardcoded Game Action Lists)**:
  - Game properties that can change across Star Citizen patches—including `defaultActivationMode` (`delayed_press`, `tap`, `press`, `hold`), `defaultMultiTap` (1 or 2), and `masterFlightMode` (`SCM` vs `NAV`)—**must be managed dynamically by the Go extraction daemon (`sc-daemon`)** and sourced from `defaultProfile.xml` and `global.ini`.
  - **NEVER** hardcode lists of action names in resolver heuristics or parser logic (e.g. do not maintain static sets like `INHERENT_HOLD_ACTIONS` or static lists of SCM/NAV action names in TypeScript code).
- **CryEngine Map Name Case-Insensitivity**:
  - In `defaultProfile.xml`, action map names use mixed casing (e.g. `IFCS_controls`, `RemoteRigidEntityController`).
  - Catalog lookups (`CatalogManager.getActionMap()`, `getUnboundActions()`) must be **strictly case-insensitive** so actions are never missed or duplicated.
- **CryEngine XML Omission & Fallback Contract**:
  - Star Citizen's XML profile exporter omits the `activationMode` and `multiTap` attributes when a custom keybinding uses the engine's default mode.
  - When resolving input conflicts in `TemporalEvaluator` and `ExclusionMatrix`, code **MUST** query `CatalogManager.getDefaultActivationMode(actionName)` and `CatalogManager.getMasterFlightMode(actionName)` before falling back to textual cues (`(Hold)`, `long press`) or naming suffixes (`_hold`, `_tap`). Missing attributes must NOT simply default to `'press'` without consulting the catalog.
- **Synchronized Catalog Regeneration Pipeline**:
  - `sc-daemon` extracts `defaultProfile.xml` and `global.ini` from Star Citizen's `Data.p4k` (or falls back to `apps/web/public/game-data.json` during offline dev / CI).
  - **Local Game Path Resolution (`.env.local`)**: `sc-daemon` resolves the local install path in priority order: `-p`/`--game-path` CLI flag → `STARCITIZEN_PATH` shell env var → `STARCITIZEN_PATH` in git-ignored `.env.local` (or `.env`) → RSI Launcher logs → standard Windows directories. Before scanning the host filesystem during a game update, agents should check `.env.local` (copied from `.env.example`, never committed) for `STARCITIZEN_PATH` to locate `build_manifest.id` and `Data.p4k` directly.
  - **Mandatory `--game-branch` (`-gb`) Enforcement**: Because CIG's internal `build_manifest.id` keeps a generic base stream name (e.g. `sc-alpha-5.x.0`) across point releases, `sc-daemon` enforces passing `-gb "sc-alpha-X.Y.Z"` (e.g. `-gb "sc-alpha-5.0.0"`) whenever `--update-project` (`-u`) is used so the web UI displays the accurate Target Game version.
  - Running `./daemon/bin/sc-daemon --update-project -gb "sc-alpha-X.Y.Z"` automatically updates:
    1. `packages/parser/src/catalog/sc_action_catalog.json` (canonical parser catalog)
    2. `apps/web/public/data/sc_action_catalog.json` (web app client catalog)
    3. `packages/parser/src/catalog/defaultCatalog.ts` (TypeScript AST constant & typed `GAME_METADATA`)
    4. `apps/web/public/game-data.json` (web app live extraction cache)
  - Whenever game files are updated or patch data changes, agents and contributors must run `sc-daemon --update-project -gb "sc-alpha-X.Y.Z"` to ensure resolver heuristics and action catalogs reflect the latest patch data.

### G. Documentation Synchronization & Maintenance Invariant
- **Continuous Documentation Integrity**: Whenever changes are made to codebase architecture, cloud infrastructure, deployment configurations, security hooks, monetization models, or workflows, agents and contributors **MUST proactively update all relevant documentation**:
  - [AGENTS.md](AGENTS.md): Agent context, invariants, monorepo directory tree, and commands.
  - [README.md](README.md): Public feature showcases, live deployment domain (`scbind.com`), and quickstart.
  - [CONTRIBUTING.md](CONTRIBUTING.md): Verification test sequences, OpenTofu validation steps, and PR guidelines.
  - [TODO.md](TODO.md): Backlog tasks and optional enhancements.
  - [docs/ARCHITECTURE_BLUEPRINT.md](docs/ARCHITECTURE_BLUEPRINT.md): Structural directories, schemas, and system specs.
  - [docs/PROJECT_STATE.md](docs/PROJECT_STATE.md): Production system status and component overview.
- **No Stale Documentation**: Documentation must strictly reflect the active, running architecture of the repository. Obsolete designs, theoretical architectures, stale paths, or replaced technologies must be cleaned up and kept in sync with the codebase.

### H. Public Repository Secret Safety & Sanitization Protocol
- **Public Visibility Invariant**: This repository (`thenom/sc-controller-mapper`) is a **100% public open-source repository**. Every commit, branch push, pull request, issue, and workflow run is immediately visible to the public internet, search engines, and automated bot scrapers.
- **Zero Tolerance for Real Credentials & Identifiers**:
  - **NEVER** commit real Cloudflare Account IDs, Zone IDs, API Tokens, or Global Keys.
  - **NEVER** commit real public IP addresses, home/office IP CIDRs, or tester IP ranges.
  - **NEVER** commit real email addresses into configuration files, templates, or code.
  - **NEVER** commit `.tfstate`, `*.tfvars`, `.env`, or credential files (strictly guarded by `.gitignore`, `scripts/block-sensitive-files.sh`, and `gitleaks`).
- **Sanitization & Documentation Standard (RFC 5737)**:
  - All template examples (`terraform.tfvars.example`, `.env.example`), documentation, and code comments MUST strictly use:
    - Documentation IPs: RFC 5737 `203.0.113.0/24` (TEST-NET-3) or `192.0.2.0/24` (TEST-NET-1).
    - Placeholder IDs: Generic hex strings like `0123456789abcdef0123456789abcdef`.
    - Dummy domains & emails: `example.com`, `user@example.com`.
- **Multi-Layer Enforcement**:
  - `scripts/block-sensitive-files.sh` blocks sensitive files from git even if force-staged (`git add -f`).
  - Gitleaks (`.gitleaks.toml`) scans every commit diff and CI run for token signatures.
  - OpenTofu variables for accounts, zones, IPs, and emails are marked `sensitive = true` to mask output values in terminal recordings and CI logs.

### I. Daemon Resource Management & Descriptor Leak Prevention
- In `sc-daemon` (Go), file handles opened during discovery loops (such as launcher log file scanning or candidate archive inspection) **must be closed immediately per iteration** (`f.Close()`), rather than relying on `defer f.Close()` inside loop bodies. Deferred function calls execute only upon function exit, which causes file descriptor leaks on systems with multiple launcher logs or archive candidates.

### J. Visual Hardware Onboarding & Physical Accuracy Standard
Whenever onboarding new controllers into `JoystickVisualMapModal` and `apps/web/src/data/joystickLayouts.ts`:
1. **No AI-Generated Hardware Renders**: **NEVER** use generative AI images for joystick, throttle, or rudder pedal binding diagrams. AI models distort physical button counts, switch angles, base console layouts, and adapter geometry (e.g., VKB `F1`/`F2`/`F3` base buttons vs. `EN1`/`T1`/`EN2`, or OTA shaft attachment).
2. **Real Hardware Photography & License Hygiene**:
   - Source clean, real hardware photography cutouts from license-compatible open-source reference projects first—preferring MIT-licensed [`EDRefCard` / `edrefcard2`](https://github.com/brammmers/edrefcard2) (`Reference sheets/*.odg` `Pictures/` and `Reference sheets/*.svg` embedded PNGs)—or verified openly licensed/manufacturer-permitted hardware photos.
   - Always record the source project, license text, and derived asset list in [`apps/web/public/images/hardware/ATTRIBUTION.md`](apps/web/public/images/hardware/ATTRIBUTION.md).
3. **Multi-Section Collages for Dense / Multi-Face Hardware**:
   - When a single camera angle cannot clearly expose every physical control (such as dual throttles or side/front grip faces on Thrustmaster Warthog Throttle, VKB STECS, or Virpil CM3), composite a **multi-section transparent PNG collage** (primary base/console overview above + a framed dark-inset close-up of zoomed grip/handle switch faces below, e.g., `warthog-throttle.png`) so every button, hat, and toggle has an unobstructed physical anchor.
4. **Transparent Cutout Preparation**:
   - Save padded transparent `.png` assets (~640–960px max dimension, ~4% transparent margin) in `apps/web/public/images/hardware/` with zero opaque rectangular background.
   - When removing a solid white studio backdrop from `.jpg` sources, use an **exterior border-seeded BFS flood-fill** plus a 1-pixel edge anti-alias/de-fringe pass so interior light-colored switches (such as VKB's white `C1` thumb hat) remain 100% opaque and zero white halo appears on `#080c14`.
5. **Grid-Measured Anchors, Non-Crossing Rails & DirectInput Accuracy**:
   - Overlay a temporary 5%/10% coordinate grid (in scratch only; never commit grid images) over the final PNG on `#080c14` to measure exact `(anchor.x, anchor.y)` percentages (`0–100%`).
   - Assign `left`, `right`, and `bottom` perimeter rails according to the real photo's orientation so SVG leader lines never cross each other or the hardware body.
   - Verify every DirectInput button index, POV hat, and axis name against real hardware reference sheets (e.g., VKB SCG Premium `B1 = button4`, `D1 = button5`, `F1–F3 = button27–29`) rather than guessing.
6. **Registry Priority, Tests & Visual Inspection**:
   - Register the template in `apps/web/src/data/joystickLayouts.ts` with matching `imageAspectRatio`, USB `vidPids`, and `namePatterns` (placing specific variants such as Omni-Throttle `OTA` before shared-VID/PID base models).
   - Add/update unit tests (`visualChartBindings.spec.ts`, `JoystickVisualMapModal.spec.tsx`) and Playwright E2E checks (`e2e/app-workflow.spec.ts`), and visually inspect the rendered modal (including template switching) in a live browser at `1440x900`.

### K. Modular Controller Profiles, Hardware Family Equivalence & Completeness Gate Standard
Whenever authoring built-in Day-1 starter modules (`apps/web/src/data/starterModules.ts`) or accepting Day-2 community-contributed controller modules:
1. **No Incomplete Published Modules (Completeness Gate)**:
   - **NEVER** publish or ship incomplete, half-mapped, or stub controller modules in the starter or shared community library.
   - Every published module MUST pass `validateControllerModule()` (`packages/resolver/src/ModuleValidator.ts`):
     - **100% Catalog Action Validity**: Every action present must exist in the active `CatalogManager` (`sc_action_catalog.json`).
     - **100% Verified DirectInput Validity**: Every input must use real Star Citizen DirectInput tokens (`x`, `y`, `z`, `rotx`, `roty`, `rotz`, `slider1–4`, `button1–128`, `hat1–4_*`—never synthetic placeholders like `js1_pitch`), and for registered hardware families must exist in `getValidHardwareKeysForFamily()`.
     - **0 Fatal Conflicts**: `ConflictResolver.auditDocument()` on the normalized module must return `fatalCount === 0`.
     - **≥ 80% Role Coverage (+ Core Safety Floor)**: Must cover at least 80% of the assigned role's functional checklist (allowing obscure actions/extra switches to remain unbound) while satisfying 100% of the role's core safety essentials (e.g., Pitch/Roll on a primary stick, Forward Strafe/Boost/Spacebrake on a throttle).
   - **Local Drafts Only for Incomplete WIPs**: Modules below 80% coverage, missing core controls, or containing invalid/conflicting bindings may only be stored privately as **Local Drafts** (`status: 'draft'`, `source: 'local-draft'`)—never promoted to the shared/published catalog.
2. **Hardware Family Equivalence vs. Physical Variants**:
   - Separate electrical/DirectInput identity (`hardwareFamily`) from ergonomic form-factor variants (`preferredVariantId` / `compatibleVariantIds`). Identical underlying hardware (such as VKB Gladiator NXT EVO Right, Left, and Omni-Throttle OTA) shares role modules named by **Hardware Family + Role** (without baking `Left` / `Right` / `Omni` into the module name), lets the user assign their physical variant (`targetVariantId` / `targetProductName`) per slot, and uses toggleable `axisAdaptations` presets for angle/inversion ergonomics instead of duplicating profiles.
   - Keep internal rollout terminology (e.g., "Day-1", "Day-2") out of user-facing UI copy—describe features simply as current capabilities.
3. **No CIG Game-File Preset Redistribution**:
   - **NEVER** bundle or redistribute raw CIG-authored preset XMLs from `Data.p4k` (`Data/Libs/Config/Mappings/layout_*.xml`) in this public AGPL-3.0 repository. Built-in modules must be clean, original, catalog-verified layouts strictly aligned with verified hardware definitions in `joystickLayouts.ts`.
4. **Overlap Handling on Combine**:
   - Combining modules across slots defaults overlapping actions to `<addbind>` (preserving every module's bindings) while surfacing explicit `Severity 1 (Warning)` diagnostics (`dual_axis_overlap` / `multi_device_action`) and one-click per-action single-slot overrides in `RigCombiner`.
5. **Advisory HOTAS / HOSAS Ergonomics Guidelines (`ergonomicsEvaluator.ts`, `ErgonomicsFlag.tsx`)**:
   - Surfaced as a lightweight Green/Amber hover/click flag in `WorkspaceBar` (live whole-cockpit feedback across all 4 tabs), `RigCombiner`, `ExtractModuleModal`, and `JoystickVisualMapModal` (strictly advisory—never a Completeness Gate blocker).
   - Built-in starter modules should align with all 6 guidelines:
     1. **Hat & Switch Coherence**: Keep each 4-way/5-way hat, rocker, or scroll wheel within a single functional domain (e.g., Targeting, Shields, Countermeasures, Landing, Power, or Missiles).
     2. **Hands-On-Grip Priority**: Avoid binding time-critical combat/flight controls to flight-stick base console buttons unless deliberately intended for the off-hand (e.g. T.16000M left base bank).
     3. **Role Hand Separation**: Keep landing gear, ATC, doors, quantum engage, and Flight Ready on throttle/off-hand modules rather than the primary flight stick; keep primary weapon triggers off throttle/pedal modules.
     4. **Primary Trigger Priority**: Reserve `button1` for high-frequency role actions (weapons on flight sticks; boost/brake/ping on 6DOF off-hand sticks).
     5. **Paired Up/Down Polarity**: Pair opposite directions on rockers, encoders, and scroll wheels with symmetrical Increase/Decrease or Forward/Back steps.
     6. **Destructive Action Guard**: Guard `v_eject`, `v_self_destruct`, `v_jettison_cargo`, and `player_suicide` with `hold`, `delayed_press`, `double_tap`, or a modifier chord.

---

## 4. Development & Verification Commands

```bash
# Install dependencies
npm install

# Run automated Vitest test suite across all workspace packages
npm test

# Run Playwright End-to-End browser tests (headless Chromium)
npm run test:e2e
# Run Playwright with interactive UI mode
npm run test:e2e:ui
# View Playwright HTML test report
npm run test:e2e:report

# Run pre-commit checks and secret scans across all files
pre-commit run --all-files

# Validate OpenTofu infrastructure code
cd infra/tofu
tofu init -backend=false
tofu fmt -check
tofu validate
cd ../..

# Start the Web Application locally in dev mode
npm run dev

# Run full project build (packages + web)
npm run build

# Build and run self-hosted container locally
docker-compose up -d --build

# Build and test the Go extraction daemon
npm run daemon:build
cd daemon && go test ./... && cd ..
# Run daemon patch extraction & monorepo catalog update (-gb is required with -u; reads STARCITIZEN_PATH from .env.local if set)
npm run daemon:extract -- -gb "sc-alpha-5.x.x"
# Run daemon HTTP server for live web UI sync
npm run daemon:serve
# Run daemon CLI help
./daemon/bin/sc-daemon --help
```

---

## 5. Offline / Portable Development

If developing on a machine without Star Citizen installed:
- Use files in `sample-data/` to load test profiles into the web UI or parser.
- The web app operates 100% client-side in the browser via file upload/download without requiring the Go daemon.

---

## 6. AI Agent / LLM Contribution Policy

If a Pull Request is developed, generated, or co-authored with the assistance of an AI Agent or Large Language Model (LLM):
1. **PR Title Flag**: The PR title **must** be flagged with a robot emoji (`🤖`), e.g.:
   - `🤖 feat(resolver): add Master Mode weapon toggle exclusion`
   - `🤖 fix(parser): handle chorded joystick modifiers during export`
2. **PR Description Disclosure**: The PR description **must** state clearly and explicitly that the code was developed with or by an AI agent/LLM, detailing the prompt/context, tools used, and manual/automated verification steps taken.
3. **Strict Ban on Co-Authored-By Git Trailers for AI**: **NEVER** add `Co-authored-by:` Git trailers for AI agents or emails (e.g. `antigravity@google.com` or any agent placeholder email). GitHub parses Git trailers and maps emails to real user accounts (such as `@shimonenator`). Disclose AI assistance solely in PR descriptions or commit message prose, never via Git trailers.
