import type {
  ActionMapsDocument,
  ControllerModule,
  ControllerRoleId,
  ModuleValidationResult,
  RigReadinessCategory,
  RigReadinessReport
} from '@sc-mapping/shared-types';
import { CatalogManager, moduleToDocument } from '@sc-mapping/parser';
import { ConflictResolver } from './ConflictResolver.js';

export interface RoleChecklistItem {
  id: string;
  label: string;
  /** Core safety essentials cannot be omitted even if overall coverage >= 80% */
  core: boolean;
  /** Any of these catalog action names satisfies this functional checklist item */
  anyOfActions: string[];
}

export interface RoleDefinition {
  id: ControllerRoleId;
  label: string;
  shortLabel: string;
  description: string;
  minCoveragePercent: number;
  checklist: RoleChecklistItem[];
}

export const MODULE_MIN_COVERAGE_PERCENT = 80;

/**
 * Real Star Citizen DirectInput hardwareKey syntax for joystick bindings.
 * Rejects legacy/synthetic placeholders like 'pitch', 'yaw', 'roll', 'throttle'.
 */
const VALID_DIRECTINPUT_JOYSTICK_KEY =
  /^(x|y|z|rotx|roty|rotz|slider[1-4]|button([1-9]|[1-9]\d|1[0-2]\d)|hat[1-4]_(up|down|left|right))$/i;

/**
 * Declarative functional role checklists validated against CatalogManager.
 */
