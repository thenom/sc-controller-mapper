import { describe, it, expect } from 'vitest';
import type { ActionMapsDocument, ControllerModule } from '@sc-mapping/shared-types';
import { ConflictSeverity } from '@sc-mapping/shared-types';
import {
  ConflictResolver,
  ROLE_DEFINITIONS,
  ROLE_DEFINITION_LIST,
  evaluateRigReadiness,
  validateControllerModule
} from '../index.js';

function makeFlightStickModule(entries: Array<[string, string, string]>): ControllerModule {
  const actionMaps: ControllerModule['actionMaps'] = {};
  for (const [map, action, key] of entries) {
    if (!actionMaps[map]) {
      actionMaps[map] = { name: map, actions: {} };
    }
    actionMaps[map].actions[action] = {
      name: action,
      inputs: [
        {
          input: `js1_${key}`,
          devicePrefix: 'js1',
          hardwareKey: key,
          activationMode: 'press',
          bindType: 'rebind'
        }
      ]
    };
  }
  return {
    id: 'test-mod',
    schemaVersion: 1,
    name: 'Test Flight Stick',
    description: 'Unit test module',
    role: 'flight-primary',
    hardwareFamily: 'vkb-gladiator-nxt-evo-scg',
    preferredVariantId: 'vkb-gladiator-evo-r',
    compatibleVariantIds: ['vkb-gladiator-evo-r'],
    source: 'local-draft',
    status: 'draft',
    author: 'Tester',
    targetGameBranch: 'sc-alpha-5.0.0',
    requiresExternalSoftware: 'none',
    deviceOptions: {
      type: 'joystick',
      instance: 1,
      productName: 'VKBsim Gladiator EVO R',
      inversions: {}
    },
    actionMaps,
    createdAt: '2026-12-30T00:00:00.000Z',
    updatedAt: '2026-12-30T00:00:00.000Z'
  };
}

