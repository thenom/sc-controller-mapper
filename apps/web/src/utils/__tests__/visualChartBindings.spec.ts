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
  it('registers all 13 visual hardware templates', () => {
    const ids = JOYSTICK_VISUAL_TEMPLATES.map(t => t.id);
    expect(ids).toEqual(
      expect.arrayContaining([
        'vkb-gladiator-evo-r',
        'vkb-gladiator-evo-l',
        'vkb-gladiator-evo-omni',
        'vkb-gladiator-evo-omni-r',
        'virpil-alpha-right',
        'virpil-alpha-left',
        'warthog-stick',
        'warthog-throttle',
        't16000m-fcs',
        'twcs-throttle',
        'x56-stick',
        'x56-throttle',
        'saitek-rudder-pedals'
      ])
    );
    expect(JOYSTICK_VISUAL_TEMPLATES).toHaveLength(13);
  });

  it('auto-matches VIRPIL Constellation ALPHA (Right & Left), T.16000M FCS, TWCS Throttle, and X56 Stick & Throttle', () => {
    expect(
      matchDeviceToVisualTemplate({
        productName: 'RIGHT VPC Stick WarBRD {43EB3344-0000-0000-0000-504944564944}',
        displayName: 'RIGHT VPC Stick WarBRD',
        vidPid: { vid: '3344', pid: '43eb' }
      })?.template.id
    ).toBe('virpil-alpha-right');

    expect(
      matchDeviceToVisualTemplate({
        productName: 'LEFT VPC Stick WarBRD {83EB3344-0000-0000-0000-504944564944}',
        displayName: 'LEFT VPC Stick WarBRD',
        vidPid: { vid: '3344', pid: '83eb' }
      })?.template.id
    ).toBe('virpil-alpha-left');
    expect(
      matchDeviceToVisualTemplate({
        productName: 'T.16000M {B10A044F-0000-0000-0000-504944564944}',
        displayName: 'T.16000M',
        vidPid: { vid: '044f', pid: 'b10a' }
      })?.template.id
    ).toBe('t16000m-fcs');

    expect(
      matchDeviceToVisualTemplate({
        productName: 'TWCS Throttle {B687044F-0000-0000-0000-504944564944}',
        displayName: 'TWCS Throttle',
        vidPid: { vid: '044f', pid: 'b687' }
      })?.template.id
    ).toBe('twcs-throttle');

    expect(
      matchDeviceToVisualTemplate({
        productName: 'Saitek Pro Flight X-56 Rhino Stick {22210738-0000-0000-0000-504944564944}',
        displayName: 'Saitek Pro Flight X-56 Rhino Stick',
        vidPid: { vid: '0738', pid: '2221' }
      })?.template.id
    ).toBe('x56-stick');

    expect(
      matchDeviceToVisualTemplate({
        productName: 'Saitek Pro Flight X-56 Rhino Throttle {A2210738-0000-0000-0000-504944564944}',
        displayName: 'Saitek Pro Flight X-56 Rhino Throttle',
        vidPid: { vid: '0738', pid: 'a221' }
      })?.template.id
    ).toBe('x56-throttle');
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

    const omniRight = matchDeviceToVisualTemplate({
      productName: 'VKBsim Gladiator EVO R OTA {3200231D-0000-0000-0000-504944564944}',
      displayName: 'VKBsim Gladiator EVO OT R',
      vidPid: { vid: '231d', pid: '3200' }
    });
    expect(omniRight?.template.id).toBe('vkb-gladiator-evo-omni-r');
    expect(omniRight?.matchReason).toBe('name');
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
    expect(matchDeviceToVisualTemplate({ displayName: 'Unknown Custom Stick' })).toBeNull();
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

  it('maps Warthog Throttle physical controls (MIC Switch B2-B6, Slew B1/X/Y, Coolie hat1, Friction slider1, IGN B31/B32, MOTOR B18/B19) without uncharted fallout', () => {
    const WARTHOG_XML = `<?xml version="1.0" encoding="utf-8"?>
<ActionMaps version="1" optionsVersion="2" rebindVersion="2" profileName="MyHotas">
  <options type="joystick" instance="2" Product="Throttle - HOTAS Warthog {0404044F-0000-0000-0000-504944564944}"/>
  <actionmap name="seat_general">
    <action name="v_operator_mode_cycle_forward"><rebind input="js2_ "/></action>
    <action name="v_toggle_mining_mode"><rebind input="js2_button12"/></action>
    <action name="v_toggle_scan_mode"><rebind input="js2_button11"/></action>
  </actionmap>
  <actionmap name="spaceship_general">
    <action name="v_flightready"><rebind input="js2_button26"/></action>
    <action name="v_toggle_all_doorlocks"><rebind input="js2_hat1_up"/></action>
    <action name="v_toggle_all_doors"><rebind input="js2_button24"/></action>
  </actionmap>
  <actionmap name="spaceship_view">
    <action name="v_view_cycle_fwd"><rebind input="js2_button1"/></action>
  </actionmap>
  <actionmap name="spaceship_movement">
    <action name="v_afterburner"><rebind input="js2_button7"/></action>
    <action name="v_autoland"><rebind input="js2_button21"/></action>
    <action name="v_deploy_landing_system"><rebind input="js2_button28"/></action>
    <action name="v_retract_landing_system"><rebind input="js2_button27"/></action>
    <action name="v_ifcs_speed_limiter_decrement"><rebind input="js2_button6"/></action>
    <action name="v_ifcs_speed_limiter_increment"><rebind input="js2_button4"/></action>
    <action name="v_strafe_forward"><rebind input="js2_rotz"/></action>
    <action name="v_strafe_lateral"><rebind input="js2_x"/></action>
    <action name="v_strafe_vertical"><rebind input="js2_y"/></action>
    <action name="v_strafe_longitudinal_invert"><rebind input="js2_button15"/></action>
    <action name="v_vtol_off"><rebind input="js2_button22"/></action>
    <action name="v_vtol_on"><rebind input="js2_button23"/></action>
  </actionmap>
  <actionmap name="spaceship_docking">
    <action name="v_dock_toggle_view"><rebind input="js2_button3"/></action>
  </actionmap>
  <actionmap name="spaceship_mining">
    <action name="v_mining_throttle"><rebind input="js2_slider1"/></action>
  </actionmap>
  <actionmap name="turret_advanced">
    <action name="turret_limiter_abs"><rebind input="js2_z"/></action>
  </actionmap>
  <actionmap name="spaceship_power">
    <action name="v_power_set_off"><rebind input="js2_button18"/></action>
    <action name="v_power_set_on"><rebind input="js2_button31"/></action>
    <action name="v_power_set_thrusters_on"><rebind input="js2_button16"/></action>
  </actionmap>
  <actionmap name="lights_controller">
    <action name="v_lights"><rebind input="js2_button32"/></action>
  </actionmap>
  <actionmap name="vehicle_driver">
    <action name="v_mgv_switch_brake_on_idle"><rebind input="js2_button8"/></action>
  </actionmap>
  <actionmap name="default">
    <action name="ui_secondary_select"><rebind input="js2_button2"/></action>
  </actionmap>
</ActionMaps>`;

    const doc = ActionMapsParser.parseXML(WARTHOG_XML);
    const throttle = getVisualTemplateById('warthog-throttle')!;
    const result = buildVisualChartBindings(doc, 2, throttle);

    // Every mapped button/hat/axis lands on its physical control (0 uncharted, placeholders skipped)
    expect(result.unchartedBindings).toHaveLength(0);

    // Verify MIC Switch is separated on Left rail with B2-B6 individual slots
    const mic = result.callouts.find(c => c.callout.id === 'mic_switch');
    expect(mic?.callout.rail).toBe('left');
    expect(mic?.totalBindings).toBe(4);
    expect(mic?.slots.find(s => s.slot.primaryCode === 'button2')?.bindings[0].action.name).toBe('ui_secondary_select');
    expect(mic?.slots.find(s => s.slot.primaryCode === 'button3')?.bindings[0].action.name).toBe('v_dock_toggle_view');
    expect(mic?.slots.find(s => s.slot.primaryCode === 'button4')?.bindings[0].action.name).toBe('v_ifcs_speed_limiter_increment');
    expect(mic?.slots.find(s => s.slot.primaryCode === 'button6')?.bindings[0].action.name).toBe('v_ifcs_speed_limiter_decrement');

    // Verify Slew Control (B1, X, Y) and Coolie Switch (hat1_*) are cleanly separated
    const slew = result.callouts.find(c => c.callout.id === 'slew_control');
    expect(slew?.totalBindings).toBe(3);
    expect(slew?.slots.map(s => s.slot.primaryCode)).toEqual(['button1', 'x', 'y']);

    const coolie = result.callouts.find(c => c.callout.id === 'coolie_hat');
    expect(coolie?.totalBindings).toBe(1);
    expect(coolie?.slots[0].bindings[0].action.name).toBe('v_toggle_all_doorlocks');

    // Verify Friction Slider has its own dedicated pin/callout
    const friction = result.callouts.find(c => c.callout.id === 'throttle_friction');
    expect(friction?.totalBindings).toBe(1);
    expect(friction?.slots[0].bindings[0].action.name).toBe('v_mining_throttle');

    // Verify Engine Oper Up = IGN (B31/B32) and Down = MOTOR (B18/B19)
    const engine = result.callouts.find(c => c.callout.id === 'panel_engine');
    expect(engine?.slots.find(s => s.slot.primaryCode === 'button31')?.slot.label).toContain('IGN');
    expect(engine?.slots.find(s => s.slot.primaryCode === 'button32')?.slot.label).toContain('IGN');
    expect(engine?.slots.find(s => s.slot.primaryCode === 'button18')?.slot.label).toContain('MOTOR');
    expect(engine?.slots.find(s => s.slot.primaryCode === 'button19')?.slot.label).toContain('MOTOR');

    // Verify all 32 buttons (button1..button32) are uniquely covered across the template
    const allKeys = new Set(throttle.controls.flatMap(c => c.slots.flatMap(s => s.matchKeys)));
    for (let n = 1; n <= 32; n++) {
      expect(allKeys.has(`button${n}`)).toBe(true);
    }
  });

  it('maps Warthog Stick with separate Paddle Lever (S4/button4) and Pinkie Button (S3/button3)', () => {
    const STICK_XML = `<?xml version="1.0" encoding="utf-8"?>
<ActionMaps version="1" optionsVersion="2" rebindVersion="2" profileName="MyHotas">
  <options type="joystick" instance="1" Product="Joystick - HOTAS Warthog {0402044F-0000-0000-0000-504944564944}"/>
  <actionmap name="spaceship_quantum">
    <action name="v_toggle_qdrive_engagement"><rebind input="js1_button3"/></action>
  </actionmap>
  <actionmap name="spaceship_movement">
    <action name="v_roll"><rebind input="js1_x"/></action>
    <action name="v_master_mode_cycle"><rebind input="js1_button5"/></action>
  </actionmap>
  <actionmap name="spaceship_weapons">
    <action name="v_weapon_preset_attack"><rebind input="js1_button6"/></action>
  </actionmap>
</ActionMaps>`;

    const doc = ActionMapsParser.parseXML(STICK_XML);
    const stick = getVisualTemplateById('warthog-stick')!;
    const result = buildVisualChartBindings(doc, 1, stick);

    expect(result.unchartedBindings).toHaveLength(0);
    const lever = result.callouts.find(c => c.callout.id === 'pinkie_lever');
    const pinkyBtn = result.callouts.find(c => c.callout.id === 'pinkie_button');
    expect(lever).toBeDefined();
    expect(lever?.totalBindings).toBe(0);
    expect(lever?.slots[0].slot.matchKeys).toEqual(['button4']);

    expect(pinkyBtn?.totalBindings).toBe(1);
    expect(pinkyBtn?.slots[0].bindings[0].action.name).toBe('v_toggle_qdrive_engagement');

    // All 19 stick buttons (button1..button19), hat1, and X/Y axes are represented
    const allKeys = new Set(stick.controls.flatMap(c => c.slots.flatMap(s => s.matchKeys)));
    for (let n = 1; n <= 19; n++) {
      expect(allKeys.has(`button${n}`)).toBe(true);
    }
    expect(allKeys.has('hat1_up')).toBe(true);
    expect(allKeys.has('x')).toBe(true);
    expect(allKeys.has('y')).toBe(true);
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
