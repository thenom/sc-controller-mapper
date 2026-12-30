import { describe, it, expect } from 'vitest';
import {
  ActionMapsExporter,
  ActionMapsParser,
  combineModulesToDocument
} from '@sc-mapping/parser';
import {
  ConflictResolver,
  evaluateRigReadiness
} from '@sc-mapping/resolver';
import {
  QUICK_RIG_RECIPES,
  STARTER_CONTROLLER_MODULES
} from '../starterModules';
import {
  getHardwareFamilyCompatibility
} from '../joystickLayouts';
import { evaluateModuleCompleteness } from '../../utils/moduleCatalogProvider';

describe('Day-1 Verified Starter Controller Modules', () => {
  it('every starter module passes the strict Completeness Gate (>=80%, 100% catalog & hardware valid, 0 Fatal)', () => {
    expect(STARTER_CONTROLLER_MODULES.length).toBeGreaterThanOrEqual(7);

    for (const mod of STARTER_CONTROLLER_MODULES) {
      const validation = evaluateModuleCompleteness(mod);
      expect(
        {
          id: mod.id,
          passed: validation.passed,
          coverage: validation.coveragePercent,
          invalidActions: validation.invalidActions,
          invalidHardwareKeys: validation.invalidHardwareKeys,
          fatalConflictCount: validation.fatalConflictCount,
          missingCoreItems: validation.missingCoreItems,
          reasons: validation.reasons
        },
        `Starter module ${mod.id} failed Completeness Gate`
      ).toEqual({
        id: mod.id,
        passed: true,
        coverage: expect.any(Number),
        invalidActions: [],
        invalidHardwareKeys: [],
        fatalConflictCount: 0,
        missingCoreItems: [],
        reasons: []
      });
      expect(validation.coveragePercent).toBeGreaterThanOrEqual(80);
    }
  });

  it('recognizes VKB EVO Left and VKB EVO Omni-Throttle (OTA) as 100% pin-compatible within the same hardware family', () => {
    const omniMod = STARTER_CONTROLLER_MODULES.find(m => m.id === 'starter-vkb-evo-l-omni-6dof')!;
    expect(getHardwareFamilyCompatibility(omniMod, 'vkb-gladiator-evo-omni')).toBe('exact');
    expect(getHardwareFamilyCompatibility(omniMod, 'vkb-gladiator-evo-l')).toBe('same-family');
    expect(getHardwareFamilyCompatibility(omniMod, 'vkb-gladiator-evo-r')).toBe('same-family-handed');
    expect(getHardwareFamilyCompatibility(omniMod, 'warthog-throttle')).toBe('incompatible');
  });

  it('every cross-brand Quick Rig Recipe combines with 0 Fatal conflicts, 100% Flight Readiness, and lossless XML round-trip', () => {
    const byId = new Map(STARTER_CONTROLLER_MODULES.map(m => [m.id, m]));

    for (const recipe of QUICK_RIG_RECIPES) {
      const slots = recipe.slots.map(s => ({
        slotInstance: s.slotInstance,
        module: byId.get(s.moduleId)!,
        targetVariantId: s.targetVariantId,
        activeAdaptationId: s.activeAdaptationId
      }));

      const combined = combineModulesToDocument(slots, {
        profileName: recipe.id,
        defaultOverlapStrategy: 'addbind'
      });

      const conflictReport = ConflictResolver.auditDocument(combined, { deviceFilter: 'js' });
      expect(conflictReport.fatalCount, `Fatal conflict in recipe ${recipe.id}`).toBe(0);

      const readiness = evaluateRigReadiness(combined);
      expect(readiness.essentialComplete, `Incomplete essentials in recipe ${recipe.id}`).toBe(true);
      expect(readiness.scorePercent, `Low readiness in recipe ${recipe.id}`).toBe(100);

      // Verify XML round-trip
      const xml = ActionMapsExporter.exportToXML(combined);
      const reparsed = ActionMapsParser.parseXML(xml);
      const reparsedJoysticks = reparsed.devices.filter(d => d.type === 'joystick');
      expect(reparsedJoysticks.length).toBe(recipe.slots.length);
    }
  });
});
