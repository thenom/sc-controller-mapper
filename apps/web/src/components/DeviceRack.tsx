import React, { useState } from 'react';
import type { JoystickDeviceOption } from '@sc-mapping/shared-types';
import {
  Gamepad2,
  ArrowRightLeft,
  CheckCircle,
  AlertTriangle,
  RotateCw,
  HelpCircle,
  X,
  Link2,
  Unlink,
  Radio,
  ListOrdered,
  Terminal,
  Map as MapIcon,
  Layers
} from 'lucide-react';
import {
  formatDeviceDisplayName,
  type BrowserGamepadInfo,
  type GamepadPairingSummary,
  type ResolvedJoystickDevice
} from '../utils/devicePairing';
import { matchDeviceToVisualTemplate } from '../data/joystickLayouts';
import type { GuideSectionId } from './GuideOverlayModal';

type DeviceRackItem = JoystickDeviceOption & Partial<Pick<
  ResolvedJoystickDevice,
  'displayName' | 'isOrphan' | 'bindingCount' | 'loadScreenRow' | 'loadScreenSource' | 'vidPid'
>>;

interface DeviceRackProps {
  devices: DeviceRackItem[];
  mapping: Map<number, number>;
  onMappingChange: (newMapping: Map<number, number>) => void;
  activeGamepadIds: string[];
  connectedGamepads?: BrowserGamepadInfo[];
  pairingSummary?: GamepadPairingSummary;
  pairingTargetJs?: number | null;
  onStartPairing?: (xmlInstance: number) => void;
  onCancelPairing?: () => void;
  onManualPair?: (browserIndex: number, xmlInstance: number) => void;
  onClearPairing?: (xmlInstance: number) => void;
  onOpenVisualMap?: (xmlInstance: number) => void;
  onExtractModule?: (xmlInstance: number) => void;
  onOpenHardwareStudio?: () => void;
  onOpenGuide?: (section: GuideSectionId) => void;
}

