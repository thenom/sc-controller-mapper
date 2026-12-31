import React, { useEffect, useMemo, useState } from 'react';
import type {
  ActionMapsDocument,
  ControllerModule,
  ControllerRoleId,
  HardwareFamilyId,
  ModuleValidationResult
} from '@sc-mapping/shared-types';
import { extractModuleFromDocument, GAME_METADATA } from '@sc-mapping/parser';
import { ROLE_DEFINITION_LIST } from '@sc-mapping/resolver';
import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  Download,
  FileCode2,
  Layers,
  Save,
  ShieldCheck,
  X
} from 'lucide-react';
import {
  JOYSTICK_VISUAL_TEMPLATES,
  getTemplatesByHardwareFamily,
  matchDeviceToVisualTemplate,
  type JoystickLayoutId
} from '../data/joystickLayouts';
import type { ResolvedJoystickDevice } from '../utils/devicePairing';
import {
  evaluateModuleCompleteness,
  serializeModuleToJson
} from '../utils/moduleCatalogProvider';
import { evaluateModuleErgonomics } from '../utils/ergonomicsEvaluator';
import { ErgonomicsFlag } from './ErgonomicsFlag';

interface ExtractModuleModalProps {
  isOpen: boolean;
  onClose: () => void;
  doc: ActionMapsDocument | null;
  device: ResolvedJoystickDevice | null;
  onSaveModule: (module: ControllerModule) => {
    saved: ControllerModule;
    validation: ModuleValidationResult;
  };
}

const HARDWARE_FAMILY_OPTIONS: Array<{ id: HardwareFamilyId; label: string }> = [
  { id: 'vkb-gladiator-nxt-evo-scg', label: 'VKB Gladiator NXT EVO (Right / Left / Omni Left & Right OTA)' },
  { id: 'virpil-constellation-alpha', label: 'VIRPIL Constellation ALPHA (Right / Left / Prime)' },
  { id: 'tm-warthog-stick', label: 'Thrustmaster HOTAS Warthog Stick' },
  { id: 'tm-warthog-throttle', label: 'Thrustmaster HOTAS Warthog Throttle' },
  { id: 'tm-t16000m', label: 'Thrustmaster T.16000M FCS Stick (Ambidextrous)' },
  { id: 'tm-twcs-throttle', label: 'Thrustmaster TWCS Throttle' },
  { id: 'logitech-x56-stick', label: 'Logitech / Saitek X56 Rhino Stick' },
  { id: 'logitech-x56-throttle', label: 'Logitech / Saitek X56 Rhino Dual Throttle' },
  { id: 'saitek-rudder-pedals', label: 'Saitek / Logitech Pro Flight Rudder Pedals' },
  { id: 'generic-joystick', label: 'Other / Generic DirectInput Controller' }
];

