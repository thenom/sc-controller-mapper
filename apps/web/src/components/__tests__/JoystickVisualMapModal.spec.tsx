import React from 'react';
import { render, screen, fireEvent, act, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { ActionMapsParser } from '@sc-mapping/parser';
import { ConflictResolver } from '@sc-mapping/resolver';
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
    <action name="v_boost">
      <rebind input="js1_button4" activationMode="press"/>
    </action>
    <action name="v_space_brake">
      <rebind input="js1_button4" activationMode="double_tap"/>
    </action>
    <action name="v_eject">
      <rebind input="js1_button5" activationMode="hold"/>
    </action>
    <action name="v_toggle_headlights">
      <rebind input="js1_button5" activationMode="press"/>
    </action>
    <action name="v_self_destruct">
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
  bindingCount: 7,
  loadScreenRow: 1,
  loadScreenSource: 'inferred',
  vidPid: { vid: '231d', pid: '0200' }
};

const mockUnmatchedDevice: ResolvedJoystickDevice = {
  type: 'joystick',
  instance: 1,
  productName: 'Custom USB Button Box {1234ABCD-0000-0000-0000-504944564944}',
  displayName: 'Custom USB Button Box',
  inversions: {},
  isOrphan: false,
  bindingCount: 7,
  loadScreenRow: 1,
  loadScreenSource: 'header',
  vidPid: { vid: 'abcd', pid: '1234' }
};

