import type {
  ActionMapGroup,
  ActivationMode,
  BindingInput,
  ControllerModule
} from '@sc-mapping/shared-types';
import { CatalogManager, GAME_METADATA } from '@sc-mapping/parser';

interface RawActionSpec {
  map: string;
  action: string;
  key: string;
  activationMode?: ActivationMode;
  modifiers?: string[];
}

function buildActionMapsFromSpecs(specs: RawActionSpec[]): Record<string, ActionMapGroup> {
  const maps: Record<string, ActionMapGroup> = {};
  const catalog = new CatalogManager();

  for (const spec of specs) {
    if (!maps[spec.map]) {
      const catMap = catalog.getActionMap(spec.map);
      maps[spec.map] = {
        name: spec.map,
        label: catMap?.label || spec.map,
        actions: {}
      };
    }

    const modPrefix = spec.modifiers && spec.modifiers.length > 0 ? `${spec.modifiers.join('+')}+` : '';
    const input: BindingInput = {
      input: `${modPrefix}js1_${spec.key}`,
      devicePrefix: 'js1',
      hardwareKey: spec.key,
      modifiers: spec.modifiers && spec.modifiers.length > 0 ? [...spec.modifiers] : undefined,
      activationMode: spec.activationMode,
      bindType: 'rebind'
    };

    const existing = maps[spec.map].actions[spec.action];
    if (existing) {
      existing.inputs.push({ ...input, bindType: 'addbind' });
    } else {
      const entry = catalog.getActionEntry(spec.action);
      maps[spec.map].actions[spec.action] = {
        name: spec.action,
        label: entry?.label || spec.action,
        description: entry?.description,
        inputs: [input]
      };
    }
  }

  return maps;
}

const STARTER_TIMESTAMP = '2026-12-30T00:00:00.000Z';

const VKB_R_SHARED_COMBAT_SPECS: RawActionSpec[] = [
  // Main Dual-Stage Trigger
  { map: 'spaceship_weapons', action: 'v_attack_group1', key: 'button1', activationMode: 'press' },
  { map: 'spaceship_weapons', action: 'v_attack_group2', key: 'button2', activationMode: 'press' },
  // Rapid-Fire Trigger (Up/Down)
  { map: 'spaceship_weapons', action: 'v_weapon_gimbals_state_toggle', key: 'button21', activationMode: 'press' },
  { map: 'spaceship_weapons', action: 'v_weapon_staggered_fire_toggle', key: 'button22', activationMode: 'press' },
  // Red Button A2, Side Index B1, Pinkie D1
  { map: 'spaceship_missiles', action: 'v_weapon_toggle_launch_missile', key: 'button3', activationMode: 'press' },
  { map: 'spaceship_movement', action: 'v_master_mode_cycle', key: 'button4', activationMode: 'press' },
  { map: 'seat_general', action: 'v_toggle_missile_mode', key: 'button5', activationMode: 'press' },
  // Hat A3 (Middle Head): Targeting
  { map: 'spaceship_targeting_advanced', action: 'v_target_under_reticle', key: 'button6', activationMode: 'press' },
  { map: 'spaceship_targeting_advanced', action: 'v_target_cycle_hostile_fwd', key: 'button7', activationMode: 'press' },
  { map: 'spaceship_targeting', action: 'v_target_unlock', key: 'button8', activationMode: 'press' },
  { map: 'spaceship_targeting_advanced', action: 'v_target_cycle_all_fwd', key: 'button9', activationMode: 'press' },
  { map: 'spaceship_targeting', action: 'v_target_lock_selected', key: 'button10', activationMode: 'press' },
  // Hat A4 (Upper Head): Engineering Power Assignments + Missile Cycle
  { map: 'spaceship_power', action: 'v_engineering_assignment_weapons_increase', key: 'button11', activationMode: 'press' },
  { map: 'spaceship_power', action: 'v_engineering_assignment_shields_increase', key: 'button12', activationMode: 'press' },
  { map: 'spaceship_power', action: 'v_engineering_assignment_reset', key: 'button13', activationMode: 'press' },
  { map: 'spaceship_power', action: 'v_engineering_assignment_engine_increase', key: 'button14', activationMode: 'press' },
  { map: 'spaceship_missiles', action: 'v_weapon_increase_max_missiles', key: 'button15', activationMode: 'press' },
  // Thumb Hat C1: Countermeasures
  { map: 'spaceship_defensive', action: 'v_weapon_countermeasure_decoy_launch', key: 'button16', activationMode: 'press' },
  { map: 'spaceship_defensive', action: 'v_weapon_countermeasure_decoy_burst_increase', key: 'button17', activationMode: 'press' },
  { map: 'spaceship_defensive', action: 'v_weapon_countermeasure_noise_launch', key: 'button18', activationMode: 'press' },
  { map: 'spaceship_defensive', action: 'v_weapon_countermeasure_decoy_burst_decrease', key: 'button19', activationMode: 'press' },
  { map: 'spaceship_defensive', action: 'v_weapon_countermeasure_decoy_launch_panic', key: 'button20', activationMode: 'press' },
  // POV Hat A1: Shield Distribution + Push Reset
  { map: 'spaceship_defensive', action: 'v_shield_raise_level_forward', key: 'hat1_up', activationMode: 'press' },
  { map: 'spaceship_defensive', action: 'v_shield_raise_level_right', key: 'hat1_right', activationMode: 'press' },
  { map: 'spaceship_defensive', action: 'v_shield_raise_level_back', key: 'hat1_down', activationMode: 'press' },
  { map: 'spaceship_defensive', action: 'v_shield_raise_level_left', key: 'hat1_left', activationMode: 'press' },
  { map: 'spaceship_defensive', action: 'v_shield_reset_level', key: 'button30', activationMode: 'press' },
  // Base Buttons F1–F3
  { map: 'spaceship_movement', action: 'v_flight_advanced_hud_toggle', key: 'button27', activationMode: 'press' },
  { map: 'spaceship_targeting', action: 'v_look_ahead_enable', key: 'button28', activationMode: 'press' },
  { map: 'spaceship_movement', action: 'v_ifcs_toggle_esp', key: 'button29', activationMode: 'press' }
];

