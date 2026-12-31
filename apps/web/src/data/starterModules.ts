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
  // Hat A4 (Upper Head): Engineering Power Assignments
  { map: 'spaceship_power', action: 'v_engineering_assignment_weapons_increase', key: 'button11', activationMode: 'press' },
  { map: 'spaceship_power', action: 'v_engineering_assignment_shields_increase', key: 'button12', activationMode: 'press' },
  { map: 'spaceship_power', action: 'v_engineering_assignment_reset', key: 'button13', activationMode: 'press' },
  { map: 'spaceship_power', action: 'v_engineering_assignment_engine_increase', key: 'button14', activationMode: 'press' },
  { map: 'spaceship_power', action: 'v_power_throttle_max', key: 'button15', activationMode: 'press' },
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

const VIRPIL_ALPHA_SHARED_COMBAT_SPECS: RawActionSpec[] = [
  // Dual-Stage Main Trigger & Flip Trigger
  { map: 'spaceship_weapons', action: 'v_attack_group1', key: 'button1', activationMode: 'press' },
  { map: 'spaceship_weapons', action: 'v_attack_group2', key: 'button5', activationMode: 'press' },
  { map: 'seat_general', action: 'v_toggle_missile_mode', key: 'button6', activationMode: 'press' },
  { map: 'spaceship_missiles', action: 'v_weapon_toggle_launch_missile', key: 'button7', activationMode: 'press' },
  // Grip Face & Pinky Buttons
  { map: 'spaceship_movement', action: 'v_master_mode_cycle', key: 'button3', activationMode: 'press' },
  { map: 'spaceship_weapons', action: 'v_weapon_gimbals_state_toggle', key: 'button4', activationMode: 'press' },
  { map: 'spaceship_weapons', action: 'v_weapon_staggered_fire_toggle', key: 'button2', activationMode: 'press' },
  // Analog Thumb Ministick: Cockpit Freelook
  { map: 'spaceship_view', action: 'v_view_yaw', key: 'rotx' },
  { map: 'spaceship_view', action: 'v_view_pitch', key: 'roty' },
  { map: 'spaceship_view', action: 'v_view_freelook_mode', key: 'button30', activationMode: 'hold' },
  // Top 4-Way Castle Hat (B13–B17): Targeting
  { map: 'spaceship_targeting_advanced', action: 'v_target_under_reticle', key: 'button14', activationMode: 'press' },
  { map: 'spaceship_targeting_advanced', action: 'v_target_cycle_hostile_fwd', key: 'button15', activationMode: 'press' },
  { map: 'spaceship_targeting', action: 'v_target_unlock', key: 'button16', activationMode: 'press' },
  { map: 'spaceship_targeting_advanced', action: 'v_target_cycle_all_fwd', key: 'button17', activationMode: 'press' },
  { map: 'spaceship_targeting', action: 'v_target_lock_selected', key: 'button13', activationMode: 'press' },
  // Center 4-Way Hat (B8–B12): Shield Distribution + Push Reset
  { map: 'spaceship_defensive', action: 'v_shield_raise_level_forward', key: 'button9', activationMode: 'press' },
  { map: 'spaceship_defensive', action: 'v_shield_raise_level_right', key: 'button10', activationMode: 'press' },
  { map: 'spaceship_defensive', action: 'v_shield_raise_level_back', key: 'button11', activationMode: 'press' },
  { map: 'spaceship_defensive', action: 'v_shield_raise_level_left', key: 'button12', activationMode: 'press' },
  { map: 'spaceship_defensive', action: 'v_shield_reset_level', key: 'button8', activationMode: 'press' },
  // Side 4-Way Thumb Hat (B25–B29): Countermeasures
  { map: 'spaceship_defensive', action: 'v_weapon_countermeasure_decoy_launch', key: 'button26', activationMode: 'press' },
  { map: 'spaceship_defensive', action: 'v_weapon_countermeasure_decoy_burst_increase', key: 'button27', activationMode: 'press' },
  { map: 'spaceship_defensive', action: 'v_weapon_countermeasure_noise_launch', key: 'button28', activationMode: 'press' },
  { map: 'spaceship_defensive', action: 'v_weapon_countermeasure_decoy_burst_decrease', key: 'button29', activationMode: 'press' },
  { map: 'spaceship_defensive', action: 'v_weapon_countermeasure_decoy_launch_panic', key: 'button25', activationMode: 'press' },
  // Top 2-Way Switch (B18–B20): Symmetrical Power Throttle Up/Down + Reset
  { map: 'spaceship_power', action: 'v_power_throttle_up', key: 'button19', activationMode: 'press' },
  { map: 'spaceship_power', action: 'v_power_throttle_down', key: 'button20', activationMode: 'press' },
  { map: 'spaceship_power', action: 'v_engineering_assignment_reset', key: 'button18', activationMode: 'press' },
  // Brake Lever Switch (B31): ESP Combat Assist Toggle
  { map: 'spaceship_movement', action: 'v_ifcs_toggle_esp', key: 'button31', activationMode: 'press' },
  // Thumb Scroll Wheel (B21–B24): Coherent Missile Salvo & Cycling
  { map: 'spaceship_missiles', action: 'v_weapon_increase_max_missiles', key: 'button24', activationMode: 'press' },
  { map: 'spaceship_missiles', action: 'v_weapon_decrease_max_missiles', key: 'button23', activationMode: 'press' },
  { map: 'spaceship_missiles', action: 'v_weapon_cycle_missile_fwd', key: 'button21', activationMode: 'press' },
  { map: 'spaceship_missiles', action: 'v_weapon_reset_max_missiles', key: 'button22', activationMode: 'press' }
];

