import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { DeviceRack } from '../DeviceRack';
import type { JoystickDeviceOption } from '@sc-mapping/shared-types';

describe('DeviceRack Component', () => {
  const sampleDevices: JoystickDeviceOption[] = [
    {
      type: 'joystick',
      instance: 1,
      productName: 'VKBsim Gladiator EVO R',
      productGuid: '0200231D-0000-0000-0000-504944564944',
      inversions: { pitch: true }
    },
    {
      type: 'joystick',
      instance: 2,
      productName: 'VKBsim Gladiator EVO L OTA',
      productGuid: '0201231D-0000-0000-0000-504944564944',
      inversions: { strafe_up: true, strafe_forward: true }
    }
  ];

  it('renders empty state message when no joystick devices are loaded', () => {
    render(
      <DeviceRack
        devices={[]}
        mapping={new Map()}
        onMappingChange={vi.fn()}
        activeGamepadIds={[]}
      />
    );

    expect(screen.getByText(/No joystick devices loaded/i)).toBeDefined();
  });

  it('renders joystick devices with product name, GUID, and inversions', () => {
    const mapping = new Map([[1, 1], [2, 2]]);

    render(
      <DeviceRack
        devices={sampleDevices}
        mapping={mapping}
        onMappingChange={vi.fn()}
        activeGamepadIds={['VKBsim Gladiator EVO R']}
      />
    );

    expect(screen.getByText('XML ID: js1')).toBeDefined();
    expect(screen.getByText('VKBsim Gladiator EVO R')).toBeDefined();
    expect(screen.getByText('Inversions: 1')).toBeDefined();
    expect(screen.getByText(/GUID: 0200231D/i)).toBeDefined();

    expect(screen.getByText('XML ID: js2')).toBeDefined();
    expect(screen.getByText('VKBsim Gladiator EVO L OTA')).toBeDefined();
    expect(screen.getByText('Inversions: 2')).toBeDefined();
  });

  it('highlights swapped logical instances with export indicators', () => {
    // js1 -> js2, js2 -> js1
    const swappedMapping = new Map([[1, 2], [2, 1]]);

    render(
      <DeviceRack
        devices={sampleDevices}
        mapping={swappedMapping}
        onMappingChange={vi.fn()}
        activeGamepadIds={[]}
      />
    );

    expect(screen.getByText('→ Export: js2')).toBeDefined();
    expect(screen.getByText('→ Export: js1')).toBeDefined();
  });

  it('handles drag-and-drop to swap device instances', () => {
    const handleMappingChange = vi.fn();
    const initialMapping = new Map([[1, 1], [2, 2]]);

    const { container } = render(
      <DeviceRack
        devices={sampleDevices}
        mapping={initialMapping}
        onMappingChange={handleMappingChange}
        activeGamepadIds={[]}
      />
    );

    const cards = container.querySelectorAll('[draggable="true"]');
    expect(cards.length).toBe(2);

    const card1 = cards[0];
    const card2 = cards[1];

    const dataTransfer = {
      setData: vi.fn(),
      getData: vi.fn()
    };

    // 1. Drag start on card 1 (instance 1)
    fireEvent.dragStart(card1, { dataTransfer });
    expect(dataTransfer.setData).toHaveBeenCalledWith('text/plain', '1');

    // 2. Drag over card 2
    fireEvent.dragOver(card2);

    // 3. Drop on card 2 (target instance 2)
    fireEvent.drop(card2, { dataTransfer });

    expect(handleMappingChange).toHaveBeenCalledTimes(1);
    const updatedMap: Map<number, number> = handleMappingChange.mock.calls[0][0];
    expect(updatedMap.get(1)).toBe(2);
    expect(updatedMap.get(2)).toBe(1);
  });

  it('ignores drop on the same device instance or when no drag occurred', () => {
    const handleMappingChange = vi.fn();
    const initialMapping = new Map([[1, 1], [2, 2]]);

    const { container } = render(
      <DeviceRack
        devices={sampleDevices}
        mapping={initialMapping}
        onMappingChange={handleMappingChange}
        activeGamepadIds={[]}
      />
    );

    const cards = container.querySelectorAll('[draggable="true"]');
    const card1 = cards[0];

    // Drop without dragStart
    fireEvent.drop(card1);
    expect(handleMappingChange).not.toHaveBeenCalled();

    // Drag and drop onto self
    const dataTransfer = { setData: vi.fn() };
    fireEvent.dragStart(card1, { dataTransfer });
    fireEvent.drop(card1);
    expect(handleMappingChange).not.toHaveBeenCalled();
  });

  it('resets device mapping to 1:1 identity when Reset Mapping is clicked', () => {
    const handleMappingChange = vi.fn();
    const swappedMapping = new Map([[1, 2], [2, 1]]);

    render(
      <DeviceRack
        devices={sampleDevices}
        mapping={swappedMapping}
        onMappingChange={handleMappingChange}
        activeGamepadIds={[]}
      />
    );

    fireEvent.click(screen.getByText('Reset Mapping'));

    expect(handleMappingChange).toHaveBeenCalledTimes(1);
    const resetMap: Map<number, number> = handleMappingChange.mock.calls[0][0];
    expect(resetMap.get(1)).toBe(1);
    expect(resetMap.get(2)).toBe(2);
  });

  it('calls onOpenHardwareStudio when button is clicked', () => {
    const handleOpenStudio = vi.fn();

    render(
      <DeviceRack
        devices={sampleDevices}
        mapping={new Map()}
        onMappingChange={vi.fn()}
        activeGamepadIds={[]}
        onOpenHardwareStudio={handleOpenStudio}
      />
    );

    const studioBtn = screen.getByText('Add / Configure Device');
    expect(studioBtn).toBeDefined();

    fireEvent.click(studioBtn);
    expect(handleOpenStudio).toHaveBeenCalledTimes(1);
  });

  it('opens and closes the Device Rack help modal', () => {
    render(
      <DeviceRack
        devices={sampleDevices}
        mapping={new Map()}
        onMappingChange={vi.fn()}
        activeGamepadIds={[]}
      />
    );

    const helpBtn = screen.getByTitle(/Learn what the Device Rack does/i);
    fireEvent.click(helpBtn);

    expect(screen.getByText('Device Rack & Logical Instance Remapping')).toBeDefined();
    expect(screen.getByText(/The Broken In-Game Command:/i)).toBeDefined();

    // Close modal via button
    fireEvent.click(screen.getByText('Close'));
    expect(screen.queryByText(/The Broken In-Game Command:/i)).toBeNull();

    // Open and close via X button
    fireEvent.click(helpBtn);
    const buttons = screen.getAllByRole('button');
    const xBtn = buttons.find(b => b.className.includes('hover:text-white transition-colors'));
    if (xBtn) fireEvent.click(xBtn);
    expect(screen.queryByText(/The Broken In-Game Command:/i)).toBeNull();
  });

  it('displays orphan device warning badge, Load Screen Row mapping, and expanded SC console guidance', () => {
    const devicesWithOrphan = [
      {
        ...sampleDevices[0],
        displayName: 'VKBsim Gladiator EVO R',
        isOrphan: false,
        bindingCount: 8,
        loadScreenRow: 1,
        loadScreenSource: 'header' as const
      },
      {
        type: 'joystick' as const,
        instance: 3,
        productName: 'Unregistered Device (js3)',
        displayName: 'Unregistered Device (js3)',
        inversions: {},
        isOrphan: true,
        bindingCount: 4,
        loadScreenSource: 'missing' as const
      }
    ];

    render(
      <DeviceRack
        devices={devicesWithOrphan}
        mapping={new Map([[1, 1], [3, 3]])}
        onMappingChange={vi.fn()}
        activeGamepadIds={[]}
      />
    );

    expect(screen.getByText('Load Screen Row 1 (JoyStick) → XML js1')).toBeDefined();
    expect(screen.getByTestId('orphan-badge-js3')).toBeDefined();
    expect(screen.getByText(/1 Unregistered Device/i)).toBeDefined();
    expect(screen.getByText('Not listed in Load Profile header')).toBeDefined();

    // Open expanded help modal and verify all Star Citizen guidance points
    fireEvent.click(screen.getByTitle(/Learn what the Device Rack does/i));
    expect(screen.getAllByText(/i_DumpDeviceInformation/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/Profiles\\default\\actionmaps\.xml/i)).toBeDefined();
    expect(screen.getByText(/Controls\\Mappings\\layout_\*_exported\.xml/i)).toBeDefined();
    expect(screen.getByText(/Duplicate Slot Trap/i)).toBeDefined();
  });

  it('renders live browser gamepad pairing controls and triggers Identify / manual pairing callbacks', () => {
    const onStartPairing = vi.fn();
    const onManualPair = vi.fn();
    const connectedGamepads = [
      {
        index: 0,
        id: 'VKBsim Gladiator EVO (Vendor: 231d Product: 0200)',
        displayName: 'VKBsim Gladiator EVO',
        buttons: 32,
        axes: 6,
        vidPid: { vid: '231d', pid: '0200' }
      },
      {
        index: 1,
        id: 'VKBsim Gladiator EVO (Vendor: 231d Product: 0200)',
        displayName: 'VKBsim Gladiator EVO',
        buttons: 32,
        axes: 6,
        vidPid: { vid: '231d', pid: '0200' }
      }
    ];

    render(
      <DeviceRack
        devices={sampleDevices}
        mapping={new Map([[1, 1], [2, 2]])}
        onMappingChange={vi.fn()}
        activeGamepadIds={[]}
        connectedGamepads={connectedGamepads}
        pairingSummary={{
          browserToXml: new Map(),
          xmlToBrowser: new Map(),
          ambiguousBrowserIndices: new Set([0, 1]),
          unmatchedBrowserIndices: new Set()
        }}
        onStartPairing={onStartPairing}
        onManualPair={onManualPair}
      />
    );

    expect(screen.getByTestId('gamepad-ambiguity-banner')).toBeDefined();
    expect(screen.getByText(/2 Live Browser Gamepads/i)).toBeDefined();

    const identifyBtns = screen.getAllByRole('button', { name: /Identify \/ Press Button/i });
    fireEvent.click(identifyBtns[0]);
    expect(onStartPairing).toHaveBeenCalledWith(1);

    const slotSelect = screen.getByLabelText('Pair browser gamepad to XML js1');
    fireEvent.change(slotSelect, { target: { value: '1' } });
    expect(onManualPair).toHaveBeenCalledWith(1, 1);
  });

  it('renders Visual Binding Map triggers for matched and unmatched devices and invokes onOpenVisualMap', () => {
    const onOpenVisualMap = vi.fn();
    const rackDevices = [
      {
        ...sampleDevices[0],
        displayName: 'VKBsim Gladiator EVO R'
      },
      {
        type: 'joystick' as const,
        instance: 2,
        productName: 'Custom USB Button Box',
        displayName: 'Custom USB Button Box',
        inversions: {}
      }
    ];

    render(
      <DeviceRack
        devices={rackDevices}
        mapping={new Map([[1, 1], [2, 2]])}
        onMappingChange={vi.fn()}
        activeGamepadIds={[]}
        onOpenVisualMap={onOpenVisualMap}
      />
    );

    const matchedBtn = screen.getByTestId('open-visual-map-js1');
    expect(matchedBtn.textContent).toContain('VKB EVO Right');
    fireEvent.mouseDown(matchedBtn);
    fireEvent.click(matchedBtn);
    expect(onOpenVisualMap).toHaveBeenCalledWith(1);

    const unmatchedBtn = screen.getByTestId('open-visual-map-js2');
    expect(unmatchedBtn.textContent).toContain('Choose Layout');
    fireEvent.click(unmatchedBtn);
    expect(onOpenVisualMap).toHaveBeenCalledWith(2);
  });

  it('handles pairing capture cancel, manual pairing reset/clear, and guide overlay callbacks', () => {
    const onCancelPairing = vi.fn();
    const onClearPairing = vi.fn();
    const onManualPair = vi.fn();
    const onOpenGuide = vi.fn();

    const connectedGamepads = [
      {
        index: 0,
        id: 'VKBsim Gladiator EVO R (Vendor: 231d Product: 0200)',
        displayName: 'VKBsim Gladiator EVO R',
        buttons: 32,
        axes: 6,
        vidPid: { vid: '231d', pid: '0200' }
      }
    ];

    render(
      <DeviceRack
        devices={sampleDevices}
        mapping={new Map([[1, 1], [2, 2]])}
        onMappingChange={vi.fn()}
        activeGamepadIds={[]}
        connectedGamepads={connectedGamepads}
        pairingTargetJs={1}
        pairingSummary={{
          browserToXml: new Map([[0, { xmlInstance: 2, origin: 'manual' }]]),
          xmlToBrowser: new Map([[2, { browserIndex: 0, origin: 'manual' }]]),
          ambiguousBrowserIndices: new Set(),
          unmatchedBrowserIndices: new Set()
        }}
        onCancelPairing={onCancelPairing}
        onManualPair={onManualPair}
        onClearPairing={onClearPairing}
        onOpenGuide={onOpenGuide}
      />
    );

    // Capturing state on js1 displays prompt and Cancel button
    expect(screen.getByText(/Press any button on this stick to pair/i)).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onCancelPairing).toHaveBeenCalledTimes(1);

    // Verified manual pairing on js2 displays Reset button and clearing via select calls onClearPairing
    expect(screen.getByText(/Browser Slot #0 \(Verified\)/i)).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: 'Reset' }));
    expect(onClearPairing).toHaveBeenCalledWith(2);

    const slotSelectJs2 = screen.getByLabelText('Pair browser gamepad to XML js2');
    fireEvent.change(slotSelectJs2, { target: { value: '' } });
    expect(onClearPairing).toHaveBeenCalledTimes(2);

    // Legend guide button
    fireEvent.click(screen.getByText(/View Domain Diagram/i));
    expect(onOpenGuide).toHaveBeenCalledWith('architecture');

    // Help modal guide button
    fireEvent.click(screen.getByTitle(/Learn what the Device Rack does/i));
    fireEvent.click(screen.getByText(/Open Domain Diagram & pp_resortdevices Guide/i));
    expect(onOpenGuide).toHaveBeenCalledWith('swapped-sticks');
  });
});
