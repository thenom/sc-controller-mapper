# Star Citizen Keybinding Management Suite — System Status & Overview

**Status**: Production Release (Live at [https://scbind.com](https://scbind.com))
**Target Star Citizen Release**: Dynamically tracked via `GAME_METADATA` in `packages/parser/src/catalog/defaultCatalog.ts` and displayed in the web application header.

> [!WARNING]
> **XML Profile Backup Notice:** Always retain offline backup copies of your original and working Star Citizen keybinding XML files (`LIVE/USER/Client/0/Controls/Mappings/`) before importing, editing, re-indexing, or exporting profiles.

---

## 1. Executive Summary

This project provides a lossless, high-performance Keybinding Management Suite for Star Citizen's CryEngine XML input system. It bypasses the in-game 4-device `pp_resortdevices` ceiling, non-destructively parses primary `<rebind>` and additive `<addbind>` inputs, evaluates binding conflicts via a temporal state machine and exclusionary context matrix, and extracts base game profiles directly from the 90GB+ `Data.p4k` archive via a native Go daemon (`sc-daemon`).

---

## 2. Component Implementation Status

| Component | Target Location | Status | Key Features & Notes |
| :--- | :--- | :---: | :--- |
| **Shared Types** | `packages/shared-types` | **Complete** | AST interfaces, `BindingInput` (`rebind` vs `addbind`), `ConflictSeverity` (0, 1, 2), hardware device options. |
| **XML Parser & Serializer** | `packages/parser` | **Complete** | Non-destructive DOM parsing via `@xmldom/xmldom`. Supports both user `<ActionMaps>` and base game `<profile>`. Preserves `<options>`, inversions, GUIDs, and chorded modifiers. Lossless export with `jsX_` remapping. |
| **Conflict Detection Engine** | `packages/resolver` | **Complete** | Exclusionary context matrix across all 50 SC action maps. SCM vs NAV Master Mode isolation. Temporal rules: Rule A (double-tap latency), Rule B (multiTap collision), Rule C (hold vs tap with destructive action safety). |
| **Hardware Listener & Gamepad Pairing** | `apps/web/src/hooks/useGamepadListener.ts`, `useBrowserGamepads.ts`, `utils/devicePairing.ts` | **Complete** | HTML5 Gamepad API polling with 0.65 deadzone, leading-edge button/hat detection, unambiguous VID/PID + name auto-matching, and one-click "Identify / Press Button" browser-to-XML pairing. |
| **Device Rack Remapper** | `apps/web/src/components/DeviceRack.tsx` | **Complete** | Drag-and-drop joystick instance re-ordering, per-device **Visual Binding Map** launcher with auto-detected hardware badges, orphan `jsX_` binding discovery, `<CustomisationUIHeader>` Load Screen Row display, browser gamepad pairing controls, and expanded `i_DumpDeviceInformation` / `pp_resortdevices` guidance. |
| **Visual Joystick Binding Charts** | `apps/web/src/components/JoystickVisualMapModal.tsx`, `data/joystickLayouts.ts`, `utils/visualChartBindings.ts` | **Complete** | Interactive transparent real-hardware cutouts (including 2-section collages for dense throttles, MIT-attributed from EDRefCard) with measured SVG leader lines, color-coded Star Citizen action categories, `[M]`/`[H]`/`[DT]`/`[ADD]` markers, conflict indicators, click-to-edit actions, and Print/PDF support. 13 templates: VKB Gladiator NXT EVO (R, L, Omni Left & Right OTA), VIRPIL Constellation ALPHA (Right & Left), Thrustmaster HOTAS Warthog (Stick & Throttle), Thrustmaster T.16000M FCS & TWCS Throttle, Logitech/Saitek X56 Rhino (Stick & Dual Throttle), and Saitek Pro Flight Rudder Pedals. |
| **Mix-and-Match Rig Combiner & Active Workspace** | `packages/parser/src/ProfileCombiner.ts`, `packages/resolver/src/ModuleValidator.ts`, `apps/web/src/components/WorkspaceBar.tsx`, `RigCombiner.tsx`, `ExtractModuleModal.tsx`, `ErgonomicsFlag.tsx`, `data/starterModules.ts`, `utils/moduleCatalogProvider.ts`, `utils/ergonomicsEvaluator.ts` | **Complete** | Persistent **Active Workspace** management bar across all 4 tabs (inline rename, auto-save in `localStorage`, 2-step Clear Workspace, Load Demo, live device/action/conflict telemetry) replacing static Starter Presets; automatic **Imported XML → Rig Combiner Sync** + 1-click `Sync Active Workspace` exposing imported sticks as `Custom (Imported)` slots so users can audit Flight Readiness, swap single devices, or add newly acquired peripherals while preserving non-joystick (`kb1_`/`mo1_`/`gp1_`) bindings and exact DirectInput product strings; single-device normalized role modules (`js1_`) with electrical `hardwareFamily` equivalence (VKB EVO Right/Left/Omni OTA & VIRPIL Constellation ALPHA Right/Left + toggleable axis adaptations), 17 verified starter modules & 11 Quick-Start recipes (VKB EVO, VIRPIL Constellation ALPHA, Warthog, T.16000M FCS, TWCS, Logitech X56, Saitek Pedals), Extract-from-XML modal on every `DeviceRack` card, strict Completeness Gate (≥80% role coverage + core essentials, 100% live catalog & DirectInput validity, 0 Fatal conflicts; WIPs saved privately as Local Drafts), lightweight advisory **HOTAS/HOSAS Ergonomics Flag** (`ErgonomicsFlag`) with hover/click suggestions across `WorkspaceBar` (all 4 tabs), Rig Combiner, Extract Module, and Visual Binding Map, `<addbind>` overlap merging + `ConflictResolver` multi-device/dual-axis Warnings, Flight Readiness checklist, local browser library & `.scmodule.json` import/export, and pluggable `ModuleCatalogProvider`. |
| **Hardware Inspector & Live HUD** | `apps/web/src/components/HardwareInspector.tsx` | **Complete** | Live 32-button matrix, 8-way POV hat compass, and analog axis deflection meters anchored to XML devices with clear Browser Slot vs. XML Target (`jsX`) pairing, Export Target swap indicators, and offline profile simulation mode. |
| **Hardware Studio & Generator** | `apps/web/src/components/HardwareGeneratorModal.tsx` | **Complete** | Generates `<options>` blocks, community hardware JSON profiles, starter XML templates, and PR contribution templates for unmapped devices. |
| **Binding Table & Rebind Engine** | `apps/web/src/components/BindingTable.tsx` | **Complete** | Filterable, paginated 50-map matrix with paired hardware listening, XML device name badges/tooltips on `jsX_` chips, swap preview indicators, and inline rebind editor. |
| **Conflict Viewer Diagnostics** | `apps/web/src/components/ConflictViewer.tsx` | **Complete** | Multi-severity conflict explorer with device-scoping, XML device product name badges beside `jsX_` tags, swap preview support, formatted tokens, and resolution suggestions. |
| **WebMCP Browser AI Bridge** | `apps/web/src/hooks/useWebMCP.ts` | **Complete** | Exposes 9 typed client-side tools onto native `document.modelContext` / `navigator.modelContext` (non-clobbering, W3C `annotations.readOnlyHint`, `AbortSignal` lifecycle, `downloadXml`) with polyfill fallback and diagnostic runner in Contributor Tools. |
| **Setup Guides & Domain Diagram** | `apps/web/src/components/GuideOverlayModal.tsx`, `DomainArchitectureDiagram.tsx`, `apps/web/public/guides.html` | **Complete** | Visual 4-layer Domain Architecture Diagram (USB Hardware → DirectInput vs. Browser Gamepad API → Star Citizen Live State → Exported XML / `scbind`), tabbed in-app Guides & FAQ overlay, and standalone crawlable `/guides.html` page. |
| **Contributor Hub** | `apps/web/src/App.tsx` | **Complete** | Dedicated maintainer hub separating `sc-daemon` patch extraction, WebMCP bridge diagnostics, and PR submission tools from regular player workflows. |
| **Go Extraction Daemon** | `daemon/` | **Complete** | Direct Zip64 central directory streamer (`io.ReaderAt`). CryEngine 16-byte XOR cipher decryptor. Zero-dependency `CryXmlB` binary XML decoder. Method 100 (zstd) decompression. Local `.scj` cache, CLI flags (`--version`, `--game-path`), sanitized paths, and HTTP server (`:8765`). |
| **Cockpit Design System** | `apps/web/src/index.css` | **Complete** | Tailwind CSS v3 + custom CSS design system with constrained icon sizing, layout utilities, sci-fi glassmorphism cards, and interactive modal dialogs. |

---

## 3. Real-World CryEngine Discoveries & Fixes

When integrating against real Star Citizen game files (`.../StarCitizen/LIVE/Data.p4k`), several low-level undocumented characteristics were discovered and implemented:

1. **`CryXmlB` Binary XML Format**:
   - `Data/Libs/Config/defaultProfile.xml` inside `Data.p4k` is stored in Crytek's compiled binary format (`CryXmlB\0`).
   - Implemented `daemon/pkg/cryxml/decoder.go` to reconstruct standard XML text from binary node, attribute, and string tables without external C++ or Python dependencies.
2. **Zip64 32-Byte Header Sizing**:
   - Standard Go `archive/zip` fails on CIG's custom 32-byte Zip64 extra field records. Implemented `findZip64HeaderOffset` in `daemon/pkg/p4k/extractor.go` to accurately stream raw compressed streams.
3. **Zstandard Compression (Method 100 / `0x64`)**:
   - Modern `Data.p4k` archives compress entries with Zstandard. Added `github.com/klauspost/compress/zstd` decompressor to `sc-daemon`.
4. **CIG Local Header Signature**:
   - Handled both standard `PK\x03\x04` (`0x04034b50`) and CIG-specific `0x14034b50` zip signatures.
5. **Base Game `<profile>` vs User `<ActionMaps>`**:
   - Base game XML uses root `<profile>` with inline device attributes (`keyboard="1" mouse="1" gamepad="1" joystick="1"`), while exported profiles use `<ActionMaps>`. `packages/parser/src/ActionMapsParser.ts` supports both transparently.
6. **Data.p4k Sparse File Layout**:
   - Under Linux/Wine, `Data.p4k` may be allocated as an ext4 sparse file during patching. `defaultProfile.xml` resides at offset ~70.3 GB (allocated), while `global.ini` resides at offset ~133.6 GB. Localization parser was updated with non-fatal fallbacks to ensure unhindered operation if `global.ini` has not finished downloading.

---

## 4. Current Verification Results

- **Full Workspace Build**: `npm run build` exits 0 with all packages (`shared-types`, `parser`, `resolver`, `web`) compiling in < 1s.
- **Go Daemon Build**: `npm run daemon:build` exits 0 (`daemon/bin/sc-daemon`).
- **Resolver Verification Suite**: `node packages/resolver/dist/test-verify.js` exits 0 (all 5 core test cases pass).
- **Live Game Data**: `apps/web/public/game-data.json` and `packages/parser/src/catalog/` populated with all Star Citizen ActionMaps and actions extracted from `Data.p4k`.
- **Browser End-to-End Audit**: Full headless browser interaction test verified:
  - Sci-fi HUD and styling render cleanly with zero console errors.
  - Preset switching (Dual VKB HOSAS, T.16000M HOTAS) dynamically updates Device Rack and Conflict Engine.
  - Live Game Data loader populates all extracted ActionMaps and Actions in < 100ms.
  - Search filtering (`v_pitch`) filters bindings instantly.
  - `BindingEditorModal` captures hardware input and allows activationMode/multiTap customization.

---

## 5. Active Roadmap

- [x] Extract live Star Citizen bindings using `sc-daemon`.
- [x] Support binary `CryXmlB` decoding and Zstandard decompression.
- [x] Update parser for `<profile>` schema and metadata tokens.
- [x] **Modular UI Refactoring**: Decouple `ConflictViewer`, `BindingTable`, and `HardwareInspector` from `App.tsx` into modular components.
- [x] **Sample Preset Quick-Loader**: Add 1-click loading for Dual VKB HOSAS and T.16000M HOTAS sample profiles in the UI.
- [x] **Interactive Binding Editor**: Enable direct editing/adding of `<rebind>` and `<addbind>` inputs with activation modes directly in the Web UI.
- [x] **Conflict Engine False-Positive Elimination**: Expanded `ExclusionMatrix` across all 50 real Star Citizen action maps into 10 mutually exclusive operational domains (`spaceship`, `onfoot`, `eva`, `ground_vehicle`, `turret`, `screen_ui`, `menu`, `spectator`, `camera_mode`, `internal_debug`). Added device-scoped auditing (`Joysticks`, `All`, `Keyboard`).
- [x] **Hardware Device Inspector & Live HUD**: Live interactive button matrix (Buttons 1-32+) and analog axis deflection meters. Solves the physical button identification problem by lighting up pressed buttons and displaying exact Star Citizen input IDs and mapped actions.
- [x] **Daemon Versioning & Privacy Sanitization**: Added `--version` CLI flag, `/api/v1/version` endpoint, and sanitized file paths to prevent exposure of personal home directories.
- [x] **Star Citizen Game Version Compatibility Tracking**: Automatically extracts `build_manifest.id` from the game directory and pairs it with validated `--game-branch` (`-gb`) metadata (`sc-alpha-4.x.x`). Web UI displays a prominent Game Compatibility badge and modal explaining patch compatibility.
- [x] **Hardware Studio & Preset Generator**: Interactive modal to detect physical gamepads or pick templates, configure axis inversions, and generate Star Citizen `<options>` XML blocks, community JSON hardware definitions, starter XML layouts, and GitHub PR contribution templates.
- [x] **Dedicated VKB Gladiator EVO Right + Left Omni-Throttle (OTA) 6DOF Profile**: Added `sample-data/vkb_evo_hosas_omni.xml` and 1-click web UI preset for dual VKB sticks with left Omni-Throttle 6DOF strafe mapping.
- [x] **Automated Metadata Synchronization & Clean Project Generation**: `sc-daemon` exports typed `GAME_METADATA` into `defaultCatalog.ts` directly from `build_manifest.id` and `game-data.json`. Eliminates hardcoded React state fallbacks in `App.tsx` and suppresses redundant duplicate `game-data.json` generation in workspace root during `--update-project` runs.
- [x] **Browser-to-XML Gamepad Pairing, Orphan Discovery & Device Context Clarity**: Added VID/PID and name auto-pairing + one-click "Identify / Press Button" capture across Listen Mode, Binding Editor, and Hardware Inspector; orphan `jsX_` binding discovery and `<CustomisationUIHeader>` Load Screen Row labels in `DeviceRack`; XML device name badges in `ConflictViewer`, `BindingTable`, and `HardwareInspector`; and a global Staged Device Swap preview banner & toggle.
- [x] **Device Visualizer (Visual Joystick Binding Charts — 13 Hardware Templates)**: Interactive modal accessible from every `DeviceRack` card displaying transparent real-hardware photography cutouts (and 2-section overview + zoomed grip collages for Warthog Throttle, TWCS Throttle, and X56 Throttle; MIT-attributed via EDRefCard) with dynamic SVG leader lines mapping physical buttons, hats, toggles, and axes to color-coded Star Citizen actions. Covers VKB Gladiator NXT EVO (Right, Left, Omni-Throttle Left & Right OTA), VIRPIL Constellation ALPHA (Right & Left), Thrustmaster HOTAS Warthog (Stick & Dual Throttle), Thrustmaster T.16000M FCS & TWCS Throttle, Logitech/Saitek X56 Rhino (Stick & Dual Throttle), and Saitek Pro Flight Rudder Pedals, built on an extensible registry (`apps/web/src/data/joystickLayouts.ts`).
- [x] **Mix-and-Match Rig Combiner, Hardware Families & Verified Starter Role Modules**: Added single-device controller module extraction (`ExtractModuleModal` from every `DeviceRack` card), cross-brand profile combining (`RigCombiner` tab + `ProfileCombiner`), electrical `hardwareFamily` compatibility (VKB EVO L ↔ Omni-Throttle OTA and VIRPIL Constellation ALPHA R ↔ L with toggleable ergonomics/inversion presets), 17 verified starter modules & 11 Quick-Start recipes (`starterModules.ts`, covering VKB EVO, VIRPIL Constellation ALPHA, Warthog, T.16000M FCS, TWCS, Logitech X56, and Saitek Pedals), strict Completeness Gate (`ModuleValidator`: ≥80% role coverage + core essentials, 100% valid live catalog actions & DirectInput keys, 0 Fatal conflicts, private Local Drafts for WIPs), `<addbind>` overlap warnings (`dual_axis_overlap` / `multi_device_action`) in `ConflictResolver`, local browser library + `.scmodule.json` import/export, and pluggable `ModuleCatalogProvider`.
- [ ] **Comprehensive UI/UX Redesign & Reshuffle**: Full aesthetic and structural overhaul to polish layout hierarchy, text justification/alignment, typography scale, responsive breakpoints, card spacing, and icon-to-text balance across all viewports for a cohesive, professional experience.
