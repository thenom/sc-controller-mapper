import { describe, it, expect } from 'vitest';
import { ActionMapsParser } from '@sc-mapping/parser';
import {
  formatDeviceDisplayName,
  extractVidPidFromGuid,
  extractVidPidFromBrowserId,
  extractJsInstanceFromInput,
  resolveDocumentJoysticks,
  getDeviceContextForInput,
  autoPairBrowserGamepads,
  hasActiveHardwareSwaps,
  getSwapSummaryPairs,
  type BrowserGamepadInfo
} from '../devicePairing';

describe('devicePairing utilities', () => {
  describe('formatDeviceDisplayName & VID/PID extraction', () => {
    it('strips DirectInput GUIDs, Chromium vendor suffixes, and Firefox prefixes', () => {
      expect(
        formatDeviceDisplayName('VKBsim Gladiator EVO R {0200231D-0000-0000-0000-504944564944}')
      ).toBe('VKBsim Gladiator EVO R');
      expect(
        formatDeviceDisplayName('T.16000M (Vendor: 044f Product: b10a)')
      ).toBe('T.16000M');
      expect(
        formatDeviceDisplayName('231d-0200-VKBsim Gladiator EVO R')
      ).toBe('VKBsim Gladiator EVO R');
    });

    it('extracts VID and PID from DirectInput ProductGUIDs (PID first, VID second)', () => {
      expect(
        extractVidPidFromGuid('{0200231D-0000-0000-0000-504944564944}')
      ).toEqual({ vid: '231d', pid: '0200' });

      expect(
        extractVidPidFromGuid('T.16000M {B10A044F-0000-0000-0000-504944564944}')
      ).toEqual({ vid: '044f', pid: 'b10a' });
    });

    it('extracts VID and PID across Chromium, Firefox, and Windows HID browser gamepad IDs', () => {
      expect(
        extractVidPidFromBrowserId('VKBsim Gladiator EVO R (Vendor: 231d Product: 0200)')
      ).toEqual({ vid: '231d', pid: '0200' });

      expect(
        extractVidPidFromBrowserId('044f-b687-TWCS Throttle')
      ).toEqual({ vid: '044f', pid: 'b687' });

      expect(
        extractVidPidFromBrowserId('Joystick HID VID_044F&PID_0402')
      ).toEqual({ vid: '044f', pid: '0402' });
    });
  });

  describe('extractJsInstanceFromInput', () => {
    it('extracts 1-based joystick instance from direct and chorded inputs', () => {
      expect(extractJsInstanceFromInput('js1_button1')).toBe(1);
      expect(extractJsInstanceFromInput('js3_hat1_up')).toBe(3);
      expect(extractJsInstanceFromInput('lalt+js2_button4')).toBe(2);
      expect(extractJsInstanceFromInput('lctrl+lalt+js5_rotx')).toBe(5);
      expect(extractJsInstanceFromInput('kb1_space')).toBeNull();
      expect(extractJsInstanceFromInput('mo1_mouse1')).toBeNull();
      expect(extractJsInstanceFromInput('')).toBeNull();
    });
  });

  describe('resolveDocumentJoysticks (orphan jsX_ discovery & Load Screen Row mapping)', () => {
    it('detects orphan js3_ and js4_ bindings lacking <options type="joystick"> blocks', () => {
      const xml = `<?xml version="1.0" encoding="utf-8"?>
<ActionMaps version="1" optionsVersion="2" rebindVersion="2" profileName="orphan_test">
  <CustomisationUIHeader label="OrphanTest" description="" image="">
    <devices>
      <keyboard instance="1"/>
      <mouse instance="1"/>
      <joystick instance="1"/>
      <joystick instance="2"/>
    </devices>
  </CustomisationUIHeader>
  <options type="joystick" instance="1" Product="VKBsim Gladiator EVO R {0200231D-0000-0000-0000-504944564944}"/>
  <options type="joystick" instance="2" Product="VKBsim Gladiator EVO L {0201231D-0000-0000-0000-504944564944}"/>
  <actionmap name="spaceship_movement">
    <action name="v_pitch"><rebind input="js1_pitch"/></action>
    <action name="v_roll"><rebind input="js3_rotx"/></action>
    <action name="v_boost"><rebind input="lalt+js3_button5"/></action>
    <action name="v_brake"><rebind input="js4_button1"/></action>
    <action name="v_unbound_placeholder"><rebind input="js5_"/></action>
    <action name="v_cleared"><rebind input=""/></action>
  </actionmap>
</ActionMaps>`;

      const doc = ActionMapsParser.parseXML(xml);
      const devices = resolveDocumentJoysticks(doc);

      expect(devices.map(d => d.instance)).toEqual([1, 2, 3, 4]);

      // Explicit js1 & js2
      expect(devices[0].isOrphan).toBe(false);
      expect(devices[0].displayName).toBe('VKBsim Gladiator EVO R');
      expect(devices[0].bindingCount).toBe(1);
      expect(devices[0].loadScreenRow).toBe(1);
      expect(devices[0].loadScreenSource).toBe('header');
      expect(devices[0].vidPid).toEqual({ vid: '231d', pid: '0200' });

      expect(devices[1].isOrphan).toBe(false);
      expect(devices[1].loadScreenRow).toBe(2);
      expect(devices[1].loadScreenSource).toBe('header');

      // Synthesized orphan js3 & js4 (not in <options> or <CustomisationUIHeader>)
      expect(devices[2].isOrphan).toBe(true);
      expect(devices[2].bindingCount).toBe(2);
      expect(devices[2].loadScreenRow).toBeUndefined();
      expect(devices[2].loadScreenSource).toBe('missing');

      expect(devices[3].isOrphan).toBe(true);
      expect(devices[3].bindingCount).toBe(1);
      expect(devices[3].loadScreenSource).toBe('missing');

      // Device context lookup works for both explicit and orphan inputs
      expect(getDeviceContextForInput('js1_pitch', devices)?.displayName).toBe('VKBsim Gladiator EVO R');
      expect(getDeviceContextForInput('lalt+js3_button5', devices)?.isOrphan).toBe(true);
    });

    it('infers Load Screen Row order when <CustomisationUIHeader> is omitted', () => {
      const xml = `<?xml version="1.0" encoding="utf-8"?>
<ActionMaps version="1" profileName="no_header">
  <options type="joystick" instance="1" Product="Stick A"/>
  <options type="joystick" instance="2" Product="Throttle B"/>
  <actionmap name="spaceship_movement">
    <action name="v_pitch"><rebind input="js1_y"/></action>
  </actionmap>
</ActionMaps>`;

      const doc = ActionMapsParser.parseXML(xml);
      const devices = resolveDocumentJoysticks(doc);

      expect(devices[0].loadScreenRow).toBe(1);
      expect(devices[0].loadScreenSource).toBe('inferred');
      expect(devices[1].loadScreenRow).toBe(2);
      expect(devices[1].loadScreenSource).toBe('inferred');
    });
  });

  describe('autoPairBrowserGamepads', () => {
    const distinctXml = ActionMapsParser.parseXML(`<?xml version="1.0"?>
<ActionMaps version="1" profileName="distinct">
  <options type="joystick" instance="1" Product="T.16000M {B10A044F-0000-0000-0000-504944564944}"/>
  <options type="joystick" instance="2" Product="TWCS Throttle {B687044F-0000-0000-0000-504944564944}"/>
  <options type="joystick" instance="3" Product="Saitek Pro Flight Rudder Pedals {076306A3-0000-0000-0000-504944564944}"/>
</ActionMaps>`);
    const distinctDevices = resolveDocumentJoysticks(distinctXml);

    it('auto-matches distinct peripherals by VID+PID even when browser slot order is scrambled', () => {
      const browserPads: BrowserGamepadInfo[] = [
        {
          index: 0,
          id: 'Saitek Pro Flight Rudder Pedals (Vendor: 06a3 Product: 0763)',
          displayName: 'Saitek Pro Flight Rudder Pedals',
          buttons: 0,
          axes: 3,
          vidPid: { vid: '06a3', pid: '0763' }
        },
        {
          index: 1,
          id: 'TWCS Throttle (Vendor: 044f Product: b687)',
          displayName: 'TWCS Throttle',
          buttons: 14,
          axes: 8,
          vidPid: { vid: '044f', pid: 'b687' }
        },
        {
          index: 2,
          id: 'T.16000M (Vendor: 044f Product: b10a)',
          displayName: 'T.16000M',
          buttons: 16,
          axes: 4,
          vidPid: { vid: '044f', pid: 'b10a' }
        }
      ];

      const summary = autoPairBrowserGamepads(browserPads, distinctDevices);

      expect(summary.browserToXml.get(0)).toBe(3); // Pedals -> js3
      expect(summary.browserToXml.get(1)).toBe(2); // Throttle -> js2
      expect(summary.browserToXml.get(2)).toBe(1); // Stick -> js1
      expect(summary.xmlToBrowser.get(1)?.origin).toBe('auto-vidpid');
      expect(summary.ambiguousBrowserIndices.size).toBe(0);
    });

    it('auto-matches distinct peripherals by normalized name when GUIDs are missing', () => {
      const xmlNoGuid = ActionMapsParser.parseXML(`<?xml version="1.0"?>
<ActionMaps version="1" profileName="no_guid">
  <options type="joystick" instance="1" Product="VKBsim Gladiator EVO R"/>
  <options type="joystick" instance="2" Product="VKBsim Gladiator EVO L"/>
</ActionMaps>`);
      const devs = resolveDocumentJoysticks(xmlNoGuid);

      const browserPads: BrowserGamepadInfo[] = [
        {
          index: 0,
          id: 'VKBsim Gladiator EVO L (Vendor: 231d Product: 0201)',
          displayName: 'VKBsim Gladiator EVO L',
          buttons: 32,
          axes: 6,
          vidPid: { vid: '231d', pid: '0201' }
        },
        {
          index: 1,
          id: 'VKBsim Gladiator EVO R (Vendor: 231d Product: 0200)',
          displayName: 'VKBsim Gladiator EVO R',
          buttons: 32,
          axes: 6,
          vidPid: { vid: '231d', pid: '0200' }
        }
      ];

      const summary = autoPairBrowserGamepads(browserPads, devs);
      expect(summary.browserToXml.get(0)).toBe(2);
      expect(summary.browserToXml.get(1)).toBe(1);
      expect(summary.xmlToBrowser.get(1)?.origin).toBe('auto-name');
    });

    it('flags identical dual sticks as ambiguous until user manually identifies one, then resolves the remaining stick', () => {
      const dualIdenticalXml = ActionMapsParser.parseXML(`<?xml version="1.0"?>
<ActionMaps version="1" profileName="dual_t16k">
  <options type="joystick" instance="1" Product="T.16000M {B10A044F-0000-0000-0000-504944564944}"/>
  <options type="joystick" instance="2" Product="T.16000M {B10A044F-0000-0000-0000-504944564944}"/>
</ActionMaps>`);
      const devs = resolveDocumentJoysticks(dualIdenticalXml);

      const browserPads: BrowserGamepadInfo[] = [
        {
          index: 0,
          id: 'T.16000M (Vendor: 044f Product: b10a)',
          displayName: 'T.16000M',
          buttons: 16,
          axes: 4,
          vidPid: { vid: '044f', pid: 'b10a' }
        },
        {
          index: 1,
          id: 'T.16000M (Vendor: 044f Product: b10a)',
          displayName: 'T.16000M',
          buttons: 16,
          axes: 4,
          vidPid: { vid: '044f', pid: 'b10a' }
        }
      ];

      // Initially ambiguous — neither is guessed
      const initial = autoPairBrowserGamepads(browserPads, devs);
      expect(initial.browserToXml.size).toBe(0);
      expect(initial.ambiguousBrowserIndices.has(0)).toBe(true);
      expect(initial.ambiguousBrowserIndices.has(1)).toBe(true);

      // User presses trigger on browser slot 1 to identify XML js1
      const manual = new Map<number, number>([[1, 1]]);
      const afterManual = autoPairBrowserGamepads(browserPads, devs, manual);
      expect(afterManual.browserToXml.get(1)).toBe(1);
      expect(afterManual.xmlToBrowser.get(1)?.origin).toBe('manual');
      // Remaining single slot 0 now unambiguously matches remaining js2
      expect(afterManual.browserToXml.get(0)).toBe(2);
      expect(afterManual.xmlToBrowser.get(2)?.origin).toBe('auto-vidpid');
      expect(afterManual.ambiguousBrowserIndices.size).toBe(0);
    });
  });

  describe('swap helpers', () => {
    it('detects active hardware swaps and returns sorted pairs', () => {
      expect(hasActiveHardwareSwaps(new Map([[1, 1], [2, 2]]))).toBe(false);
      const swapped = new Map([[2, 1], [1, 2], [3, 3]]);
      expect(hasActiveHardwareSwaps(swapped)).toBe(true);
      expect(getSwapSummaryPairs(swapped)).toEqual([
        { from: 1, to: 2 },
        { from: 2, to: 1 }
      ]);
    });
  });
});
