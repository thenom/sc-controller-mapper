import type {
  ActionMapsDocument,
  BindingInput,
  ControllerModule,
  ControllerRoleId
} from '@sc-mapping/shared-types';
import { ExclusionMatrix } from '@sc-mapping/resolver';
import {
  getVisualTemplateById,
  matchDeviceToVisualTemplate,
  type ControlCallout,
  type JoystickLayoutId,
  type JoystickVisualTemplate
} from '../data/joystickLayouts';
import type { ResolvedJoystickDevice } from './devicePairing';

export type ErgonomicsGuidelineId =
  | 'hat-coherence'
  | 'hands-on-grip'
  | 'role-separation'
  | 'trigger-priority'
  | 'paired-polarity'
  | 'destructive-guard';

export interface ErgonomicsTip {
  id: string;
  guidelineId: ErgonomicsGuidelineId;
  guidelineTitle: string;
  controlTitle?: string;
  actionNames: string[];
  message: string;
}

export interface ErgonomicsReport {
  status: 'good' | 'tips';
  tips: ErgonomicsTip[];
  evaluatedActionCount: number;
}

export interface ErgonomicsGuidelineSummary {
  id: ErgonomicsGuidelineId;
  title: string;
  summary: string;
}

export const ERGONOMICS_GUIDELINES: ErgonomicsGuidelineSummary[] = [
  {
    id: 'hat-coherence',
    title: 'Hat & Switch Coherence',
    summary: 'Group related functions (e.g. all Targeting, all Shields, all Countermeasures, or all Landing) on the same hat or scroll wheel.'
  },
  {
    id: 'hands-on-grip',
    title: 'Hands-On-Grip Priority',
    summary: 'Keep time-critical combat and flight controls off flight-stick base buttons so your aiming hand stays on the grip.'
  },
  {
    id: 'role-separation',
    title: 'Role Hand Separation',
    summary: 'Keep landing gear, ATC, doors, and ship startup on the throttle/off-hand rather than the primary flight stick.'
  },
  {
    id: 'trigger-priority',
    title: 'Primary Trigger Priority',
    summary: 'Reserve the main trigger for high-frequency actions (Weapons on flight stick; Boost/Brake/Ping on 6DOF off-hand).'
  },
  {
    id: 'paired-polarity',
    title: 'Paired Up/Down Polarity',
    summary: 'Pair opposite directions on rockers, encoders, and scroll wheels with matching Increase/Decrease or Forward/Back steps.'
  },
  {
    id: 'destructive-guard',
    title: 'Destructive Action Guard',
    summary: 'Guard high-risk actions (Eject, Self-Destruct, Jettison Cargo) with Hold, Double-Tap, or a modifier chord.'
  }
];

type ActionDomain =
  | 'weapons'
  | 'missiles'
  | 'targeting'
  | 'shields'
  | 'countermeasures'
  | 'flight-propulsion'
  | 'landing-approach'
  | 'nav-scanning'
  | 'ship-power'
  | 'camera-view'
  | 'destructive'
  | 'other';

const DOMAIN_LABELS: Record<ActionDomain, string> = {
  weapons: 'Weapons',
  missiles: 'Missiles',
  targeting: 'Targeting',
  shields: 'Shields',
  countermeasures: 'Countermeasures',
  'flight-propulsion': 'Flight & IFCS',
  'landing-approach': 'Landing & Utility',
  'nav-scanning': 'Quantum & Scanning',
  'ship-power': 'Power & Ship Systems',
  'camera-view': 'Camera & View',
  destructive: 'Destructive Safety',
  other: 'Misc'
};

const DESTRUCTIVE_ACTIONS = new Set([
  'v_eject',
  'v_self_destruct',
  'v_jettison_cargo',
  'player_suicide'
]);

const LANDING_APPROACH_ACTIONS = new Set([
  'v_toggle_landing_system',
  'v_vtol_toggle',
  'v_atc_request',
  'v_autoland',
  'v_toggle_all_doors',
  'v_open_all_doors',
  'v_close_all_doors',
  'v_lock_all_doors',
  'v_unlock_all_doors'
]);

