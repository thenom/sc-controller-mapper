import type {
  ActionBinding,
  ActionMapGroup,
  ActionMapsDocument,
  ActionOverlapItem,
  AxisAdaptationPreset,
  BindingInput,
  ControllerModule,
  ControllerRoleId,
  ExternalSoftwareRequirement,
  HardwareFamilyId,
  HardwarePrefix,
  JoystickDeviceOption,
  ModuleSource,
  OverlapResolutionChoice,
  RigSlotAssignment
} from '@sc-mapping/shared-types';
import { CatalogManager } from './CatalogManager.js';
import { GAME_METADATA } from './catalog/defaultCatalog.js';

const ANALOG_AXIS_KEYS = new Set([
  'x',
  'y',
  'z',
  'rotx',
  'roty',
  'rotz',
  'slider1',
  'slider2',
  'slider3',
  'slider4',
  'pitch',
  'yaw',
  'roll',
  'throttle'
]);

const DEFAULT_CUSTOMISATION_CATEGORIES = [
  '@ui_CCSeatGeneral',
  '@ui_CCSpaceFlight',
  '@ui_CCTurrets',
  '@ui_CGLightControllerDesc',
  '@ui_CCFPS',
  '@ui_CCVehicle',
  '@ui_CGEASpectator',
  '@ui_CGUIGeneral',
  '@ui_CGOpticalTracking',
  '@ui_CGInteraction'
];

export interface ExtractModuleMetadata {
  id: string;
  name: string;
  description: string;
  role: ControllerRoleId;
  hardwareFamily: HardwareFamilyId;
  preferredVariantId: string;
  compatibleVariantIds: string[];
  source?: ModuleSource;
  author?: string;
  targetGameBranch?: string;
  requiresExternalSoftware?: ExternalSoftwareRequirement;
  axisAdaptations?: AxisAdaptationPreset[];
  notes?: string;
}

export interface CombineModulesOptions {
  profileName: string;
  description?: string;
  overlapResolutions?: Record<string, OverlapResolutionChoice>;
  /** Default strategy for any action bound by 2+ slots (defaults to 'addbind') */
  defaultOverlapStrategy?: 'addbind' | 'prefer-slot';
  /**
   * Optional source document whose non-joystick bindings (keyboard, mouse, gamepad)
   * and non-joystick <options> blocks should be preserved losslessly when combining.
   */
  preserveNonJoystickFrom?: ActionMapsDocument | null;
}

/**
 * Counts active non-joystick (keyboard, mouse, gamepad) inputs in an ActionMapsDocument.
 */
export function countNonJoystickBindings(doc?: ActionMapsDocument | null): number {
  if (!doc) return 0;
  let count = 0;
  for (const group of Object.values(doc.actionMaps)) {
    for (const action of Object.values(group.actions)) {
      for (const inp of action.inputs || []) {
        if (
          inp.hardwareKey &&
          inp.hardwareKey.trim().length > 0 &&
          !(inp.devicePrefix || '').toLowerCase().startsWith('js')
        ) {
          count++;
        }
      }
    }
  }
  return count;
}

/**
 * Checks whether a DirectInput hardwareKey represents a continuous analog axis.
 */
export function isAnalogAxisHardwareKey(hardwareKey?: string): boolean {
  if (!hardwareKey) return false;
  return ANALOG_AXIS_KEYS.has(hardwareKey.trim().toLowerCase());
}

/**
 * Rewrites a joystick BindingInput's device prefix to targetInstance (e.g. js2_ -> js1_),
 * preserving chorded modifiers (e.g. lalt+js2_button5 -> lalt+js1_button5) and applying
 * optional physical key swaps from an AxisAdaptationPreset.
 */