export const ROLE_DEFINITIONS: Record<ControllerRoleId, RoleDefinition> = {
  'flight-primary': {
    id: 'flight-primary',
    label: 'Primary Flight Stick (3-Axis + Combat)',
    shortLabel: 'Flight Stick (3-Axis)',
    description: 'Standalone main flight stick covering Pitch, Yaw, Roll, weapons, targeting, countermeasures, and Master Modes.',
    minCoveragePercent: MODULE_MIN_COVERAGE_PERCENT,
    checklist: [
      { id: 'pitch', label: 'Pitch Axis', core: true, anyOfActions: ['v_pitch'] },
      { id: 'yaw', label: 'Yaw Axis', core: true, anyOfActions: ['v_yaw'] },
      { id: 'roll', label: 'Roll Axis', core: true, anyOfActions: ['v_roll'] },
      {
        id: 'fire_primary',
        label: 'Primary Weapon Fire',
        core: true,
        anyOfActions: ['v_attack_group1', 'v_attack_all', 'v_weapon_preset_fire_guns0', 'v_weapon_preset_attack']
      },
      {
        id: 'fire_secondary',
        label: 'Secondary Weapon Fire',
        core: false,
        anyOfActions: ['v_attack_group2', 'v_weapon_preset_fire_guns1']
      },
      {
        id: 'missiles',
        label: 'Missiles (Launch / Mode)',
        core: false,
        anyOfActions: ['v_weapon_toggle_launch_missile', 'v_weapon_launch_missile', 'v_toggle_missile_mode']
      },
      {
        id: 'targeting',
        label: 'Target Lock / Cycle',
        core: false,
        anyOfActions: ['v_target_lock_selected', 'v_target_under_reticle', 'v_target_cycle_hostile_fwd', 'v_target_cycle_all_fwd']
      },
      {
        id: 'countermeasures',
        label: 'Countermeasures (Decoy / Noise)',
        core: false,
        anyOfActions: [
          'v_weapon_countermeasure_decoy_launch',
          'v_weapon_countermeasure_noise_launch',
          'v_weapon_countermeasure_decoy_launch_panic'
        ]
      },
      {
        id: 'master_modes',
        label: 'Master Modes Cycle / Switch',
        core: false,
        anyOfActions: ['v_master_mode_cycle', 'v_master_mode_cycle_long', 'v_master_mode_set_scm', 'v_master_mode_set_nav']
      },
      {
        id: 'shields_or_power',
        label: 'Shields / Power / Gimbals',
        core: false,
        anyOfActions: [
          'v_shield_raise_level_forward',
          'v_shield_reset_level',
          'v_engineering_assignment_weapons_increase',
          'v_engineering_assignment_shields_increase',
          'v_engineering_assignment_engine_increase',
          'v_engineering_assignment_reset',
          'v_weapon_gimbals_state_toggle'
        ]
      }
    ]
  },
  'flight-primary-pedals': {
    id: 'flight-primary-pedals',
    label: 'Primary Flight Stick (Pedals-Paired)',
    shortLabel: 'Flight Stick (Pedals)',
    description: '2-axis flight stick (Pitch + Roll) plus full combat controls, delegating Yaw to dedicated rudder pedals.',
    minCoveragePercent: MODULE_MIN_COVERAGE_PERCENT,
    checklist: [
      { id: 'pitch', label: 'Pitch Axis', core: true, anyOfActions: ['v_pitch'] },
      { id: 'roll', label: 'Roll Axis', core: true, anyOfActions: ['v_roll'] },
      {
        id: 'fire_primary',
        label: 'Primary Weapon Fire',
        core: true,
        anyOfActions: ['v_attack_group1', 'v_attack_all', 'v_weapon_preset_fire_guns0', 'v_weapon_preset_attack']
      },
      {
        id: 'fire_secondary',
        label: 'Secondary Weapon Fire',
        core: false,
        anyOfActions: ['v_attack_group2', 'v_weapon_preset_fire_guns1']
      },
      {
        id: 'missiles',
        label: 'Missiles (Launch / Mode)',
        core: false,
        anyOfActions: ['v_weapon_toggle_launch_missile', 'v_weapon_launch_missile', 'v_toggle_missile_mode']
      },
      {
        id: 'targeting',
        label: 'Target Lock / Cycle',
        core: false,
        anyOfActions: ['v_target_lock_selected', 'v_target_under_reticle', 'v_target_cycle_hostile_fwd', 'v_target_cycle_all_fwd']
      },
      {
        id: 'countermeasures',
        label: 'Countermeasures (Decoy / Noise)',
        core: false,
        anyOfActions: [
          'v_weapon_countermeasure_decoy_launch',
          'v_weapon_countermeasure_noise_launch',
          'v_weapon_countermeasure_decoy_launch_panic'
        ]
      },
      {
        id: 'master_modes',
        label: 'Master Modes Cycle / Switch',
        core: false,
        anyOfActions: ['v_master_mode_cycle', 'v_master_mode_cycle_long', 'v_master_mode_set_scm', 'v_master_mode_set_nav']
      },
      {
        id: 'shields_or_power',
        label: 'Shields / Power / Gimbals',
        core: false,
        anyOfActions: [
          'v_shield_raise_level_forward',
          'v_shield_reset_level',
          'v_engineering_assignment_weapons_increase',
          'v_engineering_assignment_shields_increase',
          'v_engineering_assignment_engine_increase',
          'v_engineering_assignment_reset',
          'v_weapon_gimbals_state_toggle'
        ]
      }
    ]
  },
  'throttle-6dof': {
    id: 'throttle-6dof',
    label: 'Throttle / Off-Hand Stick (6DOF Strafe & Systems)',
    shortLabel: 'Throttle / 6DOF',
    description: 'Throttle, Omni-Throttle, or off-hand HOSAS stick covering longitudinal/lateral/vertical strafe, speed limiter, boost, brake, quantum, and ship systems.',
    minCoveragePercent: MODULE_MIN_COVERAGE_PERCENT,
    checklist: [
      {
        id: 'strafe_forward',
        label: 'Throttle / Forward-Back Strafe',
        core: true,
        anyOfActions: ['v_strafe_longitudinal', 'v_strafe_forward']
      },
      {
        id: 'strafe_lateral',
        label: 'Lateral Strafe (Left/Right)',
        core: false,
        anyOfActions: ['v_strafe_lateral', 'v_strafe_left', 'v_strafe_right']
      },
      {
        id: 'strafe_vertical',
        label: 'Vertical Strafe (Up/Down)',
        core: false,
        anyOfActions: ['v_strafe_vertical', 'v_strafe_up', 'v_strafe_down']
      },
      {
        id: 'speed_limiter',
        label: 'Speed Limiter Control',
        core: false,
        anyOfActions: [
          'v_ifcs_speed_limiter_abs',
          'v_ifcs_speed_limiter_rel',
          'v_ifcs_speed_limiter_increment',
          'v_ifcs_speed_limiter_up',
          'v_ifcs_speed_limiter_toggle'
        ]
      },
      { id: 'boost', label: 'Boost / Afterburner', core: true, anyOfActions: ['v_afterburner'] },
      { id: 'spacebrake', label: 'Spacebrake', core: true, anyOfActions: ['v_space_brake'] },
      {
        id: 'decoupled',
        label: 'Decoupled Flight Mode',
        core: false,
        anyOfActions: ['v_ifcs_vector_decoupling_toggle', 'v_ifcs_vector_decoupling_on']
      },
      {
        id: 'landing_vtol',
        label: 'Landing Gear / VTOL / ATC',
        core: false,
        anyOfActions: ['v_toggle_landing_system', 'v_vtol_toggle', 'v_atc_request', 'v_autoland']
      },
      {
        id: 'quantum',
        label: 'Quantum Drive Engage / Mode',
        core: false,
        anyOfActions: ['v_toggle_qdrive_engagement', 'v_toggle_quantum_mode', 'v_master_mode_cycle_long']
      },
      {
        id: 'ship_systems',
        label: 'Ship Systems (Power / Lights / Scan)',
        core: false,
        anyOfActions: [
          'v_flightready',
          'v_power_toggle',
          'v_power_toggle_thrusters',
          'v_power_toggle_weapons',
          'v_power_toggle_shields',
          'v_lights',
          'v_invoke_ping',
          'v_toggle_scan_mode'
        ]
      }
    ]
  },
  'pedals-yaw': {
    id: 'pedals-yaw',
    label: 'Rudder Pedals (Yaw + Toe Brakes)',
    shortLabel: 'Pedals (Yaw)',
    description: 'Flight rudder pedals mapped to Ship Yaw with differential toe brakes for Spacebrake and Boost.',
    minCoveragePercent: MODULE_MIN_COVERAGE_PERCENT,
    checklist: [
      { id: 'yaw', label: 'Rudder Yaw Axis', core: true, anyOfActions: ['v_yaw'] },
      {
        id: 'left_toe_brake',
        label: 'Left Toe Brake (Spacebrake / Strafe)',
        core: false,
        anyOfActions: ['v_space_brake', 'v_strafe_down', 'v_strafe_back']
      },
      {
        id: 'right_toe_brake',
        label: 'Right Toe Brake (Boost / Strafe)',
        core: false,
        anyOfActions: ['v_afterburner', 'v_strafe_up', 'v_strafe_forward']
      }
    ]
  },
  'pedals-roll': {
    id: 'pedals-roll',
    label: 'Rudder Pedals (Roll + Toe Brakes)',
    shortLabel: 'Pedals (Roll)',
    description: 'HOSAS-style rudder pedals mapped to Ship Roll (freeing stick twist) with toe brakes for Spacebrake and Boost.',
    minCoveragePercent: MODULE_MIN_COVERAGE_PERCENT,
    checklist: [
      { id: 'roll', label: 'Rudder Roll Axis', core: true, anyOfActions: ['v_roll'] },
      {
        id: 'left_toe_brake',
        label: 'Left Toe Brake (Spacebrake / Strafe)',
        core: false,
        anyOfActions: ['v_space_brake', 'v_strafe_down', 'v_strafe_back']
      },
      {
        id: 'right_toe_brake',
        label: 'Right Toe Brake (Boost / Strafe)',
        core: false,
        anyOfActions: ['v_afterburner', 'v_strafe_up', 'v_strafe_forward']
      }
    ]
  },
  custom: {
    id: 'custom',
    label: 'Custom / Imported Controller',
    shortLabel: 'Custom (Imported)',
    description: 'Controller imported directly from an active Star Citizen XML profile without assigning a fixed starter role.',
    minCoveragePercent: 0,
    checklist: []
  }
};