const TIME_CRITICAL_COMBAT_ACTIONS = new Set([
  'v_attack_group1',
  'v_attack_group2',
  'v_weapon_toggle_launch_missile',
  'v_weapon_launch_missile',
  'v_weapon_countermeasure_decoy_launch',
  'v_weapon_countermeasure_noise_launch',
  'v_weapon_countermeasure_decoy_launch_panic',
  'v_afterburner',
  'v_space_brake',
  'v_target_under_reticle',
  'v_master_mode_cycle'
]);

interface NormalizedBinding {
  mapName: string;
  actionName: string;
  key: string;
  input: BindingInput;
  domain: ActionDomain;
}

export function classifyActionDomain(mapName: string, actionName: string): ActionDomain {
  const m = mapName.toLowerCase();
  const a = actionName.toLowerCase();

  if (DESTRUCTIVE_ACTIONS.has(a)) return 'destructive';
  if (LANDING_APPROACH_ACTIONS.has(a)) return 'landing-approach';
  if (a.includes('countermeasure') || a.includes('decoy') || a.includes('noise')) {
    return 'countermeasures';
  }
  if (a.includes('shield_raise') || a.includes('shield_reset')) {
    return 'shields';
  }
  if (m === 'spaceship_missiles' || a.includes('missile')) {
    return 'missiles';
  }
  if (m === 'spaceship_weapons' || a.startsWith('v_attack_group') || a.includes('weapon_gimbal') || a.includes('staggered_fire')) {
    return 'weapons';
  }
  if (m.startsWith('spaceship_targeting') || a.startsWith('v_target_') || a.includes('look_ahead')) {
    return 'targeting';
  }
  if (
    m === 'spaceship_quantum' ||
    m === 'spaceship_scanning' ||
    m === 'spaceship_radar' ||
    a === 'v_master_mode_cycle_long' ||
    a.includes('scan') ||
    a.includes('ping') ||
    a.includes('mining_mode') ||
    a.includes('salvage_mode') ||
    a.includes('qdrive')
  ) {
    return 'nav-scanning';
  }
  if (
    m === 'spaceship_power' ||
    m === 'lights_controller' ||
    a === 'v_flightready' ||
    a.startsWith('v_power_') ||
    a.startsWith('v_engineering_') ||
    a === 'v_lights'
  ) {
    return 'ship-power';
  }
  if (m === 'spaceship_view' || a.startsWith('v_view_')) {
    return 'camera-view';
  }
  if (m === 'spaceship_movement') {
    return 'flight-propulsion';
  }
  return 'other';
}

function getStepStem(actionName: string): { stem: string; direction: 'up' | 'down' } | null {
  const a = actionName.toLowerCase();
  const upMatch = a.match(/^(.+?)_(increment|increase|up|fwd|forward|next)$/);
  if (upMatch) return { stem: upMatch[1], direction: 'up' };
  const downMatch = a.match(/^(.+?)_(decrement|decrease|down|back|backward|prev|previous)$/);
  if (downMatch) return { stem: downMatch[1], direction: 'down' };
  // Handle middle-position increase/decrease (e.g. v_weapon_increase_max_missiles)
  if (a.includes('_increase_')) {
    return { stem: a.replace('_increase_', '_STEP_'), direction: 'up' };
  }
  if (a.includes('_decrease_')) {
    return { stem: a.replace('_decrease_', '_STEP_'), direction: 'down' };
  }
  return null;
}

function isBaseControlOnStick(
  ctrl: ControlCallout,
  template: JoystickVisualTemplate
): boolean {
  if (template.category !== 'flight-stick') return false;
  return (
    ctrl.controlType === 'switch-bank' ||
    ctrl.id.startsWith('base_') ||
    /\bbase\b/i.test(ctrl.title)
  );
}

const DEDICATED_OPERATOR_MODE_MAPS = new Set([
  'spaceship_weapons',
  'spaceship_missiles',
  'spaceship_mining',
  'spaceship_salvage',
  'spaceship_scanning',
  'ship_scanning'
]);

function isSpaceshipCockpitMap(mapName: string): boolean {
  const lower = mapName.toLowerCase();
  if (lower === 'default' || lower === 'debug' || lower === 'server_renderer') {
    return false;
  }
  return ExclusionMatrix.areContextsConcurrent(lower, 'spaceship_movement');
}

