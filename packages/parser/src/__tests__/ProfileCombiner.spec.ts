import { describe, it, expect } from 'vitest';
import {
  ActionMapsExporter,
  ActionMapsParser,
  combineModulesToDocument,
  countNonJoystickBindings,
  detectActionOverlaps,
  extractModuleFromDocument
} from '../index.js';

const MULTI_DEVICE_XML = `<?xml version="1.0" encoding="utf-8"?>
<ActionMaps version="1" optionsVersion="2" rebindVersion="2" profileName="multi_rig">
  <options type="joystick" instance="1" Product="VKBsim Gladiator EVO R">
    <flight_move_pitch invert="1"/>
  </options>
  <options type="joystick" instance="2" Product="VKBsim Gladiator EVO L OTA">
    <flight_strafe_vertical invert="1" deadzone="0.05"/>
  </options>
  <actionmap name="spaceship_movement">
    <action name="v_pitch">
      <rebind input="js1_y"/>
    </action>
    <action name="v_strafe_longitudinal">
      <rebind input="js2_y"/>
    </action>
    <action name="v_space_brake">
      <rebind input="js1_button4" activationMode="press"/>
      <addbind input="js2_button2" activationMode="press"/>
    </action>
    <action name="v_afterburner">
      <rebind input="lalt+js2_button1" activationMode="press"/>
    </action>
  </actionmap>
</ActionMaps>`;