export const DeviceRack: React.FC<DeviceRackProps> = ({
  devices,
  mapping,
  onMappingChange,
  activeGamepadIds,
  connectedGamepads = [],
  pairingSummary,
  pairingTargetJs = null,
  onStartPairing,
  onCancelPairing,
  onManualPair,
  onClearPairing,
  onOpenVisualMap,
  onExtractModule,
  onOpenHardwareStudio,
  onOpenGuide
}) => {
  const [draggedInstance, setDraggedInstance] = useState<number | null>(null);
  const [isHelpOpen, setIsHelpOpen] = useState<boolean>(false);

  const handleDragStart = (e: React.DragEvent, instance: number) => {
    setDraggedInstance(instance);
    e.dataTransfer.setData('text/plain', instance.toString());
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = (e: React.DragEvent, targetInstance: number) => {
    e.preventDefault();
    if (draggedInstance === null || draggedInstance === targetInstance) return;

    // Swap logical target instances
    const nextMapping = new Map(mapping);
    const sourceTarget = nextMapping.get(draggedInstance) ?? draggedInstance;
    const destTarget = nextMapping.get(targetInstance) ?? targetInstance;

    nextMapping.set(draggedInstance, destTarget);
    nextMapping.set(targetInstance, sourceTarget);

    onMappingChange(nextMapping);
    setDraggedInstance(null);
  };

  const handleReset = () => {
    const defaultMap = new Map<number, number>();
    devices.forEach(d => defaultMap.set(d.instance, d.instance));
    onMappingChange(defaultMap);
  };

  const liveGamepadCount = connectedGamepads.length > 0 ? connectedGamepads.length : activeGamepadIds.length;
  const hasAmbiguousGamepads = Boolean(pairingSummary && pairingSummary.ambiguousBrowserIndices.size > 0);
  const orphanCount = devices.filter(d => d.isOrphan).length;

  return (
    <div className="glass-panel p-5 mb-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 mb-4 border-b border-[#2d415f]">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <Gamepad2 className="w-5 h-5 text-[#00f0ff]" />
            <h2 className="text-base text-[#e2e8f0] font-semibold tracking-wider">
              Hardware Device Rack & Logical Instance Remapper
            </h2>
            <button
              onClick={() => setIsHelpOpen(true)}
              className="btn-help"
              title="Learn what the Device Rack does and how to re-index devices"
            >
              <HelpCircle className="w-3.5 h-3.5" />
              <span>What's this?</span>
            </button>
            {liveGamepadCount > 0 && (
              <span
                className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-[rgba(0,255,136,0.12)] text-[#00ff88] border border-[rgba(0,255,136,0.35)] inline-flex items-center gap-1"
                title={
                  connectedGamepads.length > 0
                    ? connectedGamepads.map(g => `Slot #${g.index}: ${g.id}`).join('\n')
                    : activeGamepadIds.join('\n')
                }
              >
                <CheckCircle className="w-3 h-3" />
                {liveGamepadCount} Live Browser Gamepad{liveGamepadCount === 1 ? '' : 's'}
              </span>
            )}
            {orphanCount > 0 && (
              <span
                className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-[rgba(255,183,0,0.15)] text-[#ffb700] border border-[rgba(255,183,0,0.4)] inline-flex items-center gap-1"
                title="Bindings reference jsX_ instances that have no <options type='joystick'> entry in this XML"
              >
                <AlertTriangle className="w-3 h-3" />
                {orphanCount} Unregistered Device{orphanCount === 1 ? '' : 's'}
              </span>
            )}
          </div>
          <p className="text-xs text-[#94a3b8] mt-1">
            Drag and drop cards to swap which Star Citizen stick slot (<code className="text-[#00f0ff]">js1</code>, <code className="text-[#00f0ff]">js2</code>…) each controller exports to. Optionally pair live browser gamepads below for button testing.
          </p>
        </div>

        <div className="flex items-center gap-2.5 self-start sm:self-auto">
          {onOpenHardwareStudio && (
            <button
              onClick={onOpenHardwareStudio}
              className="text-xs text-[#00f0ff] hover:text-white bg-[rgba(0,240,255,0.1)] hover:bg-[rgba(0,240,255,0.2)] border border-[#00f0ff]/40 px-2.5 py-1 rounded flex items-center gap-1.5 transition-all shadow-[0_0_8px_rgba(0,240,255,0.2)]"
              title="Open Hardware Studio to add a missing <options> block or edit axis inversions for a stick"
            >
              <Gamepad2 className="w-3.5 h-3.5" />
              Add / Configure Device
            </button>
          )}
          <button
            onClick={handleReset}
            className="text-xs text-[#8492a6] hover:text-[#00e5ff] flex items-center gap-1 transition-colors px-2 py-1 rounded hover:bg-[#1e293b]"
            title="Reset device indices to default"
          >
            <RotateCw className="w-3.5 h-3.5" />
            Reset Mapping
          </button>
        </div>
      </div>

      {/* Compact In-Game Terminology Legend */}
      <div className="mb-4 px-3 py-2 rounded bg-[#090d15] border border-[#2d415f]/80 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-[#94a3b8]">
        <span className="font-semibold text-[#cbd5e1] uppercase tracking-wider text-[10px]">In-Game Key:</span>
        <span>
          <code className="text-[#00e5ff] font-bold">XML ID: js1 / js2</code> = Star Citizen stick <strong className="text-white">1:</strong> / <strong className="text-white">2:</strong> in your file
        </span>
        <span className="hidden sm:inline text-[#334155]">•</span>
        <span>
          <strong className="text-[#cbd5e1]">Load Screen Row</strong> = <code className="text-white">JoyStick</code> row order in SC&apos;s <em>Load Control Profile</em> menu
        </span>
        <span className="hidden sm:inline text-[#334155]">•</span>
        <span>
          <strong className="text-[#00ff88]">Browser Slot #</strong> = USB order for live browser testing only (never rewrites XML)
        </span>
        {onOpenGuide && (
          <button
            type="button"
            onClick={() => onOpenGuide('architecture')}
            className="ml-auto text-[11px] font-mono text-[#00f0ff] hover:underline shrink-0"
          >
            View Domain Diagram →
          </button>
        )}
      </div>

      {/* Ambiguous / Identical Dual-Stick Warning Banner */}
      {hasAmbiguousGamepads && (
        <div
          data-testid="gamepad-ambiguity-banner"
          className="mb-4 p-3 rounded border border-[#ffb700]/40 bg-[rgba(255,183,0,0.08)] flex items-start gap-2.5 text-xs text-[#cbd5e1]"
        >
          <AlertTriangle className="w-4 h-4 text-[#ffb700] shrink-0 mt-0.5" />
          <div className="leading-relaxed">
            <strong className="text-[#ffb700]">Identical or Ambiguous Live Controllers Detected:</strong> Browser Gamepad API slots may not match Star Citizen&apos;s DirectInput order. Click <strong className="text-white">Identify / Press Button</strong> on each stick card below and pull its trigger to pair it to the right XML <code className="text-[#00f0ff]">jsX</code> ID.
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {devices.map(dev => {
          const targetInstance = mapping.get(dev.instance) ?? dev.instance;
          const isSwapped = targetInstance !== dev.instance;
          const inversionsCount = Object.keys(dev.inversions || {}).length;
          const displayName = dev.displayName || formatDeviceDisplayName(dev.productName);
          const visualMatch = matchDeviceToVisualTemplate({
            productName: dev.productName,
            displayName,
            vidPid: dev.vidPid
          });
          const pairedEntry = pairingSummary?.xmlToBrowser.get(dev.instance);
          const pairedGamepad = pairedEntry
            ? connectedGamepads.find(g => g.index === pairedEntry.browserIndex)
            : undefined;
          const isCapturingThis = pairingTargetJs === dev.instance;

          const cardBorderClass = isCapturingThis
            ? 'border-[#00f0ff] bg-[rgba(0,240,255,0.1)] shadow-[0_0_18px_rgba(0,240,255,0.28)]'
            : isSwapped
              ? 'border-[#ffaa00] bg-[rgba(255,170,0,0.08)]'
              : dev.isOrphan
                ? 'border-dashed border-[#ffb700]/70 bg-[rgba(255,183,0,0.05)] hover:border-[#ffb700]'
                : 'border-[#2d415f] bg-[#0d131f] hover:border-[#00e5ff]';

          return (
            <div
              key={dev.instance}
              draggable={!isCapturingThis}
              onDragStart={(e) => handleDragStart(e, dev.instance)}
              onDragOver={handleDragOver}
              onDrop={(e) => handleDrop(e, dev.instance)}
              className={`p-4 rounded border transition-all cursor-grab active:cursor-grabbing ${cardBorderClass}`}
            >
              <div className="flex items-start justify-between mb-2 gap-2">
                <div className="flex items-center flex-wrap gap-1.5">
                  <span
                    className="text-xs font-mono px-2 py-0.5 rounded bg-[rgba(0,229,255,0.15)] text-[#00e5ff] font-semibold"
                    title={`Star Citizen in-game Joystick ${dev.instance} (shown as "${dev.instance}:" on the Load Control Profile screen)`}
                  >
                    XML ID: js{dev.instance}
                  </span>
                  <span className="text-[10px] font-mono text-[#94a3b8]">
                    (In-Game {dev.instance}:)
                  </span>
                  {isSwapped && (
                    <span
                      className="text-xs font-mono px-2 py-0.5 rounded bg-[rgba(255,170,0,0.2)] text-[#ffaa00] font-bold"
                      title={`On Export XML, all js${dev.instance}_ bindings will be rewritten to js${targetInstance}_ (In-Game ${targetInstance}:)`}
                    >
                      → Export: js{targetInstance}
                    </span>
                  )}
                </div>
                <ArrowRightLeft className="w-4 h-4 text-[#8492a6] shrink-0" />
              </div>

              <div className="text-sm font-semibold text-white truncate mb-1" title={dev.productName}>
                {displayName}
              </div>

              {/* Orphan Warning Badge */}
              {dev.isOrphan && (
                <div
                  data-testid={`orphan-badge-js${dev.instance}`}
                  className="mt-1.5 mb-2 px-2 py-1 rounded bg-[rgba(255,183,0,0.15)] border border-[#ffb700]/40 text-[11px] text-[#ffb700] flex items-center gap-1.5"
                >
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    No <code className="text-white">&lt;options&gt;</code> block in XML — bindings detected
                  </span>
                </div>
              )}

              {/* Star Citizen Load Control Profile Screen Row Mapping */}
              {dev.loadScreenRow !== undefined ? (
                <div
                  className="mt-1.5 flex items-center gap-1.5 text-[11px] font-mono text-[#94a3b8]"
                  title={
                    dev.loadScreenSource === 'header'
                      ? 'Derived from <CustomisationUIHeader><devices> in your XML file'
                      : 'Inferred from joystick <options> order (exported into <CustomisationUIHeader><devices>)'
                  }
                >
                  <ListOrdered className="w-3 h-3 text-[#00e5ff] shrink-0" />
                  <span>
                    Load Screen Row {dev.loadScreenRow} (JoyStick) → XML js{dev.instance}
                  </span>
                </div>
              ) : dev.loadScreenSource === 'missing' ? (
                <div
                  className="mt-1.5 flex items-center gap-1.5 text-[11px] font-mono text-[#ffb700]/90"
                  title="This jsX instance is not listed inside <CustomisationUIHeader><devices>"
                >
                  <ListOrdered className="w-3 h-3 shrink-0" />
                  <span>Not listed in Load Profile header</span>
                </div>
              ) : null}

              <div className="flex items-center flex-wrap gap-x-3 gap-y-1 text-xs text-[#8492a6] mt-2">
                <span>Inversions: {inversionsCount}</span>
                {typeof dev.bindingCount === 'number' && (
                  <span>Bindings: <strong className="text-[#cbd5e1]">{dev.bindingCount}</strong></span>
                )}
                {dev.productGuid && (
                  <span className="truncate max-w-[120px]" title={dev.productGuid}>
                    GUID: {dev.productGuid.slice(0, 8)}...
                  </span>
                )}
              </div>

              {/* Visual Hardware Binding Map & Extract Module Actions */}
              {(onOpenVisualMap || onExtractModule) && (
                <div className="mt-3 pt-2.5 border-t border-[#2d415f]/60 space-y-1.5">
                  {onOpenVisualMap && (
                    <button
                      type="button"
                      draggable={false}
                      data-testid={`open-visual-map-js${dev.instance}`}
                      onMouseDown={(e) => e.stopPropagation()}
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenVisualMap(dev.instance);
                      }}
                      className={`w-full px-2.5 py-1.5 rounded text-xs font-mono font-semibold transition-all inline-flex items-center justify-between gap-2 border ${
                        visualMatch
                          ? 'bg-[rgba(0,240,255,0.12)] hover:bg-[#00f0ff] text-[#00f0ff] hover:text-black border-[#00f0ff]/45 shadow-[0_0_10px_rgba(0,240,255,0.12)]'
                          : 'bg-[#090d15] hover:bg-[#162033] text-[#cbd5e1] hover:text-[#00f0ff] border-[#2d415f] hover:border-[#00f0ff]/50'
                      }`}
                      title={
                        visualMatch
                          ? `Open interactive visual binding chart for ${visualMatch.template.name}`
                          : 'Open visual binding chart and select a hardware diagram layout'
                      }
                    >
                      <span className="inline-flex items-center gap-1.5 truncate">
                        <MapIcon className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">Visual Binding Map</span>
                      </span>
                      <span className="text-[10px] opacity-80 shrink-0">
                        {visualMatch ? visualMatch.template.shortName : 'Choose Layout'}
                      </span>
                    </button>
                  )}

                  {onExtractModule && (
                    <button
                      type="button"
                      draggable={false}
                      data-testid={`extract-module-js${dev.instance}`}
                      onMouseDown={(e) => e.stopPropagation()}
                      onClick={(e) => {
                        e.stopPropagation();
                        onExtractModule(dev.instance);
                      }}
                      className="w-full px-2.5 py-1 rounded text-[11px] font-mono font-semibold transition-all inline-flex items-center justify-between gap-2 border bg-[#090d15] hover:bg-[#162033] text-[#cbd5e1] hover:text-[#00ff88] border-[#2d415f] hover:border-[#00ff88]/50"
                      title={`Extract js${dev.instance} into a standalone role module for the Rig Combiner`}
                    >
                      <span className="inline-flex items-center gap-1.5 truncate">
                        <Layers className="w-3.5 h-3.5 shrink-0 text-[#00ff88]" />
                        <span className="truncate">Extract Role Module</span>
                      </span>
                      <span className="text-[10px] opacity-75 shrink-0">js{dev.instance} → js1</span>
                    </button>
                  )}
                </div>
              )}

              {/* Live Browser Gamepad Pairing Section */}
              {connectedGamepads.length > 0 && (
                <div className="mt-3 pt-2.5 border-t border-[#2d415f]/70 space-y-2">
                  <div className="text-[10px] font-mono uppercase tracking-wider text-[#64748b]">
                    Live Browser Testing Link (does not alter XML)
                  </div>
                  {isCapturingThis ? (
                    <div className="p-2 rounded bg-[rgba(0,240,255,0.12)] border border-[#00f0ff]/60 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-[11px] text-[#00f0ff] font-semibold animate-pulse">
                        <Radio className="w-3.5 h-3.5 shrink-0" />
                        <span>Press any button on this stick to pair...</span>
                      </div>
                      {onCancelPairing && (
                        <button
                          type="button"
                          onClick={onCancelPairing}
                          className="text-[11px] font-mono px-2 py-0.5 rounded bg-[#1e293b] text-white hover:bg-[#334155] shrink-0"
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  ) : (
                    <>
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        {pairedEntry ? (
                          <span
                            className="inline-flex items-center gap-1 font-mono px-2 py-0.5 rounded bg-[rgba(0,255,136,0.14)] text-[#00ff88] border border-[rgba(0,255,136,0.35)] truncate"
                            title={pairedGamepad ? `Browser Slot #${pairedEntry.browserIndex}: ${pairedGamepad.id}` : `Browser Slot #${pairedEntry.browserIndex}`}
                          >
                            <Link2 className="w-3 h-3 shrink-0" />
                            <span className="truncate">
                              Browser Slot #{pairedEntry.browserIndex} ({pairedEntry.origin === 'manual' ? 'Verified' : 'Auto'})
                            </span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 font-mono text-[#ffb700]">
                            <Unlink className="w-3 h-3 shrink-0" />
                            <span>Unpaired browser slot</span>
                          </span>
                        )}

                        {pairedEntry && onClearPairing && pairedEntry.origin === 'manual' && (
                          <button
                            type="button"
                            onClick={() => onClearPairing(dev.instance)}
                            className="text-[10px] font-mono text-[#94a3b8] hover:text-white underline shrink-0"
                            title="Clear manual pairing override"
                          >
                            Reset
                          </button>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 flex-wrap">
                        {onStartPairing && (
                          <button
                            type="button"
                            onClick={() => onStartPairing(dev.instance)}
                            className="px-2 py-1 rounded text-[11px] font-mono font-semibold bg-[rgba(0,240,255,0.12)] hover:bg-[#00f0ff] text-[#00f0ff] hover:text-black border border-[#00f0ff]/40 transition-all inline-flex items-center gap-1"
                            title={`Press any button on your physical controller to pair it to XML js${dev.instance}`}
                          >
                            <Radio className="w-3 h-3" />
                            <span>Identify / Press Button</span>
                          </button>
                        )}

                        {onManualPair && (
                          <select
                            aria-label={`Pair browser gamepad to XML js${dev.instance}`}
                            value={pairedEntry ? String(pairedEntry.browserIndex) : ''}
                            onChange={(e) => {
                              if (e.target.value === '') {
                                onClearPairing?.(dev.instance);
                              } else {
                                onManualPair(parseInt(e.target.value, 10), dev.instance);
                              }
                            }}
                            className="flex-1 min-w-[110px] text-[11px] font-mono bg-[#06080d] border border-[#2d415f] rounded px-1.5 py-1 text-[#cbd5e1] focus:border-[#00f0ff] focus:outline-none"
                          >
                            <option value="">Auto / Unpaired</option>
                            {connectedGamepads.map(gp => (
                              <option key={gp.index} value={String(gp.index)}>
                                Slot #{gp.index}: {gp.displayName.slice(0, 22)}
                              </option>
                            ))}
                          </select>
                        )}
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>
          );
        })}

        {devices.length === 0 && (
          <div className="col-span-full p-6 text-center text-sm text-[#8492a6] border border-dashed border-[#2d415f] rounded">
            No joystick devices loaded. Import an <code className="text-[#00e5ff]">actionmaps.xml</code> file to populate hardware devices.
          </div>
        )}
      </div>

      {/* Expanded Help Modal */}
      {isHelpOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="glass-panel w-full max-w-2xl max-h-[85vh] overflow-y-auto p-6 border-[#00f0ff]/50 shadow-[0_0_30px_rgba(0,240,255,0.2)] space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#2d415f]">
              <div className="flex items-center gap-2 text-[#00f0ff]">
                <Gamepad2 className="w-5 h-5" />
                <h3 className="text-base font-bold text-white tracking-wide">
                  Device Rack & Logical Instance Remapping
                </h3>
              </div>
              <button
                onClick={() => setIsHelpOpen(false)}
                className="text-[#94a3b8] hover:text-white transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs text-[#cbd5e1] leading-relaxed">
              <p>
                <strong>Why does Windows DirectInput order shuffle?</strong> Even if you never unplug a USB cable, Windows DirectInput can re-enumerate connected controllers (<code className="text-[#00f0ff]">1:</code>, <code className="text-[#00f0ff]">2:</code>, <code className="text-[#00f0ff]">3:</code>) across PC reboots, sleep/wake cycles, USB hub power resets, or driver updates—causing your right stick (<code className="text-[#00f0ff]">js1</code>), left stick (<code className="text-[#00f0ff]">js2</code>), and pedals (<code className="text-[#00f0ff]">js3</code>) to swap unexpectedly.
              </p>

              <ul className="space-y-2 list-disc pl-4 text-[11px] text-[#94a3b8]">
                <li>
                  <strong className="text-white">The Broken In-Game Command:</strong> The console command <code className="text-[#ffaa00]">pp_resortdevices</code> fails when more than 4 input devices are attached (e.g. dual sticks, rudder pedals, throttle quadrant, button box).
                </li>
                <li>
                  <strong className="text-white">Live State vs. Exported Snapshots:</strong> Running <code className="text-[#ffaa00]">pp_resortdevices</code> or changing bindings in-game updates Star Citizen&apos;s live file at <code className="text-[#00f0ff]">USER\Client\0\Profiles\default\actionmaps.xml</code> in-place. Static files in <code className="text-[#00f0ff]">USER\Client\0\Controls\Mappings\layout_*_exported.xml</code> are <em>not</em> automatically updated by <code className="text-[#ffaa00]">pp_resortdevices</code>.
                </li>
                <li>
                  <strong className="text-white">Verify Live Order with <code className="text-[#00f0ff]">i_DumpDeviceInformation</code>:</strong> Open the Star Citizen in-game console (<code className="text-[#00f0ff]">~</code>) and run <code className="text-[#00f0ff]">i_DumpDeviceInformation</code> to inspect Star Citizen&apos;s current DirectInput order. Note that console output is <strong className="text-white">0-based</strong> (Device 0, 1, 2…), whereas XML prefixes and Load Profile slots are <strong className="text-white">1-based</strong> (<code className="text-[#00f0ff]">js1</code> / <code className="text-[#00f0ff]">1:</code>, <code className="text-[#00f0ff]">js2</code> / <code className="text-[#00f0ff]">2:</code>, <code className="text-[#00f0ff]">js3</code> / <code className="text-[#00f0ff]">3:</code>).
                </li>
                <li>
                  <strong className="text-white">Drag-and-Drop Instance Swapping:</strong> Drag any device card and drop it onto another to swap their logical IDs (<code className="text-[#00f0ff]">js1</code> ↔ <code className="text-[#00f0ff]">js2</code>).
                </li>
                <li>
                  <strong className="text-white">AST-Level XML Export:</strong> When you export your XML, the suite automatically rewrites all matching input prefixes (<code className="text-[#00f0ff]">js1_button4</code> → <code className="text-[#00f0ff]">js2_button4</code>) and updates the XML <code className="text-[#00f0ff]">&lt;options&gt;</code> blocks losslessly.
                </li>
              </ul>

              <div className="p-3 rounded bg-[rgba(255,183,0,0.08)] border border-[#ffb700]/40 text-[11px] text-[#cbd5e1] space-y-1.5">
                <div className="flex items-center gap-1.5 text-[#ffb700] font-bold">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span>Warning: Star Citizen &quot;Load Control Profile&quot; Duplicate Slot Trap</span>
                </div>
                <p className="leading-relaxed">
                  Star Citizen&apos;s in-game <em>Load Control Profile</em> menu shows anonymous <code className="text-white">JoyStick</code> rows on the left corresponding top-to-bottom to <code className="text-[#00f0ff]">&lt;CustomisationUIHeader&gt;&lt;devices&gt;</code> (shown as <strong>Load Screen Row N</strong> on each card). Assigning two profile <code className="text-white">JoyStick</code> rows to the <strong>same</strong> target slot (e.g. <code className="text-[#ffaa00]">1:</code> and <code className="text-[#ffaa00]">1:</code>) <strong>merges both sets of bindings onto <code className="text-[#00f0ff]">js1</code> while leaving prior <code className="text-[#00f0ff]">js2</code> bindings untouched</strong>, creating phantom conflicts.
                </p>
              </div>

              <div className="p-2.5 rounded bg-[#090d15] border border-[#2d415f] text-[11px] text-[#94a3b8] flex items-start gap-2">
                <Terminal className="w-3.5 h-3.5 text-[#00f0ff] shrink-0 mt-0.5" />
                <span>
                  <strong className="text-white">Browser Gamepad API vs. DirectInput:</strong> Chromium/Edge enumerates sticks by HID/wake-up order, which often differs from Star Citizen&apos;s DirectInput slots. Use <strong>Identify / Press Button</strong> on each card to pair your physical sticks to their XML <code className="text-[#00f0ff]">jsX</code> IDs.
                </span>
              </div>
            </div>

            <div className="pt-2 flex items-center justify-between gap-2">
              {onOpenGuide ? (
                <button
                  type="button"
                  onClick={() => {
                    setIsHelpOpen(false);
                    onOpenGuide('swapped-sticks');
                  }}
                  className="text-xs font-mono text-[#00f0ff] hover:underline"
                >
                  Open Domain Diagram &amp; pp_resortdevices Guide →
                </button>
              ) : <span />}
              <button
                onClick={() => setIsHelpOpen(false)}
                className="px-4 py-1.5 rounded bg-[#1e293b] hover:bg-[#334155] text-white text-xs font-semibold"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