function areErgonomicallyConcurrent(a: NormalizedBinding, b: NormalizedBinding): boolean {
  if (!ExclusionMatrix.areContextsConcurrent(a.mapName, b.mapName)) return false;
  if (ExclusionMatrix.areActionsMutuallyExclusive(a.mapName, a.actionName, b.mapName, b.actionName)) {
    return false;
  }
  if (!ExclusionMatrix.areMasterModesConcurrent(a.actionName, b.actionName)) return false;
  return true;
}

function partitionPhysicalSubControls(
  ctrl: ControlCallout
): Array<{ id: string; title: string; slots: ControlCallout['slots'] }> {
  // Some dense throttle diagram callout cards combine two adjacent physical controls
  // (e.g. "Side 4-Way Hats (H3 & H4)" or "Front K1 Rocker & Pinky Wheel").
  // Partition by leading slot label token so each physical hat/rocker is evaluated independently.
  if (ctrl.title.includes('&') && ctrl.slots.length >= 4) {
    const groups = new Map<string, ControlCallout['slots']>();
    for (const slot of ctrl.slots) {
      const prefix = slot.label.trim().split(/\s+/)[0] || ctrl.id;
      const list = groups.get(prefix) || [];
      list.push(slot);
      groups.set(prefix, list);
    }
    if (groups.size >= 2) {
      return Array.from(groups.entries()).map(([prefix, slots]) => ({
        id: `${ctrl.id}-${prefix.toLowerCase()}`,
        title: `${ctrl.title} (${prefix})`,
        slots
      }));
    }
  }
  // Dual-mode POV hat / analog ministick controls (e.g. VKB Gladiator EVO A1) switch
  // between digital POV mode (hat1_*) and analog axis mode (rotx/roty) via hardware toggle.
  // Evaluate digital POV bindings separately from analog ministick axes.
  if (ctrl.controlType === 'hat8') {
    const analogSlots = ctrl.slots.filter(s => /^(rot)?[xyz]$|^slider\d+$/i.test(s.primaryCode));
    const digitalSlots = ctrl.slots.filter(s => !/^(rot)?[xyz]$|^slider\d+$/i.test(s.primaryCode));
    if (analogSlots.length > 0 && digitalSlots.length > 0) {
      return [
        { id: `${ctrl.id}-pov`, title: `${ctrl.title} (POV Mode)`, slots: digitalSlots },
        { id: `${ctrl.id}-analog`, title: `${ctrl.title} (Analog Mode)`, slots: analogSlots }
      ];
    }
  }

  return [{ id: ctrl.id, title: ctrl.title, slots: ctrl.slots }];
}