describe('ProfileCombiner', () => {
  it('extracts a single device (js2) into a normalized js1 module preserving chords and <options>', () => {
    const doc = ActionMapsParser.parseXML(MULTI_DEVICE_XML);
    const mod = extractModuleFromDocument(doc, 2, {
      id: 'extracted-vkb-l',
      name: 'Extracted VKB Left',
      description: 'Test extract',
      role: 'throttle-6dof',
      hardwareFamily: 'vkb-gladiator-nxt-evo-scg',
      preferredVariantId: 'vkb-gladiator-evo-omni',
      compatibleVariantIds: ['vkb-gladiator-evo-omni', 'vkb-gladiator-evo-l']
    });

    expect(mod.deviceOptions.instance).toBe(1);
    expect(mod.deviceOptions.productName).toBe('VKBsim Gladiator EVO L OTA');
    expect(mod.deviceOptions.inversions.flight_strafe_vertical).toBe(true);
    expect(mod.deviceOptions.deadzones?.flight_strafe_vertical).toBe(0.05);

    const mv = mod.actionMaps.spaceship_movement.actions;
    expect(mv.v_pitch).toBeUndefined(); // belonged to js1 only
    expect(mv.v_strafe_longitudinal.inputs[0].input).toBe('js1_y');
    expect(mv.v_space_brake.inputs[0].input).toBe('js1_button2');
    expect(mv.v_space_brake.inputs[0].bindType).toBe('rebind');
    expect(mv.v_afterburner.inputs[0].input).toBe('lalt+js1_button1');
    expect(mv.v_afterburner.inputs[0].modifiers).toEqual(['lalt']);
  });

  it('combines multiple modules across js1/js2, defaults overlaps to <addbind>, and round-trips cleanly', () => {
    const doc = ActionMapsParser.parseXML(MULTI_DEVICE_XML);
    const mod1 = extractModuleFromDocument(doc, 1, {
      id: 'm1',
      name: 'Stick 1',
      description: '',
      role: 'flight-primary',
      hardwareFamily: 'vkb-gladiator-nxt-evo-scg',
      preferredVariantId: 'vkb-gladiator-evo-r',
      compatibleVariantIds: ['vkb-gladiator-evo-r']
    });
    const mod2 = extractModuleFromDocument(doc, 2, {
      id: 'm2',
      name: 'Stick 2',
      description: '',
      role: 'throttle-6dof',
      hardwareFamily: 'vkb-gladiator-nxt-evo-scg',
      preferredVariantId: 'vkb-gladiator-evo-omni',
      compatibleVariantIds: ['vkb-gladiator-evo-omni', 'vkb-gladiator-evo-l'],
      axisAdaptations: [
        {
          id: 'invert-test',
          label: 'Invert Test',
          description: 'Flip vertical strafe and swap y/rotz',
          inversionOverrides: { flight_strafe_vertical: false },
          keySwaps: { y: 'rotz' }
        }
      ]
    });

    const slots = [
      { slotInstance: 1, module: mod1 },
      { slotInstance: 2, module: mod2, activeAdaptationId: 'invert-test' }
    ];

    const overlaps = detectActionOverlaps(slots);
    expect(overlaps.length).toBe(1);
    expect(overlaps[0].actionName).toBe('v_space_brake');
    expect(overlaps[0].isAnalogAxis).toBe(false);

    // Default overlap strategy: <addbind>
    const combined = combineModulesToDocument(slots, { profileName: 'Combined_Test' });
    const spaceBrakeInputs = combined.actionMaps.spaceship_movement.actions.v_space_brake.inputs;
    expect(spaceBrakeInputs).toHaveLength(2);
    expect(spaceBrakeInputs[0].input).toBe('js1_button4');
    expect(spaceBrakeInputs[0].bindType).toBe('rebind');
    expect(spaceBrakeInputs[1].input).toBe('js2_button2');
    expect(spaceBrakeInputs[1].bindType).toBe('addbind');

    // Axis adaptation applied without mutating source module
    expect(combined.actionMaps.spaceship_movement.actions.v_strafe_longitudinal.inputs[0].input).toBe('js2_rotz');
    expect(mod2.actionMaps.spaceship_movement.actions.v_strafe_longitudinal.inputs[0].input).toBe('js1_y');

    const js2Opt = combined.devices.find(d => d.type === 'joystick' && d.instance === 2);
    expect(js2Opt && js2Opt.type === 'joystick' && js2Opt.inversions.flight_strafe_vertical).toBe(false);

    // Round-trip through ActionMapsExporter & ActionMapsParser
    const xml = ActionMapsExporter.exportToXML(combined);
    expect(xml).toContain('<CustomisationUIHeader label="Combined_Test"');
    expect(xml).toContain('<addbind input="js2_button2" activationMode="press"/>');
    const reparsed = ActionMapsParser.parseXML(xml);
    expect(reparsed.actionMaps.spaceship_movement.actions.v_space_brake.inputs).toHaveLength(2);

    // Explicit 'prefer-slot' override drops the other slot
    const preferred = combineModulesToDocument(slots, {
      profileName: 'PreferSlot2',
      overlapResolutions: {
        'spaceship_movement::v_space_brake': { strategy: 'prefer-slot', preferredSlotInstance: 2 }
      }
    });
    expect(preferred.actionMaps.spaceship_movement.actions.v_space_brake.inputs).toHaveLength(1);
    expect(preferred.actionMaps.spaceship_movement.actions.v_space_brake.inputs[0].input).toBe('js2_button2');
    expect(preferred.actionMaps.spaceship_movement.actions.v_space_brake.inputs[0].bindType).toBe('rebind');
  });

  it('preserves keyboard, mouse, and gamepad bindings and options when preserveNonJoystickFrom is supplied', () => {
    const importedXml = `<?xml version="1.0" encoding="utf-8"?>
<ActionMaps version="1" optionsVersion="2" rebindVersion="2" profileName="PilotCustom">
  <options type="keyboard" instance="1" Product="Keyboard"/>
  <options type="mouse" instance="1" Product="Mouse">
    <flight_move_pitch invert="1"/>
  </options>
  <options type="joystick" instance="1" Product="VKBsim Gladiator EVO R   {0200231D-0000-0000-0000-504944564944}"/>
  <actionmap name="spaceship_movement">
    <action name="v_pitch">
      <rebind input="js1_y"/>
    </action>
    <action name="v_space_brake">
      <rebind input="js1_button4"/>
      <addbind input="kb1_x"/>
    </action>
  </actionmap>
  <actionmap name="player">
    <action name="attack1">
      <rebind input="mo1_mouse1"/>
    </action>
  </actionmap>
</ActionMaps>`;

    const importedDoc = ActionMapsParser.parseXML(importedXml);
    importedDoc.devices.push({ type: 'gamepad', instance: 1 });
    expect(countNonJoystickBindings(importedDoc)).toBe(2);
    expect(countNonJoystickBindings(null)).toBe(0);

    const mod1 = extractModuleFromDocument(importedDoc, 1, {
      id: 'workspace-current-js1',
      name: 'VKB EVO R (Workspace js1)',
      description: 'Imported',
      role: 'custom',
      hardwareFamily: 'vkb-gladiator-nxt-evo-scg',
      preferredVariantId: 'vkb-gladiator-evo-r',
      compatibleVariantIds: ['vkb-gladiator-evo-r'],
      source: 'workspace-current'
    });

    const combined = combineModulesToDocument([{ slotInstance: 1, module: mod1 }], {
      profileName: 'PilotCustom_Extended',
      preserveNonJoystickFrom: importedDoc
    });

    // Non-joystick options (keyboard, mouse, gamepad) preserved
    expect(combined.devices.some(d => d.type === 'keyboard')).toBe(true);
    expect(combined.devices.some(d => d.type === 'mouse')).toBe(true);
    expect(combined.devices.some(d => d.type === 'gamepad')).toBe(true);

    // Joystick + keyboard bind on same action merged cleanly via <addbind>
    const brakeInputs = combined.actionMaps.spaceship_movement.actions.v_space_brake.inputs;
    expect(brakeInputs.map(i => i.input)).toEqual(['js1_button4', 'kb1_x']);
    expect(brakeInputs[0].bindType).toBe('rebind');
    expect(brakeInputs[1].bindType).toBe('addbind');

    // Non-joystick-only map preserved intact
    expect(combined.actionMaps.player.actions.attack1.inputs[0].input).toBe('mo1_mouse1');
  });
});