const T16000M_SHARED_COMBAT_SPECS: RawActionSpec[] = [
  // Grip Trigger & Top Buttons (B1–B4)
  { map: 'spaceship_weapons', action: 'v_attack_group1', key: 'button1', activationMode: 'press' },
  { map: 'spaceship_weapons', action: 'v_attack_group2', key: 'button2', activationMode: 'press' },
  { map: 'spaceship_missiles', action: 'v_weapon_toggle_launch_missile', key: 'button3', activationMode: 'press' },
  { map: 'spaceship_movement', action: 'v_master_mode_cycle', key: 'button4', activationMode: 'press' },
  // 8-Way POV Hat: Targeting
  { map: 'spaceship_targeting_advanced', action: 'v_target_under_reticle', key: 'hat1_up', activationMode: 'press' },
  { map: 'spaceship_targeting_advanced', action: 'v_target_cycle_hostile_fwd', key: 'hat1_right', activationMode: 'press' },
  { map: 'spaceship_targeting', action: 'v_target_unlock', key: 'hat1_down', activationMode: 'press' },
  { map: 'spaceship_targeting_advanced', action: 'v_target_cycle_all_fwd', key: 'hat1_left', activationMode: 'press' },
  // Left Base Bank (B5–B10): Countermeasures & Weapon Modes
  { map: 'spaceship_defensive', action: 'v_weapon_countermeasure_decoy_launch', key: 'button5', activationMode: 'press' },
  { map: 'spaceship_defensive', action: 'v_weapon_countermeasure_noise_launch', key: 'button6', activationMode: 'press' },
  { map: 'spaceship_defensive', action: 'v_weapon_countermeasure_decoy_launch_panic', key: 'button7', activationMode: 'press' },
  { map: 'seat_general', action: 'v_toggle_missile_mode', key: 'button8', activationMode: 'press' },
  { map: 'spaceship_weapons', action: 'v_weapon_gimbals_state_toggle', key: 'button9', activationMode: 'press' },
  { map: 'spaceship_weapons', action: 'v_weapon_staggered_fire_toggle', key: 'button10', activationMode: 'press' },
  // Right Base Bank (B11–B16): Power Assignments & Shields
  { map: 'spaceship_power', action: 'v_engineering_assignment_weapons_increase', key: 'button11', activationMode: 'press' },
  { map: 'spaceship_power', action: 'v_engineering_assignment_shields_increase', key: 'button12', activationMode: 'press' },
  { map: 'spaceship_power', action: 'v_engineering_assignment_engine_increase', key: 'button13', activationMode: 'press' },
  { map: 'spaceship_power', action: 'v_engineering_assignment_reset', key: 'button14', activationMode: 'press' },
  { map: 'spaceship_defensive', action: 'v_shield_reset_level', key: 'button15', activationMode: 'press' },
  { map: 'spaceship_targeting', action: 'v_look_ahead_enable', key: 'button16', activationMode: 'press' }
];