/**
 * Verified Day-1 Starter Controller Modules.
 * Every module uses 100% live Star Citizen catalog action names, verified DirectInput controls
 * from joystickLayouts.ts, 0 Fatal conflicts, and passes the >=80% Role Completeness Gate.
 */
export const STARTER_CONTROLLER_MODULES: ControllerModule[] = [
  // 1. VKB Gladiator NXT EVO — 3-Axis Flight & Combat
  {
    id: 'starter-vkb-evo-r-flight-3axis',
    schemaVersion: 1,
    name: 'VKB Gladiator NXT EVO — 3-Axis Flight & Combat',
    description:
      'Complete standalone 3-axis space combat stick role (assignable to VKB EVO Right, Left, or Omni-Throttle): Pitch (Y), Yaw (X), Roll (Twist Z), dual-stage weapons, targeting, countermeasures, shields, power, and Master Modes.',
    role: 'flight-primary',
    hardwareFamily: 'vkb-gladiator-nxt-evo-scg',
    preferredVariantId: 'vkb-gladiator-evo-r',
    compatibleVariantIds: ['vkb-gladiator-evo-r', 'vkb-gladiator-evo-l', 'vkb-gladiator-evo-omni'],
    source: 'verified-starter',
    status: 'complete',
    author: 'SCBind Verified Starter',
    targetGameBranch: GAME_METADATA.gameBranch,
    requiresExternalSoftware: 'none',
    deviceOptions: {
      type: 'joystick',
      instance: 1,
      productName: 'VKBsim Gladiator EVO R {0200231D-0000-0000-0000-504944564944}',
      inversions: {
        flight_move_pitch: false,
        flight_move_yaw: false,
        flight_move_roll: false
      }
    },
    actionMaps: buildActionMapsFromSpecs([
      { map: 'spaceship_movement', action: 'v_pitch', key: 'y' },
      { map: 'spaceship_movement', action: 'v_yaw', key: 'x' },
      { map: 'spaceship_movement', action: 'v_roll', key: 'rotz' },
      ...VKB_R_SHARED_COMBAT_SPECS
    ]),
    axisAdaptations: [
      {
        id: 'airplane-roll-x-yaw-twist',
        label: 'Classic Flight-Sim Swap (Roll on X, Yaw on Twist)',
        description: 'Swaps X and Twist Z so lateral stick deflection rolls and wrist twist yaws.',
        applicableVariants: ['vkb-gladiator-evo-r', 'vkb-gladiator-evo-l', 'vkb-gladiator-evo-omni'],
        keySwaps: { x: 'rotz', rotz: 'x' }
      }
    ],
    notes:
      'Default space-sim layout puts Yaw on X for precision gunnery and Roll on Twist Z. Compatible with any VKB EVO SCG variant (Right, Left, or Omni); toggle the Classic Flight-Sim adaptation to swap X and Twist Z.',
    createdAt: STARTER_TIMESTAMP,
    updatedAt: STARTER_TIMESTAMP
  },

  // 2. VKB Gladiator NXT EVO — Pedals-Paired Flight & Combat
  {
    id: 'starter-vkb-evo-r-flight-pedals',
    schemaVersion: 1,
    name: 'VKB Gladiator NXT EVO — Pedals-Paired Flight & Combat',
    description:
      'SCG Premium combat stick role (assignable to VKB EVO Right, Left, or Omni-Throttle) mapped to Pitch (Y) and Roll (X) with Twist free so dedicated rudder pedals cleanly own Yaw without axis overlap.',
    role: 'flight-primary-pedals',
    hardwareFamily: 'vkb-gladiator-nxt-evo-scg',
    preferredVariantId: 'vkb-gladiator-evo-r',
    compatibleVariantIds: ['vkb-gladiator-evo-r', 'vkb-gladiator-evo-l', 'vkb-gladiator-evo-omni'],
    source: 'verified-starter',
    status: 'complete',
    author: 'SCBind Verified Starter',
    targetGameBranch: GAME_METADATA.gameBranch,
    requiresExternalSoftware: 'none',
    deviceOptions: {
      type: 'joystick',
      instance: 1,
      productName: 'VKBsim Gladiator EVO R {0200231D-0000-0000-0000-504944564944}',
      inversions: {
        flight_move_pitch: false,
        flight_move_roll: false
      }
    },
    actionMaps: buildActionMapsFromSpecs([
      { map: 'spaceship_movement', action: 'v_pitch', key: 'y' },
      { map: 'spaceship_movement', action: 'v_roll', key: 'x' },
      ...VKB_R_SHARED_COMBAT_SPECS
    ]),
    notes: 'Pair with Saitek Rudder Pedals (Yaw) or any rudder pedal module.',
    createdAt: STARTER_TIMESTAMP,
    updatedAt: STARTER_TIMESTAMP
  },

  // 3. VKB Gladiator NXT EVO — 6DOF Strafe & Systems
  {
    id: 'starter-vkb-evo-l-omni-6dof',
    schemaVersion: 1,
    name: 'VKB Gladiator NXT EVO — 6DOF Strafe & Systems',
    description:
      '6DOF throttle/strafe role for any VKB Gladiator NXT EVO SCG stick (Omni-Throttle OTA, upright Left, or Right): longitudinal/lateral/vertical strafe, speed limiter, boost/brake, decoupled, landing, scan, power, and quantum.',
    role: 'throttle-6dof',
    hardwareFamily: 'vkb-gladiator-nxt-evo-scg',
    preferredVariantId: 'vkb-gladiator-evo-omni',
    compatibleVariantIds: ['vkb-gladiator-evo-omni', 'vkb-gladiator-evo-l', 'vkb-gladiator-evo-r'],
    source: 'verified-starter',
    status: 'complete',
    author: 'SCBind Verified Starter',
    targetGameBranch: GAME_METADATA.gameBranch,
    requiresExternalSoftware: 'none',
    deviceOptions: {
      type: 'joystick',
      instance: 1,
      productName: 'VKBsim Gladiator EVO L OTA {0201231D-0000-0000-0000-504944564944}',
      inversions: {
        flight_strafe_longitudinal: false,
        flight_strafe_lateral: false,
        flight_strafe_vertical: true
      }
    },
    actionMaps: buildActionMapsFromSpecs([
      // 6DOF Gimbal Strafe + Base Throttle Slider
      { map: 'spaceship_movement', action: 'v_strafe_longitudinal', key: 'y' },
      { map: 'spaceship_movement', action: 'v_strafe_lateral', key: 'x' },
      { map: 'spaceship_movement', action: 'v_strafe_vertical', key: 'rotz' },
      { map: 'spaceship_movement', action: 'v_ifcs_speed_limiter_abs', key: 'slider1' },
      // Main Trigger: Boost + Spacebrake
      { map: 'spaceship_movement', action: 'v_afterburner', key: 'button1', activationMode: 'press' },
      { map: 'spaceship_movement', action: 'v_space_brake', key: 'button2', activationMode: 'press' },
      // Rapid-Fire Trigger: Speed Limiter Step
      { map: 'spaceship_movement', action: 'v_ifcs_speed_limiter_increment', key: 'button21', activationMode: 'press' },
      { map: 'spaceship_movement', action: 'v_ifcs_speed_limiter_decrement', key: 'button22', activationMode: 'press' },
      // Grip Face Buttons: Decoupled, Quantum Engage (NAV), Cruise Mode
      { map: 'spaceship_movement', action: 'v_ifcs_vector_decoupling_toggle', key: 'button3', activationMode: 'press' },
      { map: 'spaceship_quantum', action: 'v_toggle_qdrive_engagement', key: 'button4', activationMode: 'delayed_press' },
      { map: 'spaceship_movement', action: 'v_ifcs_throttle_swap_mode', key: 'button5', activationMode: 'press' },
      // Hat A3: Landing, VTOL, ATC, Doors, Autoland
      { map: 'spaceship_movement', action: 'v_toggle_landing_system', key: 'button6', activationMode: 'press' },
      { map: 'spaceship_movement', action: 'v_vtol_toggle', key: 'button7', activationMode: 'press' },
      { map: 'spaceship_movement', action: 'v_atc_request', key: 'button8', activationMode: 'press' },
      { map: 'seat_general', action: 'v_toggle_all_doors', key: 'button9', activationMode: 'press' },
      { map: 'spaceship_movement', action: 'v_autoland', key: 'button10', activationMode: 'delayed_press' },
      // Hat A4: Operator Modes & Scanning
      { map: 'spaceship_movement', action: 'v_master_mode_cycle_long', key: 'button11', activationMode: 'delayed_press' },
      { map: 'seat_general', action: 'v_toggle_scan_mode', key: 'button12', activationMode: 'press' },
      { map: 'spaceship_radar', action: 'v_invoke_ping', key: 'button13', activationMode: 'hold' },
      { map: 'spaceship_scanning', action: 'v_scanning_trigger_scan', key: 'button14', activationMode: 'hold' },
      { map: 'seat_general', action: 'v_toggle_mining_mode', key: 'button15', activationMode: 'press' },
      // Thumb Hat C1: Power & Lights
      { map: 'spaceship_general', action: 'v_flightready', key: 'button16', activationMode: 'press' },
      { map: 'spaceship_power', action: 'v_power_toggle_weapons', key: 'button17', activationMode: 'press' },
      { map: 'spaceship_power', action: 'v_power_toggle', key: 'button18', activationMode: 'press' },
      { map: 'spaceship_power', action: 'v_power_toggle_shields', key: 'button19', activationMode: 'press' },
      { map: 'lights_controller', action: 'v_lights', key: 'button20', activationMode: 'press' },
      // Base Encoders & F1–F3
      { map: 'spaceship_movement', action: 'v_accel_range_increment', key: 'button23', activationMode: 'press' },
      { map: 'spaceship_movement', action: 'v_accel_range_decrement', key: 'button24', activationMode: 'press' },
      { map: 'spaceship_power', action: 'v_power_throttle_up', key: 'button25', activationMode: 'press' },
      { map: 'spaceship_power', action: 'v_power_throttle_down', key: 'button26', activationMode: 'press' },
      { map: 'spaceship_power', action: 'v_power_toggle_thrusters', key: 'button27', activationMode: 'press' },
      { map: 'spaceship_movement', action: 'v_ifcs_speed_limiter_toggle', key: 'button28', activationMode: 'press' },
      { map: 'spaceship_movement', action: 'v_ifcs_toggle_gforce_safety', key: 'button29', activationMode: 'press' }
    ]),
    axisAdaptations: [
      {
        id: 'omni-45-vertical-invert',
        label: 'Omni-Throttle 45° Vertical Twist Inversion',
        description:
          'Inverts Twist Z vertical strafe so rotating the 45° OTA grip backward/upward lifts the ship upward naturally.',
        applicableVariants: ['vkb-gladiator-evo-omni'],
        inversionOverrides: {
          flight_strafe_vertical: true,
          flight_strafe_longitudinal: false
        }
      },
      {
        id: 'upright-left-stick-standard',
        label: 'Upright EVO Stick Standard Polarity',
        description:
          'Sets neutral axis polarity for an upright VKB Gladiator NXT EVO stick without the 45° OTA adapter.',
        applicableVariants: ['vkb-gladiator-evo-l', 'vkb-gladiator-evo-r'],
        inversionOverrides: {
          flight_strafe_vertical: false,
          flight_strafe_longitudinal: false
        }
      }
    ],
    notes:
      'Works identically across VKB EVO Omni-Throttle (OTA), upright Left, and Right sticks because all three use the exact same SCG Premium electronics and DirectInput mapping.',
    createdAt: STARTER_TIMESTAMP,
    updatedAt: STARTER_TIMESTAMP
  },

  // 4. Thrustmaster HOTAS Warthog Flight Stick — Pedals-Paired Flight & Combat
  {
    id: 'starter-warthog-stick-flight',
    schemaVersion: 1,
    name: 'Warthog Stick — Pedals-Paired Flight & Combat',
    description:
      'A-10C replica stick mapped to Pitch (Y) and Roll (X) with dual-stage trigger, Weapon Release missile launch, TMS targeting, DMS power, CMS countermeasures, Trim shields, and Master Mode.',
    role: 'flight-primary-pedals',
    hardwareFamily: 'tm-warthog-stick',
    preferredVariantId: 'warthog-stick',
    compatibleVariantIds: ['warthog-stick'],
    source: 'verified-starter',
    status: 'complete',
    author: 'SCBind Verified Starter',
    targetGameBranch: GAME_METADATA.gameBranch,
    requiresExternalSoftware: 'none',
    deviceOptions: {
      type: 'joystick',
      instance: 1,
      productName: 'Joystick - HOTAS Warthog {0402044F-0000-0000-0000-504944564944}',
      inversions: {
        flight_move_pitch: false,
        flight_move_roll: false
      }
    },
    actionMaps: buildActionMapsFromSpecs([
      // Gimbal Axes (no twist on Warthog stick; pair with rudder pedals for Yaw)
      { map: 'spaceship_movement', action: 'v_pitch', key: 'y' },
      { map: 'spaceship_movement', action: 'v_roll', key: 'x' },
      // Dual-Stage Trigger (TG1 = B1, TG2 = B6)
      { map: 'spaceship_weapons', action: 'v_attack_group1', key: 'button1', activationMode: 'press' },
      { map: 'spaceship_weapons', action: 'v_attack_group2', key: 'button6', activationMode: 'press' },
      // S2 Weapon Release, S3 Pinkie, S4 Paddle, S1 Master Mode
      { map: 'spaceship_missiles', action: 'v_weapon_toggle_launch_missile', key: 'button2', activationMode: 'press' },
      { map: 'spaceship_weapons', action: 'v_weapon_gimbals_state_toggle', key: 'button3', activationMode: 'press' },
      { map: 'seat_general', action: 'v_toggle_missile_mode', key: 'button4', activationMode: 'press' },
      { map: 'spaceship_movement', action: 'v_master_mode_cycle', key: 'button5', activationMode: 'press' },
      // TMS Hat (B7–B10): Targeting
      { map: 'spaceship_targeting_advanced', action: 'v_target_under_reticle', key: 'button7', activationMode: 'press' },
      { map: 'spaceship_targeting_advanced', action: 'v_target_cycle_hostile_fwd', key: 'button8', activationMode: 'press' },
      { map: 'spaceship_targeting', action: 'v_target_unlock', key: 'button9', activationMode: 'press' },
      { map: 'spaceship_targeting_advanced', action: 'v_target_cycle_all_fwd', key: 'button10', activationMode: 'press' },
      // DMS Hat (B11–B14): Engineering Power Assignments
      { map: 'spaceship_power', action: 'v_engineering_assignment_weapons_increase', key: 'button11', activationMode: 'press' },
      { map: 'spaceship_power', action: 'v_engineering_assignment_shields_increase', key: 'button12', activationMode: 'press' },
      { map: 'spaceship_power', action: 'v_engineering_assignment_reset', key: 'button13', activationMode: 'press' },
      { map: 'spaceship_power', action: 'v_engineering_assignment_engine_increase', key: 'button14', activationMode: 'press' },
      // CMS Hat (B15–B19): Countermeasures
      { map: 'spaceship_defensive', action: 'v_weapon_countermeasure_decoy_launch', key: 'button15', activationMode: 'press' },
      { map: 'spaceship_defensive', action: 'v_weapon_countermeasure_decoy_burst_increase', key: 'button16', activationMode: 'press' },
      { map: 'spaceship_defensive', action: 'v_weapon_countermeasure_noise_launch', key: 'button17', activationMode: 'press' },
      { map: 'spaceship_defensive', action: 'v_weapon_countermeasure_decoy_burst_decrease', key: 'button18', activationMode: 'press' },
      { map: 'spaceship_defensive', action: 'v_weapon_countermeasure_decoy_launch_panic', key: 'button19', activationMode: 'press' },
      // Trim Hat (POV Hat 1): Shield Distribution
      { map: 'spaceship_defensive', action: 'v_shield_raise_level_forward', key: 'hat1_up', activationMode: 'press' },
      { map: 'spaceship_defensive', action: 'v_shield_raise_level_right', key: 'hat1_right', activationMode: 'press' },
      { map: 'spaceship_defensive', action: 'v_shield_raise_level_back', key: 'hat1_down', activationMode: 'press' },
      { map: 'spaceship_defensive', action: 'v_shield_raise_level_left', key: 'hat1_left', activationMode: 'press' }
    ]),
    notes:
      'The Warthog Stick has no Z-twist axis—combine with Saitek Rudder Pedals (Yaw) or another pedal module for full 3-axis rotational control.',
    createdAt: STARTER_TIMESTAMP,
    updatedAt: STARTER_TIMESTAMP
  },

  // 5. Thrustmaster HOTAS Warthog Throttle — Dual Throttle & Ship Systems
  {
    id: 'starter-warthog-throttle-6dof',
    schemaVersion: 1,
    name: 'Warthog Throttle — Dual Throttle & Ship Systems',
    description:
      'Full dual-throttle console with Z forward strafe, Friction Slider speed limiter, Slew ministick lateral/vertical strafe, Speedbrake boost/brake, and base console power, VTOL, landing, radar, and quantum switches.',
    role: 'throttle-6dof',
    hardwareFamily: 'tm-warthog-throttle',
    preferredVariantId: 'warthog-throttle',
    compatibleVariantIds: ['warthog-throttle'],
    source: 'verified-starter',
    status: 'complete',
    author: 'SCBind Verified Starter',
    targetGameBranch: GAME_METADATA.gameBranch,
    requiresExternalSoftware: 'none',
    deviceOptions: {
      type: 'joystick',
      instance: 1,
      productName: 'Throttle - HOTAS Warthog {0404044F-0000-0000-0000-504944564944}',
      inversions: {
        flight_strafe_longitudinal: true
      }
    },
    actionMaps: buildActionMapsFromSpecs([
      // Main Throttle, Friction Slider & Slew Ministick
      { map: 'spaceship_movement', action: 'v_strafe_longitudinal', key: 'z' },
      { map: 'spaceship_movement', action: 'v_ifcs_speed_limiter_abs', key: 'slider1' },
      { map: 'spaceship_movement', action: 'v_strafe_lateral', key: 'x' },
      { map: 'spaceship_movement', action: 'v_strafe_vertical', key: 'y' },
      { map: 'spaceship_radar', action: 'v_invoke_ping', key: 'button1', activationMode: 'hold' },
      // Speedbrake Switch: Boost & Spacebrake
      { map: 'spaceship_movement', action: 'v_afterburner', key: 'button7', activationMode: 'press' },
      { map: 'spaceship_movement', action: 'v_space_brake', key: 'button8', activationMode: 'press' },
      // Boat Switch: Scanning
      { map: 'seat_general', action: 'v_toggle_scan_mode', key: 'button9', activationMode: 'press' },
      { map: 'spaceship_scanning', action: 'v_scanning_trigger_scan', key: 'button10', activationMode: 'hold' },
      // China Hat: Missile Cycling
      { map: 'spaceship_missiles', action: 'v_weapon_cycle_missile_fwd', key: 'button11', activationMode: 'press' },
      { map: 'spaceship_missiles', action: 'v_weapon_cycle_missile_back', key: 'button12', activationMode: 'press' },
      // Pinky Switch: Lights & Doors
      { map: 'lights_controller', action: 'v_lights', key: 'button13', activationMode: 'press' },
      { map: 'seat_general', action: 'v_toggle_all_doors', key: 'button14', activationMode: 'press' },
      // Left Throttle Button (Red): Decoupled
      { map: 'spaceship_movement', action: 'v_ifcs_vector_decoupling_toggle', key: 'button15', activationMode: 'press' },
      // Base Panel Console Switches
      { map: 'spaceship_power', action: 'v_power_toggle', key: 'button16', activationMode: 'press' },
      { map: 'spaceship_power', action: 'v_power_toggle_thrusters', key: 'button18', activationMode: 'press' },
      { map: 'spaceship_general', action: 'v_flightready', key: 'button20', activationMode: 'press' },
      { map: 'spaceship_movement', action: 'v_toggle_landing_system', key: 'button21', activationMode: 'press' },
      { map: 'spaceship_movement', action: 'v_vtol_toggle', key: 'button22', activationMode: 'press' },
      { map: 'spaceship_movement', action: 'v_atc_request', key: 'button23', activationMode: 'press' },
      { map: 'spaceship_power', action: 'v_power_toggle_weapons', key: 'button24', activationMode: 'press' },
      { map: 'spaceship_power', action: 'v_power_toggle_shields', key: 'button25', activationMode: 'press' },
      { map: 'spaceship_quantum', action: 'v_toggle_qdrive_engagement', key: 'button26', activationMode: 'delayed_press' },
      // Coolie Hat (POV Hat 1): View, Cruise, Master Mode NAV
      { map: 'spaceship_view', action: 'v_view_cycle_fwd', key: 'hat1_up', activationMode: 'press' },
      { map: 'spaceship_view', action: 'v_view_freelook_mode', key: 'hat1_down', activationMode: 'hold' },
      { map: 'spaceship_movement', action: 'v_ifcs_throttle_swap_mode', key: 'hat1_left', activationMode: 'press' },
      { map: 'spaceship_movement', action: 'v_master_mode_cycle_long', key: 'hat1_right', activationMode: 'delayed_press' }
    ]),
    notes:
      'Pairs seamlessly with either a Warthog Stick or a VKB EVO Right stick. Forward throttle inversion is pre-set for Warthog Z-axis polarity.',
    createdAt: STARTER_TIMESTAMP,
    updatedAt: STARTER_TIMESTAMP
  },

  // 6. Saitek Pro Flight Rudder Pedals — Yaw & Toe Brakes
  {
    id: 'starter-saitek-pedals-yaw',
    schemaVersion: 1,
    name: 'Saitek Rudder Pedals — Yaw & Toe Brakes',
    description:
      'Classic flight-sim pedal assignment: main rudder slide (RotZ) controls Ship Yaw, Left Toe Brake (X) triggers Spacebrake, and Right Toe Brake (Y) triggers Boost.',
    role: 'pedals-yaw',
    hardwareFamily: 'saitek-rudder-pedals',
    preferredVariantId: 'saitek-rudder-pedals',
    compatibleVariantIds: ['saitek-rudder-pedals'],
    source: 'verified-starter',
    status: 'complete',
    author: 'SCBind Verified Starter',
    targetGameBranch: GAME_METADATA.gameBranch,
    requiresExternalSoftware: 'none',
    deviceOptions: {
      type: 'joystick',
      instance: 1,
      productName: 'Saitek Pro Flight Rudder Pedals {076306A3-0000-0000-0000-504944564944}',
      inversions: {
        flight_move_yaw: false
      }
    },
    actionMaps: buildActionMapsFromSpecs([
      { map: 'spaceship_movement', action: 'v_yaw', key: 'rotz' },
      { map: 'spaceship_movement', action: 'v_space_brake', key: 'x' },
      { map: 'spaceship_movement', action: 'v_afterburner', key: 'y' }
    ]),
    notes: 'Ideal partner for Warthog Stick or Pedals-Paired VKB EVO Right.',
    createdAt: STARTER_TIMESTAMP,
    updatedAt: STARTER_TIMESTAMP
  },

  // 7. Saitek Pro Flight Rudder Pedals — Roll & Toe Brakes
  {
    id: 'starter-saitek-pedals-roll',
    schemaVersion: 1,
    name: 'Saitek Rudder Pedals — Roll & Toe Brakes',
    description:
      'HOSAS space-sim pedal assignment: main rudder slide (RotZ) controls Ship Roll (freeing stick twist), Left Toe Brake (X) triggers Spacebrake, and Right Toe Brake (Y) triggers Boost.',
    role: 'pedals-roll',
    hardwareFamily: 'saitek-rudder-pedals',
    preferredVariantId: 'saitek-rudder-pedals',
    compatibleVariantIds: ['saitek-rudder-pedals'],
    source: 'verified-starter',
    status: 'complete',
    author: 'SCBind Verified Starter',
    targetGameBranch: GAME_METADATA.gameBranch,
    requiresExternalSoftware: 'none',
    deviceOptions: {
      type: 'joystick',
      instance: 1,
      productName: 'Saitek Pro Flight Rudder Pedals {076306A3-0000-0000-0000-504944564944}',
      inversions: {
        flight_move_roll: false
      }
    },
    actionMaps: buildActionMapsFromSpecs([
      { map: 'spaceship_movement', action: 'v_roll', key: 'rotz' },
      { map: 'spaceship_movement', action: 'v_space_brake', key: 'x' },
      { map: 'spaceship_movement', action: 'v_afterburner', key: 'y' }
    ]),
    notes:
      'Popular for dual-stick combat pilots who prefer Yaw on right-stick X and Roll on foot pedals.',
    createdAt: STARTER_TIMESTAMP,
    updatedAt: STARTER_TIMESTAMP
  }
];

