import type {
  ActionBinding,
  ActionMapsDocument,
  BindingInput,
  ConflictReport
} from '@sc-mapping/shared-types';
import { ConflictResolver } from '@sc-mapping/resolver';
import { extractJsInstanceFromInput } from './devicePairing';
import type { ControlCallout, ControlInputSlot, JoystickVisualTemplate } from '../data/joystickLayouts';

export type BindingCategoryId =
  | 'combat'
  | 'flight'
  | 'turret'
  | 'power'
  | 'mining'
  | 'camera'
  | 'ground'
  | 'misc';

export interface BindingCategoryMeta {
  id: BindingCategoryId;
  label: string;
  color: string;
  bgColor: string;
  borderColor: string;
}

export const BINDING_CATEGORIES: Record<BindingCategoryId, BindingCategoryMeta> = {
  combat: {
    id: 'combat',
    label: 'Combat',
    color: '#ff5c72',
    bgColor: 'rgba(255, 92, 114, 0.14)',
    borderColor: 'rgba(255, 92, 114, 0.4)'
  },
  flight: {
    id: 'flight',
    label: 'Flight Control',
    color: '#ffb700',
    bgColor: 'rgba(255, 183, 0, 0.14)',
    borderColor: 'rgba(255, 183, 0, 0.4)'
  },
  turret: {
    id: 'turret',
    label: 'Turret',
    color: '#38bdf8',
    bgColor: 'rgba(56, 189, 248, 0.14)',
    borderColor: 'rgba(56, 189, 248, 0.4)'
  },
  power: {
    id: 'power',
    label: 'Power & Systems',
    color: '#00f0ff',
    bgColor: 'rgba(0, 240, 255, 0.14)',
    borderColor: 'rgba(0, 240, 255, 0.4)'
  },
  mining: {
    id: 'mining',
    label: 'Mining & Salvage',
    color: '#00ff88',
    bgColor: 'rgba(0, 255, 136, 0.14)',
    borderColor: 'rgba(0, 255, 136, 0.4)'
  },
  camera: {
    id: 'camera',
    label: 'Camera & View',
    color: '#c084fc',
    bgColor: 'rgba(192, 132, 252, 0.14)',
    borderColor: 'rgba(192, 132, 252, 0.4)'
  },
  ground: {
    id: 'ground',
    label: 'FPS & Ground',
    color: '#fb923c',
    bgColor: 'rgba(251, 146, 60, 0.14)',
    borderColor: 'rgba(251, 146, 60, 0.4)'
  },
  misc: {
    id: 'misc',
    label: 'Misc & Comms',
    color: '#cbd5e1',
    bgColor: 'rgba(148, 163, 184, 0.14)',
    borderColor: 'rgba(148, 163, 184, 0.35)'
  }
};

export const BINDING_CATEGORY_LIST: BindingCategoryMeta[] = [
  BINDING_CATEGORIES.combat,
  BINDING_CATEGORIES.flight,
  BINDING_CATEGORIES.turret,
  BINDING_CATEGORIES.power,
  BINDING_CATEGORIES.mining,
  BINDING_CATEGORIES.camera,
  BINDING_CATEGORIES.ground,
  BINDING_CATEGORIES.misc
];

export interface MappedActionEntry {
  mapName: string;
  action: ActionBinding;
  displayLabel: string;
  rawInput: string;
  hardwareKey: string;
  modifiers: string[];
  markers: string[];
  category: BindingCategoryId;
  conflictLevel?: 'fatal' | 'warning';
}

export interface PopulatedControlSlot {
  slot: ControlInputSlot;
  bindings: MappedActionEntry[];
}

export interface PopulatedControlCallout {
  callout: ControlCallout;
  slots: PopulatedControlSlot[];
  totalBindings: number;
  highestConflict?: 'fatal' | 'warning';
  categoriesPresent: Set<BindingCategoryId>;
}

export interface VisualChartBindingData {
  callouts: PopulatedControlCallout[];
  unchartedBindings: MappedActionEntry[];
  totalMappedBindings: number;
  mappedControlCount: number;
  totalControlCount: number;
  activeCategories: Set<BindingCategoryId>;
}

/**
 * Classifies a Star Citizen action map name into a visual chart color category.
 */
export function categorizeActionMap(mapName: string, actionName = ''): BindingCategoryId {
  const m = mapName.toLowerCase();
  const a = actionName.toLowerCase();

  if (m.includes('turret') || m.includes('gunner')) return 'turret';
  if (m.includes('mining') || m.includes('salvage') || m.includes('tractor') || a.includes('mining') || a.includes('salvage')) {
    return 'mining';
  }
  if (
    m.includes('weapon') ||
    m.includes('missile') ||
    m.includes('target') ||
    m.includes('defensive') ||
    m.includes('countermeasure') ||
    a.includes('attack') ||
    a.includes('missile') ||
    a.includes('target') ||
    a.includes('decoy') ||
    a.includes('noise')
  ) {
    return 'combat';
  }
  if (
    m.includes('power') ||
    m.includes('radar') ||
    m.includes('scan') ||
    m.includes('ping') ||
    m.includes('mfd') ||
    m.includes('shield') ||
    m.includes('light') ||
    a.includes('power') ||
    a.includes('shield') ||
    a.includes('capacitor') ||
    a.includes('scan')
  ) {
    return 'power';
  }
  if (m.includes('view') || m.includes('camera') || m.includes('headtrack') || m.includes('foip') || a.includes('cam')) {
    return 'camera';
  }
  if (
    m.includes('spaceship') ||
    m.includes('ifcs') ||
    m.includes('flight') ||
    m.includes('quantum') ||
    m.includes('docking')
  ) {
    return 'flight';
  }
  if (
    m.includes('player') ||
    m.includes('vehicle') ||
    m.includes('ground') ||
    m.includes('eva') ||
    m.includes('zero_gravity') ||
    m.includes('prone') ||
    m.includes('seat')
  ) {
    return 'ground';
  }
  return 'misc';
}