describe('JoystickVisualMapModal', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    document.body.classList.remove('visual-map-modal-open');
  });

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
    expect(img.getAttribute('src')).toBe('/images/hardware/vkb-gladiator-evo-r.png');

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

  it('computes SVG leader lines, renders anchor pins, highlights on hover/click, and filters categories with conflict badges', () => {
    const doc = ActionMapsParser.parseXML(TEST_XML);
    const conflictReport = ConflictResolver.auditDocument(doc, { deviceFilter: 'js' });
    let resizeCallback: ResizeObserverCallback | null = null;

    class MockResizeObserver {
      constructor(cb: ResizeObserverCallback) {
        resizeCallback = cb;
      }
      observe = vi.fn();
      disconnect = vi.fn();
      unobserve = vi.fn();
    }
    vi.stubGlobal('ResizeObserver', MockResizeObserver);

    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
      const testId = this.getAttribute('data-testid');
      if (testId === 'visual-map-stage') {
        return { left: 0, top: 0, right: 1200, bottom: 800, width: 1200, height: 800, x: 0, y: 0, toJSON: () => ({}) };
      }
      if (!testId && this.className.includes('max-w-[430px]')) {
        return { left: 380, top: 80, right: 810, bottom: 550, width: 430, height: 470, x: 380, y: 80, toJSON: () => ({}) };
      }
      if (testId === 'visual-callout-btn_b1' || testId === 'visual-callout-hat_a4') {
        return { left: 900, top: 120, right: 1160, bottom: 200, width: 260, height: 80, x: 900, y: 120, toJSON: () => ({}) };
      }
      if (testId === 'visual-callout-base_buttons') {
        return { left: 420, top: 640, right: 680, bottom: 720, width: 260, height: 80, x: 420, y: 640, toJSON: () => ({}) };
      }
      return { left: 20, top: 120, right: 280, bottom: 200, width: 260, height: 80, x: 20, y: 120, toJSON: () => ({}) };
    });

    render(
      <JoystickVisualMapModal
        isOpen={true}
        onClose={vi.fn()}
        device={mockVkbRight}
        doc={doc}
        conflictReport={conflictReport}
      />
    );

    const img = screen.getByAltText(/VKB Gladiator NXT EVO \(Right SCG\)/i);
    fireEvent.load(img);
    act(() => {
      if (resizeCallback) resizeCallback([], {} as ResizeObserver);
    });

    // Anchor pins and SVG leader paths render when geometry is non-zero
    const mainTriggerPin = screen.getByTestId('visual-pin-main_trigger');
    expect(mainTriggerPin).toBeInTheDocument();
    expect(document.querySelectorAll('svg path').length).toBeGreaterThan(0);

    // Fatal and warning conflict badges render on affected callouts
    expect(screen.getByTitle('Fatal binding conflict on this control')).toBeInTheDocument();
    expect(screen.getByTitle('Latency warning on this control')).toBeInTheDocument();

    // Hover & click pin + card to exercise focus & pinning states
    fireEvent.mouseEnter(mainTriggerPin);
    fireEvent.mouseLeave(mainTriggerPin);
    fireEvent.click(mainTriggerPin);
    fireEvent.click(mainTriggerPin);

    const triggerCard = screen.getByTestId('visual-callout-main_trigger');
    fireEvent.mouseEnter(triggerCard);
    fireEvent.mouseLeave(triggerCard);
    fireEvent.click(triggerCard);
    fireEvent.click(triggerCard);

    // Filter by Combat category, then toggle back via same pill, then select empty category (Mining & Salvage)
    const combatBtn = screen.getByRole('button', { name: 'Combat' });
    fireEvent.click(combatBtn);
    expect(screen.getByTestId('visual-callout-main_trigger')).toBeInTheDocument();
    expect(screen.queryByTestId('visual-callout-btn_d1')).not.toBeInTheDocument();
    fireEvent.click(combatBtn);
    expect(screen.getByTestId('visual-callout-btn_d1')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Mining & Salvage/i }));
    expect(screen.getByText(/No controls match the active filter/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^All$/i }));
    expect(screen.getByTestId('visual-callout-btn_d1')).toBeInTheDocument();
  });

  it('supports unmatched device fallback, swap preview badge, print, onSelectAction, Escape, and backdrop close', () => {
    const doc = ActionMapsParser.parseXML(TEST_XML);
    const onClose = vi.fn();
    const onSelectAction = vi.fn();
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {});

    render(
      <JoystickVisualMapModal
        isOpen={true}
        onClose={onClose}
        device={mockUnmatchedDevice}
        doc={doc}
        hardwareMapping={new Map([[1, 2]])}
        previewRemapped={true}
        onSelectAction={onSelectAction}
      />
    );

    expect(screen.getByText(/Manual Layout Preview/i)).toBeInTheDocument();
    expect(screen.getByText(/No built-in visual diagram automatically matched/i)).toBeInTheDocument();
    expect(screen.getByText(/→ Export: js2/i)).toBeInTheDocument();

    // Print / PDF button invokes window.print in zero-layout fallback, sets document.title, and cleans up on afterprint
    const prevTitle = document.title;
    fireEvent.click(screen.getByRole('button', { name: /Print \/ PDF/i }));
    expect(printSpy).toHaveBeenCalledTimes(1);
    expect(document.title).toContain('Custom USB Button Box - Visual Binding Chart');
    act(() => {
      window.dispatchEvent(new Event('afterprint'));
    });
    expect(document.title).toBe(prevTitle);

    // Clicking uncharted binding triggers onSelectAction + onClose when onEditAction is omitted
    const unchartedBtn = screen.getByTestId('visual-map-uncharted').querySelector('button')!;
    fireEvent.click(unchartedBtn);
    expect(onSelectAction).toHaveBeenCalledWith('v_extra_macro');
    expect(onClose).toHaveBeenCalledTimes(1);

    // Escape key and backdrop click trigger onClose
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(2);

    fireEvent.click(screen.getByTestId('joystick-visual-map-modal'));
    expect(onClose).toHaveBeenCalledTimes(3);
  });

  it('adds body isolation class when open and runs two-phase print-to-fit with transform-safe SVG geometry', async () => {
    const doc = ActionMapsParser.parseXML(TEST_XML);
    const originalTitle = 'SC Mapper Test Title';
    document.title = originalTitle;
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {});

    const { rerender, unmount } = render(
      <JoystickVisualMapModal
        isOpen={true}
        onClose={vi.fn()}
        device={mockVkbRight}
        doc={doc}
      />
    );

    expect(document.body.classList.contains('visual-map-modal-open')).toBe(true);

    const stageEl = screen.getByTestId('visual-map-stage');
    Object.defineProperty(stageEl, 'offsetWidth', { configurable: true, value: 1264 });
    Object.defineProperty(stageEl, 'offsetHeight', { configurable: true, value: 900 });

    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
      const testId = this.getAttribute('data-testid');
      const scaledFactor = stageEl.style.width === '1264px' ? 0.694 : 1;
      if (testId === 'visual-map-stage') {
        return {
          left: 0,
          top: 0,
          right: 1264 * scaledFactor,
          bottom: 900 * scaledFactor,
          width: 1264 * scaledFactor,
          height: 900 * scaledFactor,
          x: 0,
          y: 0,
          toJSON: () => ({})
        };
      }
      if (!testId && this.className.includes('max-w-[430px]')) {
        return {
          left: 442 * scaledFactor,
          top: 80 * scaledFactor,
          right: 822 * scaledFactor,
          bottom: 498 * scaledFactor,
          width: 380 * scaledFactor,
          height: 418 * scaledFactor,
          x: 442 * scaledFactor,
          y: 80 * scaledFactor,
          toJSON: () => ({})
        };
      }
      return {
        left: 20 * scaledFactor,
        top: 120 * scaledFactor,
        right: 430 * scaledFactor,
        bottom: 200 * scaledFactor,
        width: 410 * scaledFactor,
        height: 80 * scaledFactor,
        x: 20 * scaledFactor,
        y: 120 * scaledFactor,
        toJSON: () => ({})
      };
    });

    fireEvent.click(screen.getByRole('button', { name: /Print \/ PDF/i }));

    await waitFor(() => {
      expect(printSpy).toHaveBeenCalledTimes(1);
    });
    expect(document.title).toBe('VKBsim Gladiator EVO R - Visual Binding Chart (VKB EVO Right)');
    const modal = screen.getByTestId('joystick-visual-map-modal');
    expect(modal).toHaveAttribute('data-print-mode', 'true');
    const scalerOuter = modal.querySelector('.visual-map-print-scaler-outer');
    expect(scalerOuter).toHaveAttribute('data-print-scaled', 'true');
    expect(Number(scalerOuter?.getAttribute('data-print-scale'))).toBeLessThan(1);
    // Transform/zoom-normalized stage coordinates keep SVG viewBox at unscaled 1264x900
    const svgEl = modal.querySelector('.visual-map-leader-svg');
    expect(svgEl?.getAttribute('viewBox')).toBe('0 0 1264 900');

    // Finishing print restores title and resets print mode
    act(() => {
      window.dispatchEvent(new Event('afterprint'));
    });
    expect(document.title).toBe(originalTitle);
    expect(modal).not.toHaveAttribute('data-print-mode');
    expect(scalerOuter).toHaveAttribute('data-print-scaled', 'false');

    // Closing modal removes body isolation class
    rerender(
      <JoystickVisualMapModal
        isOpen={false}
        onClose={vi.fn()}
        device={mockVkbRight}
        doc={doc}
      />
    );
    expect(document.body.classList.contains('visual-map-modal-open')).toBe(false);
    unmount();
  });
});