function evaluateBindingsErgonomics(
  bindings: NormalizedBinding[],
  template: JoystickVisualTemplate | null,
  role?: ControllerRoleId
): ErgonomicsReport {
  const tips: ErgonomicsTip[] = [];
  const seenIds = new Set<string>();

  const pushTip = (tip: ErgonomicsTip) => {
    if (seenIds.has(tip.id)) return;
    seenIds.add(tip.id);
    tips.push(tip);
  };

  // Cockpit-only bindings for HOTAS/HOSAS ergonomics rules (excludes mutually exclusive FPS/EVA/turret/ground/camera/UI maps)
  const cockpitBindings = bindings.filter(b => isSpaceshipCockpitMap(b.mapName));

  // Index cockpit bindings by normalized hardware key
  const byKey = new Map<string, NormalizedBinding[]>();
  for (const b of cockpitBindings) {
    const k = b.key.toLowerCase();
    const list = byKey.get(k) || [];
    list.push(b);
    byKey.set(k, list);
  }

  // Guideline 6: Destructive Action Guard (works across all contexts even without a hardware template)
  for (const b of bindings) {
    if (b.domain !== 'destructive') continue;
    const mode = (b.input.activationMode || 'press').toLowerCase();
    const isGuarded =
      mode === 'hold' ||
      mode === 'delayed_press' ||
      mode === 'double_tap' ||
      (b.input.multiTap !== undefined && b.input.multiTap >= 2) ||
      (b.input.modifiers !== undefined && b.input.modifiers.length > 0);
    if (!isGuarded) {
      pushTip({
        id: `destructive-${b.actionName}-${b.key}`,
        guidelineId: 'destructive-guard',
        guidelineTitle: 'Destructive Action Guard',
        actionNames: [b.actionName],
        message: `\`${b.actionName}\` is bound to a single-tap press on \`${b.key}\`. Consider using Hold, Double-Tap, or a modifier chord to prevent accidental activation.`
      });
    }
  }

  // Guideline 3: Role-Appropriate Hand Separation (when a role is specified)
  if (role === 'flight-primary' || role === 'flight-primary-pedals') {
    const offRoleUtility = cockpitBindings.filter(
      b =>
        b.domain === 'landing-approach' ||
        b.actionName === 'v_flightready' ||
        b.actionName === 'v_toggle_qdrive_engagement'
    );
    if (offRoleUtility.length > 0) {
      const names = Array.from(new Set(offRoleUtility.map(b => b.actionName)));
      pushTip({
        id: `role-utility-on-flight-stick`,
        guidelineId: 'role-separation',
        guidelineTitle: 'Role Hand Separation',
        actionNames: names,
        message: `Approach/utility controls (${names.slice(0, 3).join(', ')}) are mapped to a Primary Flight Stick. Moving landing/startup controls to your Throttle or Off-Hand keeps your flight hand steady on final approach.`
      });
    }
  } else if (role === 'throttle-6dof') {
    const primaryTriggersOnThrottle = cockpitBindings.filter(
      b => b.actionName === 'v_attack_group1' || b.actionName === 'v_attack_group2'
    );
    if (primaryTriggersOnThrottle.length > 0) {
      const names = Array.from(new Set(primaryTriggersOnThrottle.map(b => b.actionName)));
      pushTip({
        id: `role-weapons-on-throttle`,
        guidelineId: 'role-separation',
        guidelineTitle: 'Role Hand Separation',
        actionNames: names,
        message: `Primary weapon fire (${names.join(', ')}) is mapped on a Throttle / 6DOF module. Pilots typically reserve main firing triggers for the Primary Flight Stick.`
      });
    }
  } else if (role === 'pedals-yaw' || role === 'pedals-roll') {
    const nonFlightOnPedals = cockpitBindings.filter(
      b =>
        b.domain === 'landing-approach' ||
        b.domain === 'ship-power' ||
        b.domain === 'nav-scanning'
    );
    if (nonFlightOnPedals.length > 0) {
      const names = Array.from(new Set(nonFlightOnPedals.map(b => b.actionName)));
      pushTip({
        id: `role-utility-on-pedals`,
        guidelineId: 'role-separation',
        guidelineTitle: 'Role Hand Separation',
        actionNames: names,
        message: `Utility/system actions (${names.slice(0, 3).join(', ')}) are bound to Rudder Pedals. Pedals work best for continuous flight axes (Yaw/Roll) and momentary Boost/Spacebrake toe presses.`
      });
    }
  }

  // Guideline 4: Primary Trigger Priority (button1)
  // Operator-mode triggers (Weapons, Missiles, Scanning, Mining, Salvage) are mutually exclusive
  // stances and are all completely appropriate on the main trigger!
  const triggerBindings = byKey.get('button1') || [];
  if (triggerBindings.length > 0) {
    const isFlightStick =
      role === 'flight-primary' ||
      role === 'flight-primary-pedals' ||
      (!role && template?.category === 'flight-stick');
    const isSixDofStick =
      role === 'throttle-6dof' &&
      (template?.category === 'omni-throttle' ||
        template?.category === 'flight-stick' ||
        Boolean(template?.controls.some(c => c.controlType === 'trigger' && c.slots.some(s => s.primaryCode === 'button1'))));

    if (isFlightStick) {
      const nonCombatTrigger = triggerBindings.find(
        b =>
          !DEDICATED_OPERATOR_MODE_MAPS.has(b.mapName.toLowerCase()) &&
          (b.domain === 'landing-approach' ||
            b.domain === 'ship-power' ||
            b.domain === 'camera-view')
      );
      if (nonCombatTrigger) {
        pushTip({
          id: `trigger-priority-flight`,
          guidelineId: 'trigger-priority',
          guidelineTitle: 'Primary Trigger Priority',
          controlTitle: 'Main Trigger (B1)',
          actionNames: [nonCombatTrigger.actionName],
          message: `Main Trigger (\`button1\`) is bound to \`${nonCombatTrigger.actionName}\` (${DOMAIN_LABELS[nonCombatTrigger.domain]}). Reserve the primary trigger for high-frequency combat or operator-mode trigger actions.`
        });
      }
    } else if (isSixDofStick) {
      const lowFreqTrigger = triggerBindings.find(
        b =>
          !DEDICATED_OPERATOR_MODE_MAPS.has(b.mapName.toLowerCase()) &&
          (b.domain === 'landing-approach' ||
            b.domain === 'ship-power' ||
            b.domain === 'camera-view')
      );
      if (lowFreqTrigger) {
        pushTip({
          id: `trigger-priority-6dof`,
          guidelineId: 'trigger-priority',
          guidelineTitle: 'Primary Trigger Priority',
          controlTitle: 'Main Trigger (B1)',
          actionNames: [lowFreqTrigger.actionName],
          message: `Main Trigger (\`button1\`) on your 6DOF stick is bound to \`${lowFreqTrigger.actionName}\`. Reserve the primary index trigger for high-frequency flight actions like Boost, Spacebrake, or Ping.`
        });
      }
    }
  }

  // Template-aware physical layout checks (Guidelines 1, 2, 5)
  if (template) {
    for (const ctrl of template.controls) {
      const subControls = partitionPhysicalSubControls(ctrl);

      // Guideline 2: Hands-On-Grip Combat & Flight Priority (base buttons on flight sticks)
      if (isBaseControlOnStick(ctrl, template)) {
        const allCtrlBindings: NormalizedBinding[] = [];
        for (const slot of ctrl.slots) {
          const seenSlotKeys = new Set<string>();
          for (const mk of [slot.primaryCode, ...slot.matchKeys]) {
            const lk = mk.toLowerCase();
            if (seenSlotKeys.has(lk)) continue;
            seenSlotKeys.add(lk);
            const found = byKey.get(lk);
            if (found) allCtrlBindings.push(...found);
          }
        }
        const combatOnBase = allCtrlBindings.filter(b =>
          TIME_CRITICAL_COMBAT_ACTIONS.has(b.actionName.toLowerCase())
        );
        if (combatOnBase.length > 0) {
          const names = Array.from(new Set(combatOnBase.map(b => b.actionName)));
          pushTip({
            id: `hands-on-grip-${ctrl.id}`,
            guidelineId: 'hands-on-grip',
            guidelineTitle: 'Hands-On-Grip Priority',
            controlTitle: ctrl.title,
            actionNames: names,
            message: `${ctrl.title} holds time-critical combat input (${names.slice(0, 3).join(', ')}). Reaching off the stick grip mid-fight can disrupt aiming—move to a grip control unless intended for your off-hand.`
          });
        }
      }

      for (const sub of subControls) {
        const matchedBindings: NormalizedBinding[] = [];
        for (const slot of sub.slots) {
          const seenSlotKeys = new Set<string>();
          for (const mk of [slot.primaryCode, ...slot.matchKeys]) {
            const lk = mk.toLowerCase();
            if (seenSlotKeys.has(lk)) continue;
            seenSlotKeys.add(lk);
            const found = byKey.get(lk);
            if (found) matchedBindings.push(...found);
          }
        }

        if (matchedBindings.length === 0) continue;

        // Guideline 1: Hat / Encoder / Rocker Domain Coherence
        // Only flags domains that are concurrently active in the same operational context / operator mode
        // (reusing a combat hat for Mining, Salvage, Scanning, or SCM vs NAV is good HOTAS design!).
        if (
          ctrl.controlType === 'hat4' ||
          ctrl.controlType === 'hat8' ||
          ctrl.controlType === 'encoder' ||
          ctrl.controlType === 'toggle'
        ) {
          const mixedDomains = new Set<ActionDomain>();
          const mixedActionNames = new Set<string>();
          for (let i = 0; i < matchedBindings.length; i++) {
            const a = matchedBindings[i];
            if (a.domain === 'other') continue;
            for (let j = i + 1; j < matchedBindings.length; j++) {
              const b = matchedBindings[j];
              if (b.domain === 'other' || a.domain === b.domain) continue;
              if (areErgonomicallyConcurrent(a, b)) {
                mixedDomains.add(a.domain);
                mixedDomains.add(b.domain);
                mixedActionNames.add(a.actionName);
                mixedActionNames.add(b.actionName);
              }
            }
          }
          if (mixedDomains.size >= 2) {
            const domainNames = Array.from(mixedDomains).map(d => DOMAIN_LABELS[d]);
            pushTip({
              id: `hat-coherence-${sub.id}`,
              guidelineId: 'hat-coherence',
              guidelineTitle: 'Hat & Switch Coherence',
              controlTitle: sub.title,
              actionNames: Array.from(mixedActionNames),
              message: `${sub.title} mixes ${domainNames.join(' + ')} within the same active mode. Grouping one functional domain per hat or wheel builds faster muscle memory.`
            });
          }
        }

        // Guideline 5: Paired Up/Down Polarity on 2-way encoders / rockers / 2-way triggers
        // Only compares bindings that are concurrently active (never flags cross-mode pairs).
        if (
          ctrl.controlType === 'encoder' ||
          ctrl.controlType === 'toggle' ||
          ctrl.controlType === 'trigger'
        ) {
          const upSlot = sub.slots.find(s => /\b(up|fwd|forward|push)\b/i.test(s.label));
          const downSlot = sub.slots.find(s => /\b(down|aft|back|pull)\b/i.test(s.label));
          if (upSlot && downSlot && upSlot.primaryCode !== downSlot.primaryCode) {
            const upBindings = byKey.get(upSlot.primaryCode.toLowerCase()) || [];
            const downBindings = byKey.get(downSlot.primaryCode.toLowerCase()) || [];
            for (const upB of upBindings) {
              const concurrentDown = downBindings.filter(d => areErgonomicallyConcurrent(upB, d));
              if (concurrentDown.length === 0) continue;
              const upStem = getStepStem(upB.actionName);
              if (upStem) {
                const hasMatchingDown = concurrentDown.some(d => {
                  const ds = getStepStem(d.actionName);
                  return ds !== null && ds.stem === upStem.stem;
                });
                if (!hasMatchingDown) {
                  pushTip({
                    id: `paired-polarity-${sub.id}`,
                    guidelineId: 'paired-polarity',
                    guidelineTitle: 'Paired Up/Down Polarity',
                    controlTitle: sub.title,
                    actionNames: [upB.actionName, concurrentDown[0].actionName],
                    message: `${sub.title} pairs \`${upB.actionName}\` with \`${concurrentDown[0].actionName}\`. Pairing matching Up/Down steps on opposite directions of a rocker or wheel is easier to use by feel.`
                  });
                }
              }
            }
          }
        }
      }
    }
  }

  return {
    status: tips.length === 0 ? 'good' : 'tips',
    tips,
    evaluatedActionCount: bindings.length
  };
}

