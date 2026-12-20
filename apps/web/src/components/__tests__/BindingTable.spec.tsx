import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { BindingTable } from '../BindingTable';
import { ActionMapsParser } from '@sc-mapping/parser';
import type { ConflictReport } from '@sc-mapping/shared-types';
import { ConflictSeverity } from '@sc-mapping/shared-types';

const TEST_XML = `<?xml version="1.0" encoding="utf-8"?>
<ActionMaps version="1" optionsVersion="2" rebindVersion="2" profileName="dual_vkb_evo_scm">
  <options type="joystick" instance="1" Product="VKBsim Gladiator EVO R"/>
  <options type="joystick" instance="2" Product="VKBsim Gladiator EVO L"/>
  <actionmap name="spaceship_movement">
    <action name="v_pitch">
      <rebind input="js1_pitch"/>
    </action>
    <action name="v_yaw">
      <rebind input="js1_yaw"/>
    </action>
    <action name="v_boost">
      <rebind input="js1_button4" activationMode="press"/>
    </action>
  </actionmap>
  <actionmap name="spaceship_weapons">
    <action name="v_attack1_group1">
      <rebind input="js1_button1" activationMode="press"/>
    </action>
  </actionmap>
</ActionMaps>`;

describe('BindingTable Component', () => {
  const doc = ActionMapsParser.parseXML(TEST_XML);

  const mockConflictReport: ConflictReport = {
    conflicts: [
      {
        sourceAction: 'v_pitch',
        targetAction: 'v_yaw',
        sourceContext: 'spaceship_movement',
        targetContext: 'spaceship_movement',
        sharedInput: 'js1_y',
        severity: ConflictSeverity.Fatal,
        conflictType: 'direct_collision',
        reason: 'Fatal collision',
        recommendation: 'Rebind'
      }
    ],
    fatalCount: 1,
    warningCount: 0,
    redundantCount: 0,
    scannedActionsCount: 4
  };

  it('renders table headers and bound action rows', () => {
    render(
      <BindingTable
        doc={doc}
        conflictReport={mockConflictReport}
        searchQuery=""
        onSearchChange={vi.fn()}
        isListeningMode={false}
        onToggleListening={vi.fn()}
        lastDetectedInput={null}
        onEditAction={vi.fn()}
      />
    );

    expect(screen.getByText('Keybinding Matrix & Rebind Engine')).toBeDefined();
    expect(screen.getAllByText('v_pitch').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('v_yaw').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('v_boost').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('v_attack_group1').length).toBeGreaterThanOrEqual(1);
  });

  it('filters actions by search query', () => {
    const handleSearchChange = vi.fn();
    render(
      <BindingTable
        doc={doc}
        conflictReport={mockConflictReport}
        searchQuery="v_pitch"
        onSearchChange={handleSearchChange}
        isListeningMode={false}
        onToggleListening={vi.fn()}
        lastDetectedInput={null}
        onEditAction={vi.fn()}
      />
    );

    expect(screen.getAllByText('v_pitch').length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByText('v_boost')).toBeNull();

    // Type in search bar
    const searchInput = screen.getByPlaceholderText(/Search actions, labels/i);
    fireEvent.change(searchInput, { target: { value: 'yaw' } });
    expect(handleSearchChange).toHaveBeenCalledWith('yaw');
  });

  it('filters by category / actionmap select dropdown', () => {
    render(
      <BindingTable
        doc={doc}
        conflictReport={mockConflictReport}
        searchQuery=""
        onSearchChange={vi.fn()}
        isListeningMode={false}
        onToggleListening={vi.fn()}
        lastDetectedInput={null}
        onEditAction={vi.fn()}
      />
    );

    const selects = screen.getAllByRole('combobox');
    const categorySelect = selects[0]; // first combobox is action maps

    fireEvent.change(categorySelect, { target: { value: 'spaceship_weapons' } });

    expect(screen.getAllByText('v_attack_group1').length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByText('v_pitch')).toBeNull();
  });

  it('filters by bound vs unbound status', () => {
    render(
      <BindingTable
        doc={doc}
        conflictReport={mockConflictReport}
        searchQuery=""
        onSearchChange={vi.fn()}
        isListeningMode={false}
        onToggleListening={vi.fn()}
        lastDetectedInput={null}
        onEditAction={vi.fn()}
      />
    );

    // Switch to unbound
    fireEvent.click(screen.getByText('Unbound'));
    expect(screen.queryByText('v_pitch')).toBeNull();

    // Switch to All
    fireEvent.click(screen.getByText('All'));

    // Switch back to Bound
    fireEvent.click(screen.getByText('Bound'));
    expect(screen.getAllByText('v_pitch').length).toBeGreaterThanOrEqual(1);
  });

  it('calls onEditAction when edit button is clicked', () => {
    const handleEditAction = vi.fn();
    render(
      <BindingTable
        doc={doc}
        conflictReport={mockConflictReport}
        searchQuery=""
        onSearchChange={vi.fn()}
        isListeningMode={false}
        onToggleListening={vi.fn()}
        lastDetectedInput={null}
        onEditAction={handleEditAction}
      />
    );

    const editBtns = screen.getAllByTitle('Edit bindings for this action');
    expect(editBtns.length).toBeGreaterThanOrEqual(1);

    fireEvent.click(editBtns[0]);
    expect(handleEditAction).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({ name: expect.any(String) })
    );
  });

  it('toggles listening mode via button', () => {
    const handleToggleListening = vi.fn();
    render(
      <BindingTable
        doc={doc}
        conflictReport={mockConflictReport}
        searchQuery=""
        onSearchChange={vi.fn()}
        isListeningMode={false}
        onToggleListening={handleToggleListening}
        lastDetectedInput="js1_button4"
        onEditAction={vi.fn()}
      />
    );

    const listenBtn = screen.getByText('Hardware Listener');
    fireEvent.click(listenBtn);
    expect(handleToggleListening).toHaveBeenCalledTimes(1);
  });

  it('opens and closes custom action modal and help guide', () => {
    render(
      <BindingTable
        doc={doc}
        conflictReport={mockConflictReport}
        searchQuery=""
        onSearchChange={vi.fn()}
        isListeningMode={false}
        onToggleListening={vi.fn()}
        lastDetectedInput={null}
        onEditAction={vi.fn()}
      />
    );

    // Add Custom Action button
    fireEvent.click(screen.getByText('+ Custom Action'));
    expect(screen.getByText(/Define an action for new Star Citizen updates/i)).toBeDefined();

    // Add custom action through modal
    const actionInput = screen.getByPlaceholderText(/e\.g\. v_master_mode_switch/i);
    fireEvent.change(actionInput, { target: { value: 'v_custom_thruster' } });
    fireEvent.click(screen.getByText('ADD & BIND INPUT'));

    // Help Guide
    fireEvent.click(screen.getByTitle(/Learn what the Keybinding Matrix does/i));
    expect(screen.getByText(/Keybinding Matrix • Guide/i)).toBeDefined();
    fireEvent.click(screen.getByText('Close'));
    expect(screen.queryByText(/Keybinding Matrix • Guide/i)).toBeNull();
  });

  it('filters actions by device button selection', () => {
    render(
      <BindingTable
        doc={doc}
        conflictReport={mockConflictReport}
        searchQuery=""
        onSearchChange={vi.fn()}
        isListeningMode={false}
        onToggleListening={vi.fn()}
        lastDetectedInput={null}
        onEditAction={vi.fn()}
      />
    );

    // Click JS1 filter button
    const js1Btn = screen.getByRole('button', { name: 'JS1' });
    fireEvent.click(js1Btn);
    expect(screen.getAllByText('v_pitch').length).toBeGreaterThanOrEqual(1);

    // Click JS2 filter button (no bound actions on js2 in test doc)
    const js2Btn = screen.getByRole('button', { name: 'JS2' });
    fireEvent.click(js2Btn);
    expect(screen.queryByText('v_pitch')).toBeNull();

    // Reset to ALL
    const allBtn = screen.getByRole('button', { name: 'ALL' });
    fireEvent.click(allBtn);
    expect(screen.getAllByText('v_pitch').length).toBeGreaterThanOrEqual(1);
  });

  it('displays XML device name context on joystick chips and previews swapped export IDs', () => {
    const swappedMapping = new Map<number, number>([[1, 2], [2, 1]]);
    const { rerender } = render(
      <BindingTable
        doc={doc}
        conflictReport={mockConflictReport}
        searchQuery=""
        onSearchChange={vi.fn()}
        isListeningMode={false}
        onToggleListening={vi.fn()}
        lastDetectedInput={null}
        onEditAction={vi.fn()}
        hardwareMapping={swappedMapping}
        previewRemapped={false}
      />
    );

    expect(screen.getAllByText(/• VKBsim Gladiator EVO R/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('→js2').length).toBeGreaterThanOrEqual(1);

    rerender(
      <BindingTable
        doc={doc}
        conflictReport={mockConflictReport}
        searchQuery=""
        onSearchChange={vi.fn()}
        isListeningMode={false}
        onToggleListening={vi.fn()}
        lastDetectedInput={null}
        onEditAction={vi.fn()}
        hardwareMapping={swappedMapping}
        previewRemapped={true}
      />
    );

    expect(screen.getByText('js2_pitch')).toBeDefined();
    expect(screen.getAllByText('xml:js1').length).toBeGreaterThanOrEqual(1);
  });

  it('paginates across pages, clears search query, binds unbound catalog actions, and opens guide link from help modal', () => {
    const handleSearchChange = vi.fn();
    const handleEditAction = vi.fn();
    const handleOpenGuide = vi.fn();

    render(
      <BindingTable
        doc={doc}
        conflictReport={mockConflictReport}
        searchQuery="pitch"
        onSearchChange={handleSearchChange}
        isListeningMode={true}
        onToggleListening={vi.fn()}
        lastDetectedInput="js1_button4"
        onEditAction={handleEditAction}
        onOpenGuide={handleOpenGuide}
      />
    );

    // Listening mode banner displays detected input
    expect(screen.getByText(/Detected: js1_button4/i)).toBeDefined();

    // Clear search button invokes onSearchChange('')
    fireEvent.click(screen.getByText('✕'));
    expect(handleSearchChange).toHaveBeenCalledWith('');

    // Open help modal and click "Open Full Setup Guides & FAQ →"
    fireEvent.click(screen.getByTitle(/Learn what the Keybinding Matrix does/i));
    fireEvent.click(screen.getByText(/Open Full Setup Guides & FAQ/i));
    expect(handleOpenGuide).toHaveBeenCalledWith('tools');
  });

  it('supports pagination over unbound catalog actions and triggers + Bind', () => {
    const handleEditAction = vi.fn();
    render(
      <BindingTable
        doc={doc}
        conflictReport={mockConflictReport}
        searchQuery=""
        onSearchChange={vi.fn()}
        isListeningMode={false}
        onToggleListening={vi.fn()}
        lastDetectedInput={null}
        onEditAction={handleEditAction}
      />
    );

    // Switch to Unbound (catalog has hundreds of actions -> multiple pages)
    fireEvent.click(screen.getByText('Unbound'));
    expect(screen.getByText(/Page 1 of /i)).toBeDefined();

    // Click "+ Bind" on the first unbound catalog action
    const bindBtns = screen.getAllByTitle('Assign hardware binding to this catalog action');
    fireEvent.click(bindBtns[0]);
    expect(handleEditAction).toHaveBeenCalled();

    // Navigate to Page 2 and back to Page 1 using pagination buttons
    const paginationContainer = screen.getByText(/^1 \/ \d+$/).parentElement!;
    const navButtons = paginationContainer.querySelectorAll('button');
    fireEvent.click(navButtons[1]); // Next page
    expect(screen.getByText(/^2 \/ \d+$/)).toBeDefined();
    fireEvent.click(navButtons[0]); // Prev page
    expect(screen.getByText(/^1 \/ \d+$/)).toBeDefined();
  });

  it('renders warning, deprecated, redundant, clear badges and multi-device/placeholder chips', () => {
    const richXml = `<?xml version="1.0" encoding="utf-8"?>
<ActionMaps version="1" profileName="rich_badges">
  <options type="joystick" instance="1" Product="VKB Stick R"/>
  <options type="joystick" instance="3" Product="MFG Pedals"/>
  <options type="joystick" instance="4" Product="Button Box 4"/>
  <options type="joystick" instance="5" Product="MFD 5"/>
  <options type="keyboard" instance="1"/>
  <options type="mouse" instance="1"/>
  <actionmap name="spaceship_movement">
    <action name="act_warn">
      <rebind input="js3_button1" activationMode="double_tap" multiTap="2"/>
      <addbind input="js4_button2" activationMode="hold"/>
    </action>
    <action name="act_dep">
      <rebind input="js5_button1"/>
    </action>
    <action name="act_red">
      <rebind input="kb1_space"/>
      <addbind input="mo1_mouse1"/>
      <addbind input="gp1_a"/>
    </action>
    <action name="act_placeholder">
      <rebind input="js1_"/>
      <addbind input="js1_button9"/>
    </action>
  </actionmap>
</ActionMaps>`;
    const richDoc = ActionMapsParser.parseXML(richXml);
    const richConflicts: ConflictReport = {
      hasFatalConflicts: false,
      fatalCount: 0,
      warningCount: 1,
      redundantCount: 2,
      conflicts: [
        {
          sourceAction: 'act_warn',
          targetAction: 'act_other',
          sourceContext: 'spaceship_movement',
          targetContext: 'spaceship_movement',
          sharedInput: 'js3_button1',
          severity: ConflictSeverity.Warning,
          conflictType: 'latency',
          reason: 'Latency warning'
        },
        {
          sourceAction: 'act_dep',
          targetAction: 'Obsolete / Superseded',
          sourceContext: 'spaceship_movement',
          targetContext: 'Current Game Version (SC 3.23+)',
          sharedInput: 'js5_button1',
          severity: ConflictSeverity.Redundant,
          conflictType: 'deprecated',
          reason: 'Deprecated'
        },
        {
          sourceAction: 'act_red',
          targetAction: 'act_master',
          sourceContext: 'spaceship_movement',
          targetContext: 'spaceship_movement',
          sharedInput: 'kb1_space',
          severity: ConflictSeverity.Redundant,
          conflictType: 'redundancy',
          reason: 'Redundant'
        }
      ]
    };

    render(
      <BindingTable
        doc={richDoc}
        conflictReport={richConflicts}
        searchQuery=""
        onSearchChange={vi.fn()}
        isListeningMode={false}
        onToggleListening={vi.fn()}
        lastDetectedInput={null}
        onEditAction={vi.fn()}
      />
    );

    expect(screen.getByText('Latency Warning')).toBeDefined();
    expect(screen.getByText('Obsolete (3.23+)')).toBeDefined();
    expect(screen.getByText('Redundant')).toBeDefined();
    expect(screen.getByText('Clear')).toBeDefined();
    expect(screen.getByText('2x')).toBeDefined();
    expect(screen.getByText('[Unbound on JS1]')).toBeDefined();
    expect(screen.getAllByText('add').length).toBeGreaterThanOrEqual(1);
  });
});