export function rewriteJoystickBindingInput(
  input: BindingInput,
  targetInstance: number,
  keySwaps?: Record<string, string>
): BindingInput {
  const normalizedKey = (input.hardwareKey || '').trim().toLowerCase();
  const mappedKey = keySwaps && keySwaps[normalizedKey] ? keySwaps[normalizedKey] : input.hardwareKey;
  const targetPrefix: HardwarePrefix = `js${targetInstance}`;
  const mods = input.modifiers && input.modifiers.length > 0 ? [...input.modifiers] : undefined;
  const modStr = mods && mods.length > 0 ? `${mods.join('+')}+` : '';

  return {
    ...input,
    devicePrefix: targetPrefix,
    hardwareKey: mappedKey,
    modifiers: mods,
    input: `${modStr}${targetPrefix}_${mappedKey}`
  };
}

/**
 * Extracts a single joystick instance (jsN) from an existing ActionMapsDocument
 * into a standalone normalized ControllerModule (js1_, instance = 1).
 */
export function extractModuleFromDocument(
  doc: ActionMapsDocument,
  sourceJsInstance: number,
  meta: ExtractModuleMetadata
): ControllerModule {
  const sourcePrefix = `js${sourceJsInstance}`.toLowerCase();
  const existingOpt = doc.devices.find(
    (d): d is JoystickDeviceOption => d.type === 'joystick' && d.instance === sourceJsInstance
  );

  const normalizedDeviceOptions: JoystickDeviceOption = existingOpt
    ? {
        type: 'joystick',
        instance: 1,
        productName: existingOpt.productName,
        productGuid: existingOpt.productGuid,
        inversions: { ...(existingOpt.inversions || {}) },
        deadzones: existingOpt.deadzones ? { ...existingOpt.deadzones } : undefined,
        sensitivities: existingOpt.sensitivities ? { ...existingOpt.sensitivities } : undefined
      }
    : {
        type: 'joystick',
        instance: 1,
        productName: `${meta.name} (Joystick ${sourceJsInstance})`,
        inversions: {}
      };

  const extractedMaps: Record<string, ActionMapGroup> = {};

  for (const [mapName, group] of Object.entries(doc.actionMaps)) {
    const actionsForMap: Record<string, ActionBinding> = {};

    for (const [actionName, action] of Object.entries(group.actions)) {
      const matchingInputs = (action.inputs || []).filter(inp => {
        if (!inp.hardwareKey || !inp.hardwareKey.trim()) return false;
        return (inp.devicePrefix || '').toLowerCase() === sourcePrefix;
      });

      if (matchingInputs.length === 0) continue;

      const normalizedInputs = matchingInputs.map((inp, idx) => ({
        ...rewriteJoystickBindingInput(inp, 1),
        bindType: idx === 0 ? ('rebind' as const) : ('addbind' as const)
      }));

      actionsForMap[actionName] = {
        ...action,
        inputs: normalizedInputs
      };
    }

    if (Object.keys(actionsForMap).length > 0) {
      extractedMaps[mapName] = {
        name: group.name || mapName,
        label: group.label,
        actions: actionsForMap
      };
    }
  }

  const now = new Date().toISOString();
  return {
    id: meta.id,
    schemaVersion: 1,
    name: meta.name,
    description: meta.description,
    role: meta.role,
    hardwareFamily: meta.hardwareFamily,
    preferredVariantId: meta.preferredVariantId,
    compatibleVariantIds: meta.compatibleVariantIds,
    source: meta.source ?? 'local-draft',
    status: 'draft',
    author: meta.author ?? 'Local Pilot',
    targetGameBranch: meta.targetGameBranch ?? GAME_METADATA.gameBranch,
    requiresExternalSoftware: meta.requiresExternalSoftware ?? 'none',
    deviceOptions: normalizedDeviceOptions,
    actionMaps: extractedMaps,
    axisAdaptations: meta.axisAdaptations,
    notes: meta.notes,
    createdAt: now,
    updatedAt: now
  };
}

/**
 * Converts a single normalized ControllerModule into a standalone ActionMapsDocument
 * (useful for single-slot Visual Binding Map previews and ModuleValidator conflict checks).
 */
export function moduleToDocument(
  module: ControllerModule,
  slotInstance = 1,
  activeAdaptationId?: string,
  targetProductName?: string
): ActionMapsDocument {
  return combineModulesToDocument(
    [{ slotInstance, module, activeAdaptationId, targetProductName }],
    { profileName: module.name }
  );
}

