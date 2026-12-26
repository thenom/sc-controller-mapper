# Contributing to Star Citizen Keybinding Suite

Thank you for your interest in contributing to the **Star Citizen Keybinding Management Suite**! This project is an open-source, high-performance tool designed for complex HOTAS/HOSAS/pedal keybinding management, conflict detection, and CryEngine XML manipulation.

---

## 1. Prerequisites

Before starting, ensure your local development environment has:

- **Node.js**: `v20.x` or `v22.x` (LTS recommended)
- **npm**: `v10.x` or higher
- **OpenTofu**: `tofu` CLI `>= 1.6.0`
  *(Note: All infrastructure and `.tf` files in this repository strictly use the `tofu` binary, not proprietary Terraform)*
- **Docker & Docker Compose**: For local containerized testing
- **Go**: `v1.22+` *(only needed if modifying the native extraction daemon in `daemon/`)*
- **pre-commit**: Recommended for automated git hygiene and secret scanning (`pip install pre-commit`)

---

## 2. Quickstart & Setup

1. **Clone the repository**:
   ```bash
   git clone https://github.com/your-username/sc-controller-mapper.git
   cd sc-controller-mapper
   ```

2. **Install monorepo dependencies**:
   ```bash
   npm install
   ```

3. **Install pre-commit hooks**:
   ```bash
   pre-commit install
   ```

