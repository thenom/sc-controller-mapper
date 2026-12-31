import React, { useMemo, useRef, useState } from 'react';
import type {
  ActionMapsDocument,
  ControllerModule,
  OverlapResolutionChoice,
  RigSlotAssignment,
  SavedRigPreset
} from '@sc-mapping/shared-types';
import {
  ActionMapsExporter,
  combineModulesToDocument,
  countNonJoystickBindings,
  detectActionOverlaps,
  moduleToDocument
} from '@sc-mapping/parser';
import {
  ConflictResolver,
  ROLE_DEFINITIONS,
  evaluateRigReadiness
} from '@sc-mapping/resolver';
import {
  AlertOctagon,
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Combine,
  Download,
  FileCode2,
  FolderOpen,
  Gamepad2,
  Layers,
  Map as MapIcon,
  Plus,
  RefreshCw,
  Save,
  ShieldCheck,
  Sliders,
  Sparkles,
  Trash2,
  Upload
} from 'lucide-react';
import {
  getHardwareFamilyCompatibility,
  getTemplatesByHardwareFamily,
  getVisualTemplateById,
  type JoystickLayoutId
} from '../data/joystickLayouts';
import { QUICK_RIG_RECIPES, type QuickRigRecipe } from '../data/starterModules';
import {
  evaluateModuleCompleteness,
  parseModuleFromJson,
  serializeModuleToJson
} from '../utils/moduleCatalogProvider';
import { validateProfileName } from '../utils/profileNameValidation';
import { evaluateModuleErgonomics } from '../utils/ergonomicsEvaluator';
import { ErgonomicsFlag } from './ErgonomicsFlag';

export interface CombinerSlotDraft {
  uid: string;
  slotInstance: number;
  moduleId: string;
  targetVariantId?: string;
  activeAdaptationId?: string;
}

export interface CombinerWorkbenchState {
  profileName: string;
  slots: CombinerSlotDraft[];
  overlapResolutions: Record<string, OverlapResolutionChoice>;
}

export const DEFAULT_COMBINER_WORKBENCH: CombinerWorkbenchState = {
  profileName: 'Hybrid_VKB_Warthog_Pedals',
  slots: [
    {
      uid: 'init-1',
      slotInstance: 1,
      moduleId: 'starter-vkb-evo-r-flight-pedals',
      targetVariantId: 'vkb-gladiator-evo-r'
    },
    {
      uid: 'init-2',
      slotInstance: 2,
      moduleId: 'starter-warthog-throttle-6dof',
      targetVariantId: 'warthog-throttle'
    },
    {
      uid: 'init-3',
      slotInstance: 3,
      moduleId: 'starter-saitek-pedals-yaw',
      targetVariantId: 'saitek-rudder-pedals'
    }
  ],
  overlapResolutions: {}
};

interface RigCombinerProps {
  modules: ControllerModule[];
  savedRigs: SavedRigPreset[];
  activeWorkspaceDoc?: ActionMapsDocument | null;
  activeWorkspaceLabel?: string;
  workbench?: CombinerWorkbenchState;
  onWorkbenchChange?: (
    updater:
      | CombinerWorkbenchState
      | ((prev: CombinerWorkbenchState) => CombinerWorkbenchState)
  ) => void;
  onLoadCombinedDocument: (doc: ActionMapsDocument, profileLabel: string) => void;
  onSaveLocalModule: (module: ControllerModule) => void;
  onDeleteLocalModule: (id: string) => void;
  onSaveRig: (rig: SavedRigPreset) => void;
  onDeleteRig: (id: string) => void;
  onPreviewModuleVisualMap: (slotDoc: ActionMapsDocument, module: ControllerModule) => void;
}

function makeSlotUid(): string {
  return `slot-${Math.random().toString(36).slice(2, 9)}`;
}