/**
 * Detects all Star Citizen actions bound by 2 or more assigned slots in a rig.
 */
export function detectActionOverlaps(slots: RigSlotAssignment[]): ActionOverlapItem[] {
  const sortedSlots = [...slots].sort((a, b) => a.slotInstance - b.slotInstance);
  const tracker = new Map<
    string,
    {
      mapName: string;
      actionName: string;
      actionLabel: string;
      analogSlotCount: number;
      slots: ActionOverlapItem['slots'];
    }
  >();

  for (const slot of sortedSlots) {
    const adaptation = slot.activeAdaptationId
      ? slot.module.axisAdaptations?.find(a => a.id === slot.activeAdaptationId)
      : undefined;

    for (const [mapName, group] of Object.entries(slot.module.actionMaps)) {
      for (const [actionName, action] of Object.entries(group.actions)) {
        const validInputs = (action.inputs || []).filter(
          inp => inp.hardwareKey && inp.hardwareKey.trim().length > 0
        );
        if (validInputs.length === 0) continue;

        const key = `${mapName.toLowerCase()}::${actionName.toLowerCase()}`;
        const rewritten = validInputs.map(inp =>
          rewriteJoystickBindingInput(inp, slot.slotInstance, adaptation?.keySwaps)
        );
        const hasAnalog = rewritten.some(inp => isAnalogAxisHardwareKey(inp.hardwareKey));
        const catalogEntry = CatalogManager.getActionEntry(actionName);

        if (!tracker.has(key)) {
          tracker.set(key, {
            mapName,
            actionName,
            actionLabel: action.label || catalogEntry?.label || actionName,
            analogSlotCount: 0,
            slots: []
          });
        }

        const rec = tracker.get(key)!;
        if (hasAnalog) rec.analogSlotCount++;
        rec.slots.push({
          slotInstance: slot.slotInstance,
          moduleId: slot.module.id,
          moduleName: slot.module.name,
          productName: slot.targetProductName || slot.module.deviceOptions.productName,
          inputs: rewritten.map(r => r.input)
        });
      }
    }
  }

  const overlaps: ActionOverlapItem[] = [];
  for (const [key, rec] of tracker.entries()) {
    if (rec.slots.length > 1) {
      overlaps.push({
        key,
        mapName: rec.mapName,
        actionName: rec.actionName,
        actionLabel: rec.actionLabel,
        isAnalogAxis: rec.analogSlotCount >= 2,
        slots: rec.slots
      });
    }
  }

  // Surface analog axis overlaps first since they have the highest in-game impact
  overlaps.sort((a, b) => {
    if (a.isAnalogAxis !== b.isAnalogAxis) return a.isAnalogAxis ? -1 : 1;
    return a.actionLabel.localeCompare(b.actionLabel);
  });

  return overlaps;
}

/**
 * Combines 1..N single-device ControllerModules into a unified, lossless ActionMapsDocument.
 * Rewrites js1_ prefixes to each slot's target instance, applies optional AxisAdaptationPresets,
 * resolves overlapping actions (defaulting to <addbind> so no bindings are silently dropped),
 * and synthesizes a valid <CustomisationUIHeader>.
 */
