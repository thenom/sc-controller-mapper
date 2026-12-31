import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { App } from '../App';

describe('App Main Component', () => {
  let originalCreateObjectURL: any;
  let originalRevokeObjectURL: any;
  let originalFetch: any;

  beforeEach(() => {
    window.localStorage.clear();
    originalCreateObjectURL = URL.createObjectURL;
    originalRevokeObjectURL = URL.revokeObjectURL;
    originalFetch = global.fetch;

    URL.createObjectURL = vi.fn(() => 'blob:mock-url');
    URL.revokeObjectURL = vi.fn();

    global.fetch = vi.fn().mockImplementation((url: string) => {
      if (url === '/game-data.json') {
        return Promise.resolve({
          ok: true,
          json: () =>
            Promise.resolve({
              game_version: '4.10.196.36804',
              game_branch: 'sc-alpha-4.10.2',
              game_build_date: 'Wed Oct 07 2026'
            })
        });
      }
      return Promise.reject(new Error('Unknown url'));
    });
  });

  afterEach(() => {
    URL.createObjectURL = originalCreateObjectURL;
    URL.revokeObjectURL = originalRevokeObjectURL;
    global.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it('renders top HUD header, device rack, and active tab by default without eagerly fetching /game-data.json', () => {
    render(<App />);

    expect(screen.getByText('STAR CITIZEN KEYBINDING ARCHITECT')).toBeDefined();
    expect(screen.getByRole('button', { name: /Keybinding Matrix/i })).toBeDefined();
    expect(screen.getByRole('button', { name: /Device Inspector & Live HUD/i })).toBeDefined();
    expect(screen.getByRole('button', { name: /Conflict Diagnostics/i })).toBeDefined();
    expect(screen.getByText('Hardware Device Rack & Logical Instance Remapper')).toBeDefined();
    expect(global.fetch).not.toHaveBeenCalledWith('/game-data.json');
  });

  it('switches between Matrix, Inspector, and Conflict Diagnostics tabs', () => {
    render(<App />);

    // 1. Switch to Hardware Inspector
    fireEvent.click(screen.getByRole('button', { name: /Device Inspector & Live HUD/i }));
    expect(screen.getByText(/Physical Button Matrix/i)).toBeDefined();

    // 2. Switch to Conflict Diagnostics
    fireEvent.click(screen.getByRole('button', { name: /Conflict Diagnostics/i }));
    expect(screen.getByText('Conflict Diagnostics Engine')).toBeDefined();

    // 3. Switch back to Matrix
    fireEvent.click(screen.getByRole('button', { name: /Keybinding Matrix/i }));
    expect(screen.getByText('Keybinding Matrix & Rebind Engine')).toBeDefined();
  });

  it('toggles Hardware Listening mode from top HUD', () => {
    render(<App />);

    const listenBtn = screen.getByTitle(/Listen to physical joystick\/gamepad presses to jump to binding/i);
    fireEvent.click(listenBtn);

    expect(screen.getByText(/Hardware Listening Mode active/i)).toBeDefined();

    // Toggle off
    fireEvent.click(listenBtn);
    expect(screen.queryByText(/Hardware Listening Mode active/i)).toBeNull();
  });

  it('exports actionmaps XML when Export XML button is clicked', () => {
    render(<App />);

    const exportBtn = screen.getByText('Export XML');
    fireEvent.click(exportBtn);

    expect(URL.createObjectURL).toHaveBeenCalledTimes(1);
    expect(URL.revokeObjectURL).toHaveBeenCalledTimes(1);
  });

  it('handles XML file upload from user computer', async () => {
    const customXml = `<?xml version="1.0" encoding="utf-8"?>
<ActionMaps version="1" optionsVersion="2" rebindVersion="2" profileName="uploaded_custom">
  <options type="joystick" instance="1" Product="Custom VKB Stick"/>
  <actionmap name="spaceship_movement">
    <action name="v_pitch">
      <rebind input="js1_pitch"/>
    </action>
  </actionmap>
</ActionMaps>`;

    class MockFileReader {
      onload: any;
      readAsText() {
        if (this.onload) {
          this.onload({ target: { result: customXml } });
        }
      }
    }
    vi.stubGlobal('FileReader', MockFileReader);

    const { container } = render(<App />);

    const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement;
    expect(fileInput).toBeDefined();

    const file = new File([customXml], 'layout_custom_exported.xml', { type: 'text/xml' });
    fireEvent.change(fileInput, { target: { files: [file] } });

    await waitFor(() => {
      expect(screen.getByText('Custom VKB Stick')).toBeDefined();
    });
  });

  it('opens and closes version info modal', () => {
    render(<App />);

    const versionBtn = screen.getByTitle('Click to view Star Citizen Game Version Compatibility details');
    fireEvent.click(versionBtn);

    expect(screen.getByText('Game Version Compatibility & Architecture')).toBeDefined();

    const closeBtn = screen.getByText('Close');
    fireEvent.click(closeBtn);

    expect(screen.queryByText('Game Version Compatibility & Architecture')).toBeNull();
  });

  it('opens and closes contributor tools modal', () => {
    render(<App />);

    const toolsBtn = screen.getByText('Contributor Tools');
    fireEvent.click(toolsBtn);

    expect(screen.getByText(/Contributor Hub & Extraction Daemon/i)).toBeDefined();

    const closeBtn = screen.getByText('Close');
    fireEvent.click(closeBtn);

    expect(screen.queryByText(/Contributor Hub & Extraction Daemon/i)).toBeNull();
  });

  it('dismisses top disclaimer alert banner', () => {
    render(<App />);

    expect(screen.getByText(/XML Profile Backup Notice:/i)).toBeDefined();

    const dismissBtn = screen.getByTitle('Dismiss advisory');
    fireEvent.click(dismissBtn);

    expect(screen.queryByText(/XML Profile Backup Notice:/i)).toBeNull();
  });

  it('opens and closes Hardware Studio from Device Rack', () => {
    render(<App />);

    const studioBtn = screen.getByText('Add / Configure Device');
    fireEvent.click(studioBtn);

    expect(screen.getByText(/HARDWARE STUDIO • DEVICE CONFIGURATION GENERATOR/i)).toBeDefined();

    const closeBtn = screen.getByText('Close');
    fireEvent.click(closeBtn);

    expect(screen.queryByText(/HARDWARE STUDIO • DEVICE CONFIGURATION GENERATOR/i)).toBeNull();
  });

  it('opens Binding Editor modal from Matrix and saves updated inputs', () => {
    render(<App />);

    const editBtns = screen.getAllByTitle('Edit bindings for this action');
    fireEvent.click(editBtns[0]);

    expect(screen.getByText('Save Changes')).toBeDefined();

    fireEvent.click(screen.getByText('Save Changes'));
    expect(screen.queryByText('Save Changes')).toBeNull();
  });

  it('switches device scope to keyboard and all devices', () => {
    render(<App />);

    // Switch to Conflict Diagnostics tab
    fireEvent.click(screen.getByRole('button', { name: /Conflict Diagnostics/i }));

    // Click All Devices scope
    fireEvent.click(screen.getByText('All Devices'));

    // Click Keyboard scope
    fireEvent.click(screen.getByText('Keyboard'));

    // Switch back to Joysticks
    fireEvent.click(screen.getByText('Joysticks (HOTAS/HOSAS)'));
  });

  it('opens Hardware Studio from the top toolbar Hardware Studio button', () => {
    render(<App />);

    // The toolbar button text says "Hardware Studio" not "Hardware Studio & Presets"
    const studioToolbarBtns = screen.getAllByText(/Hardware Studio/i);
    // There are two: one in toolbar, one in DeviceRack. Click the toolbar one
    fireEvent.click(studioToolbarBtns[0]);

    expect(screen.getByText(/HARDWARE STUDIO • DEVICE CONFIGURATION GENERATOR/i)).toBeDefined();

    const closeBtn = screen.getByText('Close');
    fireEvent.click(closeBtn);
  });

  it('manages the Active Workspace: renames, clears with confirmation, and reloads demo sample', () => {
    render(<App />);

    // Rename workspace inline (clearing to empty or invalid characters blocks Export XML with red validation error)
    const nameInput = screen.getByTestId('workspace-name-input') as HTMLInputElement;
    const exportBtn = screen.getByRole('button', { name: /Export XML/i }) as HTMLButtonElement;
    expect(nameInput.value).toBe('dual_vkb_evo_scm');
    expect(exportBtn.disabled).toBe(false);

    fireEvent.change(nameInput, { target: { value: '' } });
    expect(nameInput.value).toBe('');
    expect(exportBtn.disabled).toBe(true);
    expect(screen.getByTestId('workspace-name-error').textContent).toMatch(/Profile name is required/i);

    fireEvent.change(nameInput, { target: { value: 'Bad Name / ?' } });
    expect(exportBtn.disabled).toBe(true);
    expect(screen.getByTestId('workspace-name-error').textContent).toMatch(/letters, numbers, underscores/i);

    fireEvent.change(nameInput, { target: { value: 'My_Squadron_Rig' } });
    expect(nameInput.value).toBe('My_Squadron_Rig');
    expect(exportBtn.disabled).toBe(false);
    expect(screen.queryByTestId('workspace-name-error')).toBeNull();

    // Clear workspace (two-step confirmation)
    fireEvent.click(screen.getByTestId('clear-workspace-btn'));
    fireEvent.click(screen.getByTestId('confirm-clear-workspace-btn'));
    expect(screen.getByTestId('workspace-source-badge').textContent).toBe('Blank Workspace');
    expect((screen.getByTestId('workspace-name-input') as HTMLInputElement).value).toBe('Custom_Workspace');

    // Reload demo sample
    fireEvent.click(screen.getByTestId('reset-sample-workspace-btn'));
    expect(screen.getByTestId('workspace-source-badge').textContent).toBe('Dual VKB EVO Sample');
    expect((screen.getByTestId('workspace-name-input') as HTMLInputElement).value).toBe('dual_vkb_evo_scm');
  });

  it('navigates directly to Rig Combiner from the Active Workspace bar', () => {
    render(<App />);
    fireEvent.click(screen.getByTestId('workspace-open-combiner-btn'));
    expect(screen.getByTestId('rig-combiner-panel')).toBeDefined();
  });

  it('loads live game data from /game-data.json via Load Live Data button', async () => {
    const liveXml = `<?xml version="1.0"?>
<ActionMaps version="1" profileName="live_game">
  <options type="joystick" instance="1" Product="Live Stick"/>
  <actionmap name="spaceship_movement">
    <action name="v_pitch"><rebind input="js1_pitch"/></action>
  </actionmap>
</ActionMaps>`;

    global.fetch = vi.fn().mockImplementation((url: string) => {
      if (url === '/game-data.json') {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({
            game_version: '99999999',
            game_branch: 'sc-alpha-9.9.9',
            game_build_date: 'Mon Jan 1 2099',
            default_profile_xml: liveXml
          })
        });
      }
      return Promise.reject(new Error('Unknown'));
    });

    render(<App />);

    // Open contributor tools to access Load Live Data button
    fireEvent.click(screen.getByText('Contributor Tools'));
    expect(screen.getByText(/Contributor Hub/i)).toBeDefined();

    const loadBtn = screen.getByText('Preview Bundled LIVE Data');
    fireEvent.click(loadBtn);

    await waitFor(() => {
      expect(screen.getByText('Live Stick')).toBeDefined();
    });
  });

  it('shows alert and sets status on live data load with missing profile', async () => {
    global.fetch = vi.fn().mockImplementation((url: string) => {
      if (url === '/game-data.json') {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ game_version: '4.10.196.36804', game_branch: 'sc-alpha-4.10.2' })
        });
      }
      return Promise.reject(new Error('Unknown'));
    });

    const alertSpy = vi.spyOn(window, 'alert').mockImplementation(() => {});
    render(<App />);

    fireEvent.click(screen.getByText('Contributor Tools'));
    fireEvent.click(screen.getByText('Preview Bundled LIVE Data'));

    await waitFor(() => {
      expect(alertSpy).toHaveBeenCalledWith(expect.stringMatching(/Error loading LIVE/));
    });
    alertSpy.mockRestore();
  });

  it('syncs from daemon successfully', async () => {
    const daemonXml = `<?xml version="1.0"?>
<ActionMaps version="1" profileName="daemon_profile">
  <options type="joystick" instance="1" Product="Daemon Stick"/>
  <actionmap name="spaceship_movement">
    <action name="v_pitch"><rebind input="js1_pitch"/></action>
  </actionmap>
</ActionMaps>`;

    global.fetch = vi.fn().mockImplementation((url: string) => {
      if (url === '/game-data.json') {
        return Promise.resolve({ ok: false });
      }
      if (url.includes('127.0.0.1:8765')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({
            game_version: '55555555',
            game_branch: 'sc-alpha-5.0.0',
            default_profile_xml: daemonXml
          })
        });
      }
      return Promise.reject(new Error('Unknown'));
    });

    render(<App />);

    fireEvent.click(screen.getByText('Contributor Tools'));
    const syncBtn = screen.getByText('Local Dev Sync (127.0.0.1:8765)');
    fireEvent.click(syncBtn);

    await waitFor(() => {
      expect(screen.getByText('Daemon Stick')).toBeDefined();
    });
  });

  it('shows alert when daemon is offline', async () => {
    global.fetch = vi.fn().mockImplementation((url: string) => {
      if (url === '/game-data.json') return Promise.resolve({ ok: false });
      return Promise.reject(new Error('Connection refused'));
    });

    const alertSpy = vi.spyOn(window, 'alert').mockImplementation(() => {});
    render(<App />);

    fireEvent.click(screen.getByText('Contributor Tools'));
    fireEvent.click(screen.getByText('Local Dev Sync (127.0.0.1:8765)'));

    await waitFor(() => {
      expect(alertSpy).toHaveBeenCalledWith(expect.stringMatching(/sc-daemon/));
    });
    alertSpy.mockRestore();
  });

  it('handles JSON game-data file upload', async () => {
    const jsonContent = JSON.stringify({
      game_version: '77777777',
      game_branch: 'sc-alpha-7.7.7',
      default_profile_xml: `<?xml version="1.0"?>
<ActionMaps version="1" profileName="json_upload">
  <options type="joystick" instance="1" Product="JSON Uploaded Stick"/>
  <actionmap name="spaceship_movement">
    <action name="v_pitch"><rebind input="js1_pitch"/></action>
  </actionmap>
</ActionMaps>`
    });

    class MockFileReader {
      onload: any;
      readAsText() {
        if (this.onload) this.onload({ target: { result: jsonContent } });
      }
    }
    vi.stubGlobal('FileReader', MockFileReader);

    const { container } = render(<App />);

    const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement;
    const file = new File([jsonContent], 'game-data.json', { type: 'application/json' });
    Object.defineProperty(file, 'name', { value: 'game-data.json' });
    fireEvent.change(fileInput, { target: { files: [file] } });

    await waitFor(() => {
      expect(screen.getByText('JSON Uploaded Stick')).toBeDefined();
    });
  });

  it('shows alert on file parse error', async () => {
    class MockFileReader {
      onload: any;
      readAsText() {
        if (this.onload) this.onload({ target: { result: '<<<invalid xml' } });
      }
    }
    vi.stubGlobal('FileReader', MockFileReader);

    const alertSpy = vi.spyOn(window, 'alert').mockImplementation(() => {});
    const { container } = render(<App />);

    const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement;
    const file = new File(['<<<invalid'], 'bad.xml', { type: 'text/xml' });
    fireEvent.change(fileInput, { target: { files: [file] } });

    await waitFor(() => {
      expect(alertSpy).toHaveBeenCalledWith(expect.stringMatching(/Error parsing file/));
    });
    alertSpy.mockRestore();
  });

  it('triggers handleAutoFix when removing an obsolete action from Conflict Diagnostics', async () => {
    const xmlWithDeprecated = `<?xml version="1.0"?>
<ActionMaps version="1" profileName="autofix_test">
  <options type="joystick" instance="1" Product="VKB Stick"/>
  <actionmap name="spaceship_movement">
    <action name="v_ifcs_toggle_cruise_control">
      <rebind input="js1_button2"/>
    </action>
    <action name="v_boost">
      <rebind input="js1_button2"/>
    </action>
  </actionmap>
</ActionMaps>`;

    class MockFileReader {
      onload: any;
      readAsText() {
        if (this.onload) this.onload({ target: { result: xmlWithDeprecated } });
      }
    }
    vi.stubGlobal('FileReader', MockFileReader);

    const { container } = render(<App />);

    // Upload custom profile with obsolete action collision
    const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement;
    const file = new File([xmlWithDeprecated], 'autofix.xml', { type: 'text/xml' });
    fireEvent.change(fileInput, { target: { files: [file] } });

    // Navigate to Conflict Diagnostics tab
    const conflictTabBtn = screen.getByRole('button', { name: /Conflict Diagnostics/i });
    fireEvent.click(conflictTabBtn);

    // Verify obsolete action warning is displayed
    await waitFor(() => {
      expect(screen.getByText(/Remove Obsolete Action \(v_ifcs_toggle_cruise_control\)/i)).toBeDefined();
    });

    // Click the Auto Fix button
    const autoFixBtn = screen.getByRole('button', {
      name: /Remove Obsolete Action \(v_ifcs_toggle_cruise_control\)/i
    });
    fireEvent.click(autoFixBtn);

    // The obsolete collision should now be cleared
    await waitFor(() => {
      expect(screen.queryByText(/Remove Obsolete Action \(v_ifcs_toggle_cruise_control\)/i)).toBeNull();
    });
  });

  it('opens and closes Privacy Policy modal and Guides & FAQ overlay from strip and footer', () => {
    render(<App />);

    // Open Privacy modal via footer link
    fireEvent.click(screen.getByTestId('footer-privacy-link'));
    const privacyModal = screen.getByTestId('privacy-policy-modal');
    expect(privacyModal).toBeDefined();
    expect(screen.getByText(/100% Client-Side XML & Gamepad Processing/i)).toBeDefined();

    // Close via X button
    fireEvent.click(screen.getByLabelText('Close privacy modal'));
    expect(screen.queryByTestId('privacy-policy-modal')).toBeNull();

    // Reopen and close via Close button
    fireEvent.click(screen.getByTestId('footer-privacy-link'));
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(screen.queryByTestId('privacy-policy-modal')).toBeNull();

    // Open Guides overlay via footer link and each Guides Hub Strip card
    fireEvent.click(screen.getByTestId('footer-guides-link'));
    expect(screen.getByTestId('guide-overlay-modal')).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(screen.queryByTestId('guide-overlay-modal')).toBeNull();

    const stripCards = [
      /Domain Map & Stick IDs/i,
      /pp_resortdevices & Swaps/i,
      /Which scbind Tool\?/i,
      /Conflicts & XML FAQ/i
    ];
    for (const label of stripCards) {
      fireEvent.click(screen.getByText(label));
      expect(screen.getByTestId('guide-overlay-modal')).toBeDefined();
      fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    }
  });

  it('stages device swaps, toggles Export ID preview banner, and resets swaps', () => {
    const { container } = render(<App />);

    const cards = container.querySelectorAll('[draggable="true"]');
    expect(cards.length).toBe(2);
    const dataTransfer = { setData: vi.fn(), getData: vi.fn() };

    fireEvent.dragStart(cards[0], { dataTransfer });
    fireEvent.dragOver(cards[1]);
    fireEvent.drop(cards[1], { dataTransfer });

    const banner = screen.getByTestId('swap-preview-banner');
    expect(banner.textContent).toContain('Viewing: Original XML IDs');

    // Toggle preview ON
    fireEvent.click(screen.getByTestId('toggle-swap-preview'));
    expect(banner.textContent).toContain('Viewing: Export Target IDs');

    // Reset swaps via banner button
    fireEvent.click(screen.getByRole('button', { name: 'Reset Swaps' }));
    expect(screen.queryByTestId('swap-preview-banner')).toBeNull();
  });

  it('applies a new device configuration from Hardware Studio into the active profile', () => {
    render(<App />);

    // Open Hardware Studio
    fireEvent.click(screen.getByText('Add / Configure Device'));
    expect(screen.getByText(/HARDWARE STUDIO • DEVICE CONFIGURATION GENERATOR/i)).toBeDefined();

    // Select Rudder Pedals preset (instance 3, adding a brand-new device to doc.devices)
    const templateSelect = screen.getByDisplayValue(/VKB Gladiator EVO Omni-Throttle/i);
    fireEvent.change(templateSelect, {
      target: { value: 'Thrustmaster TPR / TFRP Rudder Pedals' }
    });

    // Click Apply <options> to Active Profile (adds brand-new js3)
    fireEvent.click(screen.getByRole('button', { name: /Apply <options> to Active Profile/i }));

    // Hardware Studio closes and js3 device card appears in Device Rack
    expect(screen.queryByText(/HARDWARE STUDIO • DEVICE CONFIGURATION GENERATOR/i)).toBeNull();
    expect(screen.getByText('XML ID: js3')).toBeDefined();
    expect(screen.getByText(/T-Rudder \/ TPR Pedals/i)).toBeDefined();

    // Reopen Hardware Studio and update existing js2 device
    fireEvent.click(screen.getByText('Add / Configure Device'));
    fireEvent.change(screen.getByDisplayValue(/Thrustmaster TPR \/ TFRP Rudder Pedals/i), {
      target: { value: 'VKB Gladiator EVO Omni-Throttle OTA (Left 6DOF)' }
    });
    fireEvent.click(screen.getByRole('button', { name: /Apply <options> to Active Profile/i }));
    expect(screen.getAllByText(/VKBsim Gladiator EVO L OTA/i).length).toBeGreaterThanOrEqual(1);
  });

  it('jumps from Conflict Diagnostics and Hardware Inspector directly to filtered Keybinding Matrix', () => {
    render(<App />);

    // 1. Conflict Diagnostics -> click action link to jump to Matrix
    fireEvent.click(screen.getByRole('button', { name: /Conflict Diagnostics/i }));
    const conflictActionBtn = screen.getAllByTitle('Jump to source action in binding table')[0];
    fireEvent.click(conflictActionBtn);
    expect(screen.getByText('Keybinding Matrix & Rebind Engine')).toBeDefined();

    // 2. Device Inspector -> click bound button (Button 4 -> v_boost) -> jump to Matrix
    fireEvent.click(screen.getByRole('button', { name: /Device Inspector & Live HUD/i }));
    fireEvent.click(screen.getByTitle('Physical Button 4 (XML: js1_button4)'));
    fireEvent.click(screen.getAllByTitle('Jump to action in keybinding matrix')[0]);
    expect(screen.getByText('Keybinding Matrix & Rebind Engine')).toBeDefined();
  });

  it('opens Visual Binding Map from Device Rack, launches inline Binding Editor, and saves edits', () => {
    render(<App />);

    fireEvent.click(screen.getByTestId('open-visual-map-js1'));
    const visualModal = screen.getByTestId('joystick-visual-map-modal');
    expect(visualModal).toBeDefined();

    // Click an action entry inside the visual map to open BindingEditorModal on top
    const triggerCallout = screen.getByTestId('visual-callout-main_trigger');
    const actionBtn = triggerCallout.querySelector('button[title*="Edit"]') || triggerCallout.querySelector('button');
    if (actionBtn) {
      fireEvent.click(actionBtn);
      expect(screen.getByRole('button', { name: /Save Changes/i })).toBeDefined();
      fireEvent.click(screen.getByRole('button', { name: /Save Changes/i }));
    }

    fireEvent.click(screen.getByRole('button', { name: /Close Chart/i }));
    expect(screen.queryByTestId('joystick-visual-map-modal')).toBeNull();
  });

  it('runs multiple WebMCP diagnostic tools from Contributor Tools modal and handles manual gamepad pairing', async () => {
    const mockGamepad: any = {
      index: 0,
      id: 'VKBsim Gladiator EVO (Vendor: 231d Product: 0200)',
      connected: true,
      buttons: Array.from({ length: 16 }, () => ({ pressed: false, value: 0 })),
      axes: [0, 0, 0, 0]
    };
    const originalGetGamepads = navigator.getGamepads;
    Object.defineProperty(navigator, 'getGamepads', {
      configurable: true,
      value: () => [mockGamepad]
    });

    try {
      render(<App />);
      // Dispatch gamepadconnected so useBrowserGamepads picks up the mock controller immediately
      fireEvent(window, new Event('gamepadconnected'));

      await waitFor(() => {
        expect(screen.getByLabelText('Pair browser gamepad to XML js1')).toBeDefined();
      });

      // Manually pair browser slot 0 to js1, then clear pairing
      const pairSelect = screen.getByLabelText('Pair browser gamepad to XML js1');
      fireEvent.change(pairSelect, { target: { value: '0' } });
      await waitFor(() => {
        expect(screen.getByText(/Browser Slot #0 \(Verified\)/i)).toBeDefined();
      });
      fireEvent.click(screen.getByRole('button', { name: 'Reset' }));

      // Open Contributor Tools via WebMCP badge and execute diagnostic tools
      fireEvent.click(screen.getByTestId('webmcp-header-badge'));
      const toolSelect = screen.getByLabelText('Select WebMCP tool to test');
      fireEvent.change(toolSelect, { target: { value: 'audit_conflicts' } });
      fireEvent.click(screen.getByRole('button', { name: /Run Tool/i }));

      await waitFor(() => {
        expect(screen.getByTestId('webmcp-test-output').textContent).toContain('hasFatalConflicts');
      });

      // Also test closing Contributor Tools via X icon
      const closeIcons = screen.getAllByRole('button').filter(b => b.querySelector('.lucide-x'));
      if (closeIcons.length > 0) {
        fireEvent.click(closeIcons[closeIcons.length - 1]);
      }
    } finally {
      Object.defineProperty(navigator, 'getGamepads', {
        configurable: true,
        value: originalGetGamepads
      });
    }
  });
});