export const ROLE_DEFINITION_LIST: RoleDefinition[] = Object.values(ROLE_DEFINITIONS).filter(
  r => r.id !== 'custom'
);

export interface ValidateModuleOptions {
  /** Optional catalog manager instance (defaults to canonical game-extracted catalog) */
  catalogManager?: CatalogManager;
  /** Optional verified hardwareKey allowlist for the module's hardwareFamily */
  allowedHardwareKeys?: Set<string>;
}

/**
 * Checks whether a single hardwareKey token is a valid Star Citizen DirectInput joystick input.
 */
export function isValidDirectInputJoystickKey(hardwareKey: string): boolean {
  return VALID_DIRECTINPUT_JOYSTICK_KEY.test(hardwareKey.trim());
}

/**
 * Runs the Completeness Gate on a ControllerModule:
 * 1. 100% of present actions must exist in the live Star Citizen catalog
 * 2. 100% of present inputs must be real DirectInput joystick keys (and exist on the hardware family when supplied)
 * 3. 0 Fatal (Severity 2) conflicts in ConflictResolver
 * 4. >= 80% coverage of the assigned Role checklist AND all core safety essentials satisfied
 */
export function validateControllerModule(
  module: ControllerModule,
  options: ValidateModuleOptions = {}
): ModuleValidationResult {
  const catalog = options.catalogManager ?? new CatalogManager();
  const roleDef = ROLE_DEFINITIONS[module.role];
  const reasons: string[] = [];

  const invalidActions: Array<{ mapName: string; actionName: string }> = [];
  const invalidHardwareKeysSet = new Set<string>();
  const boundActionNames = new Set<string>();

  for (const [mapName, group] of Object.entries(module.actionMaps)) {
    const catalogMap = catalog.getActionMap(mapName);

    for (const [actionName, action] of Object.entries(group.actions)) {
      const activeInputs = (action.inputs || []).filter(
        inp => inp.hardwareKey && inp.hardwareKey.trim().length > 0
      );
      if (activeInputs.length === 0) continue;

      const actionLower = actionName.toLowerCase();
      boundActionNames.add(actionLower);

      // Verify action exists in catalog (preferring exact map match, falling back to global catalog entry)
      const mapHasAction = catalogMap
        ? catalogMap.actions.some(a => a.name.toLowerCase() === actionLower)
        : false;
      const globalEntry = catalog.getActionEntry(actionName);

      if (!mapHasAction && !globalEntry) {
        invalidActions.push({ mapName, actionName });
      }

      for (const inp of activeInputs) {
        const keyLower = inp.hardwareKey.trim().toLowerCase();
        if (!isValidDirectInputJoystickKey(keyLower)) {
          invalidHardwareKeysSet.add(inp.hardwareKey);
        } else if (
          options.allowedHardwareKeys &&
          options.allowedHardwareKeys.size > 0 &&
          !options.allowedHardwareKeys.has(keyLower)
        ) {
          invalidHardwareKeysSet.add(inp.hardwareKey);
        }
      }
    }
  }

  // Evaluate conflicts on the isolated normalized module
  const moduleDoc = moduleToDocument(module, 1);
  const conflictReport = ConflictResolver.auditDocument(moduleDoc, { deviceFilter: 'js' });
  const obsoleteConflicts = conflictReport.conflicts.filter(
    c => c.conflictType === 'deprecated' || c.conflictType === 'obsolete_collision'
  );

  // Evaluate Role Checklist coverage
  const missingCoreItems: string[] = [];
  const missingChecklistItems: string[] = [];
  let satisfiedChecklistCount = 0;

  for (const item of roleDef.checklist) {
    const satisfied = item.anyOfActions.some(a => boundActionNames.has(a.toLowerCase()));
    if (satisfied) {
      satisfiedChecklistCount++;
    } else {
      missingChecklistItems.push(item.label);
      if (item.core) {
        missingCoreItems.push(item.label);
      }
    }
  }

  const totalChecklistCount = roleDef.checklist.length;
  const coveragePercent =
    totalChecklistCount > 0 ? Math.round((satisfiedChecklistCount / totalChecklistCount) * 100) : 100;

  if (module.role === 'custom') {
    reasons.push(
      'Custom / Imported controllers must be assigned a standard role before saving as a complete reusable module.'
    );
  }

  if (invalidActions.length > 0) {
    reasons.push(
      `${invalidActions.length} action(s) are not in the current Star Citizen catalog (${invalidActions
        .slice(0, 3)
        .map(a => a.actionName)
        .join(', ')}).`
    );
  }
  const invalidHardwareKeys = Array.from(invalidHardwareKeysSet);
  if (invalidHardwareKeys.length > 0) {
    reasons.push(
      `${invalidHardwareKeys.length} input(s) are not valid DirectInput controls for this hardware (${invalidHardwareKeys
        .slice(0, 4)
        .join(', ')}).`
    );
  }
  if (conflictReport.fatalCount > 0) {
    reasons.push(`Contains ${conflictReport.fatalCount} Fatal conflict(s) that must be resolved.`);
  }
  if (obsoleteConflicts.length > 0) {
    const names = Array.from(new Set(obsoleteConflicts.map(c => c.deprecatedAction || c.sourceAction)));
    reasons.push(
      `Contains ${obsoleteConflicts.length} obsolete/deprecated action(s) (${names.slice(0, 3).join(', ')}).`
    );
  }
  if (missingCoreItems.length > 0) {
    reasons.push(`Missing core role essentials: ${missingCoreItems.join(', ')}.`);
  }
  if (coveragePercent < roleDef.minCoveragePercent) {
    reasons.push(
      `Role coverage is ${coveragePercent}% (requires at least ${roleDef.minCoveragePercent}%).`
    );
  }

  const passed =
    module.role !== 'custom' &&
    invalidActions.length === 0 &&
    invalidHardwareKeys.length === 0 &&
    conflictReport.fatalCount === 0 &&
    obsoleteConflicts.length === 0 &&
    missingCoreItems.length === 0 &&
    coveragePercent >= roleDef.minCoveragePercent;

  return {
    passed,
    status: passed ? 'complete' : 'draft',
    coveragePercent,
    requiredThresholdPercent: roleDef.minCoveragePercent,
    satisfiedChecklistCount,
    totalChecklistCount,
    missingCoreItems,
    missingChecklistItems,
    invalidActions,
    invalidHardwareKeys,
    fatalConflictCount: conflictReport.fatalCount,
    warningConflictCount: conflictReport.warningCount,
    reasons
  };
}

