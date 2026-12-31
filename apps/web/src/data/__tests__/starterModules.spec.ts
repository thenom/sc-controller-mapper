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

describe('Verified Starter Controller Modules', () => {
  it('every starter module passes the strict Completeness Gate (>=80%, 100% catalog & hardware valid, 0 Fatal, 0 Obsolete)', () => {
    expect(STARTER_CONTROLLER_MODULES.length).toBeGreaterThanOrEqual(17);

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

  it('recognizes all VKB Gladiator NXT EVO SCG variants (Right, Left, Omni OTA) as 100% pin-compatible and emits the selected variant Product name', () => {
    const strafeMod = STARTER_CONTROLLER_MODULES.find(m => m.id === 'starter-vkb-evo-l-omni-6dof')!;
    expect(strafeMod.name).not.toMatch(/\b(left|right|omni)\b/i);
    expect(getHardwareFamilyCompatibility(strafeMod, 'vkb-gladiator-evo-omni')).toBe('exact');
    expect(getHardwareFamilyCompatibility(strafeMod, 'vkb-gladiator-evo-omni-r')).toBe('same-family');
    expect(getHardwareFamilyCompatibility(strafeMod, 'vkb-gladiator-evo-l')).toBe('same-family');
    expect(getHardwareFamilyCompatibility(strafeMod, 'vkb-gladiator-evo-r')).toBe('same-family');
    expect(getHardwareFamilyCompatibility(strafeMod, 'warthog-throttle')).toBe('incompatible');

    const flightMod = STARTER_CONTROLLER_MODULES.find(m => m.id === 'starter-vkb-evo-r-flight-3axis')!;
    expect(flightMod.name).not.toMatch(/\b(left|right|omni)\b/i);
    expect(getHardwareFamilyCompatibility(flightMod, 'vkb-gladiator-evo-l')).toBe('same-family');

    // Combining with a targetProductName override emits the chosen physical variant's Product name
    const combined = combineModulesToDocument(
      [
        {
          slotInstance: 1,
          module: strafeMod,
          targetVariantId: 'vkb-gladiator-evo-l',
          targetProductName: 'VKBsim Gladiator EVO L {0201231D-0000-0000-0000-504944564944}'
        }
      ],
      { profileName: 'LeftVariantTest' }
    );
    const js1 = combined.devices.find(d => d.type === 'joystick' && d.instance === 1);
    expect(js1 && js1.type === 'joystick' && js1.productName).toContain('VKBsim Gladiator EVO L {');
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
      expect(conflictReport.redundantCount, `Obsolete/redundant binding in recipe ${recipe.id}`).toBe(0);
      if (recipe.slots.length === 2) {
        expect(conflictReport.warningCount, `Unexpected warning in 2-device recipe ${recipe.id}`).toBe(0);
      }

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
