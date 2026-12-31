import { describe, it, expect } from 'vitest';
import type {
  ActionMapsDocument,
  ActivationMode,
  BindingInput,
  ControllerModule
} from '@sc-mapping/shared-types';
import {
  ERGONOMICS_GUIDELINES,
  classifyActionDomain,
  evaluateDeviceErgonomics,
  evaluateModuleErgonomics,
  evaluateWorkspaceErgonomics
} from '../ergonomicsEvaluator';
import { STARTER_CONTROLLER_MODULES } from '../../data/starterModules';
import { getVisualTemplateById } from '../../data/joystickLayouts';

function makeBinding(
  key: string,
  opts: { activationMode?: ActivationMode; multiTap?: number; modifiers?: string[] } = {}
): BindingInput {
  return {
    input: `js1_${key}`,
    devicePrefix: 'js1',
    hardwareKey: key,
    bindType: 'rebind',
    activationMode: opts.activationMode,
    multiTap: opts.multiTap,
    modifiers: opts.modifiers
  };
}

function makeTestModule(
  overrides: Partial<ControllerModule> = {}
): ControllerModule {
  return {
    id: 'test-ergo-mod',
    schemaVersion: 1,
    name: 'Test Ergonomics Stick',
    description: 'Unit test module',
    role: 'flight-primary',
    hardwareFamily: 'vkb-gladiator-nxt-evo-scg',
    preferredVariantId: 'vkb-gladiator-evo-r',
    compatibleVariantIds: ['vkb-gladiator-evo-r'],
    source: 'local-saved',
    status: 'complete',
    author: 'Tester',
    targetGameBranch: 'sc-alpha-5.0.0',
    requiresExternalSoftware: 'none',
    deviceOptions: {
      type: 'joystick',
      instance: 1,
      productName: 'VKBsim Gladiator EVO R',
      inversions: {}
    },
    actionMaps: {},
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides
  };
}