function inferRoleFromBindings(
  bindings: NormalizedBinding[],
  template: JoystickVisualTemplate | null
): ControllerRoleId | undefined {
  if (template?.category === 'pedals') return 'pedals-yaw';
  if (template?.category === 'throttle' || template?.category === 'omni-throttle') {
    return 'throttle-6dof';
  }

  let hasPitchOrRoll = false;
  let hasLongitudinalStrafe = false;
  for (const b of bindings) {
    if (b.actionName === 'v_pitch' || b.actionName === 'v_roll') hasPitchOrRoll = true;
    if (b.actionName.startsWith('v_strafe_longitudinal')) hasLongitudinalStrafe = true;
  }

  if (hasPitchOrRoll && !hasLongitudinalStrafe) return 'flight-primary';
  if (hasLongitudinalStrafe && !hasPitchOrRoll) return 'throttle-6dof';
  return undefined;
}

/**
 * Evaluates ergonomic guidelines for a single-device ControllerModule (normalized to js1_).
 */
export function evaluateModuleErgonomics(
  module: ControllerModule,
  targetVariantId?: JoystickLayoutId | string
): ErgonomicsReport {
  const variantId = (targetVariantId || module.preferredVariantId) as JoystickLayoutId;
  const template = getVisualTemplateById(variantId) ?? null;

  const bindings: NormalizedBinding[] = [];
  for (const [mapName, grp] of Object.entries(module.actionMaps)) {
    for (const action of Object.values(grp.actions)) {
      for (const inp of action.inputs) {
        if (!inp.devicePrefix.startsWith('js') || !inp.hardwareKey) continue;
        bindings.push({
          mapName,
          actionName: action.name,
          key: inp.hardwareKey.toLowerCase(),
          input: inp,
          domain: classifyActionDomain(mapName, action.name)
        });
      }
    }
  }

  const effectiveRole =
    module.role === 'custom' ? inferRoleFromBindings(bindings, template) : module.role;

  return evaluateBindingsErgonomics(bindings, template, effectiveRole);
}

