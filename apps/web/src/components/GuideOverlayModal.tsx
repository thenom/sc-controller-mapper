import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  Layers,
  Terminal,
  Compass,
  ShieldAlert,
  ExternalLink,
  X,
  AlertTriangle,
  CheckCircle2,
  Gamepad2,
  Crosshair,
  Sliders,
  Sparkles,
  Table
} from 'lucide-react';
import { DomainArchitectureDiagram } from './DomainArchitectureDiagram';

export type GuideSectionId = 'architecture' | 'swapped-sticks' | 'tools' | 'conflicts';

interface GuideOverlayModalProps {
  isOpen: boolean;
  initialSection?: GuideSectionId;
  onClose: () => void;
}

const SECTION_ANCHORS: Record<GuideSectionId, string> = {
  architecture: '/guides.html#domain-map',
  'swapped-sticks': '/guides.html#pp-resortdevices',
  tools: '/guides.html#scbind-tools',
  conflicts: '/guides.html#conflicts-faq'
};

export const GuideOverlayModal: React.FC<GuideOverlayModalProps> = ({
  isOpen,
  initialSection = 'architecture',
  onClose
}) => {
  const [activeSection, setActiveSection] = useState<GuideSectionId>(initialSection);

  useEffect(() => {
    if (isOpen) {
      setActiveSection(initialSection);
    }
  }, [isOpen, initialSection]);

  if (!isOpen) return null;

  const tabs: Array<{ id: GuideSectionId; label: string; icon: React.ReactNode }> = [
    { id: 'architecture', label: 'Domain Map & Stick IDs', icon: <Layers className="w-3.5 h-3.5" /> },
    { id: 'swapped-sticks', label: 'Swapped Sticks & pp_resortdevices', icon: <Terminal className="w-3.5 h-3.5" /> },
    { id: 'tools', label: 'Which scbind Tool?', icon: <Compass className="w-3.5 h-3.5" /> },
    { id: 'conflicts', label: 'Conflicts, Master Modes & XML', icon: <ShieldAlert className="w-3.5 h-3.5" /> }
  ];

  return (
    <div
      data-testid="guide-overlay-modal"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200"
    >
      <div className="glass-panel w-full max-w-4xl max-h-[90vh] flex flex-col shadow-2xl border border-[#00f0ff]/45 rounded-lg overflow-hidden">
        {/* Modal Header */}
        <div className="p-4 sm:p-5 bg-[rgba(10,17,28,0.95)] border-b border-[#2d415f] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded bg-[rgba(0,240,255,0.12)] border border-[#00f0ff]/40 text-[#00f0ff]">
              <BookOpen className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-white tracking-wide">
                Setup Guides, Domain Architecture &amp; FAQ
              </h2>
              <p className="text-[11px] text-[#94a3b8]">
                Understand how Windows DirectInput, Star Citizen XML files, and scbind tools fit together — without losing your current profile edits.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close guides overlay"
            className="p-1.5 text-[#94a3b8] hover:text-white hover:bg-white/10 rounded transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Section Tabs */}
        <div className="px-4 sm:px-5 pt-3 bg-[#090d15] border-b border-[#2d415f] flex items-center gap-1.5 flex-wrap shrink-0">
          {tabs.map(tab => {
            const isActive = activeSection === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                data-testid={`guide-tab-${tab.id}`}
                onClick={() => setActiveSection(tab.id)}
                className={`px-3 py-2 text-xs font-mono rounded-t border-b-2 transition-all inline-flex items-center gap-1.5 ${
                  isActive
                    ? 'bg-[rgba(0,240,255,0.12)] text-white font-bold border-[#00f0ff]'
                    : 'text-[#94a3b8] hover:text-white border-transparent hover:bg-white/5'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Scrollable Content Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5 text-xs text-[#cbd5e1] leading-relaxed">
          {/* TAB 1: Domain Architecture Diagram & Terminology Cheat Sheet */}
          {activeSection === 'architecture' && (
            <div className="space-y-5">
              <div>
                <h3 className="text-sm font-bold text-[#00f0ff] uppercase tracking-wider mb-1">
                  Where Each ID &amp; Management Layer Lives
                </h3>
                <p className="text-xs text-[#94a3b8]">
                  Most multi-stick confusion happens because Windows DirectInput, your Web Browser, and Star Citizen&apos;s XML files each use their own numbering layer. Follow the 4 layers from physical USB hardware down to <code className="text-[#00f0ff]">scbind</code>:
                </p>
              </div>

              <DomainArchitectureDiagram />

              {/* Quick Terminology Translation Table */}
              <div className="p-4 rounded-lg bg-[#090d15] border border-[#2d415f] space-y-2.5">
                <h4 className="text-xs font-bold text-white uppercase tracking-wider">
                  Quick Terminology Translation Table
                </h4>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-[11px]">
                    <thead>
                      <tr className="border-b border-[#2d415f] text-[#94a3b8] font-mono">
                        <th className="py-2 pr-3">Term You See</th>
                        <th className="py-2 pr-3">Domain Layer</th>
                        <th className="py-2">What It Means In-Game</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#1e293b]">
                      <tr>
                        <td className="py-2 pr-3 font-mono text-[#00f0ff] font-bold">XML ID: js1 / js2</td>
                        <td className="py-2 pr-3 text-[#94a3b8]">Star Citizen XML</td>
                        <td className="py-2">1-based stick prefix inside XML (<code className="text-[#00f0ff]">js1_button4</code>). Matches in-game <strong className="text-white">1:</strong>, <strong className="text-white">2:</strong>, <strong className="text-white">3:</strong>.</td>
                      </tr>
                      <tr>
                        <td className="py-2 pr-3 font-mono text-[#ffaa00] font-bold">→ Export: js2</td>
                        <td className="py-2 pr-3 text-[#94a3b8]">scbind Device Rack</td>
                        <td className="py-2">The new Star Citizen <code className="text-[#00f0ff]">jsX_</code> slot this stick&apos;s bindings will be rewritten to when you click <strong>Export XML</strong>.</td>
                      </tr>
                      <tr>
                        <td className="py-2 pr-3 font-mono text-white font-bold">Load Screen Row 1</td>
                        <td className="py-2 pr-3 text-[#94a3b8]">SC Profile Header</td>
                        <td className="py-2">Top-to-bottom anonymous <code className="text-white">JoyStick</code> row on SC&apos;s <em>Load Control Profile</em> screen (<code className="text-[#00f0ff]">&lt;CustomisationUIHeader&gt;</code>).</td>
                      </tr>
                      <tr>
                        <td className="py-2 pr-3 font-mono text-[#00ff88] font-bold">Browser Slot #0</td>
                        <td className="py-2 pr-3 text-[#94a3b8]">Web Gamepad API</td>
                        <td className="py-2">0-based order your web browser detected USB devices. Used <strong>only</strong> for live button highlights inside this browser — never alters XML.</td>
                      </tr>
                      <tr>
                        <td className="py-2 pr-3 font-mono text-[#cbd5e1] font-bold">Device 0, 1, 2</td>
                        <td className="py-2 pr-3 text-[#94a3b8]">SC Console (~)</td>
                        <td className="py-2">0-based DirectInput output of <code className="text-[#00f0ff]">i_DumpDeviceInformation</code>. Add +1 to get your XML <code className="text-[#00f0ff]">jsX</code> slot (Device 0 = <code className="text-[#00f0ff]">js1</code>).</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: Fixing Swapped Sticks & pp_resortdevices */}
          {activeSection === 'swapped-sticks' && (
            <div className="space-y-4">
              <div>
                <h3 className="text-sm font-bold text-[#00f0ff] uppercase tracking-wider mb-1">
                  How <code className="text-white">pp_resortdevices</code> Works (And When You Need scbind Instead)
                </h3>
                <p className="text-xs text-[#94a3b8]">
                  Windows DirectInput can re-order physical USB sticks across reboots, sleep/wake cycles, or USB hub resets — even if you never unplug a cable.
                </p>
              </div>

              <div className="p-4 rounded-lg bg-[#090d15] border border-[#2d415f] space-y-2.5">
                <div className="font-mono text-xs text-[#ffaa00] font-bold">
                  pp_resortdevices &lt;device_type&gt; &lt;slot_A&gt; &lt;slot_B&gt;
                </div>
                <p className="text-[11px] leading-relaxed">
                  Running <code className="text-[#00f0ff]">pp_resortdevices joystick 1 2</code> tells Star Citizen to <strong className="text-white">swap every binding and &lt;options&gt; block assigned to <code className="text-[#00f0ff]">js1</code> with everything assigned to <code className="text-[#00f0ff]">js2</code></strong> in your live in-game profile. Order does not matter (<code className="text-[#00f0ff]">1 2</code> and <code className="text-[#00f0ff]">2 1</code> do the same thing).
                </p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                  <div className="p-3 rounded bg-[#060910] border border-[#1e293b] space-y-1">
                    <div className="text-[11px] font-bold text-white">2-Stick Example (HOSAS / HOTAS)</div>
                    <p className="text-[11px] text-[#94a3b8]">
                      Right Stick was <code className="text-[#00f0ff]">js1</code> and Left Stick was <code className="text-[#00f0ff]">js2</code>. After a reboot, Left Stick pitches your ship. Run <code className="text-[#ffaa00]">pp_resortdevices joystick 1 2</code> once — Star Citizen swaps <code className="text-[#00f0ff]">js1_</code> ↔ <code className="text-[#00f0ff]">js2_</code> in-place.
                    </p>
                  </div>
                  <div className="p-3 rounded bg-[#060910] border border-[#1e293b] space-y-1">
                    <div className="text-[11px] font-bold text-white">3- or 4-Device Example (+ Pedals / Throttle)</div>
                    <p className="text-[11px] text-[#94a3b8]">
                      Each command swaps only <strong className="text-white">two</strong> slots. Chain swaps as needed (e.g. <code className="text-[#ffaa00]">pp_resortdevices joystick 1 3</code>, then <code className="text-[#ffaa00]">pp_resortdevices joystick 2 3</code>). Use <code className="text-[#00f0ff]">i_DumpDeviceInformation</code> first to see live order (0-based: Device 0 = <code className="text-[#00f0ff]">js1</code>).
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="p-3.5 rounded-lg bg-[#090d15] border border-[#00f0ff]/35 space-y-1.5">
                  <div className="text-xs font-bold text-[#00f0ff]">
                    Live File vs. Exported Snapshot
                  </div>
                  <ul className="list-disc pl-4 space-y-1.5 text-[11px] text-[#cbd5e1]">
                    <li>
                      <strong className="text-white">Live In-Game State:</strong> <code className="text-[#00f0ff] break-all">USER\Client\0\Profiles\default\actionmaps.xml</code> — modified in-place by <code className="text-[#ffaa00]">pp_resortdevices</code> and in-game menu edits.
                    </li>
                    <li>
                      <strong className="text-white">Exported Snapshots:</strong> <code className="text-[#00f0ff] break-all">USER\Client\0\Controls\Mappings\layout_*_exported.xml</code> — static backups that are <strong className="text-[#ffb700]">not</strong> updated when you run <code className="text-[#ffaa00]">pp_resortdevices</code>.
                    </li>
                  </ul>
                </div>

                <div className="p-3.5 rounded-lg bg-[rgba(255,183,0,0.08)] border border-[#ffb700]/40 space-y-1.5">
                  <div className="text-xs font-bold text-[#ffb700] flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>Two Critical Star Citizen Limitations</span>
                  </div>
                  <ul className="list-disc pl-4 space-y-1.5 text-[11px] text-[#cbd5e1]">
                    <li>
                      <strong className="text-white">The 4-Device Ceiling:</strong> <code className="text-[#ffaa00]">pp_resortdevices</code> stops working past <code className="text-[#00f0ff]">js4</code>. With 5+ devices (dual sticks + throttle + pedals + button box), drag-and-drop in <strong className="text-white">Device Rack</strong> and export a clean XML instead.
                    </li>
                    <li>
                      <strong className="text-white">Duplicate Slot Merge Trap:</strong> On SC&apos;s <em>Load Control Profile</em> screen, assigning two <code className="text-white">JoyStick</code> rows to the same target (e.g. <code className="text-[#ffaa00]">1:</code> and <code className="text-[#ffaa00]">1:</code>) merges both onto <code className="text-[#00f0ff]">js1</code> while leaving prior <code className="text-[#00f0ff]">js2</code> bindings untouched.
                    </li>
                  </ul>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: Which scbind Tool Do I Use? */}
          {activeSection === 'tools' && (
            <div className="space-y-4">
              <div>
                <h3 className="text-sm font-bold text-[#00f0ff] uppercase tracking-wider mb-1">
                  Choosing the Right Tool Inside scbind
                </h3>
                <p className="text-xs text-[#94a3b8]">
                  Each section in the workspace owns one clear job — here is how they relate to your Star Citizen files:
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="p-3.5 rounded-lg bg-[#090d15] border border-[#2d415f] space-y-1.5">
                  <div className="text-xs font-bold text-[#00f0ff] flex items-center gap-1.5">
                    <Gamepad2 className="w-4 h-4" />
                    <span>Hardware Device Rack</span>
                  </div>
                  <p className="text-[11px] text-[#cbd5e1]">
                    <strong>Use when:</strong> Your sticks swapped slots (<code className="text-[#00f0ff]">js1 ↔ js2</code>), you have 5+ peripherals, you want to see which XML device maps to SC&apos;s Load Screen Rows, or you need to spot orphan <code className="text-[#ffb700]">jsX_</code> bindings missing an <code className="text-white">&lt;options&gt;</code> block.
                  </p>
                </div>

                <div className="p-3.5 rounded-lg bg-[#090d15] border border-[#2d415f] space-y-1.5">
                  <div className="text-xs font-bold text-[#00ff88] flex items-center gap-1.5">
                    <Crosshair className="w-4 h-4" />
                    <span>Device Inspector &amp; Live HUD</span>
                  </div>
                  <p className="text-[11px] text-[#cbd5e1]">
                    <strong>Use when:</strong> You want to pull a physical trigger, tilt a POV hat, or click a grid button to see its exact Star Citizen code (<code className="text-[#00f0ff]">js1_hat1_up</code>) and every ship command currently bound to it.
                  </p>
                </div>

                <div className="p-3.5 rounded-lg bg-[#090d15] border border-[#2d415f] space-y-1.5">
                  <div className="text-xs font-bold text-[#ffb700] flex items-center gap-1.5">
                    <Sliders className="w-4 h-4" />
                    <span>Hardware Studio (Add / Configure Device)</span>
                  </div>
                  <p className="text-[11px] text-[#cbd5e1]">
                    <strong>Use when:</strong> A stick is missing an XML <code className="text-[#00f0ff]">&lt;options&gt;</code> block, you want to configure axis inversions (<code className="text-[#00f0ff]">invert=&quot;1&quot;</code>) / GUID metadata for a single device, or you want to generate a community hardware definition.
                  </p>
                </div>

                <div className="p-3.5 rounded-lg bg-[#090d15] border border-[#2d415f] space-y-1.5">
                  <div className="text-xs font-bold text-white flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-[#ffb700]" />
                    <span>Active Workspace &amp; Rig Combiner</span>
                  </div>
                  <p className="text-[11px] text-[#cbd5e1]">
                    <strong>Use when:</strong> Managing your active work-in-progress profile (rename, clear, or auto-save locally across all 4 tabs) or mixing and matching verified single-device controller role modules in the <strong>Rig Combiner</strong> tab.
                  </p>
                </div>

                <div className="p-3.5 rounded-lg bg-[#090d15] border border-[#2d415f] space-y-1.5">
                  <div className="text-xs font-bold text-[#00e5ff] flex items-center gap-1.5">
                    <Table className="w-4 h-4" />
                    <span>Keybinding Matrix &amp; Editor</span>
                  </div>
                  <p className="text-[11px] text-[#cbd5e1]">
                    <strong>Use when:</strong> Searching all 50 Star Citizen action maps, filtering bound vs. unbound catalog commands, adding chorded modifiers (<code className="text-[#00f0ff]">lalt+js1_button5</code>), or editing <code className="text-white">rebind</code>/<code className="text-white">addbind</code> activation modes.
                  </p>
                </div>

                <div className="p-3.5 rounded-lg bg-[#090d15] border border-[#2d415f] space-y-1.5">
                  <div className="text-xs font-bold text-[#c084fc] flex items-center gap-1.5">
                    <ShieldAlert className="w-4 h-4" />
                    <span>Conflict Diagnostics Engine</span>
                  </div>
                  <p className="text-[11px] text-[#cbd5e1]">
                    <strong>Use when:</strong> Auditing your XML for dangerous overlaps (like Eject sharing a button with Lights), ~250ms double-tap latency warnings, or obsolete pre-3.23 legacy commands you can remove in one click.
                  </p>
                </div>
              </div>

              <div className="p-3.5 rounded-lg bg-[rgba(0,255,136,0.06)] border border-[#00ff88]/35 space-y-1.5">
                <div className="text-xs font-bold text-[#00ff88] flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>Quick Import &amp; In-Game Loading Workflow</span>
                </div>
                <ol className="list-decimal pl-5 space-y-1 text-[11px] text-[#cbd5e1]">
                  <li>Back up your original XMLs from <code className="text-[#00f0ff]">StarCitizen\LIVE\USER\Client\0\Controls\Mappings\</code>.</li>
                  <li>Click <strong>Import XML</strong> in the top toolbar to inspect, swap sticks, or fix conflicts locally in your browser.</li>
                  <li>Click <strong>Export XML</strong> and place the downloaded <code className="text-[#00f0ff]">layout_*_exported.xml</code> back into <code className="text-[#00f0ff]">Controls\Mappings\</code>.</li>
                  <li>In Star Citizen, open the console (<code className="text-[#00f0ff]">~</code>) and run <code className="text-[#00f0ff]">pp_rebindkeys layout_yourprofile_exported</code>, or select it under <em>Options → Keybindings → Advanced Controls Customization → Control Profiles</em>.</li>
                </ol>
              </div>
            </div>
          )}

          {/* TAB 4: Conflicts, Master Modes & XML FAQ */}
          {activeSection === 'conflicts' && (
            <div className="space-y-4">
              <div>
                <h3 className="text-sm font-bold text-[#00f0ff] uppercase tracking-wider mb-1">
                  Master Modes, Conflict Severity Tiers &amp; Lossless XML Rules
                </h3>
                <p className="text-xs text-[#94a3b8]">
                  Sharing buttons across actions is normal in a 6-DOF sim — provided those actions live in mutually exclusive modes or safe activation patterns.
                </p>
              </div>

              <div className="p-4 rounded-lg bg-[#090d15] border border-[#2d415f] space-y-2">
                <h4 className="text-xs font-bold text-white uppercase tracking-wider">4-Tier Conflict Severity Spectrum</h4>
                <ul className="space-y-2 list-disc pl-4 text-[11px] text-[#cbd5e1]">
                  <li>
                    <strong className="text-[#00ff88]">Severity 0 (Clear / Harmless Overlap):</strong> Mutually exclusive domains (e.g. flight vs. on-foot FPS vs. EVA vs. turret), isolated Operator Modes (Weapons, Missiles, Mining, Salvage, Scanning), or Master Modes (<code className="text-[#00f0ff]">SCM</code> weapons vs. <code className="text-[#00f0ff]">NAV</code> quantum spool).
                  </li>
                  <li>
                    <strong className="text-[#ffb700]">Severity 1 (Latency Warning):</strong> Pairing <code className="text-[#00f0ff]">double_tap</code> or <code className="text-[#00f0ff]">multiTap=&quot;2&quot;</code> with a single <code className="text-[#00f0ff]">press</code> causes CryEngine to delay the single-tap action by ~250ms while waiting for a possible second tap.
                  </li>
                  <li>
                    <strong className="text-[#ff2a4b]">Severity 2 (Fatal Collision):</strong> Concurrent execution on the same tick inside overlapping contexts, or destructive actions (<code className="text-[#ff2a4b]">v_eject</code>, <code className="text-[#ff2a4b]">v_self_destruct</code>, <code className="text-[#ff2a4b]">v_jettison_cargo</code>) sharing a trigger with a single tap.
                  </li>
                  <li>
                    <strong className="text-[#c084fc]">Severity 3 (Redundant / Obsolete):</strong> Subsumed commands (e.g. <code className="text-[#c084fc]">v_flightready</code> + <code className="text-[#c084fc]">v_power_set_on</code>) or deprecated pre-3.23 legacy actions that create false collisions against modern Master Modes controls.
                  </li>
                </ul>
              </div>

              <div className="p-4 rounded-lg bg-[#090d15] border border-[#2d415f] space-y-2">
                <h4 className="text-xs font-bold text-white uppercase tracking-wider">Lossless CryEngine XML Rules</h4>
                <ul className="space-y-1.5 list-disc pl-4 text-[11px] text-[#cbd5e1]">
                  <li>
                    <strong className="text-white">&lt;rebind&gt; vs. &lt;addbind&gt;:</strong> <code className="text-[#00f0ff]">&lt;rebind&gt;</code> overrides Star Citizen&apos;s engine default, while <code className="text-[#00f0ff]">&lt;addbind&gt;</code> adds a concurrent secondary input. Both are preserved losslessly.
                  </li>
                  <li>
                    <strong className="text-white">Explicit Unbinds:</strong> Omitting an action from XML causes Star Citizen to revert to <code className="text-[#00f0ff]">defaultProfile.xml</code>. When you clear an action in <code className="text-white">scbind</code>, export automatically emits <code className="text-[#00f0ff]">&lt;rebind input=&quot;&quot;/&gt;</code> so it stays unbound.
                  </li>
                  <li>
                    <strong className="text-white">Chorded Modifiers &amp; Calibrations:</strong> Modifier chords (<code className="text-[#00f0ff]">lalt+js1_button5</code>), axis inversions (<code className="text-[#00f0ff]">invert=&quot;1&quot;</code>), deadzones, sensitivities, and <code className="text-[#00f0ff]">ProductGUID</code> attributes are round-tripped intact.
                  </li>
                </ul>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-5 py-3 bg-[rgba(10,17,28,0.95)] border-t border-[#2d415f] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <a
            href={SECTION_ANCHORS[activeSection]}
            target="_blank"
            rel="noopener noreferrer"
            data-testid="guide-standalone-link"
            className="text-xs font-mono text-[#00f0ff] hover:underline inline-flex items-center gap-1.5"
          >
            <span>Open Standalone Guides Page ({SECTION_ANCHORS[activeSection]})</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded bg-[#1e293b] hover:bg-[#334155] text-white text-xs font-semibold transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