export function combineModulesToDocument(
  slots: RigSlotAssignment[],
  options: CombineModulesOptions
): ActionMapsDocument {
  const sortedSlots = [...slots].sort((a, b) => a.slotInstance - b.slotInstance);
  const defaultStrategy = options.defaultOverlapStrategy ?? 'addbind';
  const resolutions = options.overlapResolutions ?? {};

  const preservedNonJoystickDevices = options.preserveNonJoystickFrom
    ? options.preserveNonJoystickFrom.devices
        .filter(d => d.type !== 'joystick')
        .map(d => JSON.parse(JSON.stringify(d)))
    : [];

  const devices: ActionMapsDocument['devices'] =
    preservedNonJoystickDevices.length > 0
      ? preservedNonJoystickDevices
      : [
          { type: 'keyboard', instance: 1 },
          { type: 'mouse', instance: 1 }
        ];

  if (!devices.some(d => d.type === 'keyboard')) {
    devices.unshift({ type: 'keyboard', instance: 1 });
  }
  if (!devices.some(d => d.type === 'mouse')) {
    devices.push({ type: 'mouse', instance: 1 });
  }

  const headerDevices: NonNullable<ActionMapsDocument['customisationUIHeader']>['devices'] =
    devices.map(d => ({ type: d.type, instance: d.instance }));

  // Track merged action maps keyed by canonical lowercase mapName
  const canonicalMapNames = new Map<string, string>();
  const mergedActionMaps: Record<string, ActionMapGroup> = {};

  // First pass: collect per-slot rewritten actions and devices
  type SlotActionBundle = {
    slotInstance: number;
    mapName: string;
    mapLabel?: string;
    actionName: string;
    action: ActionBinding;
    rewrittenInputs: BindingInput[];
  };

  const actionBuckets = new Map<string, SlotActionBundle[]>();

  for (const slot of sortedSlots) {
    const adaptation = slot.activeAdaptationId
      ? slot.module.axisAdaptations?.find(a => a.id === slot.activeAdaptationId)
      : undefined;

    const mergedInversions: Record<string, boolean> = {
      ...(slot.module.deviceOptions.inversions || {}),
      ...(adaptation?.inversionOverrides || {})
    };

    const joyOption: JoystickDeviceOption = {
      type: 'joystick',
      instance: slot.slotInstance,
      productName: slot.targetProductName || slot.module.deviceOptions.productName,
      productGuid: slot.module.deviceOptions.productGuid,
      inversions: mergedInversions,
      deadzones: slot.module.deviceOptions.deadzones
        ? { ...slot.module.deviceOptions.deadzones }
        : undefined,
      sensitivities: slot.module.deviceOptions.sensitivities
        ? { ...slot.module.deviceOptions.sensitivities }
        : undefined
    };

    devices.push(joyOption);
    headerDevices.push({ type: 'joystick', instance: slot.slotInstance });

    for (const [mapName, group] of Object.entries(slot.module.actionMaps)) {
      const mapLower = mapName.toLowerCase();
      if (!canonicalMapNames.has(mapLower)) {
        canonicalMapNames.set(mapLower, mapName);
      }

      for (const [actionName, action] of Object.entries(group.actions)) {
        const validInputs = (action.inputs || []).filter(
          inp => inp.hardwareKey && inp.hardwareKey.trim().length > 0
        );
        if (validInputs.length === 0) continue;

        const rewrittenInputs = validInputs.map(inp =>
          rewriteJoystickBindingInput(inp, slot.slotInstance, adaptation?.keySwaps)
        );

        const bucketKey = `${mapLower}::${actionName.toLowerCase()}`;
        if (!actionBuckets.has(bucketKey)) {
          actionBuckets.set(bucketKey, []);
        }
        actionBuckets.get(bucketKey)!.push({
          slotInstance: slot.slotInstance,
          mapName: canonicalMapNames.get(mapLower) || mapName,
          mapLabel: group.label,
          actionName,
          action,
          rewrittenInputs
        });
      }
    }
  }

  // Second pass: resolve each action bucket
  for (const [bucketKey, bundles] of actionBuckets.entries()) {
    const primary = bundles[0];
    const mapName = primary.mapName;

    if (!mergedActionMaps[mapName]) {
      mergedActionMaps[mapName] = {
        name: mapName,
        label: primary.mapLabel,
        actions: {}
      };
    }

    let chosenBundles = bundles;
    if (bundles.length > 1) {
      const choice = resolutions[bucketKey];
      const strategy = choice?.strategy ?? defaultStrategy;
      if (strategy === 'prefer-slot') {
        const preferred =
          bundles.find(b => b.slotInstance === choice?.preferredSlotInstance) ?? bundles[0];
        chosenBundles = [preferred];
      }
    }

    const mergedInputs: BindingInput[] = [];
    const seenInputStrings = new Set<string>();

    for (const bundle of chosenBundles) {
      for (const inp of bundle.rewrittenInputs) {
        const sig = `${inp.input.toLowerCase()}|${inp.activationMode || ''}|${inp.multiTap || ''}`;
        if (seenInputStrings.has(sig)) continue;
        seenInputStrings.add(sig);

        mergedInputs.push({
          ...inp,
          bindType: mergedInputs.length === 0 ? 'rebind' : 'addbind'
        });
      }
    }

    const catalogEntry = CatalogManager.getActionEntry(primary.actionName);
    mergedActionMaps[mapName].actions[primary.actionName] = {
      name: primary.actionName,
      label: primary.action.label || catalogEntry?.label || primary.actionName,
      description: primary.action.description || catalogEntry?.description,
      inputs: mergedInputs,
      tags: primary.action.tags ? [...primary.action.tags] : undefined
    };
  }

  // Third pass: preserve non-joystick bindings (kb1_, mo1_, gp1_) when extending an imported workspace
  if (options.preserveNonJoystickFrom) {
    for (const [srcMapName, srcGroup] of Object.entries(options.preserveNonJoystickFrom.actionMaps)) {
      const mapLower = srcMapName.toLowerCase();
      const targetMapName = canonicalMapNames.get(mapLower) || srcMapName;

      for (const [srcActionName, srcAction] of Object.entries(srcGroup.actions)) {
        const nonJsInputs = (srcAction.inputs || []).filter(
          inp =>
            inp.hardwareKey &&
            inp.hardwareKey.trim().length > 0 &&
            !(inp.devicePrefix || '').toLowerCase().startsWith('js')
        );
        if (nonJsInputs.length === 0) continue;

        if (!canonicalMapNames.has(mapLower)) {
          canonicalMapNames.set(mapLower, targetMapName);
        }
        if (!mergedActionMaps[targetMapName]) {
          mergedActionMaps[targetMapName] = {
            name: targetMapName,
            label: srcGroup.label,
            actions: {}
          };
        }

        const existingActionKey = Object.keys(mergedActionMaps[targetMapName].actions).find(
          k => k.toLowerCase() === srcActionName.toLowerCase()
        );
        const targetActionKey = existingActionKey || srcActionName;
        const existingAction = mergedActionMaps[targetMapName].actions[targetActionKey];

        if (existingAction) {
          const seen = new Set(
            existingAction.inputs.map(
              inp => `${inp.input.toLowerCase()}|${inp.activationMode || ''}|${inp.multiTap || ''}`
            )
          );
          for (const inp of nonJsInputs) {
            const sig = `${inp.input.toLowerCase()}|${inp.activationMode || ''}|${inp.multiTap || ''}`;
            if (seen.has(sig)) continue;
            seen.add(sig);
            existingAction.inputs.push({
              ...inp,
              modifiers: inp.modifiers ? [...inp.modifiers] : undefined,
              bindType: existingAction.inputs.length === 0 ? 'rebind' : 'addbind'
            });
          }
        } else {
          const catalogEntry = CatalogManager.getActionEntry(srcActionName);
          mergedActionMaps[targetMapName].actions[targetActionKey] = {
            name: targetActionKey,
            label: srcAction.label || catalogEntry?.label || targetActionKey,
            description: srcAction.description || catalogEntry?.description,
            inputs: nonJsInputs.map((inp, idx) => ({
              ...inp,
              modifiers: inp.modifiers ? [...inp.modifiers] : undefined,
              bindType: idx === 0 ? 'rebind' : 'addbind'
            })),
            tags: srcAction.tags ? [...srcAction.tags] : undefined
          };
        }
      }
    }
  }

  const sanitizedProfileName = options.profileName.trim() || 'CombinedRig';

  return {
    version: 1,
    optionsVersion: 2,
    rebindVersion: 2,
    profileName: sanitizedProfileName,
    customisationUIHeader: {
      label: sanitizedProfileName,
      description:
        options.description ||
        `Combined from ${sortedSlots.map(s => `js${s.slotInstance}: ${s.module.name}`).join(' + ')}`,
      image: '',
      devices: headerDevices,
      categories: [...DEFAULT_CUSTOMISATION_CATEGORIES]
    },
    devices,
    actionMaps: mergedActionMaps
  };
}
