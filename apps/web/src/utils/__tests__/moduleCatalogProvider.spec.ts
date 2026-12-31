import { describe, it, expect, beforeEach } from 'vitest';
import type { ControllerModule, SavedRigPreset } from '@sc-mapping/shared-types';
import {
  LocalModuleCatalogProvider,
  evaluateModuleCompleteness,
  parseModuleFromJson,
  serializeModuleToJson
} from '../moduleCatalogProvider';
import { STARTER_CONTROLLER_MODULES } from '../../data/starterModules';

function makeDraftModule(overrides: Partial<ControllerModule> = {}): ControllerModule {
  return {
    id: 'local-draft-test',
    schemaVersion: 1,
    name: 'Incomplete Test Stick',
    description: 'WIP stick with only pitch bound',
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
    actionMaps: {
      spaceship_movement: {
        name: 'spaceship_movement',
        actions: {
          v_pitch: {
            name: 'v_pitch',
            inputs: [
              {
                raw: 'js1_y',
                device: 'js',
                deviceIndex: 1,
                key: 'y',
                bindType: 'rebind',
                modifiers: []
              }
            ]
          }
        }
      }
    },
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides
  };
}

describe('moduleCatalogProvider', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('lists starter modules and persists, updates, and deletes local modules', () => {
    const provider = new LocalModuleCatalogProvider();
    expect(provider.listLocalModules()).toEqual([]);
    expect(provider.listModules().length).toBe(STARTER_CONTROLLER_MODULES.length);
    expect(provider.getModule(STARTER_CONTROLLER_MODULES[0].id)).toBeDefined();
    expect(provider.getModule('non-existent-id')).toBeUndefined();

    // Save a complete module copied from starter with local id
    const completeCopy: ControllerModule = {
      ...STARTER_CONTROLLER_MODULES[0],
      id: 'local-complete-1',
      name: 'My Complete VKB'
    };
    const saveComplete = provider.saveLocalModule(completeCopy);
    expect(saveComplete.validation.passed).toBe(true);
    expect(saveComplete.saved.source).toBe('local-saved');
    expect(saveComplete.saved.status).toBe('complete');
    expect(provider.getModule('local-complete-1')?.name).toBe('My Complete VKB');

    // Save a draft module
    const draft = makeDraftModule({ id: 'local-draft-1' });
    const saveDraft = provider.saveLocalModule(draft);
    expect(saveDraft.validation.passed).toBe(false);
    expect(saveDraft.saved.source).toBe('local-draft');
    expect(saveDraft.saved.status).toBe('draft');
    expect(provider.listLocalModules()).toHaveLength(2);

    // Updating existing module id deduplicates rather than duplicating
    provider.saveLocalModule({ ...draft, name: 'Updated Draft Name' });
    expect(provider.listLocalModules()).toHaveLength(2);
    expect(provider.getModule('local-draft-1')?.name).toBe('Updated Draft Name');

    // Delete local module
    provider.deleteLocalModule('local-draft-1');
    expect(provider.listLocalModules()).toHaveLength(1);
    expect(provider.getModule('local-draft-1')).toBeUndefined();
  });

  it('persists, updates, and deletes saved rig presets and handles malformed localStorage gracefully', () => {
    const provider = new LocalModuleCatalogProvider();
    const rig: SavedRigPreset = {
      id: 'rig-1',
      name: 'My HOSAS',
      profileName: 'My_HOSAS',
      slots: [
        { slotInstance: 1, moduleId: STARTER_CONTROLLER_MODULES[0].id, targetVariantId: 'vkb-gladiator-evo-r' }
      ],
      overlapResolutions: {},
      createdAt: '',
      updatedAt: ''
    };

    const saved = provider.saveRig(rig);
    expect(saved.createdAt).toBeTruthy();
    expect(provider.listSavedRigs()).toHaveLength(1);

    // Update same rig id replaces it
    provider.saveRig({ ...saved, name: 'My HOSAS v2' });
    expect(provider.listSavedRigs()).toHaveLength(1);
    expect(provider.listSavedRigs()[0].name).toBe('My HOSAS v2');

    // Delete rig
    provider.deleteRig('rig-1');
    expect(provider.listSavedRigs()).toHaveLength(0);

    // Corrupted JSON or non-array in localStorage safely falls back to []
    window.localStorage.setItem('scbind.localModules.v1', '{not valid json');
    window.localStorage.setItem('scbind.savedRigs.v1', JSON.stringify({ notAnArray: true }));
    expect(provider.listLocalModules()).toEqual([]);
    expect(provider.listSavedRigs()).toEqual([]);
  });

  it('evaluates generic-joystick modules without hardware-family key restrictions', () => {
    const genericMod = makeDraftModule({
      hardwareFamily: 'generic-joystick',
      preferredVariantId: 'generic-joystick',
      compatibleVariantIds: ['generic-joystick']
    });
    const res = evaluateModuleCompleteness(genericMod);
    expect(res.invalidHardwareKeys).toEqual([]);
    expect(res.passed).toBe(false);
  });

  it('serializes and parses .scmodule.json for complete, draft, starter-prefixed, and invalid inputs', () => {
    // Round-trip a starter module (should remap starter- id to local-import- and remain complete)
    const starterJson = serializeModuleToJson(STARTER_CONTROLLER_MODULES[0]);
    const parsedComplete = parseModuleFromJson(starterJson);
    expect(parsedComplete.module.id.startsWith('local-import-')).toBe(true);
    expect(parsedComplete.validation.passed).toBe(true);
    expect(parsedComplete.module.source).toBe('local-saved');
    expect(parsedComplete.module.status).toBe('complete');

    // Round-trip a draft with minimal fields (keeps non-starter id and downgrades to local-draft)
    const draft = makeDraftModule({ id: 'custom-user-id', description: '', author: '' });
    const parsedDraft = parseModuleFromJson(
      JSON.stringify({
        id: draft.id,
        name: draft.name,
        role: draft.role,
        deviceOptions: { type: 'joystick', instance: 2, productName: 'Stick' },
        actionMaps: draft.actionMaps
      })
    );
    expect(parsedDraft.module.id).toBe('custom-user-id');
    expect(parsedDraft.module.deviceOptions.instance).toBe(1);
    expect(parsedDraft.module.source).toBe('local-draft');
    expect(parsedDraft.module.status).toBe('draft');
    expect(parsedDraft.validation.passed).toBe(false);

    // Invalid JSON
    expect(() => parseModuleFromJson('{bad')).toThrow(/Invalid JSON file/i);
    // Non-object JSON
    expect(() => parseModuleFromJson('null')).toThrow(/JSON object/i);
    // Missing required fields
    expect(() => parseModuleFromJson(JSON.stringify({ name: 'OnlyName' }))).toThrow(
      /Missing required module fields/i
    );
  });
});
