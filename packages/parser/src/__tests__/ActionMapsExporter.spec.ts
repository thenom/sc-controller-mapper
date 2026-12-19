import { describe, it, expect } from 'vitest';
import { ActionMapsParser } from '../ActionMapsParser';
import { ActionMapsExporter } from '../ActionMapsExporter';
import type { JoystickDeviceOption } from '@sc-mapping/shared-types';

describe('ActionMapsExporter', () => {
  const baseXml = `<?xml version="1.0" encoding="utf-8"?>
<ActionMaps version="1" optionsVersion="2" rebindVersion="2" profileName="dual_vkb_swap_test">
  <options type="joystick" instance="1" Product="VKBsim Gladiator EVO R">
    <invert axis="pitch" val="1"/>
  </options>
  <options type="joystick" instance="2" Product="VKBsim Gladiator EVO L">
  </options>
  <actionmap name="spaceship_movement">
    <action name="v_pitch">
      <rebind input="js1_pitch"/>
      <addbind input="js2_button1" activationMode="press"/>
    </action>
    <action name="v_yaw">
      <rebind input="lalt+js1_yaw"/>
    </action>
  </actionmap>
</ActionMaps>`;

  it('should round-trip XML without data loss when no re-indexing is applied', () => {
    const parsed = ActionMapsParser.parseXML(baseXml);
    const exported = ActionMapsExporter.exportToXML(parsed);

    const reParsed = ActionMapsParser.parseXML(exported);
    expect(reParsed.profileName).toBe('dual_vkb_swap_test');
    expect(reParsed.devices).toHaveLength(2);
    const dev0 = reParsed.devices[0] as JoystickDeviceOption;
    expect(dev0.productName).toBe('VKBsim Gladiator EVO R');
    expect(dev0.inversions?.['pitch']).toBe(true);

    const pitchAction = reParsed.actionMaps['spaceship_movement'].actions['v_pitch'];
    expect(pitchAction.inputs).toHaveLength(2);
    expect(pitchAction.inputs[0].input).toBe('js1_pitch');
    expect(pitchAction.inputs[1].input).toBe('js2_button1');
  });

  it('should cleanly rewrite jsX_ hardware prefixes and swap device options when re-indexing', () => {
    const parsed = ActionMapsParser.parseXML(baseXml);

    // Swap Joystick 1 and Joystick 2
    const swapMapping = new Map<number, number>([
      [1, 2],
      [2, 1]
    ]);

    const exported = ActionMapsExporter.exportToXML(parsed, swapMapping);
    const reParsed = ActionMapsParser.parseXML(exported);

    // Verify devices were swapped in instance numbers
    const newDev2 = reParsed.devices.find((d): d is JoystickDeviceOption => d.type === 'joystick' && d.productName === 'VKBsim Gladiator EVO R');
    expect(newDev2?.instance).toBe(2);

    const newDev1 = reParsed.devices.find((d): d is JoystickDeviceOption => d.type === 'joystick' && d.productName === 'VKBsim Gladiator EVO L');
    expect(newDev1?.instance).toBe(1);

    // Verify input prefixes were rewritten
    const pitchAction = reParsed.actionMaps['spaceship_movement'].actions['v_pitch'];
    expect(pitchAction.inputs[0].input).toBe('js2_pitch'); // was js1_pitch
    expect(pitchAction.inputs[1].input).toBe('js1_button1'); // was js2_button1

    // Verify chorded modifier was rewritten
    const yawAction = reParsed.actionMaps['spaceship_movement'].actions['v_yaw'];
    expect(yawAction.inputs[0].input).toBe('lalt+js2_yaw'); // was lalt+js1_yaw
  });

  it('should preserve and round-trip CustomisationUIHeader and native Star Citizen axis inversions across multiple joysticks', () => {
    const scProfileXml = `<?xml version="1.0" encoding="utf-8"?>
<ActionMaps version="1" optionsVersion="2" rebindVersion="2" profileName="TheNomV1">
  <CustomisationUIHeader label="TheNomV1" description="Test profile" image="">
    <devices>
      <keyboard instance="1"/>
      <mouse instance="1"/>
      <joystick instance="1"/>
      <joystick instance="2"/>
      <joystick instance="3"/>
    </devices>
    <categories>
      <category label="@ui_CCSeatGeneral"/>
      <category label="@ui_CCSpaceFlight"/>
    </categories>
  </CustomisationUIHeader>
  <options type="joystick" instance="1" Product="VKB Stick R">
    <flight_move_yaw invert="1"/>
    <flight_strafe_longitudinal invert="1"/>
  </options>
  <options type="joystick" instance="2" Product="VKB Stick L">
    <flight_move_pitch invert="0"/>
  </options>
  <options type="joystick" instance="3" Product="MFG Crosswind Pedals">
  </options>
  <modifiers />
  <actionmap name="spaceship_movement">
    <action name="v_yaw">
      <rebind input="js1_yaw"/>
    </action>
    <action name="v_strafe_vertical">
      <rebind input="js3_z"/>
    </action>
  </actionmap>
</ActionMaps>`;

    const parsed = ActionMapsParser.parseXML(scProfileXml);
    expect(parsed.customisationUIHeader).toBeDefined();
    expect(parsed.customisationUIHeader?.label).toBe('TheNomV1');
    expect(parsed.customisationUIHeader?.devices).toHaveLength(5);
    expect(parsed.modifiers).toBe(true);

    const dev1 = parsed.devices.find((d): d is JoystickDeviceOption => d.type === 'joystick' && d.instance === 1);
    expect(dev1?.inversions['flight_move_yaw']).toBe(true);
    expect(dev1?.inversions['flight_strafe_longitudinal']).toBe(true);

    // Export with swap between js1 and js2
    const swapMapping = new Map<number, number>([[1, 2], [2, 1]]);
    const exported = ActionMapsExporter.exportToXML(parsed, swapMapping);

    expect(exported).toContain('<CustomisationUIHeader label="TheNomV1"');
    expect(exported).toContain('<flight_move_yaw invert="1"/>');
    expect(exported).toContain('<modifiers />');
    expect(exported).toContain('input="js2_yaw"');
    expect(exported).toContain('input="js3_z"'); // js3 remains untouched

    const reParsed = ActionMapsParser.parseXML(exported);
    expect(reParsed.customisationUIHeader?.label).toBe('TheNomV1');
    expect(reParsed.customisationUIHeader?.devices.find(d => d.type === 'joystick' && d.instance === 2)).toBeDefined();
  });

  it('serializes CustomisationUIDs, keyboard options, and mouse options', () => {
    const docWithUIDsAndPeripherals = {
      profileName: 'peripherals_test',
      customisationUIDs: {
        optionUIDs: ['opt_1', 'opt_2'],
        listUIDs: ['list_1']
      },
      devices: [
        { type: 'keyboard' as const, instance: 1 },
        { type: 'mouse' as const, instance: 1 },
        {
          type: 'joystick' as const,
          instance: 1,
          productName: 'Flight Stick',
          inversions: {}
        }
      ],
      actionMaps: {
        general: {
          name: 'general',
          actions: {}
        }
      }
    };

    const exported = ActionMapsExporter.exportToXML(docWithUIDsAndPeripherals);
    expect(exported).toContain('<CustomisationUIDs>');
    expect(exported).toContain('<OptionUID text="opt_1"/>');
    expect(exported).toContain('<ListUID text="list_1"/>');
    expect(exported).toContain('<options type="keyboard" instance="1"/>');
    expect(exported).toContain('<options type="mouse" instance="1"/>');
  });

  it('serializes deadzone and sensitivity attributes on joystick options axes', () => {
    const doc = {
      profileName: 'options_tuning_test',
      devices: [
        {
          type: 'joystick' as const,
          instance: 1,
          productName: 'Tuned Stick',
          inversions: { flight_move_pitch: true },
          deadzones: { flight_move_pitch: 0.05, flight_move_yaw: 0.1 },
          sensitivities: { flight_move_pitch: 1.5 }
        }
      ],
      actionMaps: {
        spaceship_movement: {
          name: 'spaceship_movement',
          actions: {}
        }
      }
    };

    const exported = ActionMapsExporter.exportToXML(doc);
    expect(exported).toContain('<flight_move_pitch invert="1" deadzone="0.05" sensitivity="1.5"/>');
    expect(exported).toContain('<flight_move_yaw deadzone="0.1"/>');
  });

  it('serializes <rebind input=""/> for actions with no inputs to prevent default fallback', () => {
    const doc = {
      profileName: 'cleared_binding_test',
      devices: [],
      actionMaps: {
        spaceship_movement: {
          name: 'spaceship_movement',
          actions: {
            v_pitch: {
              name: 'v_pitch',
              inputs: []
            }
          }
        }
      }
    };

    const exported = ActionMapsExporter.exportToXML(doc);
    expect(exported).toContain('<action name="v_pitch">');
    expect(exported).toContain('<rebind input=""/>');
  });

  it('serializes multiTap > 1, ProductGUID, XML-escaped attributes, and multi-modifier chord rewrites', () => {
    const doc = {
      version: 1,
      profileName: 'Pilot & Co "Alpha" <Test>',
      devices: [
        {
          type: 'joystick' as const,
          instance: 1,
          productName: 'Stick & Throttle <1>',
          productGuid: '{GUID-1234-ABCD}',
          inversions: { pitch: false }
        }
      ],
      actionMaps: {
        spaceship_movement: {
          name: 'spaceship_movement',
          actions: {
            v_atc_request: {
              name: 'v_atc_request',
              inputs: [
                {
                  input: 'lctrl+lalt+js1_button7',
                  devicePrefix: 'js1' as const,
                  hardwareKey: 'button7',
                  modifiers: ['lctrl', 'lalt'],
                  bindType: 'rebind' as const,
                  multiTap: 2
                },
                {
                  input: 'kb1_f3',
                  devicePrefix: 'kb1' as const,
                  hardwareKey: 'f3',
                  bindType: 'addbind' as const,
                  multiTap: 1
                }
              ]
            }
          }
        }
      }
    };

    const swapMap = new Map<number, number>([[1, 3]]);
    const exported = ActionMapsExporter.exportToXML(doc, swapMap);

    expect(exported).toContain('profileName="Pilot &amp; Co &quot;Alpha&quot; &lt;Test&gt;"');
    expect(exported).toContain('Product="Stick &amp; Throttle &lt;1&gt;" ProductGUID="{GUID-1234-ABCD}"');
    expect(exported).toContain('<pitch invert="0"/>');
    expect(exported).toContain('<rebind input="lctrl+lalt+js3_button7" multiTap="2"/>');
    expect(exported).toContain('<addbind input="kb1_f3"/>');
  });
});
