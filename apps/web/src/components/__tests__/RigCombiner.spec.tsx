import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { RigCombiner, DEFAULT_COMBINER_WORKBENCH } from '../RigCombiner';
import { STARTER_CONTROLLER_MODULES } from '../../data/starterModules';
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
});