4. **Start the local development server**:
   ```bash
   npm run dev
   ```
   Open [http://localhost:5173](http://localhost:5173) in your browser.

---

## 3. Core Architecture & Non-Negotiable Invariants

When contributing code, please maintain these domain invariants:

### A. `<rebind>` vs. `<addbind>` Preservation
- Star Citizen XML distinguishes between `<rebind>` (replaces an engine default) and `<addbind>` (adds a concurrent input).
- Actions store inputs in an array `BindingInput[]` where each entry has `bindType: 'rebind' | 'addbind'`.
- **Never** collapse or discard `addbind` nodes during parsing or export.

### B. Hardware Prefix Fidelity
- Device inputs are prefixed (e.g. `kb1_`, `mo1_`, `gp1_`, `js1_`, `js2_`...).
- Joysticks can feature chorded modifiers (e.g. `lalt+js1_button1`).
- Device instance numbers are 1-based (`js1`, `js2`, etc.).

### C. 4-Tier Conflict Severity Model
- **Severity 0 (None)**: Non-overlapping operational contexts (e.g. `spaceship_movement` vs `player_input_onfoot`) or isolated Master Modes (`SCM` weapons vs `NAV` quantum spool).
- **Severity 1 (Warning)**: Contextual overlap or latency penalty (e.g. `double_tap` vs `press` ~250ms buffer latency, `multiTap="2"` vs `multiTap="1"`).
- **Severity 2 (Fatal)**: Concurrent execution or destructive command overlap (`v_eject`, `v_self_destruct`, `v_jettison_cargo`, `player_suicide`).
- **Severity 3 (Redundant / Deprecated)**: Subsumed functionality (e.g. `v_flightready` + `v_power_set_on`) or removed legacy flight bindings (`v_ifcs_toggle_cruise_control`).

### D. Aesthetic Integrity & Monetization
- The suite features a custom dark cyberpunk/cockpit theme (`#0B0F19`, `#0F172A`, cyan/amber glowing accents).
- Any UI components or monetization slots must preserve visual immersion. Never introduce bright, unstyled, or intrusive ad banners.

---

## 4. Verification & Testing Commands

Always run the full verification suite before submitting a pull request:

```bash
# 1. Run all unit and component tests (Vitest)
npm test

# 2. Run Playwright end-to-end browser tests
npm run test:e2e

# 3. Compile TypeScript across all packages and the web application
npm run build

# 4. Validate OpenTofu infrastructure code
cd infra/tofu
tofu init -backend=false
tofu fmt -check
tofu validate
cd ../..

# 5. Build and test Go daemon (if daemon files changed)
npm run daemon:build
cd daemon && go test ./... && cd ..

# 6. Run pre-commit checks manually across all files
pre-commit run --all-files
```

---

## 5. Extracting Updated Game Files (`sc-daemon` Contributor Workflow)

When RSI releases a new Star Citizen patch (LIVE, PTU, or EPTU), contributors update the repository's action catalog and base profile so players have access to new flight modes, weapon actions, and updated localization tokens.

> [!IMPORTANT]
> **Why updates are committed to git and submitted via PR (Not streamed at runtime):**
> Keybinding Architect is deployed in production as a stateless, immutable Nginx container. It does **not** stream or persist game data at runtime over open ports — any runtime state would be wiped immediately when the container restarts or is redeployed. Furthermore, Star Citizen's 90GB `Data.p4k` archive only exists on local player PCs.
>
> Game updates are **build-time schema updates**. Contributors run `sc-daemon --update-project` on their local machine where the game is installed, commit the generated files to git, and open a Pull Request. Once merged, CI/CD bakes the new catalogs into the container image permanently for all players.

### A. Monorepo Files Updated by Extraction
Running `sc-daemon` with `--update-project` (`-u`) and `-gb "sc-alpha-X.Y.Z"` automatically generates and updates:
1. `apps/web/public/game-data.json` — The bundled JSON payload containing the base `defaultProfile.xml` and complete localization dictionary.
2. `packages/parser/src/catalog/sc_action_catalog.json` — The canonical action catalog used by the TypeScript parser for category hierarchy, domain mappings, and human-readable action labels.
3. `apps/web/public/data/sc_action_catalog.json` — The client-side catalog consumed by the web application for real-time action search and binding creation.
4. `packages/parser/src/catalog/defaultCatalog.ts` — The typed TypeScript `MASTER_ACTION_CATALOG` and `GAME_METADATA` constants bundled into `@sc-mapping/parser`.

### B. Step-by-Step Contributor Procedure

#### Step 1: Compile the extraction daemon binary
```bash
npm run daemon:build
```
This builds the native Go binary to `daemon/bin/sc-daemon`.

#### Step 2: Extract game data and update project files
> [!IMPORTANT]
> **Mandatory `--game-branch` (`-gb`) Flag**: CIG's internal `build_manifest.id` retains the base Perforce stream name (such as `sc-alpha-5.x.0`) across point releases. When running `--update-project` (`-u`), `sc-daemon` requires `-gb "sc-alpha-X.Y.Z"` (e.g. `-gb "sc-alpha-5.0.0"`) so the web application's header badge displays the accurate Target Game release.

- **Local `.env.local` Override (Recommended for repeated updates)**:
  Copy `.env.example` to `.env.local` (git-ignored) and set `STARCITIZEN_PATH` once, then run without `-p`:
  ```bash
  cp .env.example .env.local
  ./daemon/bin/sc-daemon -gb "sc-alpha-5.0.0" -u
  ```
- **Automatic Path Detection** (parses RSI Launcher logs in `%APPDATA%`):
  ```bash
  ./daemon/bin/sc-daemon -gb "sc-alpha-5.0.0" -u
  ```
- **Explicit Star Citizen or RSI directory**:
  ```bash
  ./daemon/bin/sc-daemon -p "C:\Games\RSI\StarCitizen" -gb "sc-alpha-5.0.0" -u
  ```
- **Direct `Data.p4k` archive path**:
  ```bash
  ./daemon/bin/sc-daemon --p4k="D:\Games\StarCitizen\LIVE\Data.p4k" -gb "sc-alpha-5.0.0" -u
  ```
- **Linux / Proton / Wine installations**:
  ```bash
  ./daemon/bin/sc-daemon -p "/mnt/games/StarCitizen/LIVE" -gb "sc-alpha-5.0.0" -u
  ```

> [!NOTE]
> The daemon streams the archive's central directory using Zip64 byte seeking and decrypts entries in memory via the CryEngine cipher. It does **not** load the 90GB archive into RAM.

#### Step 3: Verify the extracted changes
Check git status and inspect the diff to review newly added actions:
```bash
git status
git diff packages/parser/src/catalog/sc_action_catalog.json
```
Run the automated test suite and build the project:
```bash
npm test
npm run build
```

#### Step 4: Validate in the Web UI
1. Start the local development server:
   ```bash
   npm run dev
   ```
2. Open `http://localhost:5173` and click **Contributor Tools** in the top navigation bar.
3. Click **Load Extracted LIVE Data** to verify that the newly extracted profile and action catalog load cleanly.
4. *(Optional)* To test live HTTP streaming:
   ```bash
   npm run daemon:serve   # starts local HTTP daemon on http://127.0.0.1:8765
   ```
   Then click **Sync with Local Daemon** in the Contributor modal.

#### Step 5: Submit a Pull Request
1. Create a dedicated branch:
   ```bash
   git checkout -b chore/update-sc-patch-data
   ```
2. Commit your changes:
   ```bash
   git commit -am "chore(catalog): update action catalog and tokens for SC X.Y.Z"
   ```
3. Open a Pull Request on GitHub following the guidelines in Section 8.

---

## 6. Onboarding New Visual Hardware Diagrams (`JoystickVisualMapModal`)

Every device card in **Hardware Device Rack** includes a **Visual Binding Map** button powered by the extensible template registry in [`apps/web/src/data/joystickLayouts.ts`](apps/web/src/data/joystickLayouts.ts). To add support for a new joystick, throttle, rudder pedal set, or button box, follow this physically accurate onboarding workflow:

1. **Use Real Hardware Photography (Never AI-Generated Hardware Images)**:
   - Always use real hardware photography cutouts so physical button positions, switch styles, base consoles, and adapter geometry match the actual device on a pilot's desk.
   - Check MIT-licensed [`EDRefCard` / `edrefcard2`](https://github.com/brammmers/edrefcard2) (`Reference sheets/*.odg` `Pictures/` or `Reference sheets/*.svg` embedded PNGs) first, or obtain a cleanly licensed/manufacturer-permitted hardware cutout.
   - Document the source, license, and added filename in [`apps/web/public/images/hardware/ATTRIBUTION.md`](apps/web/public/images/hardware/ATTRIBUTION.md).
2. **Use a Multi-Section Collage for Dense or Multi-Face Controllers**:
   - If one camera angle hides rear/side grip buttons (e.g., dual throttles like Warthog Throttle or VKB STECS), combine an overview cutout of the main unit/base on top with a framed dark-inset close-up of the grip switch faces below into a single transparent `.png` (see `apps/web/public/images/hardware/warthog-throttle.png`).
3. **Prepare a Clean Transparent `.png` Asset**:
   - Save to `apps/web/public/images/hardware/<layout-id>.png` (~640–960px max dimension, ~4% transparent margin, transparent background).
   - If converting a white-backdrop `.jpg`, use an exterior border-seeded flood-fill + edge de-fringe so interior white/grey switches stay intact and no white halo remains over `#080c14`.
4. **Measure Exact Pin Coordinates & Verify DirectInput Mapping**:
   - Overlay a temporary 5%/10% percentage grid locally over the final `.png` to read accurate `(anchor.x, anchor.y)` coordinates (`0–100%`) for every control.
   - Assign `left`, `right`, and `bottom` rails so SVG leader lines radiate outward cleanly without crossing each other.
   - Confirm exact DirectInput `buttonN`, `hat1_*`, and axis (`x`, `y`, `z`, `rotz`, `slider1`) mappings via `joy.cpl`, the app's **Hardware Device Inspector**, or verified manufacturer/EDRefCard reference charts.
5. **Register the Layout & Verify**:
   - Add the `JoystickVisualTemplate` entry to `JOYSTICK_VISUAL_TEMPLATES` in `apps/web/src/data/joystickLayouts.ts` with its exact `imageAspectRatio`, USB `vidPids`, and `namePatterns` (ordered most-specific first when variants share a VID/PID).
   - Add unit tests in `apps/web/src/utils/__tests__/visualChartBindings.spec.ts` and `apps/web/src/components/__tests__/JoystickVisualMapModal.spec.tsx`, run `npm test && npm run build`, and visually inspect the rendered chart in `npm run dev` / `vite preview` at desktop resolution.

---

## 7. Security & Secret Leak Prevention

- **Never** commit `.tfstate`, `*.tfvars`, or files with real Cloudflare account/zone IDs, API tokens, or private IP addresses.
- Template files ending in `.example` (such as `terraform.tfvars.example` and `apps/web/.env.example`) are checked into git; actual local overrides remain strictly `.gitignored`.
- Pre-commit runs `gitleaks` on every staged commit to intercept secrets before they leave your workstation.

---

## 8. Pull Request Process

1. Fork the repo and create your feature branch:
   ```bash
   git checkout -b feat/my-new-feature
   ```
2. Commit your changes using Conventional Commits (`feat:`, `fix:`, `docs:`, `test:`, `infra:`, `refactor:`, `chore:`).
3. Ensure all tests pass (`npm test && npm run build`).
4. **AI / LLM Disclosure**: If the changes were developed, generated, or co-authored by an AI agent or LLM, the PR title **must** be prefixed with `🤖` (e.g. `🤖 chore(catalog): ...`) and explicitly declared in the PR description.
5. Push to your fork and submit a Pull Request to `main`.
6. GitHub Actions CI will automatically run linting, tests, OpenTofu validation, and container smoke tests.
7. **UX / E2E Testing Gate**: Every pull request targeting `main` or `master` automatically runs the Playwright E2E browser test suite (`.github/workflows/e2e.yml`). All browser tests must pass cleanly before the PR can be merged.

---

## 9. Community Contributor & Supporter Referral Pool

As a token of appreciation to everyone who helps make Star Citizen Keybinding Architect better, active contributors and project supporters are eligible to have their **Star Citizen Referral Code** added to the web suite's community randomizer pool!

### How to Add Your Referral Code:
1. When submitting a Pull Request for a feature, bug fix, Hardware Studio preset, conflict detection rule, or `sc-daemon` game patch extraction, you can append your referral entry directly to `REFERRAL_POOL` in [`apps/web/src/data/referralCodes.ts`](apps/web/src/data/referralCodes.ts):
   ```typescript
   {
     code: 'STAR-XXXX-XXXX',
     pilotName: 'YourRSIHandle',
     role: 'contributor',
     roleLabel: 'Code Contributor',
     addedDate: 'YYYY-MM-DD',
     note: 'Your contribution or ship specialization'
   }
   ```
2. Or simply mention your Star Citizen referral code in your PR description, and a maintainer will merge it into the pool.
3. If you supported server hosting via [Ko-fi](https://ko-fi.com/thenom), your code will be added with the `Ko-fi Supporter` role badge!