/**
 * Evaluates ergonomic guidelines for a specific joystick instance inside a full ActionMapsDocument.
 */
export function evaluateDeviceErgonomics(
  doc: ActionMapsDocument,
  jsInstance: number,
  template: JoystickVisualTemplate | null,
  role?: ControllerRoleId
): ErgonomicsReport {
  const targetPrefix = `js${jsInstance}`;
  const bindings: NormalizedBinding[] = [];
  for (const [mapName, grp] of Object.entries(doc.actionMaps)) {
    for (const action of Object.values(grp.actions)) {
      for (const inp of action.inputs) {
        if (inp.devicePrefix !== targetPrefix || !inp.hardwareKey) continue;
        bindings.push({
          mapName,
          actionName: action.name,
          key: inp.hardwareKey.toLowerCase(),
          input: inp,
          domain: classifyActionDomain(mapName, action.name)
        });
      }
    }
  }

  return evaluateBindingsErgonomics(bindings, template, role);
}

function inferDeviceRole(
  doc: ActionMapsDocument,
  jsInstance: number,
  template: JoystickVisualTemplate | null
): ControllerRoleId | undefined {
  if (template?.category === 'pedals') return 'pedals-yaw';
  if (template?.category === 'throttle' || template?.category === 'omni-throttle') {
    return 'throttle-6dof';
  }

  const targetPrefix = `js${jsInstance}`;
  let hasPitchOrRoll = false;
  let hasLongitudinalStrafe = false;
  for (const grp of Object.values(doc.actionMaps)) {
    for (const action of Object.values(grp.actions)) {
      const boundHere = action.inputs.some(i => i.devicePrefix === targetPrefix && i.hardwareKey);
      if (!boundHere) continue;
      if (action.name === 'v_pitch' || action.name === 'v_roll') hasPitchOrRoll = true;
      if (action.name.startsWith('v_strafe_longitudinal')) hasLongitudinalStrafe = true;
    }
  }

  if (hasPitchOrRoll && !hasLongitudinalStrafe) return 'flight-primary';
  if (hasLongitudinalStrafe && !hasPitchOrRoll) return 'throttle-6dof';
  return undefined;
}

