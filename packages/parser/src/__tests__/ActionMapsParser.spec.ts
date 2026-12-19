import { describe, it, expect } from 'vitest';
import { ActionMapsParser } from '../ActionMapsParser';
import type { JoystickDeviceOption } from '@sc-mapping/shared-types';

describe('ActionMapsParser', () => {
  const sampleXml = `<?xml version="1.0" encoding="utf-8"?>
<ActionMaps version="1" optionsVersion="2" rebindVersion="2" profileName="custom_vkb">
  <options type="joystick" instance="1" Product="VKBsim Gladiator EVO R">
    <invert axis="pitch" val="1"/>
    <invert axis="throttle" val="0"/>
  </options>
  <options type="joystick" instance="2" Product="VKBsim Gladiator EVO L">
  </options>
  <actionmap name="spaceship_movement">
    <action name="v_pitch">
      <rebind input="js1_pitch"/>
      <addbind input="js2_button1" activationMode="press"/>
    </action>
    <action name="v_boost">
      <rebind input="js1_button4" activationMode="press"/>
    </action>
    <action name="v_spacebreak">
      <rebind input="js1_button4" activationMode="double_tap"/>
    </action>
  </actionmap>
</ActionMaps>`;

  it('should parse root ActionMaps metadata correctly', () => {
    const doc = ActionMapsParser.parseXML(sampleXml);
    expect(doc.profileName).toBe('custom_vkb');
    expect(doc.version).toBe(1);
    expect(doc.optionsVersion).toBe(2);
    expect(doc.rebindVersion).toBe(2);
  });

  it('should parse device options and axis inversions accurately', () => {
    const doc = ActionMapsParser.parseXML(sampleXml);
    expect(doc.devices).toHaveLength(2);

    const dev1 = doc.devices.find((d): d is JoystickDeviceOption => d.instance === 1 && d.type === 'joystick');
    expect(dev1).toBeDefined();
    expect(dev1?.productName).toBe('VKBsim Gladiator EVO R');
    expect(dev1?.inversions?.['pitch']).toBe(true);
    expect(dev1?.inversions?.['throttle']).toBe(false);

    const dev2 = doc.devices.find((d): d is JoystickDeviceOption => d.instance === 2 && d.type === 'joystick');
    expect(dev2).toBeDefined();
    expect(dev2?.productName).toBe('VKBsim Gladiator EVO L');
  });

  it('should preserve rebind and addbind distinctly without collapsing inputs', () => {
    const doc = ActionMapsParser.parseXML(sampleXml);
    const pitchAction = doc.actionMaps['spaceship_movement'].actions['v_pitch'];

    expect(pitchAction).toBeDefined();
    expect(pitchAction.inputs).toHaveLength(2);
    expect(pitchAction.inputs[0].bindType).toBe('rebind');
    expect(pitchAction.inputs[0].input).toBe('js1_pitch');
    expect(pitchAction.inputs[1].bindType).toBe('addbind');
    expect(pitchAction.inputs[1].input).toBe('js2_button1');
    expect(pitchAction.inputs[1].activationMode).toBe('press');
  });

  it('should parse chorded modifiers and activation modes correctly', () => {
    const chordXml = `<ActionMaps version="1">
      <actionmap name="flight">
        <action name="boost">
          <rebind input="lalt+js1_button5" activationMode="hold" multiTap="1"/>
        </action>
      </actionmap>
    </ActionMaps>`;

    const doc = ActionMapsParser.parseXML(chordXml);
    const action = doc.actionMaps['flight'].actions['boost'];
    expect(action.inputs[0].input).toBe('lalt+js1_button5');
    expect(action.inputs[0].activationMode).toBe('hold');
    expect(action.inputs[0].multiTap).toBe(1);
  });

  it('should throw an informative error on malformed, empty, or wrong-root XML', () => {
    expect(() => ActionMapsParser.parseXML('')).toThrow();
    expect(() => ActionMapsParser.parseXML('<BrokenXml')).toThrow();
    expect(() => ActionMapsParser.parseXML('<InvalidRoot version="1"/>')).toThrow(
      /Root element must be <ActionMaps> or <profile>/
    );
  });

  it('should normalize legacy or mock aliases like v_quantum_travel to canonical v_toggle_qdrive_engagement', () => {
    const xml = `<ActionMaps version="1">
      <actionmap name="spaceship_quantum">
        <action name="v_quantum_travel">
          <rebind input="js2_button3"/>
        </action>
      </actionmap>
    </ActionMaps>`;

    const doc = ActionMapsParser.parseXML(xml);
    const action = doc.actionMaps['spaceship_quantum'].actions['v_toggle_qdrive_engagement'];
    expect(action).toBeDefined();
    expect(action.inputs).toHaveLength(1);
    expect(action.inputs[0].input).toBe('js2_button3');
    // Ensure the fake name is not present as a separate action
    expect(doc.actionMaps['spaceship_quantum'].actions['v_quantum_travel']).toBeUndefined();
  });

  it('should normalize legacy capacitor action map and action names to spaceship_power and engineering', () => {
    const xml = `<ActionMaps version="1">
      <actionmap name="vehicle_capacitor_assignment">
        <action name="v_capacitor_assignment_engine_increase">
          <rebind input="js1_hat1_up"/>
        </action>
      </actionmap>
    </ActionMaps>`;

    const doc = ActionMapsParser.parseXML(xml);
    expect(doc.actionMaps['vehicle_capacitor_assignment']).toBeUndefined();
    const powerMap = doc.actionMaps['spaceship_power'];
    expect(powerMap).toBeDefined();
    const engAction = powerMap.actions['v_engineering_assignment_engine_increase'];
    expect(engAction).toBeDefined();
    expect(engAction.inputs[0].input).toBe('js1_hat1_up');
  });

  it('should merge duplicate actions and alias occurrences without duplicate inputs', () => {
    const xml = `<ActionMaps version="1">
      <actionmap name="spaceship_quantum">
        <action name="v_toggle_qdrive_engagement">
          <rebind input="js1_button1"/>
        </action>
        <action name="v_quantum_travel">
          <rebind input="js1_button1"/>
          <addbind input="js2_button1"/>
        </action>
      </actionmap>
    </ActionMaps>`;

    const doc = ActionMapsParser.parseXML(xml);
    const qAction = doc.actionMaps['spaceship_quantum'].actions['v_toggle_qdrive_engagement'];
    expect(qAction).toBeDefined();
    // js1_button1 was in both, so it should only appear once; js2_button1 is added
    expect(qAction.inputs).toHaveLength(2);
    expect(qAction.inputs[0].input).toBe('js1_button1');
    expect(qAction.inputs[1].input).toBe('js2_button1');
  });

  it('should parse direct device attributes on action nodes', () => {
    const xml = `<ActionMaps version="1">
      <actionmap name="spaceship_movement">
        <action name="v_pitch" keyboard="w" mouse="btn1" gamepad="gp1_thumbr" joystick="pitch"/>
      </actionmap>
    </ActionMaps>`;

    const doc = ActionMapsParser.parseXML(xml);
    const action = doc.actionMaps['spaceship_movement'].actions['v_pitch'];
    expect(action).toBeDefined();
    expect(action.inputs).toHaveLength(4);
    expect(action.inputs[0].input).toBe('kb1_w');
    expect(action.inputs[1].input).toBe('mo1_btn1');
    expect(action.inputs[2].input).toBe('gp1_thumbr');
    expect(action.inputs[3].input).toBe('js1_pitch');
  });

  it('should parse child device elements like keyboard, mouse, gamepad, and joystick tags', () => {
    const xml = `<ActionMaps version="1">
      <actionmap name="spaceship_movement">
        <action name="v_roll">
          <keyboard input="a"/>
          <mouse input="mo1_maxis_x"/>
          <gamepad input="shoulderl"/>
          <joystick input="roll"/>
        </action>
      </actionmap>
    </ActionMaps>`;

    const doc = ActionMapsParser.parseXML(xml);
    const action = doc.actionMaps['spaceship_movement'].actions['v_roll'];
    expect(action).toBeDefined();
    expect(action.inputs).toHaveLength(4);
    expect(action.inputs[0].input).toBe('kb1_a');
    expect(action.inputs[1].input).toBe('mo1_maxis_x');
    expect(action.inputs[2].input).toBe('gp1_shoulderl');
    expect(action.inputs[3].input).toBe('js1_roll');
  });

  it('should parse CustomisationUIDs and keyboard/mouse options tags', () => {
    const xml = `<ActionMaps version="1">
      <CustomisationUIDs>
        <OptionUID text="sc_opt_1"/>
        <OptionUID text="sc_opt_2"/>
        <ListUID text="sc_list_1"/>
      </CustomisationUIDs>
      <options type="keyboard" instance="1"/>
      <options type="mouse" instance="1"/>
      <actionmap name="spaceship_general">
        <action name="v_boost"><rebind input="js1_button1"/></action>
      </actionmap>
    </ActionMaps>`;

    const doc = ActionMapsParser.parseXML(xml);
    expect(doc.customisationUIDs).toBeDefined();
    expect(doc.customisationUIDs?.optionUIDs).toEqual(['sc_opt_1', 'sc_opt_2']);
    expect(doc.customisationUIDs?.listUIDs).toEqual(['sc_list_1']);
    expect(doc.devices.some(d => d.type === 'keyboard')).toBe(true);
    expect(doc.devices.some(d => d.type === 'mouse')).toBe(true);
  });

  it('should correctly parse chorded modifiers on joystick and keyboard inputs', () => {
    const joyChord = ActionMapsParser.parseInputDescriptor('lalt+js1_button5', 'rebind');
    expect(joyChord.devicePrefix).toBe('js1');
    expect(joyChord.hardwareKey).toBe('button5');
    expect(joyChord.modifiers).toEqual(['lalt']);
    expect(joyChord.input).toBe('lalt+js1_button5');

    const multiModifierChord = ActionMapsParser.parseInputDescriptor('lctrl+lalt+js2_button3', 'rebind');
    expect(multiModifierChord.devicePrefix).toBe('js2');
    expect(multiModifierChord.hardwareKey).toBe('button3');
    expect(multiModifierChord.modifiers).toEqual(['lctrl', 'lalt']);

    const kbPrefixedChord = ActionMapsParser.parseInputDescriptor('kb1_lalt+c', 'rebind');
    expect(kbPrefixedChord.devicePrefix).toBe('kb1');
    expect(kbPrefixedChord.hardwareKey).toBe('c');
    expect(kbPrefixedChord.modifiers).toEqual(['lalt']);

    const kbPlainChord = ActionMapsParser.parseInputDescriptor('lalt+c', 'rebind');
    expect(kbPlainChord.devicePrefix).toBe('kb1');
    expect(kbPlainChord.hardwareKey).toBe('c');
    expect(kbPlainChord.modifiers).toEqual(['lalt']);
  });

  it('should parse options deadzones and sensitivities accurately', () => {
    const xml = `<ActionMaps version="1">
      <options type="joystick" instance="1" Product="VKB Stick">
        <flight_move_pitch invert="1" deadzone="0.05" sensitivity="1.25"/>
        <flight_move_yaw deadzone="0.08"/>
      </options>
    </ActionMaps>`;

    const doc = ActionMapsParser.parseXML(xml);
    const dev = doc.devices[0] as JoystickDeviceOption;
    expect(dev).toBeDefined();
    expect(dev.inversions['flight_move_pitch']).toBe(true);
    expect(dev.deadzones?.['flight_move_pitch']).toBe(0.05);
    expect(dev.sensitivities?.['flight_move_pitch']).toBe(1.25);
    expect(dev.deadzones?.['flight_move_yaw']).toBe(0.08);
  });

  it('should preserve explicit empty rebind inputs to prevent default fallback', () => {
    const xml = `<ActionMaps version="1">
      <actionmap name="spaceship_movement">
        <action name="v_pitch">
          <rebind input=""/>
        </action>
      </actionmap>
    </ActionMaps>`;

    const doc = ActionMapsParser.parseXML(xml);
    const action = doc.actionMaps['spaceship_movement'].actions['v_pitch'];
    expect(action).toBeDefined();
    expect(action.inputs).toHaveLength(1);
    expect(action.inputs[0].input).toBe('');
    expect(action.inputs[0].hardwareKey).toBe('');
  });
});