/**
 * Generates a readable human title from an internal Star Citizen action name when no localization label is present.
 */
export function formatActionDisplayLabel(action: ActionBinding): string {
  if (action.label && action.label.trim()) {
    return action.label.trim();
  }
  return action.name
    .replace(/^v_/, '')
    .replace(/^pc_/, '')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, ch => ch.toUpperCase());
}

/**
 * Extracts compact chart markers ([M], [H], [DT], [ADD]) from a BindingInput.
 */
export function buildBindingMarkers(inp: BindingInput): string[] {
  const markers: string[] = [];
  if (inp.modifiers && inp.modifiers.length > 0) {
    markers.push(`[M:${inp.modifiers.map(m => m.toUpperCase()).join('+')}]`);
  }
  if (inp.activationMode === 'hold' || inp.activationMode === 'delayed_press') {
    markers.push('[H]');
  } else if (inp.activationMode === 'double_tap' || (inp.multiTap && inp.multiTap >= 2)) {
    markers.push('[DT]');
  }
  if (inp.bindType === 'addbind') {
    markers.push('[ADD]');
  }
  return markers;
}

/**
 * Extracts and maps every Star Citizen binding belonging to `xmlInstance` onto the given visual hardware template.
 */
export function buildVisualChartBindings(
  doc: ActionMapsDocument | null,
  xmlInstance: number,
  template: JoystickVisualTemplate,
  conflictReport?: ConflictReport | null
): VisualChartBindingData {
  // Build fast lookup for conflicts involving actions on this input
  const conflictLookup = new Map<string, 'fatal' | 'warning'>();
  if (conflictReport) {
    for (const c of conflictReport.conflicts) {
      if (c.severity !== 2 && c.severity !== 1) continue;
      const level: 'fatal' | 'warning' = c.severity === 2 ? 'fatal' : 'warning';
      const setIfHigher = (key: string) => {
        const prev = conflictLookup.get(key);
        if (!prev || (prev === 'warning' && level === 'fatal')) {
          conflictLookup.set(key, level);
        }
      };
      const sharedLower = c.sharedInput.toLowerCase();
      setIfHigher(`${c.sourceAction.toLowerCase()}::${sharedLower}`);
      if (c.targetAction) {
        setIfHigher(`${c.targetAction.toLowerCase()}::${sharedLower}`);
      }
    }
  }

  // 1. Collect all active bindings referencing xmlInstance
  const deviceBindings: MappedActionEntry[] = [];
  if (doc) {
    for (const [mapName, group] of Object.entries(doc.actionMaps)) {
      for (const action of Object.values(group.actions)) {
        for (const inp of action.inputs || []) {
          if (ConflictResolver.isUnboundPlaceholder(inp)) continue;

          let inst = extractJsInstanceFromInput(inp.input);
          if (inst === null && inp.devicePrefix) {
            const m = inp.devicePrefix.match(/^js(\d+)$/i);
            if (m) inst = parseInt(m[1], 10);
          }
          if (inst !== xmlInstance) continue;

          const key = (inp.hardwareKey || '').toLowerCase().trim();
          if (!key) continue;

          const conflictLevel = conflictLookup.get(
            `${action.name.toLowerCase()}::${inp.input.toLowerCase()}`
          );

          deviceBindings.push({
            mapName,
            action,
            displayLabel: formatActionDisplayLabel(action),
            rawInput: inp.input,
            hardwareKey: key,
            modifiers: inp.modifiers || [],
            markers: buildBindingMarkers(inp),
            category: categorizeActionMap(mapName, action.name),
            conflictLevel
          });
        }
      }
    }
  }

  // 2. Match bindings to template callout slots (track matched indices so none are dropped)
  const matchedIndices = new Set<number>();
  const activeCategories = new Set<BindingCategoryId>();

  const callouts: PopulatedControlCallout[] = template.controls.map(callout => {
    let totalBindings = 0;
    let highestConflict: 'fatal' | 'warning' | undefined;
    const categoriesPresent = new Set<BindingCategoryId>();

    const slots: PopulatedControlSlot[] = callout.slots.map(slot => {
      const slotKeySet = new Set(slot.matchKeys.map(k => k.toLowerCase()));
      const slotBindings: MappedActionEntry[] = [];

      deviceBindings.forEach((entry, idx) => {
        if (slotKeySet.has(entry.hardwareKey)) {
          slotBindings.push(entry);
          matchedIndices.add(idx);
          categoriesPresent.add(entry.category);
          activeCategories.add(entry.category);
          if (entry.conflictLevel === 'fatal') {
            highestConflict = 'fatal';
          } else if (entry.conflictLevel === 'warning' && !highestConflict) {
            highestConflict = 'warning';
          }
        }
      });

      totalBindings += slotBindings.length;
      return { slot, bindings: slotBindings };
    });

    return {
      callout,
      slots,
      totalBindings,
      highestConflict,
      categoriesPresent
    };
  });

  // 3. Collect any remaining bindings on this jsX that were not matched by a template slot
  const unchartedBindings: MappedActionEntry[] = [];
  deviceBindings.forEach((entry, idx) => {
    if (!matchedIndices.has(idx)) {
      unchartedBindings.push(entry);
      activeCategories.add(entry.category);
    }
  });

  const mappedControlCount = callouts.filter(c => c.totalBindings > 0).length;

  return {
    callouts,
    unchartedBindings,
    totalMappedBindings: deviceBindings.length,
    mappedControlCount,
    totalControlCount: callouts.length,
    activeCategories
  };
}