describe('ModuleValidator (Completeness Gate)', () => {
  const EIGHT_OF_TEN: Array<[string, string, string]> = [
    ['spaceship_movement', 'v_pitch', 'y'],
    ['spaceship_movement', 'v_yaw', 'x'],
    ['spaceship_movement', 'v_roll', 'rotz'],
    ['spaceship_weapons', 'v_attack_group1', 'button1'],
    ['spaceship_weapons', 'v_attack_group2', 'button2'],
    ['spaceship_missiles', 'v_weapon_toggle_launch_missile', 'button3'],
    ['spaceship_targeting', 'v_target_lock_selected', 'button6'],
    ['spaceship_defensive', 'v_weapon_countermeasure_decoy_launch', 'button16']
  ];

  it('passes the gate at exactly 80% role coverage with all core items, valid actions, and 0 Fatal conflicts', () => {
    const mod = makeFlightStickModule(EIGHT_OF_TEN);
    const res = validateControllerModule(mod);
    expect(res.coveragePercent).toBe(80);
    expect(res.passed).toBe(true);
    expect(res.status).toBe('complete');
    expect(res.missingCoreItems).toHaveLength(0);
    expect(res.invalidActions).toHaveLength(0);
    expect(res.fatalConflictCount).toBe(0);
  });

  it('downgrades to draft below 80% coverage (70%)', () => {
    const mod = makeFlightStickModule(EIGHT_OF_TEN.slice(0, 7));
    const res = validateControllerModule(mod);
    expect(res.coveragePercent).toBe(70);
    expect(res.passed).toBe(false);
    expect(res.status).toBe('draft');
  });

  it('downgrades to draft when a core safety axis (v_pitch) is missing even at >=80% coverage', () => {
    const withoutPitch: Array<[string, string, string]> = [
      ['spaceship_movement', 'v_yaw', 'x'],
      ['spaceship_movement', 'v_roll', 'rotz'],
      ['spaceship_weapons', 'v_attack_group1', 'button1'],
      ['spaceship_weapons', 'v_attack_group2', 'button2'],
      ['spaceship_missiles', 'v_weapon_toggle_launch_missile', 'button3'],
      ['spaceship_targeting', 'v_target_lock_selected', 'button6'],
      ['spaceship_defensive', 'v_weapon_countermeasure_decoy_launch', 'button16'],
      ['spaceship_movement', 'v_master_mode_cycle', 'button4'],
      ['spaceship_defensive', 'v_shield_raise_level_forward', 'hat1_up']
    ];
    const mod = makeFlightStickModule(withoutPitch);
    const res = validateControllerModule(mod);
    expect(res.coveragePercent).toBe(90);
    expect(res.missingCoreItems).toContain('Pitch Axis');
    expect(res.passed).toBe(false);
    expect(res.status).toBe('draft');
  });

  it('rejects synthetic placeholder DirectInput keys (e.g. js1_pitch) and unknown catalog actions', () => {
    const mod = makeFlightStickModule([
      ...EIGHT_OF_TEN.slice(1),
      ['spaceship_movement', 'v_pitch', 'pitch'],
      ['spaceship_movement', 'v_nonexistent_fake_action_999', 'button9']
    ]);
    const res = validateControllerModule(mod);
    expect(res.passed).toBe(false);
    expect(res.invalidHardwareKeys).toContain('pitch');
    expect(res.invalidActions.some(a => a.actionName === 'v_nonexistent_fake_action_999')).toBe(true);
  });

  it('rejects modules with a Fatal conflict on the same stick', () => {
    const mod = makeFlightStickModule([
      ...EIGHT_OF_TEN,
      // Fatal collision: two concurrent SCM actions on button1
      ['spaceship_weapons', 'v_weapon_gimbals_state_toggle', 'button1']
    ]);
    const res = validateControllerModule(mod);
    expect(res.fatalConflictCount).toBeGreaterThan(0);
    expect(res.passed).toBe(false);
    expect(res.status).toBe('draft');
  });

  it('rejects modules containing obsolete/deprecated SC 3.23+ actions', () => {
    const mod = makeFlightStickModule([
      ...EIGHT_OF_TEN,
      ['spaceship_weapons', 'v_weapon_pip_toggle_lead_lag', 'button22']
    ]);
    const res = validateControllerModule(mod);
    expect(res.passed).toBe(false);
    expect(res.status).toBe('draft');
    expect(res.reasons.some(r => /obsolete\/deprecated/i.test(r))).toBe(true);
  });

  it('supports custom imported role metadata while keeping it non-publishable in the Completeness Gate', () => {
    expect(ROLE_DEFINITIONS.custom.shortLabel).toBe('Custom (Imported)');
    expect(ROLE_DEFINITION_LIST.some(r => r.id === 'custom')).toBe(false);

    const customMod: ControllerModule = {
      ...makeFlightStickModule(EIGHT_OF_TEN),
      role: 'custom',
      source: 'workspace-current'
    };
    const res = validateControllerModule(customMod);
    expect(res.coveragePercent).toBe(100);
    expect(res.passed).toBe(false);
    expect(res.reasons.some(r => /standard role/i.test(r))).toBe(true);
  });
});

