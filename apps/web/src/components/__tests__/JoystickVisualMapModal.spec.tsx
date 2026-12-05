import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { describe, it, expect, vi } from 'vitest';
import { ActionMapsParser } from '@sc-mapping/parser';
import { JoystickVisualMapModal } from '../JoystickVisualMapModal';
import type { ResolvedJoystickDevice } from '../../utils/devicePairing';

const TEST_XML = `<?xml version="1.0" encoding="utf-8"?>
<ActionMaps version="1" optionsVersion="2" rebindVersion="2" profileName="visual_modal_test">
  <options type="joystick" instance="1" Product="VKBsim Gladiator EVO R {0200231D-0000-0000-0000-504944564944}"/>
  <actionmap name="spaceship_weapons">
    <action name="v_attack_group1">
      <rebind input="js1_button1" activationMode="press"/>
    </action>
  </actionmap>
  <actionmap name="spaceship_movement">
    <action name="v_eject">
      <rebind input="lalt+js1_button5" activationMode="hold"/>
    </action>
    <action name="v_extra_macro">
      <rebind input="js1_button40" activationMode="press"/>
    </action>
  </actionmap>
</ActionMaps>`;

const mockVkbRight: ResolvedJoystickDevice = {
  type: 'joystick',
  instance: 1,
  productName: 'VKBsim Gladiator EVO R {0200231D-0000-0000-0000-504944564944}',
  productGuid: '0200231D-0000-0000-0000-504944564944',
  displayName: 'VKBsim Gladiator EVO R',
  inversions: {},
  isOrphan: false,
  bindingCount: 3,
  loadScreenRow: 1,
  loadScreenSource: 'inferred',
  vidPid: { vid: '231d', pid: '0200' }
};

describe('JoystickVisualMapModal', () => {
  it('renders nothing when closed', () => {
    const doc = ActionMapsParser.parseXML(TEST_XML);
    const { container } = render(
      <JoystickVisualMapModal
        isOpen={false}
        onClose={vi.fn()}
        device={mockVkbRight}
        doc={doc}
      />
    );
    expect(container.firstChild).toBeNull();
  });

  it('auto-detects VKB Gladiator EVO Right, renders bindings, supports unbound toggle and editing', () => {
    const doc = ActionMapsParser.parseXML(TEST_XML);
    const onClose = vi.fn();
    const onEditAction = vi.fn();

    render(
      <JoystickVisualMapModal
        isOpen={true}
        onClose={onClose}
        device={mockVkbRight}
        doc={doc}
        onEditAction={onEditAction}
      />
    );

    expect(screen.getByTestId('joystick-visual-map-modal')).toBeInTheDocument();
    expect(screen.getByText(/VKBsim Gladiator EVO R — Visual Binding Chart/i)).toBeInTheDocument();
    expect(screen.getByText(/Auto-Detected Layout/i)).toBeInTheDocument();

    // Hardware image should be VKB EVO Right
    const img = screen.getByAltText(/VKB Gladiator NXT EVO \(Right SCG\)/i) as HTMLImageElement;
    expect(img.getAttribute('src')).toBe('/images/hardware/vkb-gladiator-evo-r.jpg');

    // Main trigger callout shows Combat binding
    const triggerCard = screen.getByTestId('visual-callout-main_trigger');
    expect(triggerCard).toHaveTextContent(/Attack Group1/i);

    // Clicking mapped action calls onEditAction
    const actionBtn = screen.getByRole('button', { name: /Attack Group1/i });
    fireEvent.click(actionBtn);
    expect(onEditAction).toHaveBeenCalledWith(
      'spaceship_weapons',
      expect.objectContaining({ name: 'v_attack_group1' })
    );

    // Uncharted js1_button40 appears in Additional Mapped Inputs strip
    expect(screen.getByTestId('visual-map-uncharted')).toHaveTextContent('js1_button40');

    // Toggle "All Controls" -> "Mapped Only" hides unbound controls like base_buttons
    expect(screen.getByTestId('visual-callout-base_buttons')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('visual-map-toggle-unbound'));
    expect(screen.queryByTestId('visual-callout-base_buttons')).not.toBeInTheDocument();

    // Switch layout manually to Warthog Stick
    const select = screen.getByTestId('visual-map-template-select');
    fireEvent.change(select, { target: { value: 'warthog-stick' } });
    expect(screen.getByAltText(/Thrustmaster HOTAS Warthog Flight Stick/i)).toBeInTheDocument();

    // Close modal
    fireEvent.click(screen.getByRole('button', { name: /Close Chart/i }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