export const RigCombiner: React.FC<RigCombinerProps> = ({
  modules,
  savedRigs,
  activeWorkspaceDoc,
  activeWorkspaceLabel,
  workbench,
  onWorkbenchChange,
  onLoadCombinedDocument,
  onSaveLocalModule,
  onDeleteLocalModule,
  onSaveRig,
  onDeleteRig,
  onPreviewModuleVisualMap
}) => {
  const [internalWorkbench, setInternalWorkbench] = useState<CombinerWorkbenchState>(
    DEFAULT_COMBINER_WORKBENCH
  );
  const activeWorkbench = workbench ?? internalWorkbench;
  const updateWorkbench = (
    updater:
      | CombinerWorkbenchState
      | ((prev: CombinerWorkbenchState) => CombinerWorkbenchState)
  ) => {
    if (onWorkbenchChange) {
      onWorkbenchChange(updater);
    } else {
      setInternalWorkbench(updater);
    }
  };

  const { profileName, slots, overlapResolutions } = activeWorkbench;

  const setProfileName = (nextName: string) => {
    updateWorkbench(prev => ({ ...prev, profileName: nextName }));
  };

  const setSlots = (
    updater: CombinerSlotDraft[] | ((prev: CombinerSlotDraft[]) => CombinerSlotDraft[])
  ) => {
    updateWorkbench(prev => ({
      ...prev,
      slots: typeof updater === 'function' ? updater(prev.slots) : updater
    }));
  };

  const setOverlapResolutions = (
    updater:
      | Record<string, OverlapResolutionChoice>
      | ((prev: Record<string, OverlapResolutionChoice>) => Record<string, OverlapResolutionChoice>)
  ) => {
    updateWorkbench(prev => ({
      ...prev,
      overlapResolutions:
        typeof updater === 'function' ? updater(prev.overlapResolutions) : updater
    }));
  };

  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const importInputRef = useRef<HTMLInputElement | null>(null);

  const moduleById = useMemo(() => {
    const map = new Map<string, ControllerModule>();
    for (const m of modules) map.set(m.id, m);
    return map;
  }, [modules]);

  const workspaceModules = useMemo(
    () => modules.filter(m => m.source === 'workspace-current'),
    [modules]
  );
  const starterModules = useMemo(
    () => modules.filter(m => m.source === 'verified-starter'),
    [modules]
  );
  const localCompleteModules = useMemo(
    () => modules.filter(m => m.source === 'local-saved' && m.status === 'complete'),
    [modules]
  );
  const localDraftModules = useMemo(
    () =>
      modules.filter(
        m => m.source !== 'workspace-current' && (m.source === 'local-draft' || m.status === 'draft')
      ),
    [modules]
  );

  const resolvedSlots = useMemo<RigSlotAssignment[]>(() => {
    return slots
      .map(s => {
        const mod = moduleById.get(s.moduleId);
        if (!mod) return null;
        const targetVar = s.targetVariantId ?? mod.preferredVariantId;
        const variantTpl = getVisualTemplateById(targetVar as JoystickLayoutId);
        const keepOriginalWorkspaceProduct =
          mod.source === 'workspace-current' && targetVar === mod.preferredVariantId;
        return {
          slotInstance: s.slotInstance,
          module: mod,
          targetVariantId: targetVar,
          targetProductName: keepOriginalWorkspaceProduct
            ? mod.deviceOptions.productName
            : variantTpl?.defaultProductName,
          activeAdaptationId: s.activeAdaptationId
        } as RigSlotAssignment;
      })
      .filter((x): x is RigSlotAssignment => x !== null)
      .sort((a, b) => a.slotInstance - b.slotInstance);
  }, [slots, moduleById]);

  const usesWorkspaceSlot = useMemo(
    () => resolvedSlots.some(s => s.module.source === 'workspace-current'),
    [resolvedSlots]
  );

  const preservedNonJoystickCount = useMemo(
    () => (usesWorkspaceSlot ? countNonJoystickBindings(activeWorkspaceDoc) : 0),
    [usesWorkspaceSlot, activeWorkspaceDoc]
  );

  const overlaps = useMemo(() => detectActionOverlaps(resolvedSlots), [resolvedSlots]);

  const combinedDoc = useMemo<ActionMapsDocument | null>(() => {
    if (resolvedSlots.length === 0) return null;
    return combineModulesToDocument(resolvedSlots, {
      profileName,
      overlapResolutions,
      defaultOverlapStrategy: 'addbind',
      preserveNonJoystickFrom: usesWorkspaceSlot ? activeWorkspaceDoc : null
    });
  }, [resolvedSlots, profileName, overlapResolutions, usesWorkspaceSlot, activeWorkspaceDoc]);

  const combinedConflicts = useMemo(() => {
    if (!combinedDoc) return null;
    return ConflictResolver.auditDocument(combinedDoc, { deviceFilter: 'js' });
  }, [combinedDoc]);

  const readiness = useMemo(() => {
    if (!combinedDoc) return null;
    return evaluateRigReadiness(combinedDoc);
  }, [combinedDoc]);

  const hasDraftSlot = resolvedSlots.some(s => s.module.status === 'draft');
  const profileNameValidation = useMemo(() => validateProfileName(profileName), [profileName]);

  const renumberSlots = (list: CombinerSlotDraft[]): CombinerSlotDraft[] =>
    list.map((item, idx) => ({ ...item, slotInstance: idx + 1 }));

  const handleApplyRecipe = (recipe: QuickRigRecipe) => {
    setProfileName(recipe.name.replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_|_$/g, ''));
    setSlots(
      recipe.slots.map(s => ({
        uid: makeSlotUid(),
        slotInstance: s.slotInstance,
        moduleId: s.moduleId,
        targetVariantId: s.targetVariantId,
        activeAdaptationId: s.activeAdaptationId
      }))
    );
    setOverlapResolutions({});
    setStatusMessage(`Loaded recipe: ${recipe.name}`);
  };

  const handleSyncFromActiveWorkspace = () => {
    if (workspaceModules.length === 0) return;
    const rawName = (activeWorkspaceDoc?.profileName || '').trim();
    const nextProfileName = validateProfileName(rawName).valid ? rawName : 'Imported_Rig';
    updateWorkbench({
      profileName: nextProfileName,
      slots: workspaceModules.map((mod, idx) => ({
        uid: makeSlotUid(),
        slotInstance: idx + 1,
        moduleId: mod.id,
        targetVariantId: mod.preferredVariantId
      })),
      overlapResolutions: {}
    });
    const label = activeWorkspaceDoc?.profileName || activeWorkspaceLabel || 'Active Workspace';
    setStatusMessage(
      `Synced ${workspaceModules.length} controller(s) from active workspace "${label}". You can now inspect readiness, swap any controller for a starter module, or add new hardware.`
    );
  };

  const handleAddSlot = (preferredModuleId?: string) => {
    const usedIds = new Set(slots.map(s => s.moduleId));
    const fallbackMod =
      (preferredModuleId ? moduleById.get(preferredModuleId) : undefined) ||
      starterModules.find(m => !usedIds.has(m.id)) ||
      modules.find(m => !usedIds.has(m.id)) ||
      modules[0];
    if (!fallbackMod) return;

    setSlots(prev =>
      renumberSlots([
        ...prev,
        {
          uid: makeSlotUid(),
          slotInstance: prev.length + 1,
          moduleId: fallbackMod.id,
          targetVariantId: fallbackMod.preferredVariantId,
          activeAdaptationId: fallbackMod.axisAdaptations?.[0]?.id
        }
      ])
    );
  };

  const handleRemoveSlot = (uid: string) => {
    setSlots(prev => renumberSlots(prev.filter(s => s.uid !== uid)));
  };

  const handleMoveSlot = (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= slots.length) return;
    const next = [...slots];
    const [moved] = next.splice(index, 1);
    next.splice(targetIdx, 0, moved);
    setSlots(renumberSlots(next));
  };

  const handleSlotModuleChange = (uid: string, nextModuleId: string) => {
    const mod = moduleById.get(nextModuleId);
    setSlots(prev =>
      prev.map(s =>
        s.uid === uid
          ? {
              ...s,
              moduleId: nextModuleId,
              targetVariantId: mod?.preferredVariantId,
              activeAdaptationId: mod?.axisAdaptations?.[0]?.id
            }
          : s
      )
    );
  };

  const handleSlotVariantChange = (uid: string, nextVariantId: string) => {
    setSlots(prev =>
      prev.map(s => {
        if (s.uid !== uid) return s;
        const mod = moduleById.get(s.moduleId);
        const matchingAdaptation = mod?.axisAdaptations?.find(a =>
          a.applicableVariants?.includes(nextVariantId)
        );
        return {
          ...s,
          targetVariantId: nextVariantId,
          activeAdaptationId: matchingAdaptation?.id ?? s.activeAdaptationId
        };
      })
    );
  };

  const handleSlotAdaptationChange = (uid: string, adaptationId: string) => {
    setSlots(prev =>
      prev.map(s =>
        s.uid === uid ? { ...s, activeAdaptationId: adaptationId || undefined } : s
      )
    );
  };

  const handleOverlapChoice = (overlapKey: string, value: string) => {
    if (value === 'addbind') {
      setOverlapResolutions(prev => ({
        ...prev,
        [overlapKey]: { strategy: 'addbind' }
      }));
    } else if (value.startsWith('slot:')) {
      const slotNum = Number(value.slice(5));
      setOverlapResolutions(prev => ({
        ...prev,
        [overlapKey]: { strategy: 'prefer-slot', preferredSlotInstance: slotNum }
      }));
    }
  };

  const handleLoadIntoWorkspace = () => {
    if (!combinedDoc || !profileNameValidation.valid) return;
    onLoadCombinedDocument(combinedDoc, `Combined: ${profileName}`);
    setStatusMessage(`Loaded "${profileName}" into the main Workspace.`);
  };

  const handleExportXml = () => {
    if (!combinedDoc || !profileNameValidation.valid || !profileNameValidation.exportFileName) return;
    const xml = ActionMapsExporter.exportToXML(combinedDoc);
    const blob = new Blob([xml], { type: 'application/xml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = profileNameValidation.exportFileName;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMessage(`Exported ${profileNameValidation.exportFileName} (${resolvedSlots.length} devices).`);
  };

  const handleSaveCurrentRig = () => {
    if (resolvedSlots.length === 0 || !profileNameValidation.valid) return;
    const now = new Date().toISOString();
    const rig: SavedRigPreset = {
      id: `rig-${Date.now()}`,
      name: profileName,
      profileName,
      slots: resolvedSlots.map(s => ({
        slotInstance: s.slotInstance,
        moduleId: s.module.id,
        targetVariantId: s.targetVariantId,
        activeAdaptationId: s.activeAdaptationId
      })),
      overlapResolutions,
      createdAt: now,
      updatedAt: now
    };
    onSaveRig(rig);
    setStatusMessage(
      usesWorkspaceSlot
        ? `Saved rig "${rig.name}" to your local browser library. Note: Active Workspace slots follow whichever XML is currently loaded—use Extract Module on a device card to save a reusable snapshot.`
        : `Saved rig "${rig.name}" to your local browser library.`
    );
  };

  const handleLoadSavedRig = (rig: SavedRigPreset) => {
    setProfileName(rig.profileName);
    setSlots(
      rig.slots.map((s, idx) => ({
        uid: makeSlotUid(),
        slotInstance: idx + 1,
        moduleId: s.moduleId,
        targetVariantId: s.targetVariantId,
        activeAdaptationId: s.activeAdaptationId
      }))
    );
    setOverlapResolutions(rig.overlapResolutions || {});
    setStatusMessage(`Loaded saved rig "${rig.name}".`);
  };

  const handleImportModuleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    setImportError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => {
      try {
        const text = String(ev.target?.result || '');
        const { module, validation } = parseModuleFromJson(text);
        onSaveLocalModule(module);
        setStatusMessage(
          validation.passed
            ? `Imported "${module.name}" (${validation.coveragePercent}% coverage — Complete Module).`
            : `Imported "${module.name}" as Local Draft (${validation.coveragePercent}% coverage — fails Completeness Gate).`
        );
      } catch (err: any) {
        setImportError(err?.message || 'Failed to parse module JSON.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleDownloadModuleJson = (mod: ControllerModule) => {
    const blob = new Blob([serializeModuleToJson(mod)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${mod.id}.scmodule.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6" data-testid="rig-combiner-panel">
      {/* Header & Quick Cross-Brand Recipes */}
      <div className="glass-panel p-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-[#2d415f]">
          <div className="flex items-start gap-3">
            <Combine className="w-6 h-6 text-[#00f0ff] shrink-0 mt-0.5" />
            <div>
              <h2 className="text-base font-bold text-white tracking-wider flex items-center gap-2 flex-wrap">
                <span>Mix-and-Match Rig Combiner &amp; Module Library</span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[rgba(0,240,255,0.14)] text-[#00f0ff] border border-[#00f0ff]/35">
                  100% Client-Side
                </span>
              </h2>
              <p className="text-xs text-[#94a3b8] mt-1">
                Combine single-device role modules across brands (e.g. VKB stick + Warthog throttle + Saitek pedals) into one lossless Star Citizen{' '}
                <code className="text-[#00f0ff]">actionmaps.xml</code>. Hardware families automatically match identical underlying electronics (such as VKB EVO Left ↔ Omni-Throttle OTA).
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            {workspaceModules.length > 0 && (
              <button
                type="button"
                data-testid="sync-from-workspace-btn"
                onClick={handleSyncFromActiveWorkspace}
                className="px-3 py-1.5 rounded text-xs font-mono font-semibold border border-[#00f0ff]/45 bg-[rgba(0,240,255,0.1)] hover:bg-[#00f0ff] text-[#00f0ff] hover:text-black inline-flex items-center gap-1.5 transition-all"
                title="Load your active workspace's imported controllers into Rig Combiner as Custom (Imported) slots"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Sync Active Workspace ({workspaceModules.length})</span>
              </button>
            )}
            <input
              ref={importInputRef}
              type="file"
              accept=".json,.scmodule.json"
              onChange={handleImportModuleFile}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => importInputRef.current?.click()}
              className="px-3 py-1.5 rounded text-xs font-mono border border-[#2d415f] bg-[#090d15] hover:border-[#00f0ff] text-[#cbd5e1] hover:text-[#00f0ff] inline-flex items-center gap-1.5 transition-all"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Import .scmodule.json</span>
            </button>
          </div>
        </div>

        {/* Quick-Start Hybrid Recipes */}
        <div className="mt-4">
          <div className="text-[11px] font-mono uppercase tracking-wider text-[#94a3b8] mb-2 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-[#ffb700]" />
            <span>Quick-Start Cross-Brand Rig Recipes:</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {QUICK_RIG_RECIPES.map(recipe => (
              <button
                key={recipe.id}
                type="button"
                data-testid={`recipe-${recipe.id}`}
                onClick={() => handleApplyRecipe(recipe)}
                className="text-left p-2.5 rounded border border-[#2d415f] bg-[#090d15] hover:border-[#00f0ff] hover:bg-[rgba(0,240,255,0.06)] transition-all"
              >
                <div className="text-xs font-semibold text-white truncate">{recipe.name}</div>
                <div className="text-[11px] text-[#8492a6] mt-0.5 truncate">{recipe.tagline}</div>
              </button>
            ))}
          </div>
        </div>

        {statusMessage && (
          <div className="mt-3 p-2.5 rounded bg-[rgba(0,255,136,0.1)] border border-[#00ff88]/40 text-xs text-[#00ff88] flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{statusMessage}</span>
            </span>
            <button
              type="button"
              onClick={() => setStatusMessage(null)}
              className="text-[11px] underline opacity-80 hover:opacity-100"
            >
              Dismiss
            </button>
          </div>
        )}

        {importError && (
          <div className="mt-3 p-2.5 rounded bg-[rgba(255,51,68,0.12)] border border-[#ff3344]/50 text-xs text-[#ff6b81]">
            {importError}
          </div>
        )}
      </div>

      {/* Main 2-Column Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column (8 cols): Active Rig Slots + Overlap Panel */}
        <div className="lg:col-span-8 space-y-5">
          {/* Slots Card */}
          <div className="glass-panel p-5">
            <div className="flex items-center justify-between gap-3 mb-4">
              <div className="flex items-center gap-2">
                <Gamepad2 className="w-5 h-5 text-[#00f0ff]" />
                <h3 className="text-sm font-bold text-white uppercase tracking-wider">
                  Assigned Controller Slots ({resolvedSlots.length})
                </h3>
              </div>
              <button
                type="button"
                data-testid="add-combiner-slot-btn"
                onClick={() => handleAddSlot()}
                className="px-3 py-1.5 rounded text-xs font-mono font-bold bg-[rgba(0,240,255,0.14)] hover:bg-[#00f0ff] text-[#00f0ff] hover:text-black border border-[#00f0ff]/45 inline-flex items-center gap-1.5 transition-all"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Controller Slot</span>
              </button>
            </div>

            {resolvedSlots.length === 0 ? (
              <div className="py-10 text-center text-xs text-[#8492a6] border border-dashed border-[#2d415f] rounded-lg space-y-2">
                <div>
                  No controller modules selected. Click <strong>Add Controller Slot</strong>, sync your active workspace, or pick a Quick-Start recipe above.
                </div>
                {workspaceModules.length > 0 && (
                  <button
                    type="button"
                    onClick={handleSyncFromActiveWorkspace}
                    className="px-3 py-1.5 rounded text-xs font-mono font-semibold border border-[#00f0ff]/45 bg-[rgba(0,240,255,0.1)] hover:bg-[#00f0ff] text-[#00f0ff] hover:text-black inline-flex items-center gap-1.5 transition-all"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Sync Active Workspace ({workspaceModules.length})</span>
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                {slots.map((slotState, idx) => {
                  const mod = moduleById.get(slotState.moduleId);
                  if (!mod) return null;

                  const familyVariants =
                    mod.hardwareFamily !== 'generic-joystick'
                      ? getTemplatesByHardwareFamily(mod.hardwareFamily)
                      : [];
                  const selectedVariant = (slotState.targetVariantId || mod.preferredVariantId) as JoystickLayoutId;
                  const compat =
                    familyVariants.length > 0
                      ? getHardwareFamilyCompatibility(mod, selectedVariant)
                      : 'exact';
                  const roleMeta = ROLE_DEFINITIONS[mod.role];
                  const bindingCount = Object.values(mod.actionMaps).reduce(
                    (acc, grp) => acc + Object.keys(grp.actions).length,
                    0
                  );
                  const ergonomicsReport = evaluateModuleErgonomics(mod, selectedVariant);

                  return (
                    <div
                      key={slotState.uid}
                      data-testid={`combiner-slot-js${slotState.slotInstance}`}
                      className="p-4 rounded-lg bg-[#090d15] border border-[#2d415f] hover:border-[#00f0ff]/45 transition-all space-y-3"
                    >
                      {/* Slot Top Row */}
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono text-xs font-bold px-2.5 py-0.5 rounded bg-[rgba(0,240,255,0.16)] text-[#00f0ff] border border-[#00f0ff]/40">
                            js{slotState.slotInstance}
                          </span>
                          <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-[#141c2c] text-[#cbd5e1] border border-[#2d415f]">
                            {roleMeta?.shortLabel || mod.role}
                          </span>
                          {mod.source === 'workspace-current' ? (
                            <span
                              data-testid={`slot-workspace-badge-js${slotState.slotInstance}`}
                              className="text-[10px] font-mono px-2 py-0.5 rounded bg-[rgba(0,240,255,0.16)] text-[#00f0ff] border border-[#00f0ff]/45 inline-flex items-center gap-1"
                            >
                              <Layers className="w-3 h-3" /> Active Workspace
                            </span>
                          ) : mod.source === 'verified-starter' ? (
                            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[rgba(0,255,136,0.14)] text-[#00ff88] border border-[#00ff88]/35 inline-flex items-center gap-1">
                              <ShieldCheck className="w-3 h-3" /> Verified Starter
                            </span>
                          ) : mod.status === 'complete' ? (
                            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[rgba(56,189,248,0.14)] text-[#38bdf8] border border-[#38bdf8]/35">
                              Local Complete
                            </span>
                          ) : (
                            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[rgba(255,183,0,0.16)] text-[#ffb700] border border-[#ffb700]/45">
                              Local Draft
                            </span>
                          )}
                          <span className="text-[11px] text-[#8492a6] font-mono">
                            {bindingCount} actions
                          </span>
                          <ErgonomicsFlag
                            report={ergonomicsReport}
                            testId={`slot-ergonomics-flag-js${slotState.slotInstance}`}
                          />
                        </div>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              const variantTpl = getVisualTemplateById(selectedVariant);
                              const keepOriginal =
                                mod.source === 'workspace-current' &&
                                selectedVariant === mod.preferredVariantId;
                              const singleDoc = moduleToDocument(
                                mod,
                                slotState.slotInstance,
                                slotState.activeAdaptationId,
                                keepOriginal
                                  ? mod.deviceOptions.productName
                                  : variantTpl?.defaultProductName
                              );
                              onPreviewModuleVisualMap(singleDoc, mod);
                            }}
                            className="px-2 py-1 rounded text-[11px] font-mono bg-[#0d131f] hover:bg-[rgba(0,240,255,0.15)] text-[#00f0ff] border border-[#00f0ff]/35 inline-flex items-center gap-1"
                            title="Preview this module on the Visual Joystick Binding Map"
                          >
                            <MapIcon className="w-3 h-3" />
                            <span>Visual Map</span>
                          </button>
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => handleMoveSlot(idx, -1)}
                            className="p-1 rounded bg-[#0d131f] border border-[#2d415f] text-[#94a3b8] hover:text-white disabled:opacity-30"
                            title="Move slot up (lower jsX number)"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === slots.length - 1}
                            onClick={() => handleMoveSlot(idx, 1)}
                            className="p-1 rounded bg-[#0d131f] border border-[#2d415f] text-[#94a3b8] hover:text-white disabled:opacity-30"
                            title="Move slot down (higher jsX number)"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveSlot(slotState.uid)}
                            className="p-1 rounded bg-[#0d131f] border border-[#2d415f] text-[#ff6b81] hover:bg-[rgba(255,51,68,0.15)]"
                            title="Remove this controller slot"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Module & Variant Pickers */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                        <label className="block">
                          <span className="text-[10px] font-mono uppercase tracking-wider text-[#8492a6]">
                            Selected Role Module
                          </span>
                          <select
                            value={slotState.moduleId}
                            data-testid={`slot-module-select-js${slotState.slotInstance}`}
                            onChange={e => handleSlotModuleChange(slotState.uid, e.target.value)}
                            className="mt-1 w-full px-2.5 py-1.5 rounded bg-[#0d131f] border border-[#2d415f] text-white focus:outline-none focus:border-[#00f0ff]"
                          >
                            {workspaceModules.length > 0 && (
                              <optgroup label="Current Active Workspace (Imported)">
                                {workspaceModules.map(m => (
                                  <option key={m.id} value={m.id}>
                                    {m.name}
                                  </option>
                                ))}
                              </optgroup>
                            )}
                            <optgroup label="Verified Starter Modules">
                              {starterModules.map(m => (
                                <option key={m.id} value={m.id}>
                                  {m.name}
                                </option>
                              ))}
                            </optgroup>
                            {localCompleteModules.length > 0 && (
                              <optgroup label="My Complete Local Modules">
                                {localCompleteModules.map(m => (
                                  <option key={m.id} value={m.id}>
                                    {m.name}
                                  </option>
                                ))}
                              </optgroup>
                            )}
                            {localDraftModules.length > 0 && (
                              <optgroup label="My Local Drafts (Private WIP)">
                                {localDraftModules.map(m => (
                                  <option key={m.id} value={m.id}>
                                    [DRAFT] {m.name}
                                  </option>
                                ))}
                              </optgroup>
                            )}
                          </select>
                        </label>

                        {familyVariants.length > 1 ? (
                          <label className="block">
                            <span className="text-[10px] font-mono uppercase tracking-wider text-[#8492a6] flex items-center justify-between gap-2">
                              <span>Assign Physical Hardware Variant</span>
                              <span
                                className={`text-[10px] px-1.5 py-0.2 rounded ${
                                  compat === 'exact'
                                    ? 'text-[#00ff88]'
                                    : compat === 'same-family'
                                      ? 'text-[#00f0ff]'
                                      : 'text-[#ffb700]'
                                }`}
                              >
                                {compat === 'exact'
                                  ? 'Default Variant'
                                  : compat === 'same-family'
                                    ? '100% Pin-Compatible'
                                    : 'Same Family'}
                              </span>
                            </span>
                            <select
                              value={selectedVariant}
                              onChange={e => handleSlotVariantChange(slotState.uid, e.target.value)}
                              className="mt-1 w-full px-2.5 py-1.5 rounded bg-[#0d131f] border border-[#2d415f] text-white focus:outline-none focus:border-[#00f0ff]"
                            >
                              {familyVariants.map(v => (
                                <option key={v.id} value={v.id}>
                                  {v.name}
                                </option>
                              ))}
                            </select>
                          </label>
                        ) : (
                          <div className="flex flex-col justify-end">
                            <div className="text-[10px] font-mono uppercase tracking-wider text-[#8492a6]">
                              Hardware Product
                            </div>
                            <div className="mt-1 px-2.5 py-1.5 rounded bg-[#0d131f]/70 border border-[#2d415f]/70 text-[#cbd5e1] font-mono truncate text-[11px]">
                              {mod.deviceOptions.productName}
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Optional Axis / Ergonomics Adaptation Preset */}
                      {mod.axisAdaptations && mod.axisAdaptations.length > 0 && (
                        <div className="pt-2 border-t border-[#2d415f]/50 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                          <div className="flex items-center gap-1.5 text-[11px] text-[#00f0ff]">
                            <Sliders className="w-3.5 h-3.5 shrink-0" />
                            <span>Ergonomics / Axis Adaptation:</span>
                          </div>
                          <select
                            value={slotState.activeAdaptationId || ''}
                            onChange={e => handleSlotAdaptationChange(slotState.uid, e.target.value)}
                            className="px-2.5 py-1 rounded bg-[#0d131f] border border-[#00f0ff]/40 text-white text-[11px] focus:outline-none"
                          >
                            <option value="">Module Default (No Adaptation)</option>
                            {mod.axisAdaptations.map(ad => (
                              <option key={ad.id} value={ad.id}>
                                {ad.label}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}

                      {mod.notes && (
                        <p className="text-[11px] text-[#8492a6] leading-relaxed">{mod.notes}</p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Action Overlap Panel (Always visible when >= 2 slots bind the same SC action) */}
          {overlaps.length > 0 && (
            <div
              data-testid="combiner-overlaps-panel"
              className="glass-panel p-5 border-[#ffb700]/50 bg-[rgba(255,183,0,0.04)]"
            >
              <div className="flex items-start justify-between gap-3 mb-3">
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="w-5 h-5 text-[#ffb700] shrink-0 mt-0.5" />
                  <div>
                    <h3 className="text-sm font-bold text-white flex items-center gap-2 flex-wrap">
                      <span>Cross-Module Action Overlaps ({overlaps.length})</span>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[rgba(255,183,0,0.2)] text-[#ffb700]">
                        Default: Keep Both (&lt;addbind&gt;) + Warning Flagged
                      </span>
                    </h3>
                    <p className="text-[11px] text-[#94a3b8] mt-0.5">
                      Multiple selected modules bind the same Star Citizen action. By default both are merged via{' '}
                      <code className="text-[#ffb700]">&lt;addbind&gt;</code> and flagged as a Warning in Conflict Diagnostics—or pick a single controller slot below (recommended for Dual Analog Axes).
                    </p>
                  </div>
                </div>
              </div>

              <div className="space-y-2.5">
                {overlaps.map(ov => {
                  const choice = overlapResolutions[ov.key];
                  const selectVal =
                    choice?.strategy === 'prefer-slot' && choice.preferredSlotInstance
                      ? `slot:${choice.preferredSlotInstance}`
                      : 'addbind';

                  return (
                    <div
                      key={ov.key}
                      data-testid={`overlap-row-${ov.actionName}`}
                      className={`p-3 rounded border text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                        ov.isAnalogAxis
                          ? 'bg-[rgba(255,140,0,0.09)] border-[#ff8c00]/55'
                          : 'bg-[#090d15] border-[#2d415f]'
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <strong className="text-white">{ov.actionLabel}</strong>
                          <code className="text-[10px] text-[#94a3b8]">{ov.actionName}</code>
                          {ov.isAnalogAxis ? (
                            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[rgba(255,140,0,0.22)] text-[#ffaa00] border border-[#ff8c00]/50 font-bold">
                              Dual Analog Axis Warning
                            </span>
                          ) : (
                            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[rgba(255,183,0,0.14)] text-[#ffb700]">
                              Multi-Device &lt;addbind&gt; Warning
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 flex-wrap text-[11px] font-mono text-[#cbd5e1]">
                          {ov.slots.map(s => (
                            <span
                              key={s.slotInstance}
                              className="px-2 py-0.5 rounded bg-[#141c2c] border border-[#2d415f]"
                            >
                              js{s.slotInstance}: {s.inputs.join(', ')}
                            </span>
                          ))}
                        </div>
                      </div>

                      <select
                        value={selectVal}
                        data-testid={`overlap-select-${ov.actionName}`}
                        onChange={e => handleOverlapChoice(ov.key, e.target.value)}
                        className="px-2.5 py-1.5 rounded bg-[#0d131f] border border-[#ffb700]/50 text-white text-xs shrink-0 focus:outline-none focus:border-[#00f0ff]"
                      >
                        <option value="addbind">Keep Both (&lt;addbind&gt; — Warning)</option>
                        {ov.slots.map(s => (
                          <option key={s.slotInstance} value={`slot:${s.slotInstance}`}>
                            Use js{s.slotInstance} Only ({s.moduleName.split('—')[0].trim()})
                          </option>
                        ))}
                      </select>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Right Column (4 cols): Readiness, Actions & Local Library */}
        <div className="lg:col-span-4 space-y-5">
          {/* Output & Readiness Card */}
          <div className="glass-panel p-5 space-y-4">
            <h3 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#00ff88]" />
              <span>Combined Rig Output</span>
            </h3>

            <label className="block text-xs">
              <span className="text-[10px] font-mono uppercase tracking-wider text-[#94a3b8]">
                Export Profile Name
              </span>
              <input
                type="text"
                value={profileName}
                onChange={e => setProfileName(e.target.value)}
                data-testid="combiner-profile-name-input"
                aria-invalid={!profileNameValidation.valid}
                placeholder="Combined_Rig"
                className={`mt-1 w-full px-3 py-1.5 rounded bg-[#090d15] border text-white font-mono text-xs focus:outline-none ${
                  profileNameValidation.valid
                    ? 'border-[#2d415f] focus:border-[#00f0ff]'
                    : 'border-[#ff3344] focus:border-[#ff3344]'
                }`}
              />
              {!profileNameValidation.valid && (
                <p
                  data-testid="combiner-profile-name-error"
                  role="alert"
                  className="mt-1 text-[11px] text-[#ff6b81]"
                >
                  {profileNameValidation.error}
                </p>
              )}
            </label>

            {/* Conflict Summary */}
            {combinedConflicts && (
              <div className="grid grid-cols-3 gap-2 text-center font-mono text-xs">
                <div className="p-2 rounded bg-[#090d15] border border-[#2d415f]">
                  <div className="text-[10px] text-[#8492a6]">Fatal</div>
                  <div
                    data-testid="combiner-fatal-count"
                    className={
                      combinedConflicts.fatalCount === 0
                        ? 'text-[#00ff88] font-bold'
                        : 'text-[#ff3344] font-bold'
                    }
                  >
                    {combinedConflicts.fatalCount}
                  </div>
                </div>
                <div className="p-2 rounded bg-[#090d15] border border-[#2d415f]">
                  <div className="text-[10px] text-[#8492a6]">Warnings</div>
                  <div
                    data-testid="combiner-warning-count"
                    className={
                      combinedConflicts.warningCount === 0
                        ? 'text-[#00ff88] font-bold'
                        : 'text-[#ffb700] font-bold'
                    }
                  >
                    {combinedConflicts.warningCount}
                  </div>
                </div>
                <div className="p-2 rounded bg-[#090d15] border border-[#2d415f]">
                  <div className="text-[10px] text-[#8492a6]">Readiness</div>
                  <div
                    data-testid="combiner-readiness-score"
                    className={
                      readiness?.essentialComplete
                        ? 'text-[#00ff88] font-bold'
                        : 'text-[#ffb700] font-bold'
                    }
                  >
                    {readiness?.scorePercent ?? 0}%
                  </div>
                </div>
              </div>
            )}

            {preservedNonJoystickCount > 0 && (
              <div
                data-testid="preserved-kbm-notice"
                className="p-2.5 rounded bg-[rgba(0,240,255,0.08)] border border-[#00f0ff]/35 text-[11px] text-[#7dd3fc]"
              >
                Preserving <strong>{preservedNonJoystickCount}</strong> keyboard / mouse / gamepad binding(s) from your active workspace.
              </div>
            )}

            {hasDraftSlot && (
              <div className="p-2.5 rounded bg-[rgba(255,183,0,0.1)] border border-[#ffb700]/40 text-[11px] text-[#fbbf24]">
                Includes a <strong>Local Draft</strong> module (private WIP). You can still load and test it locally.
              </div>
            )}

            {/* Primary Action Buttons */}
            <div className="space-y-2">
              <button
                type="button"
                disabled={!combinedDoc || !profileNameValidation.valid}
                onClick={handleLoadIntoWorkspace}
                data-testid="load-combined-rig-btn"
                className="w-full py-2 px-3 rounded bg-[#00f0ff] hover:bg-[#38f5ff] disabled:opacity-40 disabled:cursor-not-allowed text-black font-bold text-xs inline-flex items-center justify-center gap-1.5 transition-all"
              >
                <Layers className="w-4 h-4" />
                <span>Load Combined Rig into Workspace</span>
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={!combinedDoc || !profileNameValidation.valid}
                  onClick={handleExportXml}
                  data-testid="export-combined-xml-btn"
                  title={
                    profileNameValidation.valid
                      ? `Export ${profileNameValidation.exportFileName}`
                      : profileNameValidation.error || 'Enter a valid profile name'
                  }
                  className="py-1.5 px-2.5 rounded bg-[#0d131f] hover:bg-[#162033] disabled:opacity-40 disabled:cursor-not-allowed text-[#00ff88] border border-[#00ff88]/40 font-mono text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export XML</span>
                </button>
                <button
                  type="button"
                  disabled={!combinedDoc || !profileNameValidation.valid}
                  onClick={handleSaveCurrentRig}
                  data-testid="save-combined-rig-btn"
                  className="py-1.5 px-2.5 rounded bg-[#0d131f] hover:bg-[#162033] disabled:opacity-40 disabled:cursor-not-allowed text-[#cbd5e1] hover:text-white border border-[#2d415f] font-mono text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Save Rig</span>
                </button>
              </div>
            </div>

            {/* Flight Readiness Checklist */}
            {readiness && (
              <div className="pt-3 border-t border-[#2d415f]/70">
                <div className="text-[11px] font-mono uppercase tracking-wider text-[#94a3b8] mb-2">
                  Cockpit Flight Readiness Checklist
                </div>
                <div className="space-y-1.5 text-[11px]">
                  {readiness.categories.map(cat => (
                    <div
                      key={cat.id}
                      className="py-1.5 border-b border-[#2d415f]/30 last:border-0 space-y-1"
                      title={cat.satisfied ? `Covered by: ${cat.matchedActions.join(', ')}` : cat.hint}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          {cat.satisfied ? (
                            <CheckCircle2 className="w-3.5 h-3.5 text-[#00ff88] shrink-0" />
                          ) : cat.essential ? (
                            <AlertOctagon className="w-3.5 h-3.5 text-[#ff3344] shrink-0" />
                          ) : (
                            <AlertTriangle className="w-3.5 h-3.5 text-[#ffb700] shrink-0" />
                          )}
                          <span className={cat.satisfied ? 'text-[#e2e8f0]' : 'text-[#fbbf24] font-medium'}>
                            {cat.label}
                          </span>
                        </div>
                        <span
                          className={`text-[10px] font-mono shrink-0 ${
                            cat.satisfied
                              ? 'text-[#64748b]'
                              : cat.essential
                                ? 'text-[#ff6b81]'
                                : 'text-[#ffb700]'
                          }`}
                        >
                          {cat.satisfied ? 'Ready' : cat.essential ? 'Required' : 'Optional'}
                        </span>
                      </div>
                      {!cat.satisfied && (
                        <p
                          data-testid={`readiness-hint-${cat.id}`}
                          className="pl-5 text-[10px] leading-relaxed text-[#94a3b8]"
                        >
                          {cat.hint}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Saved Rigs & Local Module Library Card */}
          <div className="glass-panel p-5 space-y-4">
            <h3 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
              <FolderOpen className="w-4 h-4 text-[#00f0ff]" />
              <span>Local Library (Browser)</span>
            </h3>

            {/* Saved Rigs */}
            <div>
              <div className="text-[10px] font-mono uppercase tracking-wider text-[#94a3b8] mb-1.5">
                Saved Rig Combinations ({savedRigs.length})
              </div>
              {savedRigs.length === 0 ? (
                <p className="text-[11px] text-[#64748b]">
                  No saved rigs yet. Click <strong>Save Rig</strong> above to bookmark a multi-device combination.
                </p>
              ) : (
                <div className="space-y-1.5">
                  {savedRigs.map(rig => (
                    <div
                      key={rig.id}
                      className="p-2 rounded bg-[#090d15] border border-[#2d415f] flex items-center justify-between gap-2 text-xs"
                    >
                      <button
                        type="button"
                        onClick={() => handleLoadSavedRig(rig)}
                        className="text-left truncate text-[#e2e8f0] hover:text-[#00f0ff] font-medium"
                      >
                        {rig.name}{' '}
                        <span className="text-[10px] font-mono text-[#64748b]">
                          ({rig.slots.length} slots)
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteRig(rig.id)}
                        className="text-[#ff6b81] hover:text-[#ff3344] p-0.5 shrink-0"
                        title="Delete saved rig"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Local Custom Modules & Drafts */}
            <div className="pt-3 border-t border-[#2d415f]/70">
              <div className="text-[10px] font-mono uppercase tracking-wider text-[#94a3b8] mb-1.5">
                My Extracted &amp; Imported Modules ({localCompleteModules.length + localDraftModules.length})
              </div>
              {localCompleteModules.length + localDraftModules.length === 0 ? (
                <p className="text-[11px] text-[#64748b]">
                  Use <strong>Extract Module</strong> on any controller card in the Device Rack above, or import a{' '}
                  <code>.scmodule.json</code> file.
                </p>
              ) : (
                <div className="space-y-2 max-h-[260px] overflow-y-auto pr-1">
                  {[...localCompleteModules, ...localDraftModules].map(mod => {
                    const gate = evaluateModuleCompleteness(mod);
                    return (
                      <div
                        key={mod.id}
                        data-testid={`local-module-item-${mod.id}`}
                        className="p-2.5 rounded bg-[#090d15] border border-[#2d415f] text-xs space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-white truncate">{mod.name}</span>
                          <span
                            className={`text-[10px] font-mono px-1.5 py-0.5 rounded shrink-0 ${
                              gate.passed
                                ? 'bg-[rgba(0,255,136,0.15)] text-[#00ff88]'
                                : 'bg-[rgba(255,183,0,0.16)] text-[#ffb700]'
                            }`}
                          >
                            {gate.passed ? `${gate.coveragePercent}% Complete` : `${gate.coveragePercent}% Draft`}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleAddSlot(mod.id)}
                            className="text-[11px] font-mono text-[#00f0ff] hover:underline"
                          >
                            + Add to Rig
                          </button>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleDownloadModuleJson(mod)}
                              className="text-[#94a3b8] hover:text-[#00f0ff]"
                              title="Download .scmodule.json"
                            >
                              <FileCode2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteLocalModule(mod.id)}
                              className="text-[#ff6b81] hover:text-[#ff3344]"
                              title="Delete local module"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