export const ExtractModuleModal: React.FC<ExtractModuleModalProps> = ({
  isOpen,
  onClose,
  doc,
  device,
  onSaveModule
}) => {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [role, setRole] = useState<ControllerRoleId>('flight-primary');
  const [hardwareFamily, setHardwareFamily] = useState<HardwareFamilyId>('generic-joystick');
  const [preferredVariantId, setPreferredVariantId] = useState<string>('generic-joystick');
  const [notes, setNotes] = useState('');
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen || !device) return;
    setSavedNotice(null);

    const match = matchDeviceToVisualTemplate(device);
    if (match) {
      setHardwareFamily(match.template.hardwareFamily);
      setPreferredVariantId(match.template.id);
      if (match.template.category === 'pedals') {
        setRole('pedals-yaw');
      } else if (match.template.category === 'throttle' || match.template.category === 'omni-throttle') {
        setRole('throttle-6dof');
      } else if (match.template.id === 'warthog-stick') {
        setRole('flight-primary-pedals');
      } else {
        setRole('flight-primary');
      }
      setName(`${match.template.shortName} Custom Module`);
    } else {
      setHardwareFamily('generic-joystick');
      setPreferredVariantId('generic-joystick');
      setRole('flight-primary');
      setName(`${device.displayName || device.productName} Module`);
    }
    setDescription(`Extracted from ${doc?.profileName || 'loaded XML'} (js${device.instance})`);
    setNotes('');
  }, [isOpen, device, doc?.profileName]);

  const familyVariants = useMemo(() => {
    if (hardwareFamily === 'generic-joystick') return [];
    return getTemplatesByHardwareFamily(hardwareFamily);
  }, [hardwareFamily]);

  const candidateModule = useMemo<ControllerModule | null>(() => {
    if (!doc || !device) return null;
    const compatibleVariantIds =
      hardwareFamily === 'generic-joystick'
        ? ['generic-joystick']
        : familyVariants.map(v => v.id);

    return extractModuleFromDocument(doc, device.instance, {
      id: `local-${Date.now()}`,
      name: name.trim() || `${device.displayName} Module`,
      description: description.trim() || `Extracted from js${device.instance}`,
      role,
      hardwareFamily,
      preferredVariantId:
        hardwareFamily === 'generic-joystick' ? 'generic-joystick' : preferredVariantId,
      compatibleVariantIds,
      targetGameBranch: GAME_METADATA.gameBranch,
      notes: notes.trim() || undefined
    });
  }, [doc, device, name, description, role, hardwareFamily, preferredVariantId, familyVariants, notes]);

  const validation = useMemo<ModuleValidationResult | null>(() => {
    if (!candidateModule) return null;
    return evaluateModuleCompleteness(candidateModule);
  }, [candidateModule]);

  const ergonomicsReport = useMemo(() => {
    if (!candidateModule) return null;
    return evaluateModuleErgonomics(candidateModule, preferredVariantId);
  }, [candidateModule, preferredVariantId]);

  const extractedBindingCount = useMemo(() => {
    if (!candidateModule) return 0;
    let count = 0;
    for (const grp of Object.values(candidateModule.actionMaps)) {
      count += Object.keys(grp.actions).length;
    }
    return count;
  }, [candidateModule]);

  if (!isOpen || !device || !doc || !candidateModule || !validation) return null;

  const handleFamilyChange = (nextFamily: HardwareFamilyId) => {
    setHardwareFamily(nextFamily);
    if (nextFamily === 'generic-joystick') {
      setPreferredVariantId('generic-joystick');
    } else {
      const variants = getTemplatesByHardwareFamily(nextFamily);
      if (variants.length > 0) {
        setPreferredVariantId(variants[0].id);
      }
    }
  };

  const handleSave = () => {
    const result = onSaveModule(candidateModule);
    setSavedNotice(
      result.validation.passed
        ? `Saved "${result.saved.name}" as a Complete Local Module (${result.validation.coveragePercent}% coverage).`
        : `Saved "${result.saved.name}" as a Local Draft (${result.validation.coveragePercent}% coverage — private use only until Completeness Gate passes).`
    );
  };

  const handleDownloadJson = () => {
    const moduleToExport: ControllerModule = {
      ...candidateModule,
      status: validation.status,
      source: validation.passed ? 'local-saved' : 'local-draft'
    };
    const json = serializeModuleToJson(moduleToExport);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const slug = (moduleToExport.name || 'controller_module')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '');
    a.download = `${slug}.scmodule.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
      data-testid="extract-module-modal"
    >
      <div className="glass-panel max-w-2xl w-full max-h-[90vh] flex flex-col border-[#00f0ff]/60 shadow-[0_0_40px_rgba(0,240,255,0.2)]">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-[#2d415f] bg-[rgba(0,240,255,0.06)]">
          <div className="flex items-center gap-2.5">
            <Layers className="w-5 h-5 text-[#00f0ff]" />
            <div>
              <h3 className="text-sm font-bold text-white uppercase tracking-wider">
                Extract Single-Device Module — js{device.instance}
              </h3>
              <p className="text-[11px] text-[#94a3b8]">
                Normalizes <strong className="text-[#e2e8f0]">{device.displayName}</strong> bindings to <code className="text-[#00f0ff]">js1_</code> for mix-and-match combining ({extractedBindingCount} actions found).
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-[#94a3b8] hover:text-white p-1"
            aria-label="Close extract module modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-4 text-xs">
          {/* Metadata Form */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#94a3b8]">
                Module Name
              </span>
              <input
                type="text"
                value={name}
                onChange={e => setName(e.target.value)}
                data-testid="extract-module-name-input"
                className="mt-1 w-full px-3 py-1.5 rounded bg-[#090d15] border border-[#2d415f] text-white focus:outline-none focus:border-[#00f0ff]"
              />
            </label>

            <label className="block">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#94a3b8]">
                Controller Role
              </span>
              <select
                value={role}
                onChange={e => setRole(e.target.value as ControllerRoleId)}
                data-testid="extract-module-role-select"
                className="mt-1 w-full px-3 py-1.5 rounded bg-[#090d15] border border-[#2d415f] text-white focus:outline-none focus:border-[#00f0ff]"
              >
                {ROLE_DEFINITION_LIST.map(r => (
                  <option key={r.id} value={r.id}>
                    {r.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#94a3b8]">
                Hardware Family (Electrical Compatibility)
              </span>
              <select
                value={hardwareFamily}
                onChange={e => handleFamilyChange(e.target.value as HardwareFamilyId)}
                className="mt-1 w-full px-3 py-1.5 rounded bg-[#090d15] border border-[#2d415f] text-white focus:outline-none focus:border-[#00f0ff]"
              >
                {HARDWARE_FAMILY_OPTIONS.map(opt => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#94a3b8]">
                Primary Physical Variant
              </span>
              {familyVariants.length > 0 ? (
                <select
                  value={preferredVariantId}
                  onChange={e => setPreferredVariantId(e.target.value as JoystickLayoutId)}
                  className="mt-1 w-full px-3 py-1.5 rounded bg-[#090d15] border border-[#2d415f] text-white focus:outline-none focus:border-[#00f0ff]"
                >
                  {familyVariants.map(v => (
                    <option key={v.id} value={v.id}>
                      {v.name}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type="text"
                  disabled
                  value="Generic DirectInput Hardware"
                  className="mt-1 w-full px-3 py-1.5 rounded bg-[#090d15]/60 border border-[#2d415f] text-[#64748b]"
                />
              )}
            </label>
          </div>

          <label className="block">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#94a3b8]">
              Description &amp; Notes
            </span>
            <input
              type="text"
              value={description}
              onChange={e => setDescription(e.target.value)}
              className="mt-1 w-full px-3 py-1.5 rounded bg-[#090d15] border border-[#2d415f] text-white focus:outline-none focus:border-[#00f0ff]"
              placeholder="Short description of how this stick is configured..."
            />
          </label>

          {/* Live Completeness Gate Panel */}
          <div
            data-testid="extract-completeness-gate"
            className={`p-4 rounded-lg border ${
              validation.passed
                ? 'bg-[rgba(0,255,136,0.06)] border-[#00ff88]/50'
                : 'bg-[rgba(255,183,0,0.07)] border-[#ffb700]/50'
            }`}
          >
            <div className="flex items-center justify-between gap-3 flex-wrap mb-3">
              <div className="flex items-center gap-2">
                {validation.passed ? (
                  <ShieldCheck className="w-5 h-5 text-[#00ff88]" />
                ) : (
                  <AlertTriangle className="w-5 h-5 text-[#ffb700]" />
                )}
                <div>
                  <div className="font-bold text-white flex items-center gap-2">
                    <span>Module Completeness Gate</span>
                    <span
                      className={`text-[10px] font-mono px-2 py-0.5 rounded uppercase ${
                        validation.passed
                          ? 'bg-[rgba(0,255,136,0.2)] text-[#00ff88]'
                          : 'bg-[rgba(255,183,0,0.2)] text-[#ffb700]'
                      }`}
                    >
                      {validation.passed ? 'Passes — Complete Module' : 'Local Draft Only'}
                    </span>
                    {ergonomicsReport && (
                      <ErgonomicsFlag
                        report={ergonomicsReport}
                        testId="extract-ergonomics-flag"
                      />
                    )}
                  </div>
                  <p className="text-[11px] text-[#94a3b8] mt-0.5">
                    Requires ≥ {validation.requiredThresholdPercent}% role coverage, core safety controls, 100% valid SC catalog actions &amp; DirectInput keys, and 0 Fatal conflicts.
                  </p>
                </div>
              </div>

              <div className="text-right font-mono">
                <div
                  className={`text-lg font-bold ${
                    validation.coveragePercent >= validation.requiredThresholdPercent
                      ? 'text-[#00ff88]'
                      : 'text-[#ffb700]'
                  }`}
                >
                  {validation.coveragePercent}%
                </div>
                <div className="text-[10px] text-[#94a3b8]">
                  {validation.satisfiedChecklistCount}/{validation.totalChecklistCount} role items
                </div>
              </div>
            </div>

            {/* Gate Check Pills */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-3 text-[11px] font-mono">
              <div className="p-2 rounded bg-[#090d15] border border-[#2d415f]">
                <div className="text-[#94a3b8] text-[10px]">Catalog Actions</div>
                <div className={validation.invalidActions.length === 0 ? 'text-[#00ff88] font-bold' : 'text-[#ff3344] font-bold'}>
                  {validation.invalidActions.length === 0 ? '100% Valid' : `${validation.invalidActions.length} Invalid`}
                </div>
              </div>
              <div className="p-2 rounded bg-[#090d15] border border-[#2d415f]">
                <div className="text-[#94a3b8] text-[10px]">DirectInput Keys</div>
                <div className={validation.invalidHardwareKeys.length === 0 ? 'text-[#00ff88] font-bold' : 'text-[#ff3344] font-bold'}>
                  {validation.invalidHardwareKeys.length === 0 ? '100% Valid' : `${validation.invalidHardwareKeys.length} Invalid`}
                </div>
              </div>
              <div className="p-2 rounded bg-[#090d15] border border-[#2d415f]">
                <div className="text-[#94a3b8] text-[10px]">Fatal Conflicts</div>
                <div className={validation.fatalConflictCount === 0 ? 'text-[#00ff88] font-bold' : 'text-[#ff3344] font-bold'}>
                  {validation.fatalConflictCount} Fatal
                </div>
              </div>
              <div className="p-2 rounded bg-[#090d15] border border-[#2d415f]">
                <div className="text-[#94a3b8] text-[10px]">Role Coverage</div>
                <div
                  className={
                    validation.coveragePercent >= validation.requiredThresholdPercent &&
                    validation.missingCoreItems.length === 0
                      ? 'text-[#00ff88] font-bold'
                      : 'text-[#ffb700] font-bold'
                  }
                >
                  {validation.coveragePercent}% (≥{validation.requiredThresholdPercent}%)
                </div>
              </div>
            </div>

            {validation.reasons.length > 0 && (
              <div className="space-y-1 text-[11px] text-[#fbbf24]">
                {validation.reasons.map((r, i) => (
                  <div key={i} className="flex items-start gap-1.5">
                    <AlertOctagon className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#ffb700]" />
                    <span>{r}</span>
                  </div>
                ))}
              </div>
            )}

            {validation.missingChecklistItems.length > 0 && (
              <div className="mt-2 pt-2 border-t border-[#2d415f]/60 text-[11px] text-[#94a3b8]">
                <strong className="text-[#cbd5e1]">Unbound role checklist items:</strong>{' '}
                {validation.missingChecklistItems.join(', ')}
              </div>
            )}
          </div>

          {hardwareFamily !== 'generic-joystick' && familyVariants.length > 1 && (
            <div className="p-3 rounded bg-[rgba(0,240,255,0.06)] border border-[#00f0ff]/30 text-[11px] text-[#cbd5e1]">
              <strong className="text-[#00f0ff]">Hardware Family Compatibility:</strong> This module will automatically be marked compatible across{' '}
              {familyVariants.map(v => v.shortName).join(', ')} (identical DirectInput controls).
            </div>
          )}

          {savedNotice && (
            <div
              data-testid="extract-module-saved-notice"
              className="p-3 rounded bg-[rgba(0,255,136,0.12)] border border-[#00ff88]/50 text-[#00ff88] flex items-center gap-2 text-xs font-medium"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{savedNotice}</span>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-[#2d415f] bg-[#0a0f18] flex items-center justify-between flex-wrap gap-2">
          <button
            type="button"
            onClick={handleDownloadJson}
            className="px-3 py-1.5 rounded text-xs font-mono border border-[#2d415f] bg-[#0d131f] text-[#cbd5e1] hover:border-[#00f0ff] hover:text-[#00f0ff] inline-flex items-center gap-1.5 transition-all"
            title="Export this single-device module as a portable .scmodule.json file"
          >
            <FileCode2 className="w-3.5 h-3.5" />
            <span>Export .scmodule.json</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded text-xs bg-[#1e293b] hover:bg-[#334155] text-white font-semibold"
            >
              Close
            </button>
            <button
              type="button"
              onClick={handleSave}
              data-testid="save-extracted-module-btn"
              className={`px-4 py-1.5 rounded text-xs font-bold inline-flex items-center gap-1.5 transition-all ${
                validation.passed
                  ? 'bg-[#00f0ff] hover:bg-[#38f5ff] text-black'
                  : 'bg-[#ffb700] hover:bg-[#ffc933] text-black'
              }`}
            >
              <Save className="w-3.5 h-3.5" />
              <span>{validation.passed ? 'Save Complete Module' : 'Save as Local Draft'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