/**
 * Evaluates whole-cockpit flight readiness across a combined ActionMapsDocument.
 */
export function evaluateRigReadiness(doc: ActionMapsDocument): RigReadinessReport {
  const boundActions = new Set<string>();
  for (const group of Object.values(doc.actionMaps)) {
    for (const [actionName, action] of Object.entries(group.actions)) {
      const hasBoundJs = (action.inputs || []).some(
        inp =>
          inp.hardwareKey &&
          inp.hardwareKey.trim().length > 0 &&
          (inp.devicePrefix || '').toLowerCase().startsWith('js')
      );
      if (hasBoundJs) {
        boundActions.add(actionName.toLowerCase());
      }
    }
  }

  const checks: Array<{
    id: string;
    label: string;
    essential: boolean;
    anyOf: string[];
    legacyAliases?: string[];
    buildHint: (bound: Set<string>, matchedLegacy: string[]) => string;
  }> = [
    {
      id: 'pitch',
      label: 'Pitch',
      essential: true,
      anyOf: ['v_pitch', 'v_pitch_up', 'v_pitch_down'],
      buildHint: () =>
        'No joystick input bound to Pitch (v_pitch). Bind v_pitch on your primary flight stick or add a Flight Stick module.'
    },
    {
      id: 'roll',
      label: 'Roll',
      essential: true,
      anyOf: ['v_roll', 'v_roll_left', 'v_roll_right'],
      buildHint: () =>
        'No joystick input bound to Roll (v_roll). Bind v_roll on your flight stick or add a Roll Pedals / Flight Stick module.'
    },
    {
      id: 'yaw',
      label: 'Yaw',
      essential: true,
      anyOf: ['v_yaw', 'v_yaw_left', 'v_yaw_right'],
      buildHint: () =>
        'No joystick input bound to Yaw (v_yaw). Bind v_yaw on a 3-Axis Flight Stick or add a Rudder Pedals (Yaw) module.'
    },
    {
      id: 'strafe_forward',
      label: 'Throttle / Forward Strafe',
      essential: true,
      anyOf: ['v_strafe_longitudinal', 'v_strafe_forward'],
      legacyAliases: ['v_strafe_longitudinal_abs_rel'],
      buildHint: (_bound, matchedLegacy) =>
        matchedLegacy.length > 0
          ? `No joystick input bound to current action v_strafe_longitudinal or v_strafe_forward. Your profile binds legacy action ${matchedLegacy.join(', ')} (deprecated since Alpha 3.20) — rebind that axis to v_strafe_longitudinal.`
          : 'No joystick input bound to Throttle / Forward-Back Strafe (v_strafe_longitudinal or v_strafe_forward). Bind it on your throttle/6DOF stick or add a Throttle / 6DOF module.'
    },
    {
      id: 'strafe_6dof',
      label: 'Lateral & Vertical Strafe',
      essential: false,
      anyOf: [
        'v_strafe_lateral',
        'v_strafe_vertical',
        'v_strafe_left',
        'v_strafe_right',
        'v_strafe_up',
        'v_strafe_down'
      ],
      buildHint: () =>
        'No joystick input bound to Lateral or Vertical Strafe (v_strafe_lateral, v_strafe_vertical, or directional strafe). Bind on a 6DOF stick, throttle ministick/hat, or add a Throttle / 6DOF module.'
    },
    {
      id: 'boost_brake',
      label: 'Boost & Spacebrake',
      essential: true,
      anyOf: ['v_afterburner', 'v_space_brake'],
      buildHint: bound => {
        const hasBoost = bound.has('v_afterburner');
        const hasBrake = bound.has('v_space_brake');
        if (hasBoost && !hasBrake) {
          return 'Boost (v_afterburner) is bound, but Spacebrake (v_space_brake) has no joystick input.';
        }
        if (!hasBoost && hasBrake) {
          return 'Spacebrake (v_space_brake) is bound, but Boost / Afterburner (v_afterburner) has no joystick input.';
        }
        return 'No joystick input bound to Boost (v_afterburner) or Spacebrake (v_space_brake). Bind both on your throttle, off-hand stick, or pedals.';
      }
    },
    {
      id: 'weapons',
      label: 'Weapons & Missiles',
      essential: true,
      anyOf: [
        'v_attack_group1',
        'v_attack_all',
        'v_weapon_preset_fire_guns0',
        'v_weapon_preset_attack',
        'v_weapon_toggle_launch_missile',
        'v_weapon_launch_missile'
      ],
      buildHint: () =>
        'No joystick input bound to Primary Weapons (v_attack_group1 / v_weapon_preset_fire_guns0) or Missiles (v_weapon_toggle_launch_missile).'
    },
    {
      id: 'targeting',
      label: 'Targeting',
      essential: false,
      anyOf: [
        'v_target_lock_selected',
        'v_target_under_reticle',
        'v_target_cycle_hostile_fwd',
        'v_target_cycle_all_fwd'
      ],
      buildHint: () =>
        'No joystick input bound to Target Lock or Cycling (v_target_lock_selected, v_target_under_reticle, or v_target_cycle_hostile_fwd).'
    },
    {
      id: 'defensive',
      label: 'Countermeasures & Shields',
      essential: false,
      anyOf: [
        'v_weapon_countermeasure_decoy_launch',
        'v_weapon_countermeasure_noise_launch',
        'v_weapon_countermeasure_decoy_launch_panic',
        'v_shield_raise_level_forward',
        'v_shield_reset_level'
      ],
      buildHint: () =>
        'No joystick input bound to Countermeasures (v_weapon_countermeasure_decoy_launch / noise) or Shields (v_shield_raise_level_forward).'
    },
    {
      id: 'modes_quantum',
      label: 'Master Modes, Quantum & Landing',
      essential: false,
      anyOf: [
        'v_master_mode_cycle',
        'v_master_mode_cycle_long',
        'v_master_mode_set_scm',
        'v_master_mode_set_nav',
        'v_toggle_qdrive_engagement',
        'v_toggle_landing_system'
      ],
      legacyAliases: ['v_toggle_quantum_mode'],
      buildHint: (_bound, matchedLegacy) =>
        matchedLegacy.length > 0
          ? `No joystick input bound to current Master Mode / Quantum / Landing actions. Your profile binds legacy action ${matchedLegacy.join(', ')} (superseded in Alpha 3.23) — rebind to v_master_mode_cycle_long or v_toggle_landing_system.`
          : 'No joystick input bound to Master Modes (v_master_mode_cycle), Quantum Drive (v_toggle_qdrive_engagement), or Landing Gear (v_toggle_landing_system).'
    }
  ];

  const categories: RigReadinessCategory[] = checks.map(c => {
    const matchedActions = c.anyOf.filter(a => boundActions.has(a.toLowerCase()));
    const matchedLegacy = (c.legacyAliases || []).filter(a => boundActions.has(a.toLowerCase()));
    // For boost_brake specifically, require BOTH v_afterburner and v_space_brake for full green
    const satisfied =
      c.id === 'boost_brake'
        ? boundActions.has('v_afterburner') && boundActions.has('v_space_brake')
        : matchedActions.length > 0;
    return {
      id: c.id,
      label: c.label,
      satisfied,
      essential: c.essential,
      matchedActions,
      hint: c.buildHint(boundActions, matchedLegacy)
    };
  });

  const satisfiedCount = categories.filter(c => c.satisfied).length;
  const essentialComplete = categories.filter(c => c.essential).every(c => c.satisfied);
  const scorePercent = Math.round((satisfiedCount / categories.length) * 100);

  return {
    scorePercent,
    essentialComplete,
    categories
  };
}
