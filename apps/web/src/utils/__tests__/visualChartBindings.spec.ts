import { describe, it, expect } from 'vitest';
import { ActionMapsParser } from '@sc-mapping/parser';
import { ConflictResolver } from '@sc-mapping/resolver';
import {
  JOYSTICK_VISUAL_TEMPLATES,
  getVisualTemplateById,
  matchDeviceToVisualTemplate
} from '../../data/joystickLayouts';
import {
  buildVisualChartBindings,
  categorizeActionMap
} from '../visualChartBindings';

describe('joystickLayouts & matchDeviceToVisualTemplate', () => {
  it('registers all 6 Day-1 visual hardware templates', () => {
    const ids = JOYSTICK_VISUAL_TEMPLATES.map(t => t.id);
    expect(ids).toEqual(
      expect.arrayContaining([
        'vkb-gladiator-evo-r',
        'vkb-gladiator-evo-l',
        'vkb-gladiator-evo-omni',
        'warthog-stick',
        'warthog-throttle',
        'saitek-rudder-pedals'
      ])
    );
    expect(JOYSTICK_VISUAL_TEMPLATES).toHaveLength(6);
  });

  it('distinguishes VKB Gladiator EVO Right, Left, and Omni-Throttle OTA accurately', () => {
    const right = matchDeviceToVisualTemplate({
      productName: 'VKBsim Gladiator EVO R {0200231D-0000-0000-0000-504944564944}',
      displayName: 'VKBsim Gladiator EVO R',
      vidPid: { vid: '231d', pid: '0200' }
    });
    expect(right?.template.id).toBe('vkb-gladiator-evo-r');

    const left = matchDeviceToVisualTemplate({
      productName: 'VKBsim Gladiator EVO L {0201231D-0000-0000-0000-504944564944}',
      displayName: 'VKBsim Gladiator EVO L',
      vidPid: { vid: '231d', pid: '0201' }
    });
    expect(left?.template.id).toBe('vkb-gladiator-evo-l');

    // Omni shares VID:PID 231d:0201 with Left, so name pattern must win first
    const omni = matchDeviceToVisualTemplate({
      productName: 'VKBsim Gladiator EVO L OTA {0201231D-0000-0000-0000-504944564944}',
      displayName: 'VKBsim Gladiator EVO L OTA',
      vidPid: { vid: '231d', pid: '0201' }
    });
    expect(omni?.template.id).toBe('vkb-gladiator-evo-omni');
    expect(omni?.matchReason).toBe('name');

    // Real VKB Omni-Throttle product string uses "OT L" abbreviation
    const omniOt = matchDeviceToVisualTemplate({
      productName: 'VKBsim Gladiator EVO OT L {0201231D-0000-0000-0000-504944564944}',
      displayName: 'VKBsim Gladiator EVO OT L',
      vidPid: { vid: '231d', pid: '0201' }
    });
    expect(omniOt?.template.id).toBe('vkb-gladiator-evo-omni');
    expect(omniOt?.matchReason).toBe('name');
  });

  it('auto-matches Warthog Stick, Warthog Throttle, and Saitek Rudder Pedals by name and VID:PID', () => {
    expect(
      matchDeviceToVisualTemplate({ displayName: 'Joystick - HOTAS Warthog' })?.template.id
    ).toBe('warthog-stick');

    expect(
      matchDeviceToVisualTemplate({ displayName: 'Throttle - HOTAS Warthog' })?.template.id
    ).toBe('warthog-throttle');

    expect(
      matchDeviceToVisualTemplate({ displayName: 'Saitek Pro Flight Rudder Pedals' })?.template.id
    ).toBe('saitek-rudder-pedals');

    // VID:PID fallback when name is generic
    const byVidPid = matchDeviceToVisualTemplate({
      displayName: 'Generic USB Rudder Controller',
      vidPid: { vid: '06a3', pid: '0763' }
    });
    expect(byVidPid?.template.id).toBe('saitek-rudder-pedals');
    expect(byVidPid?.matchReason).toBe('vidpid');

    // Unlisted device returns null
    expect(matchDeviceToVisualTemplate({ displayName: 'T.16000M' })).toBeNull();
  });
});