/**
 * Evaluates ergonomic guidelines across every joystick device in the Active Workspace
 * so pilots get continuous, whole-cockpit feedback across all 4 tabs.
 */
export function evaluateWorkspaceErgonomics(
  doc: ActionMapsDocument | null,
  devices: ResolvedJoystickDevice[]
): ErgonomicsReport {
  if (!doc || devices.length === 0) {
    return { status: 'good', tips: [], evaluatedActionCount: 0 };
  }

  const allTips: ErgonomicsTip[] = [];
  let totalEvaluated = 0;

  for (const dev of devices) {
    const match = matchDeviceToVisualTemplate(dev);
    const template = match?.template ?? null;
    const inferredRole = inferDeviceRole(doc, dev.instance, template);
    const devReport = evaluateDeviceErgonomics(doc, dev.instance, template, inferredRole);
    totalEvaluated += devReport.evaluatedActionCount;

    const deviceTag = `js${dev.instance} · ${dev.displayName || dev.productName || 'Joystick'}`;
    for (const tip of devReport.tips) {
      allTips.push({
        ...tip,
        id: `js${dev.instance}-${tip.id}`,
        controlTitle: tip.controlTitle ? `${deviceTag} · ${tip.controlTitle}` : deviceTag
      });
    }
  }

  return {
    status: allTips.length === 0 ? 'good' : 'tips',
    tips: allTips,
    evaluatedActionCount: totalEvaluated
  };
}