const X56_STICK_SHARED_COMBAT_SPECS: RawActionSpec[] = [
  // Main Trigger, Top A, Side B, Pinky D & Lever
  { map: 'spaceship_weapons', action: 'v_attack_group1', key: 'button1', activationMode: 'press' },
  { map: 'spaceship_missiles', action: 'v_weapon_toggle_launch_missile', key: 'button2', activationMode: 'press' },
  { map: 'spaceship_movement', action: 'v_master_mode_cycle', key: 'button3', activationMode: 'press' },
  { map: 'seat_general', action: 'v_toggle_missile_mode', key: 'button5', activationMode: 'press' },
  { map: 'spaceship_weapons', action: 'v_attack_group2', key: 'button6', activationMode: 'press' },
  // Thumb Ministick C: Cockpit Freelook
  { map: 'spaceship_view', action: 'v_view_yaw', key: 'rotx' },
  { map: 'spaceship_view', action: 'v_view_pitch', key: 'roty' },
  { map: 'spaceship_view', action: 'v_view_freelook_mode', key: 'button4', activationMode: 'hold' },
  // Main POV Hat: Shield Distribution
  { map: 'spaceship_defensive', action: 'v_shield_raise_level_forward', key: 'hat1_up', activationMode: 'press' },
  { map: 'spaceship_defensive', action: 'v_shield_raise_level_right', key: 'hat1_right', activationMode: 'press' },
  { map: 'spaceship_defensive', action: 'v_shield_raise_level_back', key: 'hat1_down', activationMode: 'press' },
  { map: 'spaceship_defensive', action: 'v_shield_raise_level_left', key: 'hat1_left', activationMode: 'press' },
  // H1 Witch Hat (B7–B10): Targeting
  { map: 'spaceship_targeting_advanced', action: 'v_target_under_reticle', key: 'button7', activationMode: 'press' },
  { map: 'spaceship_targeting_advanced', action: 'v_target_cycle_hostile_fwd', key: 'button8', activationMode: 'press' },
  { map: 'spaceship_targeting', action: 'v_target_unlock', key: 'button9', activationMode: 'press' },
  { map: 'spaceship_targeting_advanced', action: 'v_target_cycle_all_fwd', key: 'button10', activationMode: 'press' },
  // H2 Castle Hat (B11–B14): Countermeasures
  { map: 'spaceship_defensive', action: 'v_weapon_countermeasure_decoy_launch', key: 'button11', activationMode: 'press' },
  { map: 'spaceship_defensive', action: 'v_weapon_countermeasure_noise_launch', key: 'button12', activationMode: 'press' },
  { map: 'spaceship_defensive', action: 'v_weapon_countermeasure_decoy_burst_increase', key: 'button13', activationMode: 'press' },
  { map: 'spaceship_defensive', action: 'v_weapon_countermeasure_decoy_launch_panic', key: 'button14', activationMode: 'press' }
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
    compatibleVariantIds: [
      'vkb-gladiator-evo-r',
      'vkb-gladiator-evo-l',
      'vkb-gladiator-evo-omni',
      'vkb-gladiator-evo-omni-r'
    ],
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
    compatibleVariantIds: [
      'vkb-gladiator-evo-r',
      'vkb-gladiator-evo-l',
      'vkb-gladiator-evo-omni',
      'vkb-gladiator-evo-omni-r'
    ],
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
    compatibleVariantIds: [
      'vkb-gladiator-evo-omni',
      'vkb-gladiator-evo-omni-r',
      'vkb-gladiator-evo-l',
      'vkb-gladiator-evo-r'
    ],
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
        applicableVariants: ['vkb-gladiator-evo-omni', 'vkb-gladiator-evo-omni-r'],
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
      // Pinky Switch: Doors & Autoland (Landing / Exterior Utility)
      { map: 'seat_general', action: 'v_toggle_all_doors', key: 'button13', activationMode: 'press' },
      { map: 'spaceship_movement', action: 'v_autoland', key: 'button14', activationMode: 'delayed_press' },
      // Left Throttle Button (Red): Decoupled
      { map: 'spaceship_movement', action: 'v_ifcs_vector_decoupling_toggle', key: 'button15', activationMode: 'press' },
      // Base Panel Console Switches
      { map: 'spaceship_power', action: 'v_power_toggle', key: 'button16', activationMode: 'press' },
      { map: 'spaceship_power', action: 'v_power_toggle_thrusters', key: 'button18', activationMode: 'press' },
      { map: 'lights_controller', action: 'v_lights', key: 'button19', activationMode: 'press' },
      { map: 'spaceship_general', action: 'v_flightready', key: 'button20', activationMode: 'press' },
      { map: 'spaceship_movement', action: 'v_toggle_landing_system', key: 'button21', activationMode: 'press' },
      { map: 'spaceship_movement', action: 'v_vtol_toggle', key: 'button22', activationMode: 'press' },
      { map: 'spaceship_movement', action: 'v_atc_request', key: 'button23', activationMode: 'press' },
      { map: 'spaceship_power', action: 'v_power_toggle_weapons', key: 'button24', activationMode: 'press' },
      { map: 'spaceship_power', action: 'v_power_toggle_shields', key: 'button25', activationMode: 'press' },
      { map: 'spaceship_quantum', action: 'v_toggle_qdrive_engagement', key: 'button26', activationMode: 'delayed_press' },
      { map: 'spaceship_movement', action: 'v_master_mode_cycle_long', key: 'button27', activationMode: 'delayed_press' },
      // Coolie Hat (POV Hat 1): Speed Limiter & Cruise Control
      { map: 'spaceship_movement', action: 'v_ifcs_speed_limiter_increment', key: 'hat1_up', activationMode: 'press' },
      { map: 'spaceship_movement', action: 'v_ifcs_speed_limiter_decrement', key: 'hat1_down', activationMode: 'press' },
      { map: 'spaceship_movement', action: 'v_ifcs_throttle_swap_mode', key: 'hat1_left', activationMode: 'press' },
      { map: 'spaceship_movement', action: 'v_ifcs_speed_limiter_toggle', key: 'hat1_right', activationMode: 'press' }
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
  },

  // 8. Thrustmaster T.16000M FCS — 3-Axis Flight & Combat
  {
    id: 'starter-t16000m-flight-3axis',
    schemaVersion: 1,
    name: 'Thrustmaster T.16000M FCS — 3-Axis Flight & Combat',
    description:
      'Ambidextrous 3-axis combat stick role: Pitch (Y), Yaw (X), Roll (Twist Z), POV targeting, grip weapons/missiles/Master Mode, and dual 6-button base banks for countermeasures, power, and shields.',
    role: 'flight-primary',
    hardwareFamily: 'tm-t16000m',
    preferredVariantId: 't16000m-fcs',
    compatibleVariantIds: ['t16000m-fcs'],
    source: 'verified-starter',
    status: 'complete',
    author: 'SCBind Verified Starter',
    targetGameBranch: GAME_METADATA.gameBranch,
    requiresExternalSoftware: 'none',
    deviceOptions: {
      type: 'joystick',
      instance: 1,
      productName: 'T.16000M {B10A044F-0000-0000-0000-504944564944}',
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
      ...T16000M_SHARED_COMBAT_SPECS
    ]),
    axisAdaptations: [
      {
        id: 't16000m-airplane-roll-x-yaw-twist',
        label: 'Classic Flight-Sim Swap (Roll on X, Yaw on Twist)',
        description: 'Swaps X and Twist Z so lateral stick deflection rolls and wrist twist yaws.',
        applicableVariants: ['t16000m-fcs'],
        keySwaps: { x: 'rotz', rotz: 'x' }
      }
    ],
    notes:
      'Ambidextrous T.16000M FCS combat layout. Pairs seamlessly with a second T.16000M (6DOF role), TWCS Throttle, or Warthog Throttle.',
    createdAt: STARTER_TIMESTAMP,
    updatedAt: STARTER_TIMESTAMP
  },

  // 9. Thrustmaster T.16000M FCS — Pedals-Paired Flight & Combat
  {
    id: 'starter-t16000m-flight-pedals',
    schemaVersion: 1,
    name: 'Thrustmaster T.16000M FCS — Pedals-Paired Flight & Combat',
    description:
      'Ambidextrous combat stick mapped to Pitch (Y) and Roll (X) with Twist Z left free so dedicated rudder pedals cleanly own Yaw.',
    role: 'flight-primary-pedals',
    hardwareFamily: 'tm-t16000m',
    preferredVariantId: 't16000m-fcs',
    compatibleVariantIds: ['t16000m-fcs'],
    source: 'verified-starter',
    status: 'complete',
    author: 'SCBind Verified Starter',
    targetGameBranch: GAME_METADATA.gameBranch,
    requiresExternalSoftware: 'none',
    deviceOptions: {
      type: 'joystick',
      instance: 1,
      productName: 'T.16000M {B10A044F-0000-0000-0000-504944564944}',
      inversions: {
        flight_move_pitch: false,
        flight_move_roll: false
      }
    },
    actionMaps: buildActionMapsFromSpecs([
      { map: 'spaceship_movement', action: 'v_pitch', key: 'y' },
      { map: 'spaceship_movement', action: 'v_roll', key: 'x' },
      ...T16000M_SHARED_COMBAT_SPECS
    ]),
    notes: 'Pair with Saitek Rudder Pedals (Yaw) or any rudder pedal module.',
    createdAt: STARTER_TIMESTAMP,
    updatedAt: STARTER_TIMESTAMP
  },

  // 10. Thrustmaster T.16000M FCS — 6DOF Strafe & Systems (HOSAS Throttle Stick)
  {
    id: 'starter-t16000m-6dof',
    schemaVersion: 1,
    name: 'Thrustmaster T.16000M FCS — 6DOF Strafe & Systems',
    description:
      '6DOF translational strafe & ship-systems role for an ambidextrous T.16000M FCS stick: Forward/Back (Y), Lateral (X), Vertical (Twist Z), Speed Limiter (Slider), Boost/Brake, Decoupled, Quantum, Scan, and Power.',
    role: 'throttle-6dof',
    hardwareFamily: 'tm-t16000m',
    preferredVariantId: 't16000m-fcs',
    compatibleVariantIds: ['t16000m-fcs'],
    source: 'verified-starter',
    status: 'complete',
    author: 'SCBind Verified Starter',
    targetGameBranch: GAME_METADATA.gameBranch,
    requiresExternalSoftware: 'none',
    deviceOptions: {
      type: 'joystick',
      instance: 1,
      productName: 'T.16000M {B10A044F-0000-0000-0000-504944564944}',
      inversions: {
        flight_strafe_longitudinal: false,
        flight_strafe_lateral: false,
        flight_strafe_vertical: false
      }
    },
    actionMaps: buildActionMapsFromSpecs([
      // 6DOF Strafe & Base Throttle Slider
      { map: 'spaceship_movement', action: 'v_strafe_longitudinal', key: 'y' },
      { map: 'spaceship_movement', action: 'v_strafe_lateral', key: 'x' },
      { map: 'spaceship_movement', action: 'v_strafe_vertical', key: 'rotz' },
      { map: 'spaceship_movement', action: 'v_ifcs_speed_limiter_abs', key: 'slider1' },
      // Grip Buttons (B1–B4): Boost, Spacebrake, Decoupled, Quantum Engage
      { map: 'spaceship_movement', action: 'v_afterburner', key: 'button1', activationMode: 'press' },
      { map: 'spaceship_movement', action: 'v_space_brake', key: 'button2', activationMode: 'press' },
      { map: 'spaceship_movement', action: 'v_ifcs_vector_decoupling_toggle', key: 'button3', activationMode: 'press' },
      { map: 'spaceship_quantum', action: 'v_toggle_qdrive_engagement', key: 'button4', activationMode: 'delayed_press' },
      // POV Hat: Landing, VTOL, ATC, Doors
      { map: 'spaceship_movement', action: 'v_toggle_landing_system', key: 'hat1_up', activationMode: 'press' },
      { map: 'spaceship_movement', action: 'v_vtol_toggle', key: 'hat1_right', activationMode: 'press' },
      { map: 'spaceship_movement', action: 'v_atc_request', key: 'hat1_down', activationMode: 'press' },
      { map: 'seat_general', action: 'v_toggle_all_doors', key: 'hat1_left', activationMode: 'press' },
      // Left Base Bank (B5–B10): Master Mode NAV, Scan, Ping, Cruise, Mining
      { map: 'spaceship_movement', action: 'v_master_mode_cycle_long', key: 'button5', activationMode: 'delayed_press' },
      { map: 'seat_general', action: 'v_toggle_scan_mode', key: 'button6', activationMode: 'press' },
      { map: 'spaceship_radar', action: 'v_invoke_ping', key: 'button7', activationMode: 'hold' },
      { map: 'spaceship_scanning', action: 'v_scanning_trigger_scan', key: 'button8', activationMode: 'hold' },
      { map: 'spaceship_movement', action: 'v_ifcs_throttle_swap_mode', key: 'button9', activationMode: 'press' },
      { map: 'seat_general', action: 'v_toggle_mining_mode', key: 'button10', activationMode: 'press' },
      // Right Base Bank (B11–B16): Flight Ready, Power & Lights
      { map: 'spaceship_general', action: 'v_flightready', key: 'button11', activationMode: 'press' },
      { map: 'spaceship_power', action: 'v_power_toggle', key: 'button12', activationMode: 'press' },
      { map: 'spaceship_power', action: 'v_power_toggle_weapons', key: 'button13', activationMode: 'press' },
      { map: 'spaceship_power', action: 'v_power_toggle_shields', key: 'button14', activationMode: 'press' },
      { map: 'spaceship_power', action: 'v_power_toggle_thrusters', key: 'button15', activationMode: 'press' },
      { map: 'lights_controller', action: 'v_lights', key: 'button16', activationMode: 'press' }
    ]),
    axisAdaptations: [
      {
        id: 't16000m-invert-forward-strafe',
        label: 'Invert Forward/Back Strafe (Y)',
        description: 'Flips longitudinal strafe polarity if push-forward currently flies backward.',
        applicableVariants: ['t16000m-fcs'],
        inversionOverrides: {
          flight_strafe_longitudinal: true
        }
      }
    ],
    notes:
      'Ideal HOSAS off-hand 6DOF stick—pairs directly with a VKB Gladiator NXT EVO, Warthog Stick, X56 Stick, or a second T.16000M.',
    createdAt: STARTER_TIMESTAMP,
    updatedAt: STARTER_TIMESTAMP
  },

  // 11. Thrustmaster TWCS Throttle — Throttle, 6DOF Slew & Ship Systems
  {
    id: 'starter-twcs-throttle-6dof',
    schemaVersion: 1,
    name: 'Thrustmaster TWCS Throttle — Throttle, 6DOF Slew & Ship Systems',
    description:
      'Linear rail throttle (Z), front index analog ministick for 6DOF lateral/vertical strafe (X/Y), pinky antenna speed limiter (Slider1), front boost/brake & rocker, and 3 side thumb hats for landing, scan, quantum, and power.',
    role: 'throttle-6dof',
    hardwareFamily: 'tm-twcs-throttle',
    preferredVariantId: 'twcs-throttle',
    compatibleVariantIds: ['twcs-throttle'],
    source: 'verified-starter',
    status: 'complete',
    author: 'SCBind Verified Starter',
    targetGameBranch: GAME_METADATA.gameBranch,
    requiresExternalSoftware: 'none',
    deviceOptions: {
      type: 'joystick',
      instance: 1,
      productName: 'TWCS Throttle {B687044F-0000-0000-0000-504944564944}',
      inversions: {
        flight_strafe_longitudinal: true
      }
    },
    actionMaps: buildActionMapsFromSpecs([
      // Main Linear Throttle, Index Ministick Strafe & Pinky Dial Speed Limiter
      { map: 'spaceship_movement', action: 'v_strafe_longitudinal', key: 'z' },
      { map: 'spaceship_movement', action: 'v_strafe_lateral', key: 'x' },
      { map: 'spaceship_movement', action: 'v_strafe_vertical', key: 'y' },
      { map: 'spaceship_movement', action: 'v_ifcs_speed_limiter_abs', key: 'slider1' },
      // Front Finger Controls: Boost, Spacebrake, Speed Step Rocker & Ministick Ping
      { map: 'spaceship_movement', action: 'v_afterburner', key: 'button2', activationMode: 'press' },
      { map: 'spaceship_movement', action: 'v_space_brake', key: 'button3', activationMode: 'press' },
      { map: 'spaceship_movement', action: 'v_ifcs_speed_limiter_increment', key: 'button4', activationMode: 'press' },
      { map: 'spaceship_movement', action: 'v_ifcs_speed_limiter_decrement', key: 'button5', activationMode: 'press' },
      { map: 'spaceship_radar', action: 'v_invoke_ping', key: 'button6', activationMode: 'hold' },
      // Side Orange Thumb Button: Decoupled
      { map: 'spaceship_movement', action: 'v_ifcs_vector_decoupling_toggle', key: 'button1', activationMode: 'press' },
      // Top POV Hat: Landing, VTOL, ATC, Doors
      { map: 'spaceship_movement', action: 'v_toggle_landing_system', key: 'hat1_up', activationMode: 'press' },
      { map: 'spaceship_movement', action: 'v_vtol_toggle', key: 'hat1_right', activationMode: 'press' },
      { map: 'spaceship_movement', action: 'v_atc_request', key: 'hat1_down', activationMode: 'press' },
      { map: 'seat_general', action: 'v_toggle_all_doors', key: 'hat1_left', activationMode: 'press' },
      // Middle 4-Way Hat (B7–B10): Quantum & Scanning
      { map: 'spaceship_quantum', action: 'v_toggle_qdrive_engagement', key: 'button7', activationMode: 'delayed_press' },
      { map: 'spaceship_movement', action: 'v_master_mode_cycle_long', key: 'button8', activationMode: 'delayed_press' },
      { map: 'seat_general', action: 'v_toggle_scan_mode', key: 'button9', activationMode: 'press' },
      { map: 'spaceship_scanning', action: 'v_scanning_trigger_scan', key: 'button10', activationMode: 'hold' },
      // Lower Castle Hat (B11–B14): Ship Power & Systems
      { map: 'spaceship_general', action: 'v_flightready', key: 'button11', activationMode: 'press' },
      { map: 'spaceship_power', action: 'v_power_toggle', key: 'button12', activationMode: 'press' },
      { map: 'lights_controller', action: 'v_lights', key: 'button13', activationMode: 'press' },
      { map: 'spaceship_power', action: 'v_power_toggle_thrusters', key: 'button14', activationMode: 'press' }
    ]),
    notes:
      'Front rudder paddle (RotZ) is left unbound by default so it does not overlap stick twist or dedicated pedals; bind it to Roll or Yaw in the Binding Matrix if desired.',
    createdAt: STARTER_TIMESTAMP,
    updatedAt: STARTER_TIMESTAMP
  },

  // 12. Logitech / Saitek X56 Rhino Stick — 3-Axis Flight & Combat
  {
    id: 'starter-x56-stick-flight-3axis',
    schemaVersion: 1,
    name: 'Logitech / Saitek X56 Stick — 3-Axis Flight & Combat',
    description:
      '3-axis space-sim combat stick: Pitch (Y), Yaw (X), Roll (Twist Z), thumb ministick freelook, POV shields, H1 targeting, H2 countermeasures, dual-trigger weapons, and Master Mode.',
    role: 'flight-primary',
    hardwareFamily: 'logitech-x56-stick',
    preferredVariantId: 'x56-stick',
    compatibleVariantIds: ['x56-stick'],
    source: 'verified-starter',
    status: 'complete',
    author: 'SCBind Verified Starter',
    targetGameBranch: GAME_METADATA.gameBranch,
    requiresExternalSoftware: 'none',
    deviceOptions: {
      type: 'joystick',
      instance: 1,
      productName: 'Saitek Pro Flight X-56 Rhino Stick {22210738-0000-0000-0000-504944564944}',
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
      ...X56_STICK_SHARED_COMBAT_SPECS
    ]),
    axisAdaptations: [
      {
        id: 'x56-airplane-roll-x-yaw-twist',
        label: 'Classic Flight-Sim Swap (Roll on X, Yaw on Twist)',
        description: 'Swaps X and Twist Z so lateral stick deflection rolls and wrist twist yaws.',
        applicableVariants: ['x56-stick'],
        keySwaps: { x: 'rotz', rotz: 'x' }
      }
    ],
    notes:
      'Includes full thumb-ministick cockpit freelook alongside H1 targeting and H2 countermeasures.',
    createdAt: STARTER_TIMESTAMP,
    updatedAt: STARTER_TIMESTAMP
  },

  // 13. Logitech / Saitek X56 Rhino Stick — Pedals-Paired Flight & Combat
  {
    id: 'starter-x56-stick-flight-pedals',
    schemaVersion: 1,
    name: 'Logitech / Saitek X56 Stick — Pedals-Paired Flight & Combat',
    description:
      'X56 combat stick mapped to Pitch (Y) and Roll (X) with Twist Z left free so dedicated rudder pedals own Yaw without axis overlap.',
    role: 'flight-primary-pedals',
    hardwareFamily: 'logitech-x56-stick',
    preferredVariantId: 'x56-stick',
    compatibleVariantIds: ['x56-stick'],
    source: 'verified-starter',
    status: 'complete',
    author: 'SCBind Verified Starter',
    targetGameBranch: GAME_METADATA.gameBranch,
    requiresExternalSoftware: 'none',
    deviceOptions: {
      type: 'joystick',
      instance: 1,
      productName: 'Saitek Pro Flight X-56 Rhino Stick {22210738-0000-0000-0000-504944564944}',
      inversions: {
        flight_move_pitch: false,
        flight_move_roll: false
      }
    },
    actionMaps: buildActionMapsFromSpecs([
      { map: 'spaceship_movement', action: 'v_pitch', key: 'y' },
      { map: 'spaceship_movement', action: 'v_roll', key: 'x' },
      ...X56_STICK_SHARED_COMBAT_SPECS
    ]),
    notes: 'Pair with Saitek Rudder Pedals (Yaw) or another rudder pedal module.',
    createdAt: STARTER_TIMESTAMP,
    updatedAt: STARTER_TIMESTAMP
  },

  // 14. Logitech / Saitek X56 Rhino Dual Throttle — Dual Throttle, 6DOF Slew & Systems
  {
    id: 'starter-x56-throttle-6dof',
    schemaVersion: 1,
    name: 'Logitech / Saitek X56 Throttle — Dual Throttle, 6DOF Slew & Systems',
    description:
      'Dual throttle (X), thumb analog ministick 6DOF lateral/vertical strafe (RotX/RotY), top/bottom rotary speed & acceleration limiters, front H/I boost & spacebrake, H3/H4 hats, and full metal SW/TGL console.',
    role: 'throttle-6dof',
    hardwareFamily: 'logitech-x56-throttle',
    preferredVariantId: 'x56-throttle',
    compatibleVariantIds: ['x56-throttle'],
    source: 'verified-starter',
    status: 'complete',
    author: 'SCBind Verified Starter',
    targetGameBranch: GAME_METADATA.gameBranch,
    requiresExternalSoftware: 'none',
    deviceOptions: {
      type: 'joystick',
      instance: 1,
      productName: 'Saitek Pro Flight X-56 Rhino Throttle {A2210738-0000-0000-0000-504944564944}',
      inversions: {
        flight_strafe_longitudinal: true
      }
    },
    actionMaps: buildActionMapsFromSpecs([
      // Main Throttle, Thumb Ministick 6DOF Strafe & F/G Rotary Limiters
      { map: 'spaceship_movement', action: 'v_strafe_longitudinal', key: 'x' },
      { map: 'spaceship_movement', action: 'v_strafe_lateral', key: 'rotx' },
      { map: 'spaceship_movement', action: 'v_strafe_vertical', key: 'roty' },
      { map: 'spaceship_movement', action: 'v_ifcs_speed_limiter_abs', key: 'z' },
      { map: 'spaceship_movement', action: 'v_accel_range_abs', key: 'rotz' },
      // Front Grip: H Boost, I Spacebrake, K1 Speed Step & Pinky Power Throttle
      { map: 'spaceship_movement', action: 'v_afterburner', key: 'button5', activationMode: 'press' },
      { map: 'spaceship_movement', action: 'v_space_brake', key: 'button4', activationMode: 'press' },
      { map: 'spaceship_movement', action: 'v_ifcs_speed_limiter_increment', key: 'button28', activationMode: 'press' },
      { map: 'spaceship_movement', action: 'v_ifcs_speed_limiter_decrement', key: 'button29', activationMode: 'press' },
      { map: 'spaceship_power', action: 'v_power_throttle_up', key: 'button30', activationMode: 'press' },
      { map: 'spaceship_power', action: 'v_power_throttle_down', key: 'button31', activationMode: 'press' },
      // Side Thumb Buttons & Rotary Pushes
      { map: 'spaceship_movement', action: 'v_ifcs_vector_decoupling_toggle', key: 'button1', activationMode: 'press' },
      { map: 'spaceship_movement', action: 'v_ifcs_speed_limiter_toggle', key: 'button2', activationMode: 'press' },
      { map: 'spaceship_movement', action: 'v_ifcs_toggle_gforce_safety', key: 'button3', activationMode: 'press' },
      { map: 'spaceship_radar', action: 'v_invoke_ping', key: 'button32', activationMode: 'hold' },
      { map: 'spaceship_movement', action: 'v_ifcs_throttle_swap_mode', key: 'button33', activationMode: 'press' },
      // H3 Hat (B20–B23): Quantum & Scanning
      { map: 'spaceship_quantum', action: 'v_toggle_qdrive_engagement', key: 'button20', activationMode: 'delayed_press' },
      { map: 'spaceship_movement', action: 'v_master_mode_cycle_long', key: 'button21', activationMode: 'delayed_press' },
      { map: 'seat_general', action: 'v_toggle_scan_mode', key: 'button22', activationMode: 'press' },
      { map: 'spaceship_scanning', action: 'v_scanning_trigger_scan', key: 'button23', activationMode: 'hold' },
      // H4 Hat (B24–B27): Engineering Power Assignments
      { map: 'spaceship_power', action: 'v_engineering_assignment_weapons_increase', key: 'button24', activationMode: 'press' },
      { map: 'spaceship_power', action: 'v_engineering_assignment_shields_increase', key: 'button25', activationMode: 'press' },
      { map: 'spaceship_power', action: 'v_engineering_assignment_reset', key: 'button26', activationMode: 'press' },
      { map: 'spaceship_power', action: 'v_engineering_assignment_engine_increase', key: 'button27', activationMode: 'press' },
      // Base Metal Switches SW1–SW6 (B6–B11): Landing, VTOL, ATC, Lights, Doors, Autoland
      { map: 'spaceship_movement', action: 'v_toggle_landing_system', key: 'button6', activationMode: 'press' },
      { map: 'spaceship_movement', action: 'v_vtol_toggle', key: 'button7', activationMode: 'press' },
      { map: 'spaceship_movement', action: 'v_atc_request', key: 'button8', activationMode: 'press' },
      { map: 'lights_controller', action: 'v_lights', key: 'button9', activationMode: 'press' },
      { map: 'seat_general', action: 'v_toggle_all_doors', key: 'button10', activationMode: 'press' },
      { map: 'spaceship_movement', action: 'v_autoland', key: 'button11', activationMode: 'delayed_press' },
      // Base Toggles TGL1–TGL4 (B12–B19): Power, Mining, View & HUD
      { map: 'spaceship_general', action: 'v_flightready', key: 'button12', activationMode: 'press' },
      { map: 'spaceship_power', action: 'v_power_toggle', key: 'button13', activationMode: 'press' },
      { map: 'spaceship_power', action: 'v_power_toggle_weapons', key: 'button14', activationMode: 'press' },
      { map: 'spaceship_power', action: 'v_power_toggle_shields', key: 'button15', activationMode: 'press' },
      { map: 'spaceship_power', action: 'v_power_toggle_thrusters', key: 'button16', activationMode: 'press' },
      { map: 'seat_general', action: 'v_toggle_mining_mode', key: 'button17', activationMode: 'press' },
      { map: 'spaceship_view', action: 'v_view_cycle_fwd', key: 'button18', activationMode: 'press' },
      { map: 'spaceship_movement', action: 'v_flight_advanced_hud_toggle', key: 'button19', activationMode: 'press' }
    ]),
    notes:
      'Pairs cleanly with the X56 Stick, VKB Gladiator EVO, or Warthog Stick. Lock the dual throttle levers together for unified X-axis longitudinal strafe.',
    createdAt: STARTER_TIMESTAMP,
    updatedAt: STARTER_TIMESTAMP
  },

  // 15. VIRPIL Constellation ALPHA — Primary Flight & Combat (3-Axis)
  {
    id: 'starter-virpil-alpha-flight-3axis',
    schemaVersion: 1,
    name: 'VIRPIL Constellation ALPHA — Primary Flight & Combat (3-Axis)',
    description:
      'Complete 3-axis combat stick role (Pitch Y, Yaw X, Roll Twist Z) for VIRPIL Constellation ALPHA / ALPHA Prime (Right or Left grip) with dual-stage + flip triggers, targeting, shield distribution, countermeasures, power assignments, and analog ministick freelook.',
    role: 'flight-primary',
    hardwareFamily: 'virpil-constellation-alpha',
    preferredVariantId: 'virpil-alpha-right',
    compatibleVariantIds: ['virpil-alpha-right', 'virpil-alpha-left'],
    source: 'verified-starter',
    status: 'complete',
    author: 'SCBind Verified Starter',
    targetGameBranch: GAME_METADATA.gameBranch,
    requiresExternalSoftware: 'none',
    deviceOptions: {
      type: 'joystick',
      instance: 1,
      productName: 'RIGHT VPC Stick WarBRD {43EB3344-0000-0000-0000-504944564944}',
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
      ...VIRPIL_ALPHA_SHARED_COMBAT_SPECS
    ]),
    notes:
      'Modern VIRPIL 3344 firmware DirectInput numbering (identical across Constellation ALPHA Right & Left grips). Zero conflicts with 6DOF throttle modules.',
    createdAt: STARTER_TIMESTAMP,
    updatedAt: STARTER_TIMESTAMP
  },

  // 16. VIRPIL Constellation ALPHA — Pedals-Paired Flight & Combat
  {
    id: 'starter-virpil-alpha-flight-pedals',
    schemaVersion: 1,
    name: 'VIRPIL Constellation ALPHA — Pedals-Paired Flight & Combat',
    description:
      'VIRPIL Constellation ALPHA combat stick role mapped to Pitch (Y) and Roll (X) with Twist free so dedicated rudder pedals cleanly own Yaw without axis overlap.',
    role: 'flight-primary-pedals',
    hardwareFamily: 'virpil-constellation-alpha',
    preferredVariantId: 'virpil-alpha-right',
    compatibleVariantIds: ['virpil-alpha-right', 'virpil-alpha-left'],
    source: 'verified-starter',
    status: 'complete',
    author: 'SCBind Verified Starter',
    targetGameBranch: GAME_METADATA.gameBranch,
    requiresExternalSoftware: 'none',
    deviceOptions: {
      type: 'joystick',
      instance: 1,
      productName: 'RIGHT VPC Stick WarBRD {43EB3344-0000-0000-0000-504944564944}',
      inversions: {
        flight_move_pitch: false,
        flight_move_roll: false
      }
    },
    actionMaps: buildActionMapsFromSpecs([
      { map: 'spaceship_movement', action: 'v_pitch', key: 'y' },
      { map: 'spaceship_movement', action: 'v_roll', key: 'x' },
      ...VIRPIL_ALPHA_SHARED_COMBAT_SPECS
    ]),
    notes: 'Pair with Saitek Rudder Pedals (Yaw) or any rudder pedal module.',
    createdAt: STARTER_TIMESTAMP,
    updatedAt: STARTER_TIMESTAMP
  },

  // 17. VIRPIL Constellation ALPHA — 6DOF Strafe & Systems
  {
    id: 'starter-virpil-alpha-6dof',
    schemaVersion: 1,
    name: 'VIRPIL Constellation ALPHA — 6DOF Strafe & Systems',
    description:
      '6DOF HOSAS off-hand role for VIRPIL Constellation ALPHA (Left or Right, upright or with Z-Extension): longitudinal/lateral/vertical strafe, trigger boost, metal brake lever Spacebrake, scroll-wheel speed limiter, decoupled, cruise, quantum, scanning, landing, and power controls.',
    role: 'throttle-6dof',
    hardwareFamily: 'virpil-constellation-alpha',
    preferredVariantId: 'virpil-alpha-left',
    compatibleVariantIds: ['virpil-alpha-left', 'virpil-alpha-right'],
    source: 'verified-starter',
    status: 'complete',
    author: 'SCBind Verified Starter',
    targetGameBranch: GAME_METADATA.gameBranch,
    requiresExternalSoftware: 'none',
    deviceOptions: {
      type: 'joystick',
      instance: 1,
      productName: 'LEFT VPC Stick WarBRD {83EB3344-0000-0000-0000-504944564944}',
      inversions: {
        flight_strafe_longitudinal: false,
        flight_strafe_lateral: false,
        flight_strafe_vertical: false
      }
    },
    actionMaps: buildActionMapsFromSpecs([
      // 6DOF Gimbal Strafe
      { map: 'spaceship_movement', action: 'v_strafe_longitudinal', key: 'y' },
      { map: 'spaceship_movement', action: 'v_strafe_lateral', key: 'x' },
      { map: 'spaceship_movement', action: 'v_strafe_vertical', key: 'rotz' },
      // Main Trigger (Boost) & Metal Brake Lever (Spacebrake)
      { map: 'spaceship_movement', action: 'v_afterburner', key: 'button1', activationMode: 'press' },
      { map: 'spaceship_movement', action: 'v_space_brake', key: 'button31', activationMode: 'press' },
      // Scroll Wheel (Speed Limiter Step + Toggle)
      { map: 'spaceship_movement', action: 'v_ifcs_speed_limiter_increment', key: 'button24', activationMode: 'press' },
      { map: 'spaceship_movement', action: 'v_ifcs_speed_limiter_decrement', key: 'button23', activationMode: 'press' },
      { map: 'spaceship_movement', action: 'v_ifcs_speed_limiter_toggle', key: 'button21', activationMode: 'press' },
      // Grip Face & Pinky Buttons
      { map: 'spaceship_movement', action: 'v_ifcs_vector_decoupling_toggle', key: 'button3', activationMode: 'press' },
      { map: 'spaceship_movement', action: 'v_ifcs_throttle_swap_mode', key: 'button4', activationMode: 'press' },
      { map: 'spaceship_radar', action: 'v_invoke_ping', key: 'button2', activationMode: 'hold' },
      // Top 4-Way Castle Hat (B13–B17): Landing, VTOL, ATC, Doors, Autoland
      { map: 'spaceship_movement', action: 'v_toggle_landing_system', key: 'button14', activationMode: 'press' },
      { map: 'spaceship_movement', action: 'v_vtol_toggle', key: 'button15', activationMode: 'press' },
      { map: 'spaceship_movement', action: 'v_atc_request', key: 'button16', activationMode: 'press' },
      { map: 'seat_general', action: 'v_toggle_all_doors', key: 'button17', activationMode: 'press' },
      { map: 'spaceship_movement', action: 'v_autoland', key: 'button13', activationMode: 'delayed_press' },
      // Center 4-Way Hat (B8–B12): Quantum, Master Mode, Scanning & Mining
      { map: 'spaceship_quantum', action: 'v_toggle_qdrive_engagement', key: 'button9', activationMode: 'delayed_press' },
      { map: 'spaceship_movement', action: 'v_master_mode_cycle_long', key: 'button10', activationMode: 'delayed_press' },
      { map: 'seat_general', action: 'v_toggle_scan_mode', key: 'button11', activationMode: 'press' },
      { map: 'spaceship_scanning', action: 'v_scanning_trigger_scan', key: 'button12', activationMode: 'hold' },
      { map: 'seat_general', action: 'v_toggle_mining_mode', key: 'button8', activationMode: 'press' },
      // Flip Trigger: Ship Headlights
      { map: 'lights_controller', action: 'v_lights', key: 'button6', activationMode: 'press' },
      // Side 4-Way Thumb Hat (B25–B29): Flight Ready & Power Subsystems
      { map: 'spaceship_general', action: 'v_flightready', key: 'button26', activationMode: 'press' },
      { map: 'spaceship_power', action: 'v_power_toggle', key: 'button27', activationMode: 'press' },
      { map: 'spaceship_power', action: 'v_power_toggle_weapons', key: 'button28', activationMode: 'press' },
      { map: 'spaceship_power', action: 'v_power_toggle_shields', key: 'button29', activationMode: 'press' },
      { map: 'spaceship_power', action: 'v_power_toggle_thrusters', key: 'button25', activationMode: 'press' },
      // Top 2-Way Switch (B18–B20): Acceleration Limiter & G-Safe
      { map: 'spaceship_movement', action: 'v_accel_range_increment', key: 'button19', activationMode: 'press' },
      { map: 'spaceship_movement', action: 'v_accel_range_decrement', key: 'button20', activationMode: 'press' },
      { map: 'spaceship_movement', action: 'v_ifcs_toggle_gforce_safety', key: 'button18', activationMode: 'press' }
    ]),
    axisAdaptations: [
      {
        id: 'virpil-z-ext-invert-vertical',
        label: 'Z-Extension / Angled Vertical Strafe Ergonomics',
        description:
          'Inverts Twist Z vertical strafe so rotating a Z-Extension grip upward climbs and rotating downward descends.',
        applicableVariants: ['virpil-alpha-left', 'virpil-alpha-right'],
        inversionOverrides: {
          flight_strafe_vertical: true
        }
      }
    ],
    notes:
      'Spaceship 6DOF off-hand layout featuring Spacebrake on the metal Brake Lever (button31) and Speed Limiter on the Thumb Scroll Wheel (button23/24).',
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
  },
  {
    id: 'recipe-vkb-t16000m-hosas',
    name: 'VKB EVO + Thrustmaster T.16000M (6DOF HOSAS)',
    tagline: 'Cross-brand VKB combat stick + T.16000M throttle stick',
    slots: [
      { slotInstance: 1, moduleId: 'starter-vkb-evo-r-flight-3axis', targetVariantId: 'vkb-gladiator-evo-r' },
      { slotInstance: 2, moduleId: 'starter-t16000m-6dof', targetVariantId: 't16000m-fcs' }
    ]
  },
  {
    id: 'recipe-vkb-twcs-hotas',
    name: 'VKB EVO + Thrustmaster TWCS Throttle',
    tagline: 'Popular mid-tier hybrid HOTAS',
    slots: [
      { slotInstance: 1, moduleId: 'starter-vkb-evo-r-flight-3axis', targetVariantId: 'vkb-gladiator-evo-r' },
      { slotInstance: 2, moduleId: 'starter-twcs-throttle-6dof', targetVariantId: 'twcs-throttle' }
    ]
  },
  {
    id: 'recipe-t16000m-twcs-hotas',
    name: 'Thrustmaster T.16000M FCS + TWCS Throttle',
    tagline: 'Complete FCS HOTAS with 6DOF ministick',
    slots: [
      { slotInstance: 1, moduleId: 'starter-t16000m-flight-3axis', targetVariantId: 't16000m-fcs' },
      { slotInstance: 2, moduleId: 'starter-twcs-throttle-6dof', targetVariantId: 'twcs-throttle' }
    ]
  },
  {
    id: 'recipe-x56-hotas',
    name: 'Logitech / Saitek X56 Rhino HOTAS',
    tagline: '3-axis combat stick + dual throttle console',
    slots: [
      { slotInstance: 1, moduleId: 'starter-x56-stick-flight-3axis', targetVariantId: 'x56-stick' },
      { slotInstance: 2, moduleId: 'starter-x56-throttle-6dof', targetVariantId: 'x56-throttle' }
    ]
  },
  {
    id: 'recipe-dual-virpil-alpha-hosas',
    name: 'Dual VIRPIL Constellation ALPHA (6DOF HOSAS)',
    tagline: 'Flagship twin-ALPHA 6DOF space-sim rig',
    slots: [
      { slotInstance: 1, moduleId: 'starter-virpil-alpha-flight-3axis', targetVariantId: 'virpil-alpha-right' },
      { slotInstance: 2, moduleId: 'starter-virpil-alpha-6dof', targetVariantId: 'virpil-alpha-left' }
    ]
  },
  {
    id: 'recipe-virpil-alpha-twcs-hotas',
    name: 'VIRPIL ALPHA + Thrustmaster TWCS Throttle',
    tagline: 'Cross-brand VIRPIL combat stick + TWCS 6DOF throttle',
    slots: [
      { slotInstance: 1, moduleId: 'starter-virpil-alpha-flight-3axis', targetVariantId: 'virpil-alpha-right' },
      { slotInstance: 2, moduleId: 'starter-twcs-throttle-6dof', targetVariantId: 'twcs-throttle' }
    ]
  },
  {
    id: 'recipe-virpil-alpha-warthog-pedals',
    name: 'VIRPIL ALPHA + Warthog Throttle + Pedals',
    tagline: '3-brand enthusiast HOTASAS cockpit',
    slots: [
      { slotInstance: 1, moduleId: 'starter-virpil-alpha-flight-pedals', targetVariantId: 'virpil-alpha-right' },
      { slotInstance: 2, moduleId: 'starter-warthog-throttle-6dof', targetVariantId: 'warthog-throttle' },
      { slotInstance: 3, moduleId: 'starter-saitek-pedals-yaw', targetVariantId: 'saitek-rudder-pedals' }
    ]
  }
];
