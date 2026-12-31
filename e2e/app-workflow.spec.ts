import { test, expect } from '@playwright/test';
import * as fs from 'node:fs';

test.describe('Star Citizen Keybinding Architect E2E UX Suite', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    // Ensure Cockpit HUD header is loaded
    await expect(page.getByRole('heading', { name: /STAR CITIZEN KEYBINDING ARCHITECT/i })).toBeVisible();
  });

  test('loads Cockpit HUD header and default telemetry correctly', async ({ page }) => {
    // Check Game Build and automatic Site Updated dates in header banner
    await expect(page.getByRole('banner').getByText(/Game Build:/i)).toBeVisible();
    await expect(page.getByTestId('site-updated-badge')).toContainText(/Site Updated:/i);

    // Check default active profile badge
    await expect(page.getByText('Dual VKB EVO Sample')).toBeVisible();

    // Check action maps count telemetry
    await expect(page.getByText(/Action Maps:/i)).toBeVisible();

    // Check Device Rack renders default VKB joysticks
    await expect(page.locator('[draggable="true"]').filter({ hasText: /VKBsim Gladiator EVO R/i })).toBeVisible();
    await expect(page.locator('[draggable="true"]').filter({ hasText: /VKBsim Gladiator EVO L/i })).toBeVisible();
  });

  test('manages Active Workspace: renames, persists across reload, clears, and loads demo', async ({ page }) => {
    const workspaceBar = page.getByTestId('workspace-bar');
    await expect(workspaceBar).toBeVisible();

    // 1. Validate strict filename blocking on blank / invalid characters, then set valid name
    const nameInput = page.getByTestId('workspace-name-input');
    const exportBtn = page.getByRole('button', { name: /Export XML/i });
    await nameInput.fill('');
    await expect(page.getByTestId('workspace-name-error')).toBeVisible();
    await expect(exportBtn).toBeDisabled();

    await nameInput.fill('Invalid Name / Test');
    await expect(page.getByTestId('workspace-name-error')).toBeVisible();
    await expect(exportBtn).toBeDisabled();

    await nameInput.fill('Pilot_Squadron_Profile');
    await expect(nameInput).toHaveValue('Pilot_Squadron_Profile');
    await expect(page.getByTestId('workspace-name-error')).not.toBeVisible();
    await expect(exportBtn).toBeEnabled();

    // 2. Reload page and verify workspace persisted in localStorage
    await page.reload();
    await expect(page.getByTestId('workspace-name-input')).toHaveValue('Pilot_Squadron_Profile');

    // 3. Clear workspace (2-step confirmation)
    await page.getByTestId('clear-workspace-btn').click();
    await page.getByTestId('confirm-clear-workspace-btn').click();
    await expect(page.getByTestId('workspace-source-badge')).toHaveText('Blank Workspace');

    // 4. Restore demo sample
    await page.getByTestId('reset-sample-workspace-btn').click();
    await expect(page.getByTestId('workspace-source-badge')).toHaveText('Dual VKB EVO Sample');
  });

  test('navigates between Keybinding Matrix, Device Inspector, and Conflict Diagnostics tabs', async ({ page }) => {
    // 1. Initially on Keybinding Matrix tab with search input visible
    await expect(page.getByPlaceholder(/Search actions, labels, or inputs/i)).toBeVisible();

    // 2. Switch to Device Inspector & Live HUD tab
    const inspectorTab = page.getByRole('button', { name: /Device Inspector & Live HUD/i });
    await inspectorTab.click();
    await expect(page.getByRole('heading', { name: /Hardware Device Inspector & Live Controller HUD/i })).toBeVisible();
    await expect(page.getByText('XML Target: js1')).toBeVisible();

    // 3. Switch to Conflict Diagnostics tab
    const conflictTab = page.getByRole('button', { name: /Conflict Diagnostics/i });
    await conflictTab.click();
    await expect(page.getByRole('heading', { name: /Conflict Diagnostics Engine/i })).toBeVisible();
    // Verify XML device product name context is shown alongside conflict inputs
    await expect(page.getByTestId('conflict-device-name-0')).toContainText('VKBsim Gladiator EVO R');

    // 4. Return to Keybinding Matrix tab
    const matrixTab = page.getByRole('button', { name: /Keybinding Matrix/i });
    await matrixTab.click();
    await expect(page.getByPlaceholder(/Search actions, labels, or inputs/i)).toBeVisible();
  });

  test('filters bindings via search input in Keybinding Matrix', async ({ page }) => {
    const searchInput = page.getByPlaceholder(/Search actions, labels, or inputs/i);
    await searchInput.fill('eject');

    // Only matching actions should be visible in the table
    await expect(page.getByText('Emergency Ejection', { exact: true })).toBeVisible();
  });

  test('opens Binding Editor modal and can close it', async ({ page }) => {
    // Click the Edit button on the first bound action
    const editButton = page.getByRole('button', { name: 'Edit', exact: true }).first();
    await expect(editButton).toBeVisible();
    await editButton.click();

    // Verify modal elements are visible
    await expect(page.getByRole('button', { name: /Save Changes/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /Add Input Binding/i })).toBeVisible();

    // Close modal via Cancel button
    const cancelButton = page.getByRole('button', { name: 'Cancel', exact: true });
    await cancelButton.click();
    await expect(page.getByRole('button', { name: /Save Changes/i })).not.toBeVisible();
  });

  test('edits a keybinding, adds an additional concurrent input, and saves changes', async ({ page }) => {
    // 1. Search for a specific action to isolate it in the matrix
    const searchInput = page.getByPlaceholder(/Search actions, labels, or inputs/i);
    await searchInput.fill('Emergency Ejection');
    await expect(page.getByText('Emergency Ejection', { exact: true })).toBeVisible();

    // 2. Open Binding Editor modal
    const editButton = page.getByRole('button', { name: 'Edit', exact: true }).first();
    await editButton.click();
    await expect(page.getByRole('button', { name: /Save Changes/i })).toBeVisible();

    // 3. Add an additive input binding
    const addBindingButton = page.getByRole('button', { name: /Add Input Binding/i });
    await addBindingButton.click();

    // 4. Update the newly added binding input text code
    const inputFields = page.locator('input[placeholder*="e.g. js1_button1"]');
    await expect(inputFields).toHaveCount(2);
    await inputFields.nth(1).fill('js2_button9');

    // 5. Save changes
    const saveButton = page.getByRole('button', { name: /Save Changes/i });
    await saveButton.click();
    await expect(page.getByRole('button', { name: /Save Changes/i })).not.toBeVisible();

    // 6. Verify the new binding appears in the Keybinding Matrix table
    await expect(page.getByText('js2_button9')).toBeVisible();
  });

  test('re-indexes hardware devices via drag-and-drop and resets mapping', async ({ page }) => {
    // 1. Locate the draggable device cards in the Device Rack
    const cardJs1 = page.locator('[draggable="true"]').filter({ hasText: 'XML ID: js1' });
    const cardJs2 = page.locator('[draggable="true"]').filter({ hasText: 'XML ID: js2' });
    await expect(cardJs1).toBeVisible();
    await expect(cardJs2).toBeVisible();
    await expect(page.getByText('→ Export: js2')).not.toBeVisible();

    // 2. Drag js1 card and drop it onto js2 card
    await cardJs1.dragTo(cardJs2);
    // If native dragTo didn't trigger dataTransfer in headless mode, fall back to dispatchEvent
    if (await page.getByText('→ Export: js2').isHidden()) {
      await cardJs1.dispatchEvent('dragstart');
      await cardJs2.dispatchEvent('dragover');
      await cardJs2.dispatchEvent('drop');
    }

    // 3. Verify swapped export IDs and Swap Preview Banner are displayed
    await expect(page.getByText('→ Export: js2')).toBeVisible();
    await expect(page.getByText('→ Export: js1')).toBeVisible();
    const swapBanner = page.getByTestId('swap-preview-banner');
    await expect(swapBanner).toBeVisible();
    await expect(swapBanner).toContainText('Viewing: Original XML IDs');

    // Toggle Export ID Preview ON and verify Matrix previews remapped IDs
    const togglePreviewBtn = page.getByTestId('toggle-swap-preview');
    await togglePreviewBtn.click();
    await expect(swapBanner).toContainText('Viewing: Export Target IDs');
    await expect(page.getByText('js2_pitch')).toBeVisible();

    // 4. Reset device mapping
    const resetButton = page.getByRole('button', { name: /Reset Mapping/i });
    await resetButton.click();

    // 5. Verify swapped export badges and banner are cleared
    await expect(page.getByText('→ Export: js2')).not.toBeVisible();
    await expect(page.getByText('→ Export: js1')).not.toBeVisible();
    await expect(swapBanner).not.toBeVisible();
  });

  test('imports custom Star Citizen actionmaps XML file', async ({ page }) => {
    // Locate the hidden file input
    const fileInput = page.locator('input[type="file"]');

    // Upload sample HOTAS profile
    await fileInput.setInputFiles('sample-data/hotas_t16000m.xml');

    // Verify active profile badge updates to file name
    await expect(page.getByText('hotas_t16000m.xml')).toBeVisible();

    // Verify imported devices are loaded into Device Rack
    await expect(page.locator('[draggable="true"]').filter({ hasText: /T\.16000M/i })).toBeVisible();
    await expect(page.locator('[draggable="true"]').filter({ hasText: /TWCS Throttle/i })).toBeVisible();
  });

  test('detects orphan jsX_ bindings lacking <options> blocks and displays warning in Device Rack', async ({ page }) => {
    const orphanXml = `<?xml version="1.0" encoding="utf-8"?>
<ActionMaps version="1" optionsVersion="2" rebindVersion="2" profileName="orphan_pedals">
  <CustomisationUIHeader label="OrphanPedals" description="" image="">
    <devices>
      <keyboard instance="1"/>
      <mouse instance="1"/>
      <joystick instance="1"/>
    </devices>
  </CustomisationUIHeader>
  <options type="joystick" instance="1" Product="VKBsim Gladiator EVO R"/>
  <actionmap name="spaceship_movement">
    <action name="v_pitch"><rebind input="js1_pitch"/></action>
    <action name="v_roll"><rebind input="js3_rotx"/></action>
  </actionmap>
</ActionMaps>`;

    const fileInput = page.locator('input[type="file"]');
    await fileInput.setInputFiles({
      name: 'orphan_pedals.xml',
      mimeType: 'text/xml',
      buffer: Buffer.from(orphanXml, 'utf-8')
    });

    await expect(page.getByText('orphan_pedals.xml')).toBeVisible();
    await expect(page.getByText('Load Screen Row 1 (JoyStick) → XML js1')).toBeVisible();
    await expect(page.getByTestId('orphan-badge-js3')).toBeVisible();
    await expect(page.getByText(/1 Unregistered Device/i)).toBeVisible();
  });

  test('evaluates Conflict Diagnostics filters and executes obsolete action quick-fix', async ({ page }) => {
    // 1. Navigate to Conflict Diagnostics tab
    const conflictTab = page.getByRole('button', { name: /Conflict Diagnostics/i });
    await conflictTab.click();
    await expect(page.getByRole('heading', { name: /Conflict Diagnostics Engine/i })).toBeVisible();

    // 2. Filter by Fatal conflicts
    const fatalFilter = page.getByRole('button', { name: /Fatal \(/i });
    await fatalFilter.click();

    // 3. Filter by Warnings
    const warningFilter = page.getByRole('button', { name: /Warnings \(/i });
    await warningFilter.click();

    // 4. Return to All conflicts
    const allFilter = page.getByRole('button', { name: /^All \(/i });
    await allFilter.click();

    // 5. Test obsolete action auto-fix if present on any conflict card
    const autoFixButton = page.getByRole('button', { name: /Remove Obsolete Action/i }).first();
    if (await autoFixButton.isVisible()) {
      await autoFixButton.click();
      // Auto-fix should remove the obsolete binding from document
    }

    // 6. Test What's this? Help Modal for Conflict Diagnostics
    const helpButton = page.getByRole('button', { name: "What's this?" }).first();
    await helpButton.click();
    const conflictHeading = page.getByRole('heading', { name: /Conflict Diagnostics • Architecture Guide/i });
    await expect(conflictHeading).toBeVisible();

    // Close modal using its Close button inside the modal dialog
    const modalContainer = conflictHeading.locator('xpath=ancestor::div[contains(@class, "fixed")]');
    await modalContainer.getByRole('button', { name: 'Close', exact: true }).click();
    await expect(conflictHeading).not.toBeVisible();
  });

  test('interacts with Star Citizen Recruit Referral Code card', async ({ page }) => {
    // 1. Locate Referral Code card
    const referralCard = page.locator('[data-testid="referral-code-card"]');
    await expect(referralCard).toBeVisible();

    // 2. Verify Enlist button with RSI link is present
    const enlistLink = referralCard.getByRole('link', { name: /ENLIST WITH CODE/i });
    await expect(enlistLink).toBeVisible();
    await expect(enlistLink).toHaveAttribute('href', /robertsspaceindustries\.com\/enlist/);

    // 3. Test Copy Referral Code button
    const copyButton = referralCard.getByRole('button', { name: /Copy Code/i });
    await copyButton.click();
    await expect(referralCard.getByText(/COPIED!/i)).toBeVisible();

    // 4. Test Reroll / Shuffle code button
    const rerollButton = referralCard.getByRole('button', { name: /Reroll/i });
    await rerollButton.click();

    // 5. Test Referral Help modal
    const referralHelp = referralCard.getByRole('button', { name: "What's this?" });
    await referralHelp.click();
    const referralModal = page.locator('[data-testid="referral-help-modal"]');
    await expect(referralModal).toBeVisible();
    const closeReferralModal = referralModal.getByRole('button', { name: 'Close', exact: true });
    await closeReferralModal.click();
    await expect(referralModal).not.toBeVisible();

    // 6. Verify site remains ad-free (no AdSense or hardware affiliate containers)
    await expect(page.getByTestId('monetization-slot-container')).toHaveCount(0);
    await expect(page.getByText('RECOMMENDED HARDWARE TELEMETRY')).toHaveCount(0);
  });

  test('opens and dismisses Hardware Studio modal', async ({ page }) => {
    const studioButton = page.getByRole('button', { name: 'Hardware Studio', exact: true });
    await studioButton.click();

    // Check that Hardware Definition Studio modal is visible
    await expect(page.getByText(/HARDWARE STUDIO • DEVICE CONFIGURATION GENERATOR/i)).toBeVisible();

    // Dismiss using Close button in the modal footer
    const closeButton = page.getByRole('button', { name: 'Close', exact: true });
    await closeButton.click();
    await expect(page.getByText(/HARDWARE STUDIO • DEVICE CONFIGURATION GENERATOR/i)).not.toBeVisible();
  });

  test('opens Guides & FAQ overlay with visual Domain Architecture Diagram and serves standalone /guides.html', async ({ page }) => {
    // 1. Open Guides & FAQ overlay from top toolbar
    const guidesBtn = page.getByTestId('header-guides-button');
    await expect(guidesBtn).toBeVisible();
    await guidesBtn.click();

    const overlay = page.getByTestId('guide-overlay-modal');
    await expect(overlay).toBeVisible();
    await expect(overlay.getByTestId('domain-architecture-diagram')).toBeVisible();
    await expect(overlay.getByText(/Layer 1 • Physical Desk Hardware/i)).toBeVisible();

    // 2. Switch to pp_resortdevices tab
    await overlay.getByTestId('guide-tab-swapped-sticks').click();
    await expect(overlay.getByText(/pp_resortdevices joystick 1 2/i).first()).toBeVisible();

    // 3. Close overlay
    await overlay.getByRole('button', { name: 'Close', exact: true }).click();
    await expect(overlay).not.toBeVisible();

    // 4. Verify standalone /guides.html page loads cleanly
    await page.goto('/guides.html');
    await expect(page.getByRole('heading', { name: /Star Citizen Controller Setup Guides/i })).toBeVisible();
    await expect(page.getByText(/Layer 2 • Enumeration Layer/i)).toBeVisible();
  });

  test('triggers lossless XML export download', async ({ page }) => {
    const downloadPromise = page.waitForEvent('download');
    const exportButton = page.getByRole('button', { name: /Export XML/i });
    await exportButton.click();

    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/layout_.*exported\.xml/);
  });

  test('executes unified round-trip: import XML, edit binding, export, and verify XML contents', async ({ page }) => {
    // 1. Import sample HOTAS profile
    const fileInput = page.locator('input[type="file"]');
    await fileInput.setInputFiles('sample-data/hotas_t16000m.xml');
    await expect(page.getByText('hotas_t16000m.xml')).toBeVisible();

    // 2. Search for the action to edit
    const searchInput = page.getByPlaceholder(/Search actions, labels, or inputs/i);
    await searchInput.fill('v_boost');
    await expect(page.getByText('v_boost').first()).toBeVisible();

    // 3. Open Binding Editor modal
    const editButton = page.getByRole('button', { name: 'Edit', exact: true }).first();
    await editButton.click();
    await expect(page.getByRole('button', { name: /Save Changes/i })).toBeVisible();

    // 4. Add an additive concurrent input binding
    const addBindingButton = page.getByRole('button', { name: /Add Input Binding/i });
    await addBindingButton.click();

    // 5. Update input code and set activation mode to 'hold'
    const inputFields = page.locator('input[placeholder*="e.g. js1_button1"]');
    await expect(inputFields).toHaveCount(2);
    await inputFields.nth(1).fill('js1_button11');

    const modeSelects = page.locator('select').filter({ has: page.locator('option[value="hold"]') });
    await modeSelects.nth(1).selectOption('hold');

    // 6. Save changes and confirm in table
    const saveButton = page.getByRole('button', { name: /Save Changes/i });
    await saveButton.click();
    await expect(saveButton).not.toBeVisible();
    await expect(page.getByText('js1_button11')).toBeVisible();

    // 7. Trigger XML Export Download
    const downloadPromise = page.waitForEvent('download');
    const exportButton = page.getByRole('button', { name: /Export XML/i });
    await exportButton.click();

    const download = await downloadPromise;
    expect(download.suggestedFilename()).toBe('layout_t16000m_hotas_standard_exported.xml');

    // 8. Read the downloaded file content from disk
    const downloadPath = await download.path();
    expect(downloadPath).toBeTruthy();
    const xmlContent = fs.readFileSync(downloadPath!, 'utf-8');

    // 9. Verify exact XML contents & lossless round-tripping
    expect(xmlContent).toContain('profileName="t16000m_hotas_standard"');
    expect(xmlContent).toContain('<options type="joystick" instance="1" Product="T.16000M');
    expect(xmlContent).toContain('<options type="joystick" instance="2" Product="TWCS Throttle');
    expect(xmlContent).toContain('<pitch invert="1"/>');
    expect(xmlContent).toContain('<action name="v_pitch">');
    expect(xmlContent).toContain('<rebind input="js1_pitch"/>');
    expect(xmlContent).toContain('<action name="v_boost">');
    expect(xmlContent).toContain('<rebind input="js2_button1"');
    expect(xmlContent).toContain('<addbind input="js1_button11" activationMode="hold"/>');
  });

  test('exposes WebMCP tools on document.modelContext and executes agent workflows end-to-end', async ({ page }) => {
    // 1. Verify WebMCP tools are registered on document.modelContext
    const toolNames = await page.evaluate(() => {
      return (document.modelContext as any)?.getTools().map((t: any) => t.name) ?? [];
    });
    expect(toolNames).toContain('get_profile_summary');
    expect(toolNames).toContain('audit_conflicts');
    expect(toolNames).toContain('search_bindings_and_catalog');
    expect(toolNames).toContain('set_action_binding');
    expect(toolNames).toContain('remap_joystick_instances');

    // 2. Invoke parallel set_action_binding calls via document.modelContext like an embedded browser AI agent
    const bindResults: any[] = await page.evaluate(async () => {
      return await Promise.all([
        (document.modelContext as any)?.executeTool('set_action_binding', {
          mapName: 'spaceship_movement',
          actionName: 'v_eject',
          inputs: [{ input: 'js2_button12', activationMode: 'hold' }]
        }),
        (document.modelContext as any)?.executeTool('set_action_binding', {
          mapName: 'spaceship_movement',
          actionName: 'v_boost',
          inputs: [{ input: 'js2_button13', activationMode: 'press' }]
        })
      ]);
    });
    expect(bindResults[0].status).toBe('updated');
    expect(bindResults[1].status).toBe('updated');
    await expect(page.getByText('js2_button12')).toBeVisible();
    await expect(page.getByText('js2_button13')).toBeVisible();

    // 3. Trigger XML download via workspace_control({ downloadXml: true })
    const downloadPromise = page.waitForEvent('download');
    const dlResult: any = await page.evaluate(async () => {
      return await (document.modelContext as any)?.executeTool('workspace_control', {
        downloadXml: true
      });
    });
    const download = await downloadPromise;
    expect(dlResult.downloadedXmlFile).toMatch(/layout_.*exported\.xml/);
    expect(download.suggestedFilename()).toBe(dlResult.downloadedXmlFile);

    // 4. Click the WebMCP header badge to open the WebMCP diagnostic panel
    const headerBadge = page.getByTestId('webmcp-header-badge');
    await expect(headerBadge).toBeVisible();
    await expect(headerBadge).toContainText('WebMCP: 9 AI Tools');
    await headerBadge.click();
    const bridgePanel = page.getByTestId('webmcp-bridge-panel');
    await expect(bridgePanel).toBeVisible();
    await expect(bridgePanel).toContainText('9 Tools Ready');
    await expect(page.getByTestId('webmcp-polyfill-notice')).toBeVisible();

    await bridgePanel.getByRole('button', { name: /Run Tool/i }).click();
    await expect(page.getByTestId('webmcp-test-output')).toContainText('dual_vkb_evo_scm');
  });

  test('opens interactive Visual Binding Map from Device Rack for VKB EVO, Warthog HOTAS, and Saitek Pedals', async ({ page }) => {
    // 1. Open Visual Binding Map for default js1 (VKBsim Gladiator EVO R)
    const openVkbBtn = page.getByTestId('open-visual-map-js1');
    await expect(openVkbBtn).toBeVisible();
    await expect(openVkbBtn).toContainText('VKB EVO Right');
    await openVkbBtn.click();

    const modal = page.getByTestId('joystick-visual-map-modal');
    await expect(modal).toBeVisible();
    await expect(modal).toContainText('VKBsim Gladiator EVO R — Visual Binding Chart');
    await expect(modal.getByTestId('visual-callout-main_trigger')).toContainText('Primary Weapon Group 1');

    // Toggle Mapped Only / All Controls
    await modal.getByTestId('visual-map-toggle-unbound').click();
    await expect(modal.getByTestId('visual-callout-base_buttons')).not.toBeVisible();
    await modal.getByTestId('visual-map-toggle-unbound').click();
    await expect(modal.getByTestId('visual-callout-base_buttons')).toBeVisible();

    // Close modal
    await modal.getByRole('button', { name: /Close Chart/i }).click();
    await expect(modal).not.toBeVisible();

    // 2. Load Warthog HOTAS + Saitek Pedals via Rig Combiner into Active Workspace and verify all 3 visual maps
    await page.getByTestId('tab-rig-combiner').click();
    await page.getByTestId('recipe-recipe-warthog-full-hotas').click();
    await page.getByTestId('load-combined-rig-btn').click();
    await expect(page.getByTestId('workspace-source-badge')).toContainText(/Warthog_HOTAS/i);

    await expect(page.getByTestId('open-visual-map-js1')).toContainText('Warthog Stick');
    await expect(page.getByTestId('open-visual-map-js2')).toContainText('Warthog Throttle');
    await expect(page.getByTestId('open-visual-map-js3')).toContainText('Saitek Rudder Pedals');

    // Open Saitek Rudder Pedals visual chart and verify axes
    await page.getByTestId('open-visual-map-js3').click();
    await expect(modal).toBeVisible();
    await expect(modal).toContainText('Saitek Pro Flight Rudder Pedals — Visual Binding Chart');
    await expect(modal.getByTestId('visual-callout-left_toe_brake')).toContainText(/Spacebrake|Space Brake/i);
    await expect(modal.getByTestId('visual-callout-right_toe_brake')).toContainText(/Boost/i);
    await expect(modal.getByTestId('visual-callout-rudder_axis')).toContainText(/Yaw/i);

    // Switch layout manually inside modal to Warthog Throttle
    await modal.getByTestId('visual-map-template-select').selectOption('warthog-throttle');
    await expect(modal.locator('img[src="/images/hardware/warthog-throttle.png"]')).toBeVisible();

    await modal.getByRole('button', { name: /Close Chart/i }).click();
    await expect(modal).not.toBeVisible();
  });
});