describe('buildVisualChartBindings', () => {
  const SAMPLE_XML = `<?xml version="1.0" encoding="utf-8"?>
<ActionMaps version="1" optionsVersion="2" rebindVersion="2" profileName="test_chart">
  <options type="joystick" instance="1" Product="VKBsim Gladiator EVO R"/>
  <options type="joystick" instance="3" Product="Saitek Pro Flight Rudder Pedals"/>
  <actionmap name="spaceship_weapons">
    <action name="v_attack_group1">
      <rebind input="js1_button1" activationMode="press"/>
    </action>
  </actionmap>
  <actionmap name="spaceship_movement">
    <action name="v_pitch">
      <rebind input="js1_pitch"/>
    </action>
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
    <action name="v_custom_extra">
      <rebind input="js1_button42" activationMode="press"/>
    </action>
    <action name="v_yaw">
      <rebind input="js3_rotz"/>
    </action>
    <action name="v_strafe_back">
      <rebind input="js3_x"/>
    </action>
    <action name="v_strafe_fwd">
      <rebind input="js3_y"/>
    </action>
  </actionmap>
</ActionMaps>`;

  it('maps direct, chorded, and activation-mode bindings onto VKB EVO Right controls and flags conflicts', () => {
    const doc = ActionMapsParser.parseXML(SAMPLE_XML);
    const conflictReport = ConflictResolver.auditDocument(doc, { deviceFilter: 'js' });
    const vkbRight = getVisualTemplateById('vkb-gladiator-evo-r')!;

    const result = buildVisualChartBindings(doc, 1, vkbRight, conflictReport);

    // Main Trigger Stage 1 -> v_attack_group1 (Combat)
    const trigger = result.callouts.find(c => c.callout.id === 'main_trigger');
    expect(trigger?.totalBindings).toBe(1);
    expect(trigger?.slots[0].bindings[0].action.name).toBe('v_attack_group1');
    expect(trigger?.slots[0].bindings[0].category).toBe('combat');

    // Side Index Button B1 (button4) -> boost + double_tap space brake (warning)
    const btnB1 = result.callouts.find(c => c.callout.id === 'btn_b1');
    expect(btnB1?.totalBindings).toBe(2);
    expect(btnB1?.highestConflict).toBe('warning');
    const brake = btnB1?.slots[0].bindings.find(b => b.action.name === 'v_space_brake');
    expect(brake?.markers).toContain('[DT]');

    // Pinkie Button D1 (button5) -> v_eject ([H]), v_toggle_headlights, lalt+js1_button5 ([M:LALT][H])
    const btnD1 = result.callouts.find(c => c.callout.id === 'btn_d1');
    expect(btnD1?.totalBindings).toBe(3);
    expect(btnD1?.highestConflict).toBe('fatal');
    const selfDestruct = btnD1?.slots[0].bindings.find(b => b.action.name === 'v_self_destruct');
    expect(selfDestruct?.markers).toEqual(['[M:LALT]', '[H]']);

    // Stick axes -> v_pitch mapped onto Y Axis slot
    const axes = result.callouts.find(c => c.callout.id === 'stick_axes');
    expect(axes?.totalBindings).toBe(1);

    // Custom button42 outside standard 30-button map lands in unchartedBindings
    expect(result.unchartedBindings).toHaveLength(1);
    expect(result.unchartedBindings[0].rawInput).toBe('js1_button42');
  });

  it('maps Saitek Rudder Pedals toe brakes and rudder slide axis onto js3', () => {
    const doc = ActionMapsParser.parseXML(SAMPLE_XML);
    const pedals = getVisualTemplateById('saitek-rudder-pedals')!;
    const result = buildVisualChartBindings(doc, 3, pedals);

    expect(result.totalMappedBindings).toBe(3);
    expect(result.mappedControlCount).toBe(3);
    expect(result.unchartedBindings).toHaveLength(0);
    expect(result.callouts.find(c => c.callout.id === 'left_toe_brake')?.totalBindings).toBe(1);
    expect(result.callouts.find(c => c.callout.id === 'right_toe_brake')?.totalBindings).toBe(1);
    expect(result.callouts.find(c => c.callout.id === 'rudder_axis')?.totalBindings).toBe(1);
  });

  it('categorizes action maps into intuitive visual color groups', () => {
    expect(categorizeActionMap('spaceship_weapons')).toBe('combat');
    expect(categorizeActionMap('spaceship_movement')).toBe('flight');
    expect(categorizeActionMap('spaceship_turret')).toBe('turret');
    expect(categorizeActionMap('spaceship_power')).toBe('power');
    expect(categorizeActionMap('spaceship_mining')).toBe('mining');
    expect(categorizeActionMap('spaceship_view')).toBe('camera');
    expect(categorizeActionMap('player_input_onfoot')).toBe('ground');
    expect(categorizeActionMap('custom_misc')).toBe('misc');
  });
});