describe('ergonomicsEvaluator', () => {
  it('exposes all 6 advisory ergonomics guidelines and classifies Star Citizen domains accurately', () => {
    expect(ERGONOMICS_GUIDELINES).toHaveLength(6);
    expect(classifyActionDomain('spaceship_weapons', 'v_attack_group1')).toBe('weapons');
    expect(classifyActionDomain('spaceship_missiles', 'v_weapon_increase_max_missiles')).toBe('missiles');
    expect(classifyActionDomain('spaceship_targeting_advanced', 'v_target_under_reticle')).toBe('targeting');
    expect(classifyActionDomain('spaceship_defensive', 'v_shield_raise_level_forward')).toBe('shields');
    expect(classifyActionDomain('spaceship_defensive', 'v_weapon_countermeasure_decoy_launch')).toBe('countermeasures');
    expect(classifyActionDomain('spaceship_movement', 'v_toggle_landing_system')).toBe('landing-approach');
    expect(classifyActionDomain('spaceship_quantum', 'v_toggle_qdrive_engagement')).toBe('nav-scanning');
    expect(classifyActionDomain('spaceship_power', 'v_power_toggle')).toBe('ship-power');
    expect(classifyActionDomain('spaceship_view', 'v_view_freelook_mode')).toBe('camera-view');
    expect(classifyActionDomain('spaceship_movement', 'v_pitch')).toBe('flight-propulsion');
    expect(classifyActionDomain('spaceship_general', 'v_eject')).toBe('destructive');
    expect(classifyActionDomain('default', 'custom_unrecognized_action')).toBe('other');
  });

  it('flags mixed-domain hats, stick base combat controls, role mismatches, trigger priority, unpaired rockers, and unguarded destructive actions', () => {
    const awkwardModule = makeTestModule({
      role: 'flight-primary',
      preferredVariantId: 'vkb-gladiator-evo-r',
      actionMaps: {
        spaceship_movement: {
          name: 'spaceship_movement',
          actions: {
            // Landing gear on Primary Flight Stick + on Main Trigger (button1)
            v_toggle_landing_system: {
              name: 'v_toggle_landing_system',
              inputs: [makeBinding('button1', { activationMode: 'press' })]
            },
            // Unpaired rapid-fire trigger (button21 Up = Speed Limiter Up, button22 Down = Decoupled)
            v_ifcs_speed_limiter_increment: {
              name: 'v_ifcs_speed_limiter_increment',
              inputs: [makeBinding('button21', { activationMode: 'press' })]
            },
            v_ifcs_vector_decoupling_toggle: {
              name: 'v_ifcs_vector_decoupling_toggle',
              inputs: [makeBinding('button22', { activationMode: 'press' })]
            }
          }
        },
        spaceship_targeting_advanced: {
          name: 'spaceship_targeting_advanced',
          actions: {
            // Hat A3 mixes Targeting (button6) with Camera View (button7)
            v_target_under_reticle: {
              name: 'v_target_under_reticle',
              inputs: [makeBinding('button6', { activationMode: 'press' })]
            }
          }
        },
        spaceship_view: {
          name: 'spaceship_view',
          actions: {
            v_view_cycle_fwd: {
              name: 'v_view_cycle_fwd',
              inputs: [makeBinding('button7', { activationMode: 'press' })]
            }
          }
        },
        spaceship_defensive: {
          name: 'spaceship_defensive',
          actions: {
            // Time-critical Decoy on VKB Base Button F1 (button27)
            v_weapon_countermeasure_decoy_launch: {
              name: 'v_weapon_countermeasure_decoy_launch',
              inputs: [makeBinding('button27', { activationMode: 'press' })]
            }
          }
        },
        spaceship_general: {
          name: 'spaceship_general',
          actions: {
            // Destructive Eject on single-tap press with no modifier
            v_eject: {
              name: 'v_eject',
              inputs: [makeBinding('button3', { activationMode: 'press' })]
            }
          }
        }
      }
    });

    const report = evaluateModuleErgonomics(awkwardModule);
    expect(report.status).toBe('tips');
    const ids = report.tips.map(t => t.guidelineId);
    expect(ids).toContain('hat-coherence');
    expect(ids).toContain('hands-on-grip');
    expect(ids).toContain('role-separation');
    expect(ids).toContain('trigger-priority');
    expect(ids).toContain('paired-polarity');
    expect(ids).toContain('destructive-guard');
  });

  it('flags throttle weapon triggers, 6DOF low-frequency triggers, and utility actions on pedals, while accepting guarded destructive actions', () => {
    const throttleWithGun = makeTestModule({
      role: 'throttle-6dof',
      preferredVariantId: 'vkb-gladiator-evo-omni',
      actionMaps: {
        spaceship_weapons: {
          name: 'spaceship_weapons',
          actions: {
            v_attack_group1: { name: 'v_attack_group1', inputs: [makeBinding('button4')] }
          }
        },
        lights_controller: {
          name: 'lights_controller',
          actions: {
            v_lights: { name: 'v_lights', inputs: [makeBinding('button1')] }
          }
        },
        spaceship_general: {
          name: 'spaceship_general',
          actions: {
            // Properly guarded with hold -> should NOT flag destructive-guard
            v_eject: { name: 'v_eject', inputs: [makeBinding('button5', { activationMode: 'hold' })] }
          }
        }
      }
    });
    const throttleReport = evaluateModuleErgonomics(throttleWithGun);
    expect(throttleReport.tips.map(t => t.guidelineId)).toContain('role-separation');
    expect(throttleReport.tips.map(t => t.guidelineId)).toContain('trigger-priority');
    expect(throttleReport.tips.map(t => t.guidelineId)).not.toContain('destructive-guard');

    const pedalsWithPower = makeTestModule({
      role: 'pedals-yaw',
      hardwareFamily: 'saitek-rudder-pedals',
      preferredVariantId: 'saitek-rudder-pedals',
      actionMaps: {
        spaceship_power: {
          name: 'spaceship_power',
          actions: {
            v_power_toggle: { name: 'v_power_toggle', inputs: [makeBinding('button1')] }
          }
        }
      }
    });
    const pedalsReport = evaluateModuleErgonomics(pedalsWithPower);
    expect(pedalsReport.tips.map(t => t.guidelineId)).toContain('role-separation');
  });

  it('evaluates full ActionMapsDocuments for a specific joystick instance', () => {
    const doc: ActionMapsDocument = {
      version: '1',
      profileName: 'DocTest',
      devices: [],
      actionMaps: {
        spaceship_weapons: {
          name: 'spaceship_weapons',
          actions: {
            v_attack_group1: {
              name: 'v_attack_group1',
              inputs: [makeBinding('button1', { activationMode: 'press' })]
            }
          }
        }
      }
    };
    const tpl = getVisualTemplateById('vkb-gladiator-evo-r')!;
    const report = evaluateDeviceErgonomics(doc, 1, tpl);
    expect(report.status).toBe('good');
    expect(report.tips).toEqual([]);
    expect(report.evaluatedActionCount).toBe(1);
  });

  it('confirms all 17 verified starter modules have zero hat coherence, role separation, trigger priority, paired polarity, or destructive guard tips', () => {
    for (const mod of STARTER_CONTROLLER_MODULES) {
      const report = evaluateModuleErgonomics(mod);
      const nonBaseTips = report.tips.filter(t => t.guidelineId !== 'hands-on-grip');
      expect(
        { id: mod.id, tips: nonBaseTips },
        `Starter module ${mod.id} triggered unexpected ergonomics tips`
      ).toEqual({ id: mod.id, tips: [] });

      // Every non-T.16000M primary flight module should be 100% clean ('good')
      if (!mod.id.startsWith('starter-t16000m-flight')) {
        expect(report.status, `Expected ${mod.id} to pass all ergonomics guidelines`).toBe('good');
      }
    }
  });

  it('evaluates whole-workspace ergonomics across multiple devices with device-scoped tip labels', () => {
    expect(evaluateWorkspaceErgonomics(null, [])).toEqual({
      status: 'good',
      tips: [],
      evaluatedActionCount: 0
    });

    const doc: ActionMapsDocument = {
      version: '1',
      profileName: 'WorkspaceMultiDevice',
      devices: [],
      actionMaps: {
        spaceship_movement: {
          name: 'spaceship_movement',
          actions: {
            v_pitch: { name: 'v_pitch', inputs: [makeBinding('y')] },
            v_toggle_landing_system: {
              name: 'v_toggle_landing_system',
              inputs: [makeBinding('button4', { activationMode: 'press' })]
            },
            v_strafe_longitudinal: {
              name: 'v_strafe_longitudinal',
              inputs: [{ ...makeBinding('z'), input: 'js2_z', devicePrefix: 'js2' }]
            }
          }
        },
        spaceship_weapons: {
          name: 'spaceship_weapons',
          actions: {
            v_attack_group1: {
              name: 'v_attack_group1',
              inputs: [{ ...makeBinding('button2'), input: 'js2_button2', devicePrefix: 'js2' }]
            }
          }
        }
      }
    };

    const report = evaluateWorkspaceErgonomics(doc, [
      {
        type: 'joystick',
        instance: 1,
        productName: 'VKBsim Gladiator EVO R',
        displayName: 'VKBsim Gladiator EVO R',
        inversions: {},
        vidPid: { vid: '231d', pid: '0200' }
      },
      {
        type: 'joystick',
        instance: 2,
        productName: 'TWCS Throttle',
        displayName: 'TWCS Throttle',
        inversions: {},
        vidPid: { vid: '044f', pid: 'b687' }
      }
    ]);

    expect(report.status).toBe('tips');
    expect(report.evaluatedActionCount).toBe(4);
    expect(report.tips.some(t => t.controlTitle?.includes('js1 · VKBsim Gladiator EVO R'))).toBe(true);
    expect(report.tips.some(t => t.controlTitle?.includes('js2 · TWCS Throttle'))).toBe(true);
  });

  it('respects mutually exclusive Operator Modes and operational domains (Scanning/Mining/Salvage/Turret on trigger & hats produce zero false positives)', () => {
    const multiModeStick = makeTestModule({
      role: 'flight-primary',
      preferredVariantId: 'vkb-gladiator-evo-r',
      actionMaps: {
        // Main trigger shared across mutually exclusive Operator Modes: Weapons, Scanning, Mining, Salvage
        spaceship_weapons: {
          name: 'spaceship_weapons',
          actions: {
            v_attack_group1: { name: 'v_attack_group1', inputs: [makeBinding('button1')] }
          }
        },
        spaceship_scanning: {
          name: 'spaceship_scanning',
          actions: {
            v_scanning_trigger_scan: { name: 'v_scanning_trigger_scan', inputs: [makeBinding('button1', { activationMode: 'hold' })] },
            v_scanning_focus_increase: { name: 'v_scanning_focus_increase', inputs: [makeBinding('button6')] },
            v_scanning_focus_decrease: { name: 'v_scanning_focus_decrease', inputs: [makeBinding('button8')] }
          }
        },
        spaceship_mining: {
          name: 'spaceship_mining',
          actions: {
            v_mining_laser_fire: { name: 'v_mining_laser_fire', inputs: [makeBinding('button1')] },
            v_mining_throttle_increase: { name: 'v_mining_throttle_increase', inputs: [makeBinding('button21')] },
            v_mining_throttle_decrease: { name: 'v_mining_throttle_decrease', inputs: [makeBinding('button22')] }
          }
        },
        // Hat A3 owns Targeting in Combat mode while Scanning focus uses it in Scanning mode
        spaceship_targeting_advanced: {
          name: 'spaceship_targeting_advanced',
          actions: {
            v_target_under_reticle: { name: 'v_target_under_reticle', inputs: [makeBinding('button6')] },
            v_target_cycle_hostile_fwd: { name: 'v_target_cycle_hostile_fwd', inputs: [makeBinding('button7')] },
            // VKB dual-mode A1: digital POV hat for Targeting + analog ministick (rotx/roty) for Freelook
            v_target_cycle_all_fwd: { name: 'v_target_cycle_all_fwd', inputs: [makeBinding('hat1_up')] }
          }
        },
        spaceship_view: {
          name: 'spaceship_view',
          actions: {
            v_view_yaw: { name: 'v_view_yaw', inputs: [makeBinding('rotx')] },
            v_view_pitch: { name: 'v_view_pitch', inputs: [makeBinding('roty')] }
          }
        },
        // Non-spaceship domains (Turret / On-Foot / Ground Vehicle) must not trigger cockpit HOTAS warnings
        turret_movement: {
          name: 'turret_movement',
          actions: {
            v_turret_gyromode: { name: 'v_turret_gyromode', inputs: [makeBinding('button7')] }
          }
        },
        player: {
          name: 'player',
          actions: {
            sprint: { name: 'sprint', inputs: [makeBinding('button1')] }
          }
        }
      }
    });

    const report = evaluateModuleErgonomics(multiModeStick);
    expect(report.status).toBe('good');
    expect(report.tips).toEqual([]);
  });
});