export interface QuickRigRecipe {
  id: string;
  name: string;
  tagline: string;
  slots: Array<{
    slotInstance: number;
    moduleId: string;
    targetVariantId?: string;
    activeAdaptationId?: string;
  }>;
}

export const QUICK_RIG_RECIPES: QuickRigRecipe[] = [
  {
    id: 'recipe-vkb-warthog-pedals',
    name: 'VKB EVO Right + Warthog Throttle + Saitek Pedals',
    tagline: 'Cross-brand hybrid HOTAS + Pedals',
    slots: [
      { slotInstance: 1, moduleId: 'starter-vkb-evo-r-flight-pedals', targetVariantId: 'vkb-gladiator-evo-r' },
      { slotInstance: 2, moduleId: 'starter-warthog-throttle-6dof', targetVariantId: 'warthog-throttle' },
      { slotInstance: 3, moduleId: 'starter-saitek-pedals-yaw', targetVariantId: 'saitek-rudder-pedals' }
    ]
  },
  {
    id: 'recipe-vkb-hosas-omni',
    name: 'Dual VKB EVO (Right + Omni-Throttle OTA)',
    tagline: '6DOF HOSAS with 45° Omni adaptation',
    slots: [
      { slotInstance: 1, moduleId: 'starter-vkb-evo-r-flight-3axis', targetVariantId: 'vkb-gladiator-evo-r' },
      {
        slotInstance: 2,
        moduleId: 'starter-vkb-evo-l-omni-6dof',
        targetVariantId: 'vkb-gladiator-evo-omni',
        activeAdaptationId: 'omni-45-vertical-invert'
      }
    ]
  },
  {
    id: 'recipe-warthog-vkb-omni-pedals',
    name: 'Warthog Stick + VKB Omni-Throttle + Saitek Pedals',
    tagline: 'Cross-brand Warthog stick + 6DOF Omni left',
    slots: [
      { slotInstance: 1, moduleId: 'starter-warthog-stick-flight', targetVariantId: 'warthog-stick' },
      {
        slotInstance: 2,
        moduleId: 'starter-vkb-evo-l-omni-6dof',
        targetVariantId: 'vkb-gladiator-evo-omni',
        activeAdaptationId: 'omni-45-vertical-invert'
      },
      { slotInstance: 3, moduleId: 'starter-saitek-pedals-yaw', targetVariantId: 'saitek-rudder-pedals' }
    ]
  },
  {
    id: 'recipe-warthog-full-hotas',
    name: 'Warthog HOTAS + Saitek Rudder Pedals',
    tagline: 'Classic 3-device HOTAS + Pedals',
    slots: [
      { slotInstance: 1, moduleId: 'starter-warthog-stick-flight', targetVariantId: 'warthog-stick' },
      { slotInstance: 2, moduleId: 'starter-warthog-throttle-6dof', targetVariantId: 'warthog-throttle' },
      { slotInstance: 3, moduleId: 'starter-saitek-pedals-yaw', targetVariantId: 'saitek-rudder-pedals' }
    ]
  }
];
