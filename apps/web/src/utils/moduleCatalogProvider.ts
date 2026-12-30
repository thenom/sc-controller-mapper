import type {
  ControllerModule,
  ModuleValidationResult,
  SavedRigPreset
} from '@sc-mapping/shared-types';
import { validateControllerModule } from '@sc-mapping/resolver';
import { STARTER_CONTROLLER_MODULES } from '../data/starterModules';
import { getValidHardwareKeysForFamily } from '../data/joystickLayouts';

const LOCAL_MODULES_STORAGE_NAME = 'scbind.localModules.v1';
const LOCAL_RIGS_STORAGE_NAME = 'scbind.savedRigs.v1';

/**
 * Pluggable catalog provider boundary.
 * Day 1 uses LocalModuleCatalogProvider (Verified Starters + browser localStorage).
 * Day 2 can plug in a Git-backed Community Registry or Cloudflare D1 provider without changing UI code.
 */
export interface ModuleCatalogProvider {
  listModules(): ControllerModule[];
  getModule(id: string): ControllerModule | undefined;
  saveLocalModule(module: ControllerModule): {
    saved: ControllerModule;
    validation: ModuleValidationResult;
  };
  deleteLocalModule(id: string): void;
  listSavedRigs(): SavedRigPreset[];
  saveRig(rig: SavedRigPreset): SavedRigPreset;
  deleteRig(id: string): void;
}

/**
 * Runs the Completeness Gate with hardware-family direct-input verification when the family is known.
 */
export function evaluateModuleCompleteness(module: ControllerModule): ModuleValidationResult {
  const familyKeys =
    module.hardwareFamily !== 'generic-joystick'
      ? getValidHardwareKeysForFamily(module.hardwareFamily)
      : undefined;

  return validateControllerModule(module, {
    allowedHardwareKeys: familyKeys && familyKeys.size > 0 ? familyKeys : undefined
  });
}

function safeReadStorage<T>(key: string, fallback: T): T {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return fallback;
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWriteStorage<T>(key: string, value: T): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota or private-mode errors gracefully
  }
}

export class LocalModuleCatalogProvider implements ModuleCatalogProvider {
  public listLocalModules(): ControllerModule[] {
    const items = safeReadStorage<ControllerModule[]>(LOCAL_MODULES_STORAGE_NAME, []);
    return Array.isArray(items) ? items : [];
  }

  public listModules(): ControllerModule[] {
    return [...STARTER_CONTROLLER_MODULES, ...this.listLocalModules()];
  }

  public getModule(id: string): ControllerModule | undefined {
    return this.listModules().find(m => m.id === id);
  }

  public saveLocalModule(module: ControllerModule): {
    saved: ControllerModule;
    validation: ModuleValidationResult;
  } {
    const validation = evaluateModuleCompleteness(module);
    const now = new Date().toISOString();
    const normalized: ControllerModule = {
      ...module,
      schemaVersion: 1,
      status: validation.status,
      source: validation.passed ? 'local-saved' : 'local-draft',
      updatedAt: now,
      createdAt: module.createdAt || now
    };

    const existing = this.listLocalModules().filter(m => m.id !== normalized.id);
    existing.unshift(normalized);
    safeWriteStorage(LOCAL_MODULES_STORAGE_NAME, existing);

    return { saved: normalized, validation };
  }

  public deleteLocalModule(id: string): void {
    const remaining = this.listLocalModules().filter(m => m.id !== id);
    safeWriteStorage(LOCAL_MODULES_STORAGE_NAME, remaining);
  }

  public listSavedRigs(): SavedRigPreset[] {
    const items = safeReadStorage<SavedRigPreset[]>(LOCAL_RIGS_STORAGE_NAME, []);
    return Array.isArray(items) ? items : [];
  }

  public saveRig(rig: SavedRigPreset): SavedRigPreset {
    const now = new Date().toISOString();
    const normalized: SavedRigPreset = {
      ...rig,
      updatedAt: now,
      createdAt: rig.createdAt || now
    };
    const existing = this.listSavedRigs().filter(r => r.id !== normalized.id);
    existing.unshift(normalized);
    safeWriteStorage(LOCAL_RIGS_STORAGE_NAME, existing);
    return normalized;
  }

  public deleteRig(id: string): void {
    const remaining = this.listSavedRigs().filter(r => r.id !== id);
    safeWriteStorage(LOCAL_RIGS_STORAGE_NAME, remaining);
  }
}

export const defaultModuleCatalogProvider = new LocalModuleCatalogProvider();

/**
 * Serializes a ControllerModule to portable `.scmodule.json` text.
 */
export function serializeModuleToJson(module: ControllerModule): string {
  return JSON.stringify(module, null, 2);
}

/**
 * Parses and validates an imported `.scmodule.json` string.
 * Any imported module that fails the Completeness Gate is safely downgraded to 'local-draft'.
 */
export function parseModuleFromJson(rawJson: string): {
  module: ControllerModule;
  validation: ModuleValidationResult;
} {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    throw new Error('Invalid JSON file. Expected a valid .scmodule.json controller module.');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Module file must contain a JSON object.');
  }

  const candidate = parsed as Partial<ControllerModule>;
  if (!candidate.name || !candidate.role || !candidate.deviceOptions || !candidate.actionMaps) {
    throw new Error(
      'Missing required module fields (name, role, deviceOptions, actionMaps).'
    );
  }

  const now = new Date().toISOString();
  const baseModule: ControllerModule = {
    id: candidate.id && !candidate.id.startsWith('starter-')
      ? candidate.id
      : `local-import-${Date.now()}`,
    schemaVersion: 1,
    name: String(candidate.name).trim(),
    description: String(candidate.description || 'Imported controller module'),
    role: candidate.role,
    hardwareFamily: candidate.hardwareFamily || 'generic-joystick',
    preferredVariantId: candidate.preferredVariantId || 'generic-joystick',
    compatibleVariantIds: Array.isArray(candidate.compatibleVariantIds)
      ? candidate.compatibleVariantIds
      : candidate.preferredVariantId
        ? [candidate.preferredVariantId]
        : [],
    source: 'local-draft',
    status: 'draft',
    author: String(candidate.author || 'Imported'),
    targetGameBranch: String(candidate.targetGameBranch || 'unknown'),
    requiresExternalSoftware: candidate.requiresExternalSoftware || 'none',
    deviceOptions: {
      ...candidate.deviceOptions,
      type: 'joystick',
      instance: 1,
      inversions: candidate.deviceOptions.inversions || {}
    },
    actionMaps: candidate.actionMaps,
    axisAdaptations: candidate.axisAdaptations,
    notes: candidate.notes,
    createdAt: candidate.createdAt || now,
    updatedAt: now
  };

  const validation = evaluateModuleCompleteness(baseModule);
  baseModule.status = validation.status;
  baseModule.source = validation.passed ? 'local-saved' : 'local-draft';

  return { module: baseModule, validation };
}