describe('ConflictResolver Multi-Device <addbind> Warnings & Rig Readiness', () => {
  it('emits Severity 1 (Warning) for dual analog axis overlaps and multi-device digital <addbind> overlaps', () => {
    const doc: ActionMapsDocument = {
      version: 1,
      profileName: 'overlap_test',
      devices: [
        { type: 'joystick', instance: 1, productName: 'Stick', inversions: {} },
        { type: 'joystick', instance: 3, productName: 'Pedals', inversions: {} }
      ],
      actionMaps: {
        spaceship_movement: {
          name: 'spaceship_movement',
          actions: {
            v_yaw: {
              name: 'v_yaw',
              inputs: [
                { input: 'js1_rotz', devicePrefix: 'js1', hardwareKey: 'rotz', bindType: 'rebind' },
                { input: 'js3_rotz', devicePrefix: 'js3', hardwareKey: 'rotz', bindType: 'addbind' }
              ]
            },
            v_space_brake: {
              name: 'v_space_brake',
              inputs: [
                { input: 'js1_button2', devicePrefix: 'js1', hardwareKey: 'button2', bindType: 'rebind' },
                { input: 'js3_x', devicePrefix: 'js3', hardwareKey: 'x', bindType: 'addbind' }
              ]
            }
          }
        }
      }
    };

    const report = ConflictResolver.auditDocument(doc, { deviceFilter: 'js' });
    expect(report.fatalCount).toBe(0);
    expect(report.warningCount).toBe(2);

    const dualAxis = report.conflicts.find(c => c.conflictType === 'dual_axis_overlap');
    expect(dualAxis).toBeDefined();
    expect(dualAxis?.severity).toBe(ConflictSeverity.Warning);
    expect(dualAxis?.sourceAction).toBe('v_yaw');

    const multiDev = report.conflicts.find(c => c.conflictType === 'multi_device_action');
    expect(multiDev).toBeDefined();
    expect(multiDev?.severity).toBe(ConflictSeverity.Warning);
    expect(multiDev?.sourceAction).toBe('v_space_brake');
  });

  it('flags missing essential Yaw in evaluateRigReadiness when stick+throttle have no yaw axis', () => {
    const partialDoc: ActionMapsDocument = {
      version: 1,
      profileName: 'missing_yaw',
      devices: [],
      actionMaps: {
        spaceship_movement: {
          name: 'spaceship_movement',
          actions: {
            v_pitch: {
              name: 'v_pitch',
              inputs: [{ input: 'js1_y', devicePrefix: 'js1', hardwareKey: 'y', bindType: 'rebind' }]
            },
            v_roll: {
              name: 'v_roll',
              inputs: [{ input: 'js1_x', devicePrefix: 'js1', hardwareKey: 'x', bindType: 'rebind' }]
            }
          }
        }
      }
    };

    const readiness = evaluateRigReadiness(partialDoc);
    expect(readiness.essentialComplete).toBe(false);
    expect(readiness.categories.find(c => c.id === 'yaw')?.satisfied).toBe(false);
    expect(readiness.categories.find(c => c.id === 'pitch')?.satisfied).toBe(true);
  });

  it('provides specific diagnostic hints including legacy deprecated action detection and partial boost/brake status', () => {
    const legacyDoc: ActionMapsDocument = {
      version: 1,
      profileName: 'legacy_strafe_profile',
      devices: [],
      actionMaps: {
        spaceship_movement: {
          name: 'spaceship_movement',
          actions: {
            v_strafe_longitudinal_abs_rel: {
              name: 'v_strafe_longitudinal_abs_rel',
              inputs: [{ input: 'js1_y', devicePrefix: 'js1', hardwareKey: 'y', bindType: 'rebind' }]
            },
            v_afterburner: {
              name: 'v_afterburner',
              inputs: [{ input: 'js1_button1', devicePrefix: 'js1', hardwareKey: 'button1', bindType: 'rebind' }]
            }
          }
        },
        spaceship_quantum: {
          name: 'spaceship_quantum',
          actions: {
            v_toggle_quantum_mode: {
              name: 'v_toggle_quantum_mode',
              inputs: [{ input: 'js1_button5', devicePrefix: 'js1', hardwareKey: 'button5', bindType: 'rebind' }]
            }
          }
        }
      }
    };

    const readiness = evaluateRigReadiness(legacyDoc);
    const strafeCat = readiness.categories.find(c => c.id === 'strafe_forward');
    expect(strafeCat?.satisfied).toBe(false);
    expect(strafeCat?.hint).toContain('v_strafe_longitudinal_abs_rel');
    expect(strafeCat?.hint).toContain('v_strafe_longitudinal');

    const boostBrakeCat = readiness.categories.find(c => c.id === 'boost_brake');
    expect(boostBrakeCat?.satisfied).toBe(false);
    expect(boostBrakeCat?.hint).toContain('Spacebrake (v_space_brake)');

    const modesCat = readiness.categories.find(c => c.id === 'modes_quantum');
    expect(modesCat?.satisfied).toBe(false);
    expect(modesCat?.hint).toContain('v_toggle_quantum_mode');

    // Also verify opposite partial case: Spacebrake bound without Boost
    const brakeOnlyDoc: ActionMapsDocument = {
      version: 1,
      profileName: 'brake_only',
      devices: [],
      actionMaps: {
        spaceship_movement: {
          name: 'spaceship_movement',
          actions: {
            v_space_brake: {
              name: 'v_space_brake',
              inputs: [{ input: 'js1_button2', devicePrefix: 'js1', hardwareKey: 'button2', bindType: 'rebind' }]
            }
          }
        }
      }
    };
    const brakeOnlyReadiness = evaluateRigReadiness(brakeOnlyDoc);
    expect(brakeOnlyReadiness.categories.find(c => c.id === 'boost_brake')?.hint).toContain(
      'Boost / Afterburner (v_afterburner)'
    );
  });
});
