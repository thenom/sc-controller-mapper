import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { ExtractModuleModal } from '../ExtractModuleModal';
import { STARTER_CONTROLLER_MODULES } from '../../data/starterModules';
import { moduleToDocument } from '@sc-mapping/parser';
import type { ResolvedJoystickDevice } from '../../utils/devicePairing';

describe('ExtractModuleModal', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('renders nothing when closed or missing doc/device', () => {
    const { container } = render(
      <ExtractModuleModal
        isOpen={false}
        onClose={vi.fn()}
        doc={null}
        device={null}
        onSaveModule={vi.fn()}
      />
    );
    expect(container.firstChild).toBeNull();
  });

  it('auto-detects VKB EVO stick, passes Completeness Gate, saves Complete Module, and exports .scmodule.json', () => {
    const vkbMod = STARTER_CONTROLLER_MODULES.find(m => m.id === 'starter-vkb-evo-r-flight-3axis')!;
    const doc = moduleToDocument(vkbMod, 1);
    const device: ResolvedJoystickDevice = {
      type: 'joystick',
      instance: 1,
      productName: 'VKBsim Gladiator EVO R {0200231D-0000-0000-0000-504944564944}',
      displayName: 'VKBsim Gladiator EVO R',
      inversions: {},
      vidPid: { vid: '231d', pid: '0200' }
    };

    const onClose = vi.fn();
    const onSaveModule = vi.fn(mod => ({
      saved: { ...mod, status: 'complete' as const, source: 'local-saved' as const },
      validation: {
        passed: true,
        status: 'complete' as const,
        coveragePercent: 100,
        requiredThresholdPercent: 80,
        satisfiedChecklistCount: 8,
        totalChecklistCount: 8,
        missingChecklistItems: [],
        missingCoreItems: [],
        invalidActions: [],
        invalidHardwareKeys: [],
        fatalConflictCount: 0,
        reasons: []
      }
    }));

    const createObjectURLSpy = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock-module');
    const revokeObjectURLSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    render(
      <ExtractModuleModal
        isOpen={true}
        onClose={onClose}
        doc={doc}
        device={device}
        onSaveModule={onSaveModule}
      />
    );

    expect(screen.getByTestId('extract-module-modal')).toBeDefined();
    expect(screen.getByTestId('extract-completeness-gate').textContent).toContain('Passes — Complete Module');
    expect(screen.getByText(/Hardware Family Compatibility/i)).toBeDefined();

    // Update name, description, variant, and hardware family
    fireEvent.change(screen.getByTestId('extract-module-name-input'), {
      target: { value: 'My Custom VKB Right' }
    });
    const descInput = screen.getByPlaceholderText(/Short description/i);
    fireEvent.change(descInput, { target: { value: 'Custom arena commander setup' } });

    const variantSelect = screen.getByLabelText(/Primary Physical Variant/i);
    fireEvent.change(variantSelect, { target: { value: 'vkb-gladiator-evo-l' } });

    // Save complete module
    fireEvent.click(screen.getByTestId('save-extracted-module-btn'));
    expect(onSaveModule).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('extract-module-saved-notice').textContent).toContain('Complete Local Module');

    // Download .scmodule.json
    fireEvent.click(screen.getByRole('button', { name: /Export \.scmodule\.json/i }));
    expect(createObjectURLSpy).toHaveBeenCalledTimes(1);
    expect(clickSpy).toHaveBeenCalledTimes(1);
    expect(revokeObjectURLSpy).toHaveBeenCalledWith('blob:mock-module');

    // Close modal
    fireEvent.click(screen.getByLabelText('Close extract module modal'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('auto-detects pedals, throttle, Warthog stick, and generic controllers and saves incomplete WIP as Local Draft', () => {
    const emptyDoc = {
      version: '1',
      profileName: 'Draft_Profile',
      devices: [
        {
          type: 'joystick' as const,
          instance: 2,
          productName: 'Saitek Pro Flight Rudder Pedals',
          inversions: {}
        }
      ],
      actionMaps: {}
    };

    const pedalsDevice: ResolvedJoystickDevice = {
      type: 'joystick',
      instance: 2,
      productName: 'Saitek Pro Flight Rudder Pedals',
      displayName: 'Saitek Pro Flight Rudder Pedals',
      inversions: {},
      vidPid: { vid: '06a3', pid: '0763' }
    };

    const onSaveModule = vi.fn(mod => ({
      saved: { ...mod, status: 'draft' as const, source: 'local-draft' as const },
      validation: {
        passed: false,
        status: 'draft' as const,
        coveragePercent: 0,
        requiredThresholdPercent: 80,
        satisfiedChecklistCount: 0,
        totalChecklistCount: 3,
        missingChecklistItems: ['Yaw'],
        missingCoreItems: ['Yaw'],
        invalidActions: [],
        invalidHardwareKeys: [],
        fatalConflictCount: 0,
        reasons: ['Missing core role essentials: Yaw']
      }
    }));

    const { rerender } = render(
      <ExtractModuleModal
        isOpen={true}
        onClose={vi.fn()}
        doc={emptyDoc}
        device={pedalsDevice}
        onSaveModule={onSaveModule}
      />
    );

    expect((screen.getByTestId('extract-module-role-select') as HTMLSelectElement).value).toBe('pedals-yaw');
    expect(screen.getByTestId('extract-completeness-gate').textContent).toContain('Local Draft Only');

    // Switch hardware family to generic and back to warthog-throttle
    const familySelect = screen.getByLabelText(/Hardware Family/i);
    fireEvent.change(familySelect, { target: { value: 'generic-joystick' } });
    expect(screen.getByDisplayValue('Generic DirectInput Hardware')).toBeDefined();
    fireEvent.change(familySelect, { target: { value: 'tm-warthog-throttle' } });

    // Save draft
    fireEvent.click(screen.getByTestId('save-extracted-module-btn'));
    expect(screen.getByTestId('extract-module-saved-notice').textContent).toContain('Local Draft');

    // Rerender with Warthog Stick, TWCS Throttle, and Generic Device to verify role auto-detection branches
    rerender(
      <ExtractModuleModal
        isOpen={true}
        onClose={vi.fn()}
        doc={emptyDoc}
        device={{
          ...pedalsDevice,
          productName: 'Joystick - HOTAS Warthog',
          displayName: 'Joystick - HOTAS Warthog',
          vidPid: { vid: '044f', pid: '0402' }
        }}
        onSaveModule={onSaveModule}
      />
    );
    expect((screen.getByTestId('extract-module-role-select') as HTMLSelectElement).value).toBe(
      'flight-primary-pedals'
    );

    rerender(
      <ExtractModuleModal
        isOpen={true}
        onClose={vi.fn()}
        doc={emptyDoc}
        device={{
          ...pedalsDevice,
          productName: 'TWCS Throttle',
          displayName: 'TWCS Throttle',
          vidPid: { vid: '044f', pid: 'b687' }
        }}
        onSaveModule={onSaveModule}
      />
    );
    expect((screen.getByTestId('extract-module-role-select') as HTMLSelectElement).value).toBe(
      'throttle-6dof'
    );

    rerender(
      <ExtractModuleModal
        isOpen={true}
        onClose={vi.fn()}
        doc={emptyDoc}
        device={{
          ...pedalsDevice,
          productName: 'Custom Button Box',
          displayName: 'Custom Button Box',
          vidPid: null
        }}
        onSaveModule={onSaveModule}
      />
    );
    expect((screen.getByTestId('extract-module-role-select') as HTMLSelectElement).value).toBe(
      'flight-primary'
    );
  });
});
