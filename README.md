# Star Citizen Keybinding Architect

[![Continuous Integration](https://github.com/thenom/sc-controller-mapper/actions/workflows/ci.yml/badge.svg)](https://github.com/thenom/sc-controller-mapper/actions/workflows/ci.yml)
![Star Citizen Compatibility](https://img.shields.io/badge/Star%20Citizen-Alpha%205.0%20Compatible-00f0ff.svg?style=flat&logo=target)
[![License: AGPL v3](https://img.shields.io/badge/License-AGPL_v3-blue.svg)](LICENSE)
[![Fuel the Server](https://img.shields.io/badge/Ko--fi-Fuel%20the%20Server-ff5e5b.svg?logo=kofi)](https://ko-fi.com/thenom)

A high-performance visual keybinding management suite, conflict diagnostics engine, and device re-indexer engineered specifically for Star Citizen's CryEngine-derived XML input architecture.

🚀 **Live Web Application**: **[https://scbind.com](https://scbind.com)**

![Star Citizen Keybinding Architect Dashboard](docs/images/main_dashboard.png)

> [!WARNING]
> **XML Profile Backup Notice:** Always retain offline backup copies of your original and working Star Citizen keybinding XML files (`LIVE/USER/Client/0/Controls/Mappings/`) before editing, re-indexing, or importing profiles. This suite is provided as-is under the AGPL-3.0 license without warranty; maintainers assume no responsibility or liability for any lost, altered, or overwritten mapping files. If you encounter an issue or want to suggest an improvement, please [open a GitHub Issue](https://github.com/thenom/sc-controller-mapper/issues).

---

## Why Pilots Need This Suite

Configuring complex HOTAS, HOSAS, pedals, and button boxes in Star Citizen's native interface has long suffered from critical engine limitations:

- **Bypasses the In-Game 4-Device Limitation**: Star Citizen's console command `pp_resortdevices` breaks whenever more than 4 input devices are connected. When Windows re-orders your USB controller IDs on reboot, your bindings break. Keybinding Architect allows you to drag-and-drop controller cards to re-order devices and rewrites `jsX_` prefixes across the entire XML AST in seconds.
- **Intelligent 4-Tier Conflict Diagnostics**: Differentiates harmless overlaps in mutually exclusive flight/ground modes from lethal collisions. Analyzes temporal mechanics (`multiTap`, `press`, `hold`, Master Modes SCM/NAV) and warns you before accidental inputs trigger fatal actions like Self-Destruct, Eject, or Jettison Cargo.
- **Live Hardware Listening & Browser-to-XML Pairing**: Powered by the HTML5 Gamepad API. Auto-matches distinct peripherals by USB VID/PID or product name and provides one-click **Identify / Press Button** pairing for identical dual sticks—bridging browser HID slot order to Star Citizen's XML `jsX_` IDs across Listen Mode, Binding Capture, and the Live HUD.
- **Lossless CryEngine XML Round-Tripping**: Never discards device `<options>` blocks (axis inversions, sensitivity curves, product GUIDs) and preserves concurrent secondary `<addbind>` inputs alongside primary `<rebind>` overrides.
- **Interactive Visual Joystick Binding Charts**: Open a physically accurate real-hardware diagram directly from any device card in the **Hardware Device Rack** (including multi-view close-up collages for dense throttles, MIT-attributed from EDRefCard) with dynamic SVG leader lines pointing from physical buttons, triggers, hats, switches, and axes to color-coded Star Citizen actions (`[M]`, `[H]`, `[DT]`, `[ADD]` markers, category filters, click-to-edit, and Print/PDF export). Supported diagrams include **VKB Gladiator NXT EVO (Right, Left, Omni-Throttle Left & Right OTA)**, **VIRPIL Constellation ALPHA (Right & Left)**, **Thrustmaster HOTAS Warthog (Stick & Dual Throttle)**, **Thrustmaster T.16000M FCS & TWCS Throttle**, **Logitech / Saitek X56 Rhino (Stick & Dual Throttle)**, and **Saitek / Logitech G Pro Flight Rudder Pedals**, with an extensible layout registry ready for additional controllers.
- **Mix-and-Match Rig Combiner & Single-Device Role Modules**: Combine individual controller role modules across different brands (e.g., Dual VIRPIL Constellation ALPHA HOSAS, VIRPIL ALPHA + Warthog Throttle + Pedals, VKB EVO + T.16000M HOSAS, VKB EVO + TWCS HOTAS, T.16000M + TWCS, or Logitech X56 Rhino HOTAS) into one lossless Star Citizen `actionmaps.xml`—or **import your existing XML** and have its controllers automatically reflected in the Rig Combiner as `Custom (Imported)` slots (plus a 1-click **Sync Active Workspace** button) so you can inspect whole-cockpit Flight Readiness, swap out a single controller for a starter module, or add newly acquired hardware (like rudder pedals) while preserving all your keyboard, mouse, and gamepad bindings and exact DirectInput device GUIDs. Automatically recognizes identical underlying hardware families (such as VKB EVO Right/Left/Omni Left & Right OTA and VIRPIL Constellation ALPHA Right ↔ Left with toggleable ergonomics presets), flags cross-module `<addbind>` and Dual Analog Axis overlaps as Warnings, provides a lightweight **Advisory HOTAS/HOSAS Ergonomics Flag** (context- and Operator-Mode-aware via `ExclusionMatrix`) across the Active Workspace bar, Rig Combiner, Extract Module modal, and Visual Binding Map, and lets you extract your own single-device modules (validated against an ≥80% Completeness Gate) or save private Local Drafts and `.scmodule.json` files right in your browser.
- **WebMCP Browser AI Agent Ready (`document.modelContext`)**: Exposes 9 structured client-side tools (`get_profile_summary`, `audit_conflicts`, `search_bindings_and_catalog`, `find_unused_joystick_inputs`, `set_action_binding`, `auto_fix_obsolete_conflicts`, `remap_joystick_instances`, `configure_joystick_options`, and `workspace_control`) so W3C WebMCP-compatible browser AI assistants (e.g., Chrome with `chrome://flags/#enable-webmcp-testing` and a WebMCP agent host) can audit, search, edit, and download flight profiles deterministically in memory.

---

## Feature Showcase

### 1. Active Workspace, Visual Hardware Device Rack & Re-Indexing
Manage your live profile across all 4 tabs from the pinned **Active Workspace** bar (inline rename with filename validation, auto-save, live device/action/conflict telemetry, and an advisory **HOTAS/HOSAS Ergonomics Flag**). Re-order your physical flight sticks with drag-and-drop, open **Visual Binding Maps** or **Extract Role Modules** right from any device card, inspect Star Citizen **Load Control Profile** rows (`<CustomisationUIHeader><devices>`), discover orphan `jsX_` bindings, and pair live browser gamepads directly to XML device IDs.

![Active Workspace and Hardware Device Rack](docs/images/main_dashboard.png)

### 2. Mix-and-Match Rig Combiner & Verified Role Modules
Combine single-device controller role modules across different manufacturers into one lossless Star Citizen XML—or import your own XML to reflect its controllers as `Custom (Imported)` slots so you can check Flight Readiness, swap out a single stick/throttle, or add new hardware (like rudder pedals) while preserving keyboard/mouse bindings. Includes 17 verified starter modules, 11 Quick-Start cross-brand recipes, hardware-family variant selection (e.g. VKB EVO Right / Left / Omni Left & Right OTA, VIRPIL Constellation ALPHA Right & Left), toggleable ergonomics presets, `<addbind>` overlap controls, and a whole-cockpit Flight Readiness checklist.

![Mix-and-Match Rig Combiner](docs/images/rig_combiner.png)

### 3. Interactive Visual Joystick Binding Charts
Inspect and edit physical controller mappings on transparent real-hardware cutouts (13 templates, MIT-attributed from EDRefCard) with measured SVG leader lines, color-coded Star Citizen categories, modifier/activation markers, live Ergonomics feedback, and Print/PDF export.

![Interactive Visual Joystick Binding Chart](docs/images/visual_binding_map.png)

### 4. Intelligent Conflict Diagnostics Engine
Filter and audit bindings across four severity tiers—with XML device product names displayed directly beside every `jsX_` input tag so you immediately know which peripheral owns each conflict:
- **Fatal Collisions (Red)**: Direct execution collisions or lethal hold-vs-press overlaps (e.g. `v_eject` vs. `v_lights_toggle`).
- **Input Warnings (Amber)**: Latency buffer penalties (~250ms tap buffer delay caused by pairing double-tap with single-tap).
- **Subsumed Redundancies (Purple)**: Actions where one command functionally encompasses the other (e.g. `v_flightready` + `v_power_set_on`).
- **Obsolete / Deprecated**: Bindings for systems removed or superseded in modern Star Citizen builds.

![Conflict Diagnostics Engine](docs/images/conflict_diagnostics.png)

### 5. Hardware Device Inspector & Live Controller HUD
DirectInput telemetry interface featuring a 32-button matrix and analog axis deflection meters for physical throttle, stick, rudder, and slider inputs. Includes an **Offline Profile Simulation Mode** for testing profiles when away from your gaming rig.

![Hardware Device Inspector](docs/images/device_inspector.png)

### 6. Interactive Binding Editor Modal
Fine-grained control over individual commands. Assign primary `<rebind>` overrides or additive concurrent `<addbind>` inputs, configure activation modes (`press`, `hold`, `double_tap`, `smart_toggle`), adjust `multiTap` counts, or use the hardware capture listener.

![Interactive Binding Editor](docs/images/binding_editor_modal.png)

---

## Supported Flight Hardware

Keybinding Architect supports all standard DirectInput devices, with tailored presets and telemetry templates for:

- **VKB-Sim**: Gladiator NXT EVO, Gunfighter, STECS Throttle, Omni-Throttle (OTA 6-DOF)
- **VIRPIL Controls**: VPC MongoosT-50 Series, Constellation Alpha / Alpha Prime, WarBRD
- **Thrustmaster**: T.16000M FCS, TWCS Throttle, HOTAS Warthog, TFRP & TPR Rudder Pedals
- **WinWing, Honeycomb, Logitech/Saitek** (X52/X56), and custom USB button boxes

---

## Getting Started

### 1. Live Web Application (Recommended for Pilots)
Launch directly at **[https://scbind.com](https://scbind.com)** in any modern desktop browser.
- **100% Local Browser Processing**: Your XML files never leave your computer.
- **Import or Compose Your Active Workspace**: Click **Import XML** to load your exported Star Citizen profile from `LIVE/USER/Client/0/Controls/Mappings/` (always keep a backup copy of your original XML files first), or open the **Rig Combiner** tab to mix and match single-device controller role modules into your live Active Workspace. Rename, clear, or auto-save your workspace across all 4 tabs right from the **Active Workspace** bar.
- **Re-Index, Audit & Export**: Drag and drop controller cards in the **Device Rack** to fix `jsX_` ordering, check **Conflict Diagnostics**, and click **Export XML** to save your updated profile.

### 2. Self-Hosting with Docker / Podman
If you prefer to run a local copy offline on your own machine or home server:
```bash
docker-compose up -d --build
# Or with Podman:
podman-compose up -d --build
```
Open [http://localhost:8080](http://localhost:8080) in your browser.

### 3. Local Development & Contributing
For contributors building from source or extracting new Star Citizen patches with `sc-daemon`, see [CONTRIBUTING.md](CONTRIBUTING.md) for full setup, verification, and Pull Request instructions.

---

## Fuel the Server & Community Referral Randomizer

Keybinding Architect is an open-source tool built for the Star Citizen community. If this application saved your bindings or simplified your sim-rig setup, consider contributing a coffee or quantum fuel canister to help support continued maintenance and development:

[![Fuel the Server on Ko-fi](https://img.shields.io/badge/Ko--fi-Fuel%20the%20Server-ff5e5b.svg?style=for-the-badge&logo=kofi)](https://ko-fi.com/thenom)

### 🎁 Star Citizen Recruit Referral Code Randomizer
The web suite includes a built-in Star Citizen referral code hub:
- **For New Recruits**: Enlisting with a referral code grants your new RSI account **5,000 free UEC** ($5 USD in-game currency) + active promotional bonus rewards (such as free fly ships or armor sets) during major events.
- **For Supporters & Contributors**: The creator's code (`STAR-7TZ5-ZNDC`) is always permanently in rotation, but anyone who **fuels server hosting on Ko-fi** or **contributes to the project on GitHub** (code, bug fixes, controller presets, or patch updates) can have their referral code added to the community randomizer pool (`apps/web/src/data/referralCodes.ts`)!

---

## Documentation & Resources

- **[docs/ARCHITECTURE_BLUEPRINT.md](docs/ARCHITECTURE_BLUEPRINT.md)**: Full 40KB technical specification, CryEngine cipher routines, and conflict decision formulas.
- **Interactive Setup Guides & Domain Diagram**: Available directly in-app via **Guides & FAQ** and as a standalone page at **[https://scbind.com/guides.html](https://scbind.com/guides.html)** (`apps/web/public/guides.html`).
- **[CONTRIBUTING.md](CONTRIBUTING.md)**: Contributor onboarding, game patch extraction workflow (`sc-daemon`), PR guidelines, and code standards.
- **[infra/tofu/](infra/tofu/)**: Maintainer OpenTofu configuration for production deployment to Cloudflare Pages on `scbind.com`.
- **[daemon/README.md](daemon/README.md)**: Native Go extraction daemon CLI documentation, Zip64 streaming, and HTTP service reference.
- **[TODO.md](TODO.md)**: Backlog of upcoming features and optional integrations.
- **[AGENTS.md](AGENTS.md)**: Agent pairing guidelines, non-negotiable invariants, and AI PR disclosure policy.

---

## License

This project is licensed under the terms of the [GNU Affero General Public License v3.0 (AGPL-3.0)](LICENSE).
