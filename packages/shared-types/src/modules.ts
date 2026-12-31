import type { ActionMapGroup, JoystickDeviceOption } from './actionmaps.js';

/**
 * Electrical / DirectInput hardware identity.
 * Physical variants that share identical button, hat, and axis numbering
 * (e.g. VKB Gladiator NXT EVO Right, Left, and Omni-Throttle OTA) share one family.
 */
export type HardwareFamilyId =
  | 'vkb-gladiator-nxt-evo-scg'
  | 'virpil-constellation-alpha'
  | 'tm-warthog-stick'
  | 'tm-warthog-throttle'
  | 'tm-t16000m'
  | 'tm-twcs-throttle'
  | 'logitech-x56-stick'
  | 'logitech-x56-throttle'
  | 'saitek-rudder-pedals'
  | 'generic-joystick';

/**
 * Functional role a single-device controller module fulfills inside a combined rig.
 */
export type ControllerRoleId =
  | 'flight-primary'
  | 'flight-primary-pedals'
  | 'throttle-6dof'
  | 'pedals-yaw'
  | 'pedals-roll'
  | 'custom';

/**
 * How closely a module's hardware matches a target physical controller variant.
 */
export type HardwareCompatibilityLevel =
  | 'exact'
  | 'same-family'
  | 'same-family-handed'
  | 'incompatible';

/**
 * Origin / publication tier of a controller module.
 */
export type ModuleSource =
  | 'verified-starter'
  | 'local-saved'
  | 'local-draft'
  | 'community'
  | 'workspace-current';

export type ExternalSoftwareRequirement =
  | 'none'
  | 'vkbdevcfg'
  | 'joystick-gremlin'
  | 'target';

/**
 * Optional axis/inversion adaptation preset for physical ergonomics variants
 * sharing the same electrical hardwareFamily (e.g. VKB EVO Left <-> Omni-Throttle 45°).
 */
export interface AxisAdaptationPreset {
  id: string;
  label: string;
  description: string;
  /** Physical variant IDs this adaptation is designed for (e.g. ['vkb-gladiator-evo-omni']) */
  applicableVariants?: string[];
  /** Axis inversions to apply/override on the target device's <options> */
  inversionOverrides?: Record<string, boolean>;
  /** Optional physical hardwareKey swaps (e.g. { y: 'rotz', rotz: 'y' }) */
  keySwaps?: Record<string, string>;
}

/**
 * Single-device Star Citizen binding module normalized to js1_ / instance=1.
 * Can be combined with other modules across js1..jsN into one complete ActionMapsDocument.
 */
export interface ControllerModule {
  id: string;
  schemaVersion: 1;
  name: string;
  description: string;
  role: ControllerRoleId;
  hardwareFamily: HardwareFamilyId;
  /** Visual template / physical variant this module was primarily authored for */
  preferredVariantId: string;
  /** All visual template / physical variant IDs that can directly use this module */
  compatibleVariantIds: string[];
  source: ModuleSource;
  /** Enforced by ModuleValidator: only 'complete' modules may be published/shared */
  status: 'complete' | 'draft';
  author: string;
  /** Target Star Citizen release branch (e.g. 'sc-alpha-5.0.0') */
  targetGameBranch: string;
  requiresExternalSoftware: ExternalSoftwareRequirement;
  /** Normalized device options block (instance is always 1 inside a stored module) */
  deviceOptions: JoystickDeviceOption;
  /** Scoped action maps containing only inputs for js1_ */
  actionMaps: Record<string, ActionMapGroup>;
  /** Optional variant ergonomics adaptation presets */
  axisAdaptations?: AxisAdaptationPreset[];
  /** Pilot notes, ergonomic tips, or hardware assumptions */
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

/**
 * Result of running the Completeness Gate (ModuleValidator) on a ControllerModule.
 */
export interface ModuleValidationResult {
  passed: boolean;
  status: 'complete' | 'draft';
  coveragePercent: number;
  requiredThresholdPercent: number;
  satisfiedChecklistCount: number;
  totalChecklistCount: number;
  missingCoreItems: string[];
  missingChecklistItems: string[];
  invalidActions: Array<{ mapName: string; actionName: string }>;
  invalidHardwareKeys: string[];
  fatalConflictCount: number;
  warningConflictCount: number;
  reasons: string[];
}

/**
 * Overlap resolution mode when 2+ slots in a combined rig bind the same SC action.
 */
export type OverlapResolutionStrategy = 'addbind' | 'prefer-slot';

export interface OverlapResolutionChoice {
  strategy: OverlapResolutionStrategy;
  /** Required when strategy === 'prefer-slot': the 1-based target slot instance to keep */
  preferredSlotInstance?: number;
}

/**
 * One assigned controller slot in the Rig Combiner.
 */
export interface RigSlotAssignment {
  /** Target Star Citizen joystick instance (1-based: js1, js2, js3...) */
  slotInstance: number;
  module: ControllerModule;
  /** Target physical variant the user actually owns (e.g. 'vkb-gladiator-evo-omni') */
  targetVariantId?: string;
  /** Optional physical Product name override when assigning a hardware-family module to a specific variant */
  targetProductName?: string;
  /** Optional axis adaptation preset ID applied to this slot */
  activeAdaptationId?: string;
}

/**
 * Diagnostic describing an SC action bound by two or more slots in a combined rig.
 */
export interface ActionOverlapItem {
  key: string; // `${mapName}::${actionName}`
  mapName: string;
  actionName: string;
  actionLabel: string;
  isAnalogAxis: boolean;
  slots: Array<{
    slotInstance: number;
    moduleId: string;
    moduleName: string;
    productName: string;
    inputs: string[];
  }>;
}

/**
 * Cockpit flight-readiness check across an entire combined ActionMapsDocument.
 */
export interface RigReadinessCategory {
  id: string;
  label: string;
  satisfied: boolean;
  essential: boolean;
  matchedActions: string[];
  hint: string;
}

export interface RigReadinessReport {
  scorePercent: number;
  essentialComplete: boolean;
  categories: RigReadinessCategory[];
}

/**
 * Persisted local rig recipe (references modules by ID).
 */
export interface SavedRigPreset {
  id: string;
  name: string;
  profileName: string;
  slots: Array<{
    slotInstance: number;
    moduleId: string;
    targetVariantId?: string;
    activeAdaptationId?: string;
  }>;
  overlapResolutions?: Record<string, OverlapResolutionChoice>;
  createdAt: string;
  updatedAt: string;
}
