import { test, expect } from '@playwright/test';
import * as fs from 'node:fs';

test.describe('Star Citizen Keybinding Architect — Advanced E2E Workflows', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { name: /STAR CITIZEN KEYBINDING ARCHITECT/i })).toBeVisible();
  });

  test('explicitly unbinds an action and exports <rebind input=""/> to prevent engine default fallback', async ({ page }) => {
    // 1. Isolate Space Brake in Keybinding Matrix
    const searchInput = page.getByPlaceholder(/Search actions, labels, or inputs/i);
    await searchInput.fill('v_space_brake');
    await expect(page.getByText('v_space_brake', { exact: true })).toBeVisible();

    // 2. Open Binding Editor and delete its sole binding
    await page.getByRole('button', { name: 'Edit', exact: true }).first().click();
    await expect(page.getByRole('button', { name: /Save Changes/i })).toBeVisible();

    await page.getByTitle('Delete this binding').click();
    await expect(page.getByText(/No hardware inputs currently bound to this action/i)).toBeVisible();

    // 3. Save changes
    await page.getByRole('button', { name: /Save Changes/i }).click();
    await expect(page.getByRole('button', { name: /Save Changes/i })).not.toBeVisible();

    // 4. In Bound filter, v_space_brake is no longer listed as bound
    await expect(page.getByText(/No actions found matching/i)).toBeVisible();

    // 5. Export XML and verify explicit <rebind input=""/> is emitted
    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: /Export XML/i }).click();
    const download = await downloadPromise;
    const downloadPath = await download.path();
    const xmlContent = fs.readFileSync(downloadPath!, 'utf-8');

    expect(xmlContent).toMatch(/<action name="v_space_brake">\s*<rebind input=""\/>\s*<\/action>/);
  });

  test('edits chorded modifier and multiTap="2" bindings and preserves them in exported XML', async ({ page }) => {
    const searchInput = page.getByPlaceholder(/Search actions, labels, or inputs/i);
    await searchInput.fill('v_boost');
    await expect(page.getByText('v_boost').first()).toBeVisible();

    await page.getByRole('button', { name: 'Edit', exact: true }).first().click();
    const inputField = page.locator('input[placeholder*="e.g. js1_button1"]').first();
    await inputField.fill('lctrl+lalt+js2_button7');

    // Select multiTap="2"
    const multiTapSelect = page.locator('select').filter({ has: page.locator('option[value="2"]') }).first();
    await multiTapSelect.selectOption('2');

    await page.getByRole('button', { name: /Save Changes/i }).click();

    // Verify matrix renders the chord and 2x badge
    await expect(page.getByText('lctrl+lalt+js2_button7')).toBeVisible();
    await expect(page.getByText('2x', { exact: true })).toBeVisible();

    // Export XML and verify lossless chord & multiTap serialization
    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: /Export XML/i }).click();
    const download = await downloadPromise;
    const xmlContent = fs.readFileSync((await download.path())!, 'utf-8');

    expect(xmlContent).toContain('input="lctrl+lalt+js2_button7"');
    expect(xmlContent).toContain('multiTap="2"');
  });

  test('rewrites jsX_ prefixes and <options> instances in exported XML when devices are swapped', async ({ page }) => {
    const cardJs1 = page.locator('[draggable="true"]').filter({ hasText: 'XML ID: js1' });
    const cardJs2 = page.locator('[draggable="true"]').filter({ hasText: 'XML ID: js2' });

    await cardJs1.dragTo(cardJs2);
    if (await page.getByText('→ Export: js2').isHidden()) {
      await cardJs1.dispatchEvent('dragstart');
      await cardJs2.dispatchEvent('dragover');
      await cardJs2.dispatchEvent('drop');
    }
    await expect(page.getByTestId('swap-preview-banner')).toBeVisible();

    // Export XML while swap is staged
    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: /Export XML/i }).click();
    const download = await downloadPromise;
    const xmlContent = fs.readFileSync((await download.path())!, 'utf-8');

    // js1 (EVO R) must now be instance="2" and js2 (EVO L) must be instance="1"
    expect(xmlContent).toContain('<options type="joystick" instance="2" Product="VKBsim Gladiator EVO R">');
    expect(xmlContent).toContain('<options type="joystick" instance="1" Product="VKBsim Gladiator EVO L">');
    // Bindings must have their js1_/js2_ prefixes swapped
    expect(xmlContent).toContain('<rebind input="js2_pitch"/>');
    expect(xmlContent).toContain('<addbind input="js1_rotx" activationMode="press"/>');
  });

  test('configures a device in Hardware Studio, downloads artifact, and applies <options> to active profile', async ({ page }) => {
    await page.getByRole('button', { name: 'Hardware Studio', exact: true }).click();
    await expect(page.getByText(/HARDWARE STUDIO • DEVICE CONFIGURATION GENERATOR/i)).toBeVisible();

    // Select Rudder Pedals template (js3)
    const templateSelect = page.locator('select').filter({ has: page.locator('option', { hasText: 'Thrustmaster TPR / TFRP Rudder Pedals' }) });
    await templateSelect.selectOption('Thrustmaster TPR / TFRP Rudder Pedals');

    // Switch through all 4 artifact tabs and verify generated code
    await page.getByRole('button', { name: 'Hardware JSON' }).click();
    await expect(page.locator('pre').filter({ hasText: '"manufacturer": "Thrustmaster"' })).toBeVisible();

    // Download JSON artifact and verify contents
    const jsonDownloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: /Download File/i }).click();
    const jsonDownload = await jsonDownloadPromise;
    expect(jsonDownload.suggestedFilename()).toMatch(/\.json$/);
    const jsonRaw = fs.readFileSync((await jsonDownload.path())!, 'utf-8');
    const parsedJson = JSON.parse(jsonRaw);
    expect(parsedJson.manufacturer).toBe('Thrustmaster');
    expect(parsedJson.role).toBe('pedals');

    await page.getByRole('button', { name: 'Starter Profile XML' }).click();
    await expect(page.locator('pre').filter({ hasText: 'js3_pitch' })).toBeVisible();

    await page.getByRole('button', { name: 'Community PR Template' }).click();
    await expect(page.locator('pre').filter({ hasText: 'Hardware Device Definition Contribution' })).toBeVisible();

    // Apply <options> block to active profile
    await page.getByRole('button', { name: /Apply <options> to Active Profile/i }).click();
    await expect(page.getByText(/HARDWARE STUDIO • DEVICE CONFIGURATION GENERATOR/i)).not.toBeVisible();

    // Verify js3 card now appears in Device Rack and persists into exported XML
    await expect(page.locator('[draggable="true"]').filter({ hasText: 'XML ID: js3' })).toBeVisible();
    await expect(page.locator('[draggable="true"]').filter({ hasText: /T-Rudder \/ TPR Pedals/i })).toBeVisible();

    const xmlDownloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: /Export XML/i }).click();
    const xmlDownload = await xmlDownloadPromise;
    const xmlContent = fs.readFileSync((await xmlDownload.path())!, 'utf-8');
    expect(xmlContent).toContain('<options type="joystick" instance="3" Product="T-Rudder / TPR Pedals"');
  });

  test('paginates Unbound catalog, binds a catalog action, and creates a Custom Action end-to-end', async ({ page }) => {
    // 1. Switch Matrix filter to Unbound and verify pagination across pages
    await page.getByRole('button', { name: /^Unbound/i }).click();
    await expect(page.getByText(/Page 1 of /i)).toBeVisible();

    // Click next page then previous page
    const pageIndicator = page.getByText(/^\d+ \/ \d+$/);
    const paginationBar = pageIndicator.locator('xpath=..');
    await expect(page.getByText(/^1 \/ \d+$/)).toBeVisible();
    await paginationBar.locator('button').nth(1).click();
    await expect(page.getByText(/^2 \/ \d+$/)).toBeVisible();
    await paginationBar.locator('button').nth(0).click();
    await expect(page.getByText(/^1 \/ \d+$/)).toBeVisible();

    // 2. Bind an unbound catalog action
    await page.getByRole('button', { name: /\+ Bind/i }).first().click();
    await page.getByRole('button', { name: /Add Input Binding/i }).click();
    await page.locator('input[placeholder*="e.g. js1_button1"]').first().fill('js2_button14');
    await page.getByRole('button', { name: /Save Changes/i }).click();

    // 3. Switch back to Bound and verify newly bound action appears
    await page.getByRole('button', { name: /^Bound/i }).click();
    await expect(page.getByText('js2_button14')).toBeVisible();

    // 4. Create a brand-new Custom Action via "+ Custom Action"
    await page.getByRole('button', { name: /\+ Custom Action/i }).click();
    await page.getByPlaceholder(/e\.g\. v_master_mode_switch/i).fill('v_custom_e2e_macro');
    await page.getByRole('button', { name: /ADD & BIND INPUT/i }).click();

    // Binding Editor opens automatically for the new custom action
    await page.getByRole('button', { name: /Add Input Binding/i }).click();
    await page.locator('input[placeholder*="e.g. js1_button1"]').first().fill('js2_button15');
    await page.getByRole('button', { name: /Save Changes/i }).click();

    // Verify custom action appears in Matrix and exports cleanly in XML
    await expect(page.getByText('v_custom_e2e_macro').first()).toBeVisible();
    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: /Export XML/i }).click();
    const xmlContent = fs.readFileSync((await (await downloadPromise).path())!, 'utf-8');
    expect(xmlContent).toContain('<action name="v_custom_e2e_macro">');
    expect(xmlContent).toContain('<rebind input="js2_button15"/>');
  });

  test('filters Keybinding Matrix by ActionMap, Device button, and clears search query', async ({ page }) => {
    // 1. Filter by ActionMap dropdown
    const mapSelect = page.locator('select').filter({ has: page.locator('option[value="spaceship_weapons"]') }).first();
    await mapSelect.selectOption('spaceship_weapons');
    await expect(page.getByText('Primary Weapon Group 1')).toBeVisible();
    await expect(page.getByText('Pitch (Elevator)')).not.toBeVisible();

    // Reset ActionMap to all
    await mapSelect.selectOption('all');
    await expect(page.getByText('Pitch (Elevator)')).toBeVisible();

    // 2. Filter by Device button (JS2 -> only v_pitch has js2_rotx in default profile)
    await page.getByRole('button', { name: 'JS2', exact: true }).click();
    await expect(page.getByText('Pitch (Elevator)')).toBeVisible();
    await expect(page.getByText('Primary Weapon Group 1')).not.toBeVisible();
    await page.getByRole('button', { name: 'ALL', exact: true }).click();
    await expect(page.getByText('Primary Weapon Group 1')).toBeVisible();

    // 3. Fill search and clear via ✕ button
    const searchInput = page.getByPlaceholder(/Search actions, labels, or inputs/i);
    await searchInput.fill('eject');
    await expect(page.getByText('Pitch (Elevator)')).not.toBeVisible();
    await page.getByRole('button', { name: '✕', exact: true }).click();
    await expect(searchInput).toHaveValue('');
    await expect(page.getByText('Pitch (Elevator)')).toBeVisible();
  });

  test('deterministically fixes an obsolete action collision, switches Conflict device scope, and jumps to Matrix', async ({ page }) => {
    const conflictXml = `<?xml version="1.0" encoding="utf-8"?>
<ActionMaps version="1" optionsVersion="2" rebindVersion="2" profileName="conflict_e2e_test">
  <options type="joystick" instance="1" Product="VKBsim Gladiator EVO R"/>
  <actionmap name="spaceship_movement">
    <action name="v_ifcs_toggle_cruise_control"><rebind input="js1_button2" activationMode="press"/></action>
    <action name="v_boost"><rebind input="js1_button2" activationMode="press"/></action>
    <action name="v_space_brake"><rebind input="kb1_x" activationMode="press"/></action>
    <action name="v_toggle_headlights"><rebind input="kb1_x" activationMode="press"/></action>
  </actionmap>
</ActionMaps>`;

    await page.locator('input[type="file"]').setInputFiles({
      name: 'conflict_e2e_test.xml',
      mimeType: 'text/xml',
      buffer: Buffer.from(conflictXml, 'utf-8')
    });
    await expect(page.getByText('conflict_e2e_test.xml')).toBeVisible();

    // Open Conflict Diagnostics tab
    await page.getByRole('button', { name: /Conflict Diagnostics/i }).click();

    // Verify deterministic Remove Obsolete Action quick-fix button appears and clears the conflict
    const removeObsoleteBtn = page.getByRole('button', { name: /Remove Obsolete Action \(v_ifcs_toggle_cruise_control\)/i });
    await expect(removeObsoleteBtn).toBeVisible();
    await removeObsoleteBtn.click();
    await expect(removeObsoleteBtn).not.toBeVisible();

    // Switch Device Scope to Keyboard and verify kb1_x collision appears
    await page.getByRole('button', { name: 'Keyboard', exact: true }).click();
    await expect(page.getByText('kb1_x')).toBeVisible();

    // Click source action link to jump straight into Keybinding Matrix filtered to that action
    await page.getByTitle('Jump to source action in binding table').first().click();
    await expect(page.getByPlaceholder(/Search actions, labels, or inputs/i)).toHaveValue('v_space_brake');
  });

  test('pairs ambiguous identical dual sticks via HTML5 Gamepad API mock and inspects live presses in Device Inspector', async ({ page }) => {
    // Inject deterministic dual identical VKB sticks before page load
    await page.addInitScript(() => {
      const makePad = (index: number) => ({
        index,
        id: 'VKBsim Gladiator EVO (Vendor: 231d Product: 0200)',
        connected: true,
        mapping: '',
        timestamp: Date.now(),
        buttons: Array.from({ length: 16 }, () => ({ pressed: false, touched: false, value: 0 })),
        axes: [0, 0, 0, 0, 0, 0]
      });
      const pads = [makePad(0), makePad(1)];
      (window as any).__mockPads = pads;
      (window as any).__pressMockButton = (slotIdx: number, btnIdx: number, pressed: boolean) => {
        pads[slotIdx].buttons[btnIdx] = { pressed, touched: pressed, value: pressed ? 1 : 0 };
        pads[slotIdx].timestamp = Date.now();
      };
      navigator.getGamepads = () => pads as any;
    });

    await page.goto('/');
    await expect(page.getByTestId('gamepad-ambiguity-banner')).toBeVisible();
    await expect(page.getByText('2 Live Browser Gamepads')).toBeVisible();

    // Click Identify / Press Button on XML js1 and press button 0 on Browser Slot #1
    await page.getByRole('button', { name: /Identify \/ Press Button/i }).first().click();
    await expect(page.getByText(/Press any button on this stick to pair/i)).toBeVisible();

    await page.evaluate(() => (window as any).__pressMockButton(1, 0, true));
    await expect(page.getByText(/Browser Slot #1 \(Verified\)/i)).toBeVisible();
    await page.evaluate(() => (window as any).__pressMockButton(1, 0, false));

    // Switch to Device Inspector & Live HUD and press button 4 (index 3 -> js1_button4 -> v_boost) on paired Slot #1
    await page.getByRole('button', { name: /Device Inspector & Live HUD/i }).click();
    await expect(page.getByText(/Browser Slot #1 \(Verified\)/i)).toBeVisible();

    await page.evaluate(() => (window as any).__pressMockButton(1, 3, true));
    await expect(page.getByText('js1_button4').first()).toBeVisible();
    await expect(page.getByText('v_boost').first()).toBeVisible();
    await page.evaluate(() => (window as any).__pressMockButton(1, 3, false));

    // Jump from Inspector directly back to Matrix filtered to v_boost
    await page.getByTitle('Jump to action in keybinding matrix').first().click();
    await expect(page.getByPlaceholder(/Search actions, labels, or inputs/i)).toHaveValue('v_boost');
  });

  test('computes SVG leader lines, supports inline editing & Escape close in Visual Binding Map, and auto-detects Omni Left OTA', async ({ page }) => {
    await page.getByTestId('open-visual-map-js1').click();
    const modal = page.getByTestId('joystick-visual-map-modal');
    await expect(modal).toBeVisible();

    // Verify SVG leader lines are computed and rendered
    const leaderPaths = modal.locator('svg path');
    await expect(leaderPaths.first()).toBeVisible();
    expect(await leaderPaths.count()).toBeGreaterThan(3);

    // Filter by category pill ("Combat") and return to All
    const combatPill = modal.getByRole('button', { name: /Combat/i }).first();
    await combatPill.click();
    await expect(modal.getByTestId('visual-callout-main_trigger')).toBeVisible();
    await modal.getByRole('button', { name: /^All/i }).first().click();

    // Click bound action inside Main Trigger callout to launch inline Binding Editor on top
    await modal.getByTestId('visual-callout-main_trigger').getByRole('button').first().click();
    await expect(page.getByRole('button', { name: /Save Changes/i })).toBeVisible();
    await page.getByRole('button', { name: /Add Input Binding/i }).click();
    await page.locator('input[placeholder*="e.g. js1_button1"]').nth(1).fill('js1_button19');
    await page.getByRole('button', { name: /Save Changes/i }).click();
    await expect(page.getByRole('button', { name: /Save Changes/i })).not.toBeVisible();

    // Close Visual Binding Map via Escape key
    await page.keyboard.press('Escape');
    await expect(modal).not.toBeVisible();

    // Load Dual VKB Omni recipe via Rig Combiner into Active Workspace and verify Omni Left OTA auto-detects on js2
    await page.getByTestId('tab-rig-combiner').click();
    await page.getByTestId('recipe-recipe-vkb-hosas-omni').click();
    await page.getByTestId('load-combined-rig-btn').click();
    await expect(page.getByTestId('open-visual-map-js2')).toContainText('VKB EVO Omni Left (OTA)');
    await page.getByTestId('open-visual-map-js2').click();
    await expect(modal.locator('img[src="/images/hardware/vkb-gladiator-evo-omni.png"]')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(modal).not.toBeVisible();
  });

  test('verifies Advisory dismissal, Version Compatibility modal, Privacy modal, Guides Hub cards, and /privacy.html', async ({ page }) => {
    // 1. Dismiss XML backup advisory banner
    await expect(page.getByText(/XML Profile Backup Notice:/i)).toBeVisible();
    await page.getByRole('button', { name: 'Dismiss advisory' }).click();
    await expect(page.getByText(/XML Profile Backup Notice:/i)).not.toBeVisible();

    // 2. Open and close Game Version Compatibility modal
    await page.getByTitle('Click to view Star Citizen Game Version Compatibility details').click();
    await expect(page.getByRole('heading', { name: /Game Version Compatibility & Architecture/i })).toBeVisible();
    await page.getByRole('button', { name: 'Close', exact: true }).click();
    await expect(page.getByRole('heading', { name: /Game Version Compatibility & Architecture/i })).not.toBeVisible();

    // 3. Open Guides Hub Strip card ("Conflicts & XML FAQ")
    await page.getByTestId('guides-hub-strip').getByRole('button', { name: /Conflicts & XML FAQ/i }).click();
    const guideOverlay = page.getByTestId('guide-overlay-modal');
    await expect(guideOverlay).toBeVisible();
    await guideOverlay.getByRole('button', { name: 'Close', exact: true }).click();
    await expect(guideOverlay).not.toBeVisible();

    // 4. Open and close Privacy & Terms modal via footer link
    await page.getByTestId('footer-privacy-link').click();
    const privacyModal = page.getByTestId('privacy-policy-modal');
    await expect(privacyModal).toBeVisible();
    await expect(privacyModal).toContainText('100% Client-Side XML & Gamepad Processing');
    await privacyModal.getByRole('button', { name: 'Close', exact: true }).click();
    await expect(privacyModal).not.toBeVisible();

    // 5. Verify standalone /privacy.html loads cleanly
    await page.goto('/privacy.html');
    await expect(page.getByRole('heading', { name: /Privacy Policy/i })).toBeVisible();
  });

  test('uploads a JSON game-data snapshot and gracefully handles malformed XML upload via alert dialog', async ({ page }) => {
    const fileInput = page.locator('input[type="file"]');

    // 1. Upload valid game-data JSON snapshot
    const snapshotJson = JSON.stringify({
      game_version: '5.1.0.99999',
      game_branch: 'sc-alpha-5.1.0',
      game_build_date: 'Fri Dec 18 2026',
      default_profile_xml: `<?xml version="1.0" encoding="utf-8"?>
<ActionMaps version="1" profileName="json_e2e_snapshot">
  <options type="joystick" instance="1" Product="Virpil Alpha Prime R"/>
  <actionmap name="spaceship_movement">
    <action name="v_pitch"><rebind input="js1_pitch"/></action>
  </actionmap>
</ActionMaps>`
    });

    await fileInput.setInputFiles({
      name: 'custom_snapshot.json',
      mimeType: 'application/json',
      buffer: Buffer.from(snapshotJson, 'utf-8')
    });

    await expect(page.getByText('custom_snapshot.json')).toBeVisible();
    await expect(page.locator('[draggable="true"]').filter({ hasText: /Virpil Alpha Prime R/i })).toBeVisible();
    await expect(page.getByRole('banner')).toContainText('5.1.0.99999');

    // 2. Upload malformed XML and verify alert dialog is raised cleanly without crashing the app
    const dialogMessagePromise = new Promise<string>((resolve) => {
      page.once('dialog', async (dialog) => {
        const msg = dialog.message();
        await dialog.accept();
        resolve(msg);
      });
    });

    await fileInput.setInputFiles({
      name: 'corrupted.xml',
      mimeType: 'text/xml',
      buffer: Buffer.from('<<<not valid xml', 'utf-8')
    });

    const alertMsg = await dialogMessagePromise;
    expect(alertMsg).toMatch(/Error parsing file/i);

    // App stays responsive and still displays previously loaded valid profile
    await expect(page.getByText('custom_snapshot.json')).toBeVisible();
  });

  test('combines cross-brand controller modules in Rig Combiner, flags <addbind> overlap warnings, loads into workspace, and exports combined XML', async ({ page }) => {
    // 1. Switch to the Rig Combiner tab
    await page.getByTestId('tab-rig-combiner').click();
    await expect(page.getByTestId('rig-combiner-panel')).toBeVisible();

    // 2. Default recipe is VKB EVO Right (Pedals-Paired) + Warthog Throttle + Saitek Pedals (Yaw)
    await expect(page.getByTestId('combiner-slot-js1')).toBeVisible();
    await expect(page.getByTestId('combiner-slot-js2')).toBeVisible();
    await expect(page.getByTestId('combiner-slot-js3')).toBeVisible();
    await expect(page.getByTestId('combiner-fatal-count')).toHaveText('0');
    await expect(page.getByTestId('combiner-readiness-score')).toHaveText('100%');

    // 3. Cross-module overlaps (Boost & Spacebrake across Warthog Throttle + Saitek Pedals) default to <addbind> + Warning
    await expect(page.getByTestId('combiner-overlaps-panel')).toBeVisible();
    await expect(page.getByTestId('overlap-row-v_space_brake')).toBeVisible();
    await expect(page.getByTestId('combiner-warning-count')).toHaveText('2');

    // 4. Customize profile name + switch Spacebrake overlap to Use js3 Only and confirm warning count drops from 2 -> 1
    await page.getByTestId('combiner-profile-name-input').fill('My_Custom_Hybrid_Rig');
    await page.getByTestId('overlap-select-v_space_brake').selectOption('slot:3');
    await expect(page.getByTestId('combiner-warning-count')).toHaveText('1');

    // 5. Export combined XML directly and verify 3 cross-brand controllers + rewritten jsX_ prefixes
    const downloadPromise = page.waitForEvent('download');
    await page.getByTestId('export-combined-xml-btn').click();
    const download = await downloadPromise;
    const xmlContent = fs.readFileSync((await download.path())!, 'utf-8');
    expect(xmlContent).toContain('VKBsim Gladiator EVO R');
    expect(xmlContent).toContain('Throttle - HOTAS Warthog');
    expect(xmlContent).toContain('Saitek Pro Flight Rudder Pedals');
    expect(xmlContent).toContain('input="js1_y"');
    expect(xmlContent).toContain('input="js2_z"');
    expect(xmlContent).toContain('input="js3_rotz"');

    // 6. Load combined rig into active Workspace and verify DeviceRack shows all 3 devices
    await page.getByTestId('load-combined-rig-btn').click();
    await expect(page.locator('[draggable="true"]').filter({ hasText: 'XML ID: js1' })).toBeVisible();
    await expect(page.locator('[draggable="true"]').filter({ hasText: 'XML ID: js2' })).toBeVisible();
    await expect(page.locator('[draggable="true"]').filter({ hasText: 'XML ID: js3' })).toBeVisible();

    // 6b. Switch back to Rig Combiner tab and confirm assigned rig, profile name, and overlap resolution were preserved
    await page.getByTestId('tab-rig-combiner').click();
    await expect(page.getByTestId('combiner-profile-name-input')).toHaveValue('My_Custom_Hybrid_Rig');
    await expect(page.getByTestId('overlap-select-v_space_brake')).toHaveValue('slot:3');
    await expect(page.getByTestId('combiner-warning-count')).toHaveText('1');
    await page.getByRole('button', { name: /Keybinding Matrix/i }).click();

    // 7. Extract js2 (Warthog Throttle, whose Spacebrake was moved to js3) -> Completeness Gate flags Local Draft Only!
    await page.getByTestId('extract-module-js2').click();
    await expect(page.getByTestId('extract-module-modal')).toBeVisible();
    await expect(page.getByTestId('extract-completeness-gate')).toContainText('Local Draft Only');
    await expect(page.getByTestId('extract-completeness-gate')).toContainText('Missing core role essentials: Spacebrake');
    await page.getByTestId('extract-module-name-input').fill('My Draft Warthog Throttle');
    await page.getByTestId('save-extracted-module-btn').click();
    await expect(page.getByTestId('extract-module-saved-notice')).toContainText('Local Draft');
    await page.getByRole('button', { name: 'Close', exact: true }).click();

    // 8. Extract js1 (VKB EVO Right, intact) as Pedals-Paired Flight Stick -> passes >=80% Completeness Gate!
    await page.getByTestId('extract-module-js1').click();
    await expect(page.getByTestId('extract-module-modal')).toBeVisible();
    await page.getByTestId('extract-module-role-select').selectOption('flight-primary-pedals');
    await expect(page.getByTestId('extract-completeness-gate')).toContainText('Passes — Complete Module');
    await page.getByTestId('extract-module-name-input').fill('My Extracted VKB EVO Right');
    await page.getByTestId('save-extracted-module-btn').click();
    await expect(page.getByTestId('extract-module-saved-notice')).toContainText('Complete Local Module');
    await page.getByRole('button', { name: 'Close', exact: true }).click();

    // 9. Test newly added cross-brand VKB EVO + T.16000M (6DOF HOSAS) recipe & T.16000M Visual Binding Map
    await page.getByTestId('tab-rig-combiner').click();
    await page.getByTestId('recipe-recipe-vkb-t16000m-hosas').click();
    await expect(page.getByTestId('combiner-fatal-count')).toHaveText('0');
    await expect(page.getByTestId('combiner-warning-count')).toHaveText('0');
    await expect(page.getByTestId('combiner-readiness-score')).toHaveText('100%');
    await page.getByTestId('load-combined-rig-btn').click();
    await expect(page.getByTestId('open-visual-map-js2')).toContainText('T.16000M FCS');
    await page.getByTestId('open-visual-map-js2').click();
    await expect(page.locator('img[src="/images/hardware/t16000m-fcs.png"]')).toBeVisible();
    await page.keyboard.press('Escape');

    // 10. Test Dual VIRPIL Constellation ALPHA HOSAS recipe & Right/Left Visual Binding Maps
    await page.getByTestId('tab-rig-combiner').click();
    await page.getByTestId('recipe-recipe-dual-virpil-alpha-hosas').click();
    await expect(page.getByTestId('combiner-fatal-count')).toHaveText('0');
    await expect(page.getByTestId('combiner-warning-count')).toHaveText('0');
    await expect(page.getByTestId('combiner-readiness-score')).toHaveText('100%');
    await page.getByTestId('load-combined-rig-btn').click();
    await expect(page.getByTestId('open-visual-map-js1')).toContainText('VIRPIL ALPHA Right');
    await expect(page.getByTestId('open-visual-map-js2')).toContainText('VIRPIL ALPHA Left');
    await page.getByTestId('open-visual-map-js1').click();
    await expect(page.locator('img[src="/images/hardware/virpil-alpha-right.png"]')).toBeVisible();
    await page.keyboard.press('Escape');
  });

  test('reflects an imported XML in Rig Combiner as Custom (Imported) slots, adds new hardware, and preserves KBM bindings on export', async ({ page }) => {
    const importedXml = `<?xml version="1.0" encoding="utf-8"?>
<ActionMaps version="1" optionsVersion="2" rebindVersion="2" profileName="Imported_Dual_VKB">
  <options type="joystick" instance="1" Product="VKBsim Gladiator EVO R   {0200231D-0000-0000-0000-504944564944}"/>
  <options type="joystick" instance="2" Product="VKBsim Gladiator EVO L   {0201231D-0000-0000-0000-504944564944}"/>
  <actionmap name="spaceship_movement">
    <action name="v_pitch"><rebind input="js1_y"/></action>
    <action name="v_yaw"><rebind input="js1_x"/></action>
    <action name="v_roll"><rebind input="js1_rotz"/></action>
    <action name="v_strafe_longitudinal"><rebind input="js2_y"/></action>
    <action name="v_afterburner"><rebind input="js2_button1"/></action>
    <action name="v_space_brake"><rebind input="js2_button2"/></action>
  </actionmap>
  <actionmap name="spaceship_weapons">
    <action name="v_attack_group1"><rebind input="js1_button1"/></action>
  </actionmap>
  <actionmap name="player">
    <action name="attack1"><rebind input="mo1_mouse1"/></action>
    <action name="jump"><rebind input="kb1_space"/></action>
  </actionmap>
</ActionMaps>`;

    // 1. Import XML into Workspace
    const fileInput = page.locator('input[type="file"]').first();
    await fileInput.setInputFiles({
      name: 'Imported_Dual_VKB.xml',
      mimeType: 'text/xml',
      buffer: Buffer.from(importedXml, 'utf-8')
    });

    // 2. Switch to Rig Combiner and verify imported sticks are automatically reflected as Custom (Imported)
    await page.getByTestId('tab-rig-combiner').click();
    await expect(page.getByTestId('combiner-profile-name-input')).toHaveValue('Imported_Dual_VKB');
    await expect(page.getByTestId('slot-workspace-badge-js1')).toBeVisible();
    await expect(page.getByTestId('slot-workspace-badge-js2')).toBeVisible();
    await expect(page.getByTestId('combiner-slot-js1')).toContainText('Custom (Imported)');
    await expect(page.getByTestId('preserved-kbm-notice')).toContainText('2');

    // 3. Add a newly acquired hardware piece (Saitek Pedals as js3)
    await page.getByTestId('add-combiner-slot-btn').click();
    await page.getByTestId('slot-module-select-js3').selectOption('starter-saitek-pedals-yaw');
    await expect(page.getByTestId('combiner-slot-js3')).toBeVisible();

    // 4. Export combined XML and verify original Product GUIDs, new js3 pedals, and preserved KBM binds
    const downloadPromise = page.waitForEvent('download');
    await page.getByTestId('export-combined-xml-btn').click();
    const download = await downloadPromise;
    const xmlContent = fs.readFileSync((await download.path())!, 'utf-8');
    expect(xmlContent).toContain('VKBsim Gladiator EVO R   {0200231D-0000-0000-0000-504944564944}');
    expect(xmlContent).toContain('VKBsim Gladiator EVO L   {0201231D-0000-0000-0000-504944564944}');
    expect(xmlContent).toContain('Saitek Pro Flight Rudder Pedals');
    expect(xmlContent).toContain('input="js3_rotz"');
    expect(xmlContent).toContain('input="mo1_mouse1"');
    expect(xmlContent).toContain('input="kb1_space"');
  });
});
