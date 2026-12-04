import React from 'react';
import {
  Cpu,
  Gamepad2,
  Monitor,
  Layers,
  Terminal,
  FileCode2,
  ArrowDown,
  AlertTriangle,
  Crosshair,
  ShieldAlert,
  Sliders,
  Link2
} from 'lucide-react';

/**
 * Visual 4-Layer Domain Architecture Diagram showing how physical USB hardware,
 * Windows DirectInput, Browser Gamepad API, Star Citizen's live profile,
 * exported snapshots, and scbind's management tools relate to one another.
 */
export const DomainArchitectureDiagram: React.FC = () => {
  return (
    <div
      data-testid="domain-architecture-diagram"
      className="space-y-2.5 text-xs select-text"
      role="region"
      aria-label="Star Citizen Controller & Keybinding Domain Architecture Diagram"
    >
      {/* LAYER 1: Physical Desk Hardware */}
      <div className="p-3.5 rounded-lg bg-[#090d15] border border-[#334155]">
        <div className="flex items-center justify-between flex-wrap gap-2 mb-1.5">
          <span className="text-[10px] font-mono font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-[#1e293b] text-[#e2e8f0] border border-[#475569]">
            Layer 1 • Physical Desk Hardware (USB / HID)
          </span>
          <span className="text-[10px] font-mono text-[#94a3b8]">Hardware Identity: USB Vendor ID (VID) &amp; Product ID (PID)</span>
        </div>
        <div className="flex items-center gap-2.5 text-[#cbd5e1]">
          <Gamepad2 className="w-5 h-5 text-[#00f0ff] shrink-0" />
          <p className="text-[11px] leading-relaxed">
            <strong className="text-white">Your Connected Peripherals:</strong> Right Stick, Left Stick / Omni-Throttle, Throttle Quadrant, Rudder Pedals, Button Boxes. Each physical controller exposes a hardware VID/PID and raw 0-based button/axis signals over USB.
          </p>
        </div>
      </div>

      {/* Connector 1 -> 2 */}
      <div className="flex items-center justify-center gap-12 text-[#64748b]" aria-hidden="true">
        <div className="flex items-center gap-1 text-[10px] font-mono text-[#00e5ff]">
          <ArrowDown className="w-3.5 h-3.5" />
          <span>Windows Driver Stack</span>
        </div>
        <div className="flex items-center gap-1 text-[10px] font-mono text-[#00ff88]">
          <ArrowDown className="w-3.5 h-3.5" />
          <span>Web Browser HID</span>
        </div>
      </div>

      {/* LAYER 2: Split Enumeration Layer */}
      <div className="p-3.5 rounded-lg bg-[#090d15] border border-[#2d415f]">
        <div className="flex items-center justify-between flex-wrap gap-2 mb-2.5">
          <span className="text-[10px] font-mono font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-[rgba(255,183,0,0.15)] text-[#ffb700] border border-[#ffb700]/40">
            Layer 2 • Enumeration Layer (Why Stick Numbers Diverge)
          </span>
          <span className="text-[10px] font-mono text-[#ffb700]">Two independent numbering orders!</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {/* Path A: Windows DirectInput */}
          <div className="p-3 rounded bg-[#060910] border border-[#00f0ff]/40 space-y-1.5">
            <div className="flex items-center gap-1.5 text-[#00f0ff] font-bold font-mono text-[11px]">
              <Cpu className="w-3.5 h-3.5 shrink-0" />
              <span>Path A: Windows DirectInput (Used by Star Citizen)</span>
            </div>
            <ul className="list-disc pl-4 space-y-1 text-[11px] text-[#cbd5e1] leading-snug">
              <li>
                Assigns sequential slots that <strong className="text-[#ffb700]">can shuffle across reboots</strong>, sleep/wake, or USB hub resets.
              </li>
              <li>
                Console <code className="text-[#00f0ff]">i_DumpDeviceInformation</code> reports <strong className="text-white">0-based</strong> indices (<code className="text-white">0, 1, 2…</code>).
              </li>
              <li>
                Star Citizen adds +1 for <strong className="text-white">1-based</strong> slots: <code className="text-[#00f0ff]">1:</code> / <code className="text-[#00f0ff]">js1</code>, <code className="text-[#00f0ff]">2:</code> / <code className="text-[#00f0ff]">js2</code>, <code className="text-[#00f0ff]">3:</code> / <code className="text-[#00f0ff]">js3</code>.
              </li>
            </ul>
          </div>

          {/* Path B: Browser HTML5 Gamepad API */}
          <div className="p-3 rounded bg-[#060910] border border-[#00ff88]/40 space-y-1.5">
            <div className="flex items-center gap-1.5 text-[#00ff88] font-bold font-mono text-[11px]">
              <Monitor className="w-3.5 h-3.5 shrink-0" />
              <span>Path B: Browser Gamepad API (Live Testing Only)</span>
            </div>
            <ul className="list-disc pl-4 space-y-1 text-[11px] text-[#cbd5e1] leading-snug">
              <li>
                Chromium/Edge/Firefox enumerate sticks in <strong className="text-white">0-based</strong> wake-up order: <code className="text-[#00ff88]">Browser Slot #0, #1, #2…</code>.
              </li>
              <li>
                Frequently does <strong className="text-[#ffb700]">not</strong> match DirectInput <code className="text-[#00f0ff]">js1/js2</code> order.
              </li>
              <li>
                Paired inside <code className="text-white">scbind</code> via <strong className="text-white">Identify / Press Button</strong> strictly for live button testing — <strong className="text-[#00ff88]">never rewrites your XML</strong>.
              </li>
            </ul>
          </div>
        </div>
      </div>

      {/* Connector 2 -> 3 */}
      <div className="flex items-center justify-center gap-12 text-[#64748b]" aria-hidden="true">
        <div className="flex items-center gap-1 text-[10px] font-mono text-[#00e5ff]">
          <ArrowDown className="w-3.5 h-3.5" />
          <span>DirectInput 1:, 2:, 3: → Star Citizen</span>
        </div>
        <div className="flex items-center gap-1 text-[10px] font-mono text-[#00ff88]">
          <Link2 className="w-3.5 h-3.5" />
          <span>Browser Slot # → scbind Live HUD</span>
        </div>
      </div>

      {/* LAYER 3: Star Citizen Game Engine & Live State */}
      <div className="p-3.5 rounded-lg bg-[#090d15] border border-[#ffb700]/45">
        <div className="flex items-center justify-between flex-wrap gap-2 mb-2.5">
          <span className="text-[10px] font-mono font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-[rgba(255,183,0,0.15)] text-[#ffb700] border border-[#ffb700]/40">
            Layer 3 • Star Citizen Game Engine (Live In-Game State)
          </span>
          <span className="text-[10px] font-mono text-[#94a3b8]">Active File: Profiles\default\actionmaps.xml</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
          <div className="p-2.5 rounded bg-[#060910] border border-[#2d415f] space-y-1">
            <div className="text-[11px] font-bold text-white flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-[#ffb700] shrink-0" />
              <span>Load Control Profile Screen</span>
            </div>
            <p className="text-[11px] text-[#94a3b8] leading-snug">
              Displays anonymous <code className="text-white">JoyStick</code> rows from <code className="text-[#00f0ff]">&lt;CustomisationUIHeader&gt;</code> on the left and maps them to live DirectInput <code className="text-[#00f0ff]">1:, 2:, 3:</code> on the right.
            </p>
          </div>

          <div className="p-2.5 rounded bg-[#060910] border border-[#2d415f] space-y-1">
            <div className="text-[11px] font-bold text-white flex items-center gap-1.5">
              <Terminal className="w-3.5 h-3.5 text-[#ffaa00] shrink-0" />
              <span>In-Game Console (~)</span>
            </div>
            <p className="text-[11px] text-[#94a3b8] leading-snug">
              <code className="text-[#ffaa00]">pp_resortdevices joystick 1 2</code> swaps two slots (<code className="text-white">js1 ↔ js2</code>) in memory and updates live <code className="text-[#00f0ff]">actionmaps.xml</code>. <strong className="text-[#ffb700]">4-device max.</strong>
            </p>
          </div>

          <div className="p-2.5 rounded bg-[#060910] border border-[#2d415f] space-y-1">
            <div className="text-[11px] font-bold text-white flex items-center gap-1.5">
              <FileCode2 className="w-3.5 h-3.5 text-[#00f0ff] shrink-0" />
              <span>Live Profile File</span>
            </div>
            <p className="text-[11px] text-[#94a3b8] leading-snug">
              <code className="text-[#00f0ff] break-all">USER\Client\0\Profiles\default\actionmaps.xml</code> holds your live bindings. Missing actions fall back to <code className="text-white">defaultProfile.xml</code>.
            </p>
          </div>
        </div>
      </div>

      {/* Connector 3 -> 4 */}
      <div className="flex items-center justify-center text-[#00e5ff]" aria-hidden="true">
        <div className="flex items-center gap-1.5 text-[10px] font-mono">
          <ArrowDown className="w-3.5 h-3.5" />
          <span>In-Game Export / Import (Static Snapshots — NOT rewritten by pp_resortdevices)</span>
        </div>
      </div>

      {/* LAYER 4: Exported XML Snapshots & scbind Management Layer */}
      <div className="p-3.5 rounded-lg bg-[rgba(0,240,255,0.05)] border border-[#00f0ff]/50 space-y-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <span className="text-[10px] font-mono font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-[rgba(0,240,255,0.18)] text-[#00f0ff] border border-[#00f0ff]/45">
            Layer 4 • Exported Snapshots &amp; scbind Management Layer (100% Client-Side)
          </span>
          <span className="text-[10px] font-mono text-[#00f0ff]">Controls\Mappings\layout_*_exported.xml</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          <div className="p-2.5 rounded bg-[#090d15] border border-[#2d415f] space-y-1">
            <div className="text-[11px] font-bold text-[#00f0ff] flex items-center gap-1.5">
              <Gamepad2 className="w-3.5 h-3.5 shrink-0" />
              <span>Device Rack</span>
            </div>
            <p className="text-[10px] text-[#cbd5e1] leading-snug">
              Drag-and-drop to rewrite <code className="text-[#00f0ff]">jsX_</code> across the XML on export (bypasses 4-device limit), spot orphan <code className="text-[#ffb700]">jsX_</code> bindings, and see SC Load Screen Rows.
            </p>
          </div>

          <div className="p-2.5 rounded bg-[#090d15] border border-[#2d415f] space-y-1">
            <div className="text-[11px] font-bold text-[#00ff88] flex items-center gap-1.5">
              <Crosshair className="w-3.5 h-3.5 shrink-0" />
              <span>Device Inspector</span>
            </div>
            <p className="text-[10px] text-[#cbd5e1] leading-snug">
              Pairs <code className="text-[#00ff88]">Browser Slot #</code> to <code className="text-[#00f0ff]">XML jsX</code> so pressing a physical button lights up the exact XML code and bound actions.
            </p>
          </div>

          <div className="p-2.5 rounded bg-[#090d15] border border-[#2d415f] space-y-1">
            <div className="text-[11px] font-bold text-[#ffb700] flex items-center gap-1.5">
              <Sliders className="w-3.5 h-3.5 shrink-0" />
              <span>Hardware Studio</span>
            </div>
            <p className="text-[10px] text-[#cbd5e1] leading-snug">
              Creates or updates a single stick&apos;s XML <code className="text-[#00f0ff]">&lt;options&gt;</code> block (Product name, GUID, axis inversions) — not full binding presets.
            </p>
          </div>

          <div className="p-2.5 rounded bg-[#090d15] border border-[#2d415f] space-y-1">
            <div className="text-[11px] font-bold text-[#c084fc] flex items-center gap-1.5">
              <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
              <span>Matrix &amp; Conflicts</span>
            </div>
            <p className="text-[10px] text-[#cbd5e1] leading-snug">
              Edits <code className="text-[#00f0ff]">&lt;rebind&gt;</code> / <code className="text-[#00f0ff]">&lt;addbind&gt;</code>, preserves explicit unbinds, and audits Master Modes / temporal collisions.
            </p>
          </div>
        </div>

        <div className="px-2.5 py-1.5 rounded bg-[rgba(255,183,0,0.08)] border border-[#ffb700]/30 text-[10px] text-[#cbd5e1] flex items-center gap-2">
          <AlertTriangle className="w-3.5 h-3.5 text-[#ffb700] shrink-0" />
          <span>
            <strong className="text-[#ffb700]">Key Takeaway:</strong> Pairing a <code className="text-[#00ff88]">Browser Slot #</code> only routes live button tests inside this browser. Re-ordering cards in the <strong className="text-white">Device Rack</strong> and clicking <strong className="text-white">Export XML</strong> is what rewrites Star Citizen&apos;s <code className="text-[#00f0ff]">jsX_</code> IDs.
          </span>
        </div>
      </div>
    </div>
  );
};
