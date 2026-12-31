import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { RigCombiner, DEFAULT_COMBINER_WORKBENCH } from '../RigCombiner';
import { STARTER_CONTROLLER_MODULES } from '../../data/starterModules';
import { ActionMapsParser, extractModuleFromDocument } from '@sc-mapping/parser';
import type { ControllerModule, SavedRigPreset } from '@sc-mapping/shared-types';
import { serializeModuleToJson } from '../../utils/moduleCatalogProvider';

function makeLocalModules(): ControllerModule[] {
  const localComplete: ControllerModule = {
    ...STARTER_CONTROLLER_MODULES[0],
    id: 'local-complete-vkb',
    name: 'My Complete Local VKB',
    source: 'local-saved',
    status: 'complete'
  };
  const localDraft: ControllerModule = {
    ...STARTER_CONTROLLER_MODULES[0],
    id: 'local-draft-vkb',
    name: 'My WIP Draft Stick',
    source: 'local-draft',
    status: 'draft',
    actionMaps: {}
  };
  return [...STARTER_CONTROLLER_MODULES, localComplete, localDraft];
}

describe('RigCombiner', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('applies recipes, manages slots, switches hardware variants/adaptations, resolves overlaps, and exports/loads combined rigs', () => {
    const onLoadCombinedDocument = vi.fn();
    const onSaveLocalModule = vi.fn();
    const onDeleteLocalModule = vi.fn();
    const onSaveRig = vi.fn();
    const onDeleteRig = vi.fn();
    const onPreviewModuleVisualMap = vi.fn();

    const savedRigs: SavedRigPreset[] = [
      {
        id: 'saved-rig-1',
        name: 'Saved Hybrid Rig',
        profileName: 'Saved_Hybrid_Rig',
        slots: [
          {
            slotInstance: 1,
            moduleId: 'starter-vkb-evo-r-flight-3axis',
            targetVariantId: 'vkb-gladiator-evo-r'
          },
          {
            slotInstance: 2,
            moduleId: 'starter-vkb-evo-l-omni-6dof',
            targetVariantId: 'vkb-gladiator-evo-omni',
            activeAdaptationId: 'omni-45-vertical-invert'
          }
        ],
        overlapResolutions: {},
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z'
      }
    ];

    const createObjectURLSpy = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock-xml');
    const revokeObjectURLSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    render(
      <RigCombiner
        modules={makeLocalModules()}
        savedRigs={savedRigs}
        onLoadCombinedDocument={onLoadCombinedDocument}
        onSaveLocalModule={onSaveLocalModule}
        onDeleteLocalModule={onDeleteLocalModule}
        onSaveRig={onSaveRig}
        onDeleteRig={onDeleteRig}
        onPreviewModuleVisualMap={onPreviewModuleVisualMap}
      />
    );

    // Default workbench has 3 slots + 2 cross-module overlaps (Boost & Spacebrake)
    expect(screen.getByTestId('combiner-slot-js1')).toBeDefined();
    expect(screen.getByTestId('combiner-slot-js2')).toBeDefined();
    expect(screen.getByTestId('combiner-slot-js3')).toBeDefined();
    expect(screen.getByTestId('combiner-overlaps-panel')).toBeDefined();
    expect(screen.getByTestId('combiner-warning-count').textContent).toBe('2');

    // Change overlap choice to slot:3, then back to addbind
    const spaceBrakeSelect = screen.getByTestId('overlap-select-v_space_brake');
    fireEvent.change(spaceBrakeSelect, { target: { value: 'slot:3' } });
    expect(screen.getByTestId('combiner-warning-count').textContent).toBe('1');
    fireEvent.change(spaceBrakeSelect, { target: { value: 'addbind' } });
    expect(screen.getByTestId('combiner-warning-count').textContent).toBe('2');

    // Preview visual map on slot 1
    const visualMapBtns = screen.getAllByRole('button', { name: /Visual Map/i });
    fireEvent.click(visualMapBtns[0]);
    expect(onPreviewModuleVisualMap).toHaveBeenCalledTimes(1);

    // Move slot 2 up and back down
    const moveUpBtns = screen.getAllByTitle(/Move slot up/i);
    fireEvent.click(moveUpBtns[1]);
    const moveDownBtns = screen.getAllByTitle(/Move slot down/i);
    fireEvent.click(moveDownBtns[0]);

    // Validate profile name error disables export/load/save
    const nameInput = screen.getByTestId('combiner-profile-name-input');
    fireEvent.change(nameInput, { target: { value: 'bad/name*' } });
    expect(screen.getByTestId('combiner-profile-name-error')).toBeDefined();
    expect((screen.getByTestId('export-combined-xml-btn') as HTMLButtonElement).disabled).toBe(true);

    // Restore valid profile name, load into workspace, export XML, and save rig
    fireEvent.change(nameInput, { target: { value: 'Valid_Rig_Name' } });
    fireEvent.click(screen.getByTestId('load-combined-rig-btn'));
    expect(onLoadCombinedDocument).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByTestId('export-combined-xml-btn'));
    expect(createObjectURLSpy).toHaveBeenCalled();
    expect(clickSpy).toHaveBeenCalled();
    expect(revokeObjectURLSpy).toHaveBeenCalled();

    fireEvent.click(screen.getByTestId('save-combined-rig-btn'));
    expect(onSaveRig).toHaveBeenCalledTimes(1);

    // Dismiss status banner
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }));

    // Apply Dual VKB HOSAS recipe & test variant + axis adaptation pickers
    fireEvent.click(screen.getByTestId('recipe-recipe-vkb-hosas-omni'));
    const variantSelects = screen.getAllByLabelText(/Assign Physical Hardware Variant/i);
    fireEvent.change(variantSelects[1], { target: { value: 'vkb-gladiator-evo-l' } });
    const adaptationSelect = screen.getByDisplayValue(/Upright EVO Stick Standard Polarity/i);
    fireEvent.change(adaptationSelect, { target: { value: '' } });

    // Switch slot 1 module to a local draft module to exercise draft warning banner
    fireEvent.change(screen.getByTestId('slot-module-select-js1'), {
      target: { value: 'local-draft-vkb' }
    });
    expect(screen.getByText(/Includes a/i)).toBeDefined();

    // Saved rig load & delete
    fireEvent.click(screen.getByRole('button', { name: /Saved Hybrid Rig/i }));
    fireEvent.click(screen.getByTitle('Delete saved rig'));
    expect(onDeleteRig).toHaveBeenCalledWith('saved-rig-1');

    // Local library actions: + Add to Rig, Download .scmodule.json, Delete local module
    const addToRigBtns = screen.getAllByRole('button', { name: /\+ Add to Rig/i });
    fireEvent.click(addToRigBtns[0]);
    const downloadJsonBtns = screen.getAllByTitle('Download .scmodule.json');
    fireEvent.click(downloadJsonBtns[0]);
    const deleteModBtns = screen.getAllByTitle('Delete local module');
    fireEvent.click(deleteModBtns[0]);
    expect(onDeleteLocalModule).toHaveBeenCalledWith('local-complete-vkb');

    // Add slot button + remove all slots to reach empty state
    fireEvent.click(screen.getByTestId('add-combiner-slot-btn'));
    while (screen.queryAllByTitle('Remove this controller slot').length > 0) {
      fireEvent.click(screen.queryAllByTitle('Remove this controller slot')[0]);
    }
    expect(screen.getByText(/No controller modules selected/i)).toBeDefined();
  });

  it('supports controlled workbench updates and imports valid & invalid .scmodule.json files', async () => {
    const onWorkbenchChange = vi.fn();
    const onSaveLocalModule = vi.fn();

    const { container } = render(
      <RigCombiner
        modules={STARTER_CONTROLLER_MODULES}
        savedRigs={[]}
        workbench={DEFAULT_COMBINER_WORKBENCH}
        onWorkbenchChange={onWorkbenchChange}
        onLoadCombinedDocument={vi.fn()}
        onSaveLocalModule={onSaveLocalModule}
        onDeleteLocalModule={vi.fn()}
        onSaveRig={vi.fn()}
        onDeleteRig={vi.fn()}
        onPreviewModuleVisualMap={vi.fn()}
      />
    );

    // Controlled update triggers onWorkbenchChange
    fireEvent.change(screen.getByTestId('combiner-profile-name-input'), {
      target: { value: 'Controlled_Rig' }
    });
    expect(onWorkbenchChange).toHaveBeenCalled();

    // Import valid .scmodule.json via hidden file input
    const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement;
    const validFile = new File(
      [serializeModuleToJson(STARTER_CONTROLLER_MODULES[0])],
      'vkb.scmodule.json',
      { type: 'application/json' }
    );
    fireEvent.change(fileInput, { target: { files: [validFile] } });
    await waitFor(() => {
      expect(onSaveLocalModule).toHaveBeenCalledTimes(1);
    });

    // Import invalid JSON shows error banner
    const badFile = new File(['{not-json'], 'bad.scmodule.json', { type: 'application/json' });
    fireEvent.change(fileInput, { target: { files: [badFile] } });
    await waitFor(() => {
      expect(screen.getByText(/Invalid JSON file/i)).toBeDefined();
    });
  });

  it('syncs imported active workspace controllers as Custom (Imported) slots, preserves KBM bindings, and lets pilots swap or add hardware', () => {
    const importedXml = `<?xml version="1.0" encoding="utf-8"?>
<ActionMaps version="1" optionsVersion="2" rebindVersion="2" profileName="TheNomCustom">
  <options type="joystick" instance="1" Product="VKBsim Gladiator EVO R   {0200231D-0000-0000-0000-504944564944}"/>
  <options type="joystick" instance="2" Product="VKBsim Gladiator EVO L   {0201231D-0000-0000-0000-504944564944}"/>
  <actionmap name="spaceship_movement">
    <action name="v_pitch"><rebind input="js1_y"/></action>
    <action name="v_yaw"><rebind input="js1_x"/></action>
    <action name="v_roll"><rebind input="js1_rotz"/></action>
    <action name="v_strafe_longitudinal"><rebind input="js2_y"/></action>
  </actionmap>
  <actionmap name="spaceship_weapons">
    <action name="v_attack_group1"><rebind input="js1_button1"/></action>
  </actionmap>
  <actionmap name="player">
    <action name="attack1"><rebind input="mo1_mouse1"/></action>
    <action name="jump"><rebind input="kb1_space"/></action>
  </actionmap>
</ActionMaps>`;

    const workspaceDoc = ActionMapsParser.parseXML(importedXml);
    const wsMod1: ControllerModule = {
      ...extractModuleFromDocument(workspaceDoc, 1, {
        id: 'workspace-current-js1',
        name: 'VKBsim Gladiator EVO R (Workspace js1)',
        description: 'Imported js1',
        role: 'custom',
        hardwareFamily: 'vkb-gladiator-nxt-evo-scg',
        preferredVariantId: 'vkb-gladiator-evo-r',
        compatibleVariantIds: ['vkb-gladiator-evo-r', 'vkb-gladiator-evo-l', 'vkb-gladiator-evo-omni'],
        source: 'workspace-current'
      }),
      source: 'workspace-current',
      status: 'complete'
    };
    const wsMod2: ControllerModule = {
      ...extractModuleFromDocument(workspaceDoc, 2, {
        id: 'workspace-current-js2',
        name: 'VKBsim Gladiator EVO L (Workspace js2)',
        description: 'Imported js2',
        role: 'custom',
        hardwareFamily: 'vkb-gladiator-nxt-evo-scg',
        preferredVariantId: 'vkb-gladiator-evo-l',
        compatibleVariantIds: ['vkb-gladiator-evo-r', 'vkb-gladiator-evo-l', 'vkb-gladiator-evo-omni'],
        source: 'workspace-current'
      }),
      source: 'workspace-current',
      status: 'complete'
    };

    const onLoadCombinedDocument = vi.fn();
    const onSaveRig = vi.fn();

    render(
      <RigCombiner
        modules={[wsMod1, wsMod2, ...STARTER_CONTROLLER_MODULES]}
        savedRigs={[]}
        activeWorkspaceDoc={workspaceDoc}
        activeWorkspaceLabel="TheNomCustom.xml"
        onLoadCombinedDocument={onLoadCombinedDocument}
        onSaveLocalModule={vi.fn()}
        onDeleteLocalModule={vi.fn()}
        onSaveRig={onSaveRig}
        onDeleteRig={vi.fn()}
        onPreviewModuleVisualMap={vi.fn()}
      />
    );

    // Click Sync Active Workspace button
    const syncBtn = screen.getByTestId('sync-from-workspace-btn');
    expect(syncBtn.textContent).toContain('Sync Active Workspace (2)');
    fireEvent.click(syncBtn);

    // Both imported controllers appear with Active Workspace & Custom (Imported) badges
    expect(screen.getByTestId('slot-workspace-badge-js1')).toBeDefined();
    expect(screen.getByTestId('slot-workspace-badge-js2')).toBeDefined();
    expect(screen.getByTestId('combiner-slot-js1').textContent).toContain('Custom (Imported)');
    expect(screen.getByTestId('combiner-profile-name-input')).toHaveProperty('value', 'TheNomCustom');
    expect(screen.getByTestId('preserved-kbm-notice').textContent).toContain('2');

    // Add a 3rd controller slot (new hardware) and select Saitek Pedals
    fireEvent.click(screen.getByTestId('add-combiner-slot-btn'));
    fireEvent.change(screen.getByTestId('slot-module-select-js3'), {
      target: { value: 'starter-saitek-pedals-yaw' }
    });

    // Save rig shows helpful note about Active Workspace slots
    fireEvent.click(screen.getByTestId('save-combined-rig-btn'));
    expect(onSaveRig).toHaveBeenCalledTimes(1);

    // Load combined rig into workspace and verify exact product string, new js3 pedals, and preserved KBM bindings
    fireEvent.click(screen.getByTestId('load-combined-rig-btn'));
    expect(onLoadCombinedDocument).toHaveBeenCalledTimes(1);
    const loadedDoc = onLoadCombinedDocument.mock.calls[0][0];
    const js1Opt = loadedDoc.devices.find((d: any) => d.type === 'joystick' && d.instance === 1);
    const js3Opt = loadedDoc.devices.find((d: any) => d.type === 'joystick' && d.instance === 3);
    expect(js1Opt.productName).toBe('VKBsim Gladiator EVO R   {0200231D-0000-0000-0000-504944564944}');
    expect(js3Opt.productName).toContain('Saitek Pro Flight Rudder Pedals');
    expect(loadedDoc.actionMaps.player.actions.attack1.inputs[0].input).toBe('mo1_mouse1');
    expect(loadedDoc.actionMaps.player.actions.jump.inputs[0].input).toBe('kb1_space');
  });
});
