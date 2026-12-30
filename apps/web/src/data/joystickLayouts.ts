import type { VidPid } from '../utils/devicePairing';
import type {
  ControllerModule,
  HardwareCompatibilityLevel,
  HardwareFamilyId
} from '@sc-mapping/shared-types';

export type JoystickLayoutId =
  | 'vkb-gladiator-evo-r'
  | 'vkb-gladiator-evo-l'
  | 'vkb-gladiator-evo-omni'
  | 'warthog-stick'
  | 'warthog-throttle'
  | 'saitek-rudder-pedals';

export type ControlVisualType =
  | 'button'
  | 'trigger'
  | 'hat4'
  | 'hat8'
  | 'axis'
  | 'toggle'
  | 'encoder'
  | 'switch-bank';

export type CalloutRail = 'left' | 'right' | 'bottom';

export interface ControlInputSlot {
  /** Short human label inside the callout card (e.g. 'Stage 1', 'Up', 'Push', 'Pitch (Y)') */
  label: string;
  /** Compact direction/badge tag (e.g. 'S1', '↑', '→', '↓', '←', 'PUSH', 'FWD', 'AFT') */
  shortTag?: string;
  /**
   * Normalized Star Citizen hardwareKey tokens (lowercase, without jsX_ prefix)
   * that map to this physical control slot.
   * Examples: ['button1'], ['hat1_up'], ['y', 'pitch']
   */
  matchKeys: string[];
  /** Primary display code shown when unbound (e.g. 'button1', 'hat1_up', 'rotz') */
  primaryCode: string;
}

export interface ControlCallout {
  id: string;
  title: string;
  subtitle?: string;
  controlType: ControlVisualType;
  /** Exact percentage coordinates (0-100) on the hardware device image */
  anchor: { x: number; y: number };
  /** Perimeter rail where the callout card renders */
  rail: CalloutRail;
  /** Display order within its rail */
  order: number;
  slots: ControlInputSlot[];
}

export interface JoystickVisualTemplate {
  id: JoystickLayoutId;
  name: string;
  shortName: string;
  manufacturer: string;
  category: 'flight-stick' | 'omni-throttle' | 'throttle' | 'pedals';
  /** Electrical/DirectInput hardware family for cross-variant module compatibility */
  hardwareFamily: HardwareFamilyId;
  /** Physical ergonomic handedness for distinguishing mirrored variants in the same family */
  handedness: 'right' | 'left' | 'ambidextrous' | 'feet';
  /** Canonical Star Citizen <options Product="..."> string for this physical hardware variant */
  defaultProductName: string;
  description: string;
  imageUrl: string;
  imageAspectRatio: string;
  /** Known USB VID:PID pairs (lowercase 4-hex) for automatic hardware detection */
  vidPids: Array<{ vid: string; pid: string }>;
  /** Priority-ordered regex patterns matched against normalized product names */
  namePatterns: RegExp[];
  controls: ControlCallout[];
}

export interface DeviceTemplateMatch {
  template: JoystickVisualTemplate;
  matchReason: 'name' | 'vidpid';
}

/**
 * Helper to create VKB Gladiator NXT EVO Space Combat Edition (SCG Premium) controls
 * for Right, Left, and Omni-Throttle (OTA Left) variants using exact real-photo anchor coordinates.
 */
function buildVkbEvoControls(variant: 'right' | 'left' | 'omni'): ControlCallout[] {
  const isRight = variant === 'right';
  const isOmni = variant === 'omni';
  const sidePrefix = isRight ? 'R' : 'L';

  // On real VKB photos:
  // - Right stick faces left-front -> thumb/face controls on LEFT rail, outer/head hats on RIGHT rail
  // - Left & Omni-Throttle sticks face right-front -> outer/head hats on LEFT rail, thumb/face controls on RIGHT rail
  const faceRail: CalloutRail = isRight ? 'left' : 'right';
  const outerRail: CalloutRail = isRight ? 'right' : 'left';

  const anchors = isRight
    ? {
        hatA1: { x: 32.5, y: 11.5 },
        btnA2: { x: 32.5, y: 19.5 },
        rapidTrigger: { x: 22.0, y: 27.5 },
        mainTrigger: { x: 28.5, y: 30.5 },
        hatC1: { x: 40.5, y: 34.5 },
        btnD1: { x: 38.0, y: 52.0 },
        btnB1: { x: 33.5, y: 6.0 },
        hatA4: { x: 40.5, y: 10.5 },
        hatA3: { x: 38.5, y: 16.5 },
        gimbalAxes: { x: 47.5, y: 65.5 },
        baseButtons: { x: 68.5, y: 70.5 },
        baseEn1: { x: 69.5, y: 81.5 },
        baseT1: { x: 75.5, y: 79.0 },
        baseSw1: { x: 81.0, y: 78.5 }
      }
    : isOmni
      ? {
          hatA1: { x: 78.0, y: 23.5 },
          btnA2: { x: 72.0, y: 27.5 },
          rapidTrigger: { x: 86.0, y: 29.0 },
          mainTrigger: { x: 79.5, y: 32.5 },
          hatC1: { x: 56.5, y: 32.5 },
          btnD1: { x: 46.5, y: 36.5 },
          btnB1: { x: 83.5, y: 16.5 },
          hatA4: { x: 76.5, y: 11.5 },
          hatA3: { x: 73.0, y: 19.5 },
          gimbalAxes: { x: 52.5, y: 60.5 },
          baseSw1: { x: 21.0, y: 74.5 },
          baseT1: { x: 27.5, y: 75.5 },
          baseEn1: { x: 33.5, y: 79.0 },
          baseButtons: { x: 34.5, y: 69.5 }
        }
      : {
          hatA1: { x: 68.0, y: 10.5 },
          btnA2: { x: 69.0, y: 18.0 },
          rapidTrigger: { x: 77.5, y: 27.0 },
          mainTrigger: { x: 70.0, y: 30.0 },
          hatC1: { x: 61.0, y: 33.5 },
          btnD1: { x: 62.5, y: 51.0 },
          btnB1: { x: 66.5, y: 6.0 },
          hatA4: { x: 59.0, y: 10.0 },
          hatA3: { x: 62.5, y: 16.5 },
          gimbalAxes: { x: 52.5, y: 65.0 },
          baseEn1: { x: 20.0, y: 79.0 },
          baseT1: { x: 26.5, y: 77.5 },
          baseSw1: { x: 34.0, y: 81.0 },
          baseButtons: { x: 34.5, y: 69.5 }
        };

  return [
    {
      id: 'hat_a1',
      title: `8-Way Hat / Ministick ${sidePrefix}-A1`,
      subtitle: 'POV Hat 1 & Analog',
      controlType: 'hat8',
      anchor: anchors.hatA1,
      rail: faceRail,
      order: 1,
      slots: [
        { label: 'Up', shortTag: '↑', matchKeys: ['hat1_up'], primaryCode: 'hat1_up' },
        { label: 'Right', shortTag: '→', matchKeys: ['hat1_right'], primaryCode: 'hat1_right' },
        { label: 'Down', shortTag: '↓', matchKeys: ['hat1_down'], primaryCode: 'hat1_down' },
        { label: 'Left', shortTag: '←', matchKeys: ['hat1_left'], primaryCode: 'hat1_left' },
        { label: 'Push', shortTag: 'B30', matchKeys: ['button30'], primaryCode: 'button30' },
        { label: 'Analog X', shortTag: 'RX', matchKeys: ['rotx'], primaryCode: 'rotx' },
        { label: 'Analog Y', shortTag: 'RY', matchKeys: ['roty'], primaryCode: 'roty' }
      ]
    },
    {
      id: 'btn_a2',
      title: `Red Button ${sidePrefix}-A2`,
      subtitle: 'Button 3',
      controlType: 'button',
      anchor: anchors.btnA2,
      rail: faceRail,
      order: 2,
      slots: [{ label: 'Press', shortTag: 'B3', matchKeys: ['button3'], primaryCode: 'button3' }]
    },
    {
      id: 'rapid_trigger',
      title: `Rapid-Fire Trigger ${sidePrefix}`,
      subtitle: 'Buttons 21–22',
      controlType: 'trigger',
      anchor: anchors.rapidTrigger,
      rail: faceRail,
      order: 3,
      slots: [
        { label: 'Push Up', shortTag: 'B21', matchKeys: ['button21'], primaryCode: 'button21' },
        { label: 'Pull Down', shortTag: 'B22', matchKeys: ['button22'], primaryCode: 'button22' }
      ]
    },
    {
      id: 'main_trigger',
      title: `Main Trigger ${sidePrefix}`,
      subtitle: 'Dual-Stage (B1–B2)',
      controlType: 'trigger',
      anchor: anchors.mainTrigger,
      rail: faceRail,
      order: 4,
      slots: [
        { label: 'Stage 1', shortTag: 'B1', matchKeys: ['button1'], primaryCode: 'button1' },
        { label: 'Stage 2', shortTag: 'B2', matchKeys: ['button2'], primaryCode: 'button2' }
      ]
    },
    {
      id: 'hat_c1',
      title: `4-Way Thumb Hat ${sidePrefix}-C1`,
      subtitle: 'Side Thumb (B16–B20)',
      controlType: 'hat4',
      anchor: anchors.hatC1,
      rail: faceRail,
      order: 5,
      slots: [
        { label: 'Up', shortTag: '↑', matchKeys: ['button16'], primaryCode: 'button16' },
        { label: 'Right', shortTag: '→', matchKeys: ['button17'], primaryCode: 'button17' },
        { label: 'Down', shortTag: '↓', matchKeys: ['button18'], primaryCode: 'button18' },
        { label: 'Left', shortTag: '←', matchKeys: ['button19'], primaryCode: 'button19' },
        { label: 'Push', shortTag: 'B20', matchKeys: ['button20'], primaryCode: 'button20' }
      ]
    },
    {
      id: 'btn_d1',
      title: `Pinkie Button ${sidePrefix}-D1`,
      subtitle: 'Button 5',
      controlType: 'button',
      anchor: anchors.btnD1,
      rail: faceRail,
      order: 6,
      slots: [{ label: 'Press', shortTag: 'B5', matchKeys: ['button5'], primaryCode: 'button5' }]
    },
    {
      id: 'btn_b1',
      title: `Side Index Button ${sidePrefix}-B1`,
      subtitle: 'Button 4',
      controlType: 'button',
      anchor: anchors.btnB1,
      rail: outerRail,
      order: 1,
      slots: [{ label: 'Press', shortTag: 'B4', matchKeys: ['button4'], primaryCode: 'button4' }]
    },
    {
      id: 'hat_a4',
      title: `4-Way Hat ${sidePrefix}-A4`,
      subtitle: 'Upper Head (B11–B15)',
      controlType: 'hat4',
      anchor: anchors.hatA4,
      rail: outerRail,
      order: 2,
      slots: [
        { label: 'Up', shortTag: '↑', matchKeys: ['button11'], primaryCode: 'button11' },
        { label: 'Right', shortTag: '→', matchKeys: ['button12'], primaryCode: 'button12' },
        { label: 'Down', shortTag: '↓', matchKeys: ['button13'], primaryCode: 'button13' },
        { label: 'Left', shortTag: '←', matchKeys: ['button14'], primaryCode: 'button14' },
        { label: 'Push', shortTag: 'B15', matchKeys: ['button15'], primaryCode: 'button15' }
      ]
    },
    {
      id: 'hat_a3',
      title: `4-Way Hat ${sidePrefix}-A3`,
      subtitle: 'Middle Head (B6–B10)',
      controlType: 'hat4',
      anchor: anchors.hatA3,
      rail: outerRail,
      order: 3,
      slots: [
        { label: 'Up', shortTag: '↑', matchKeys: ['button6'], primaryCode: 'button6' },
        { label: 'Right', shortTag: '→', matchKeys: ['button7'], primaryCode: 'button7' },
        { label: 'Down', shortTag: '↓', matchKeys: ['button8'], primaryCode: 'button8' },
        { label: 'Left', shortTag: '←', matchKeys: ['button9'], primaryCode: 'button9' },
        { label: 'Push', shortTag: 'B10', matchKeys: ['button10'], primaryCode: 'button10' }
      ]
    },
    {
      id: 'stick_axes',
      title: isOmni ? 'OTA 6DOF Strafe Axes' : 'Main Gimbal Axes',
      subtitle: isOmni ? 'X / Y / Twist Z' : 'Pitch / Roll / Twist',
      controlType: 'axis',
      anchor: anchors.gimbalAxes,
      rail: outerRail,
      order: 4,
      slots: [
        { label: 'X Axis (Roll / Lat)', shortTag: 'X', matchKeys: ['x', 'roll'], primaryCode: 'x' },
        { label: 'Y Axis (Pitch / Fwd)', shortTag: 'Y', matchKeys: ['y', 'pitch'], primaryCode: 'y' },
        { label: 'Z Twist (Yaw / Vert)', shortTag: 'Z', matchKeys: ['rotz', 'z', 'yaw'], primaryCode: 'rotz' }
      ]
    },
    {
      id: 'base_buttons',
      title: 'Base Buttons (F1 / F2 / F3)',
      subtitle: 'Buttons 27–29',
      controlType: 'switch-bank',
      anchor: anchors.baseButtons,
      rail: 'bottom',
      order: isRight ? 1 : 4,
      slots: [
        { label: 'F1', shortTag: 'B27', matchKeys: ['button27'], primaryCode: 'button27' },
        { label: 'F2', shortTag: 'B28', matchKeys: ['button28'], primaryCode: 'button28' },
        { label: 'F3', shortTag: 'B29', matchKeys: ['button29'], primaryCode: 'button29' }
      ]
    },
    {
      id: 'base_en1',
      title: 'Base Encoder EN1',
      subtitle: 'Buttons 23–24',
      controlType: 'encoder',
      anchor: anchors.baseEn1,
      rail: 'bottom',
      order: isRight ? 2 : isOmni ? 3 : 1,
      slots: [
        { label: 'Scroll Up', shortTag: 'B23', matchKeys: ['button23'], primaryCode: 'button23' },
        { label: 'Scroll Down', shortTag: 'B24', matchKeys: ['button24'], primaryCode: 'button24' }
      ]
    },
    {
      id: 'base_t1',
      title: 'Base Throttle Lever T1',
      subtitle: 'Slider Axis',
      controlType: 'axis',
      anchor: anchors.baseT1,
      rail: 'bottom',
      order: isRight ? 3 : 2,
      slots: [
        { label: 'Throttle Slider', shortTag: 'SL1', matchKeys: ['slider1', 'throttle'], primaryCode: 'slider1' }
      ]
    },
    {
      id: 'base_sw1',
      title: 'Base Encoder EN2 / SW1',
      subtitle: 'Buttons 25–26',
      controlType: 'toggle',
      anchor: anchors.baseSw1,
      rail: 'bottom',
      order: isRight ? 4 : isOmni ? 1 : 3,
      slots: [
        { label: 'EN2 / SW1 Up', shortTag: 'B25', matchKeys: ['button25'], primaryCode: 'button25' },
        { label: 'EN2 / SW1 Down', shortTag: 'B26', matchKeys: ['button26'], primaryCode: 'button26' }
      ]
    }
  ];
}

export const JOYSTICK_VISUAL_TEMPLATES: JoystickVisualTemplate[] = [
  // NOTE: Omni-Throttle is checked BEFORE standard Left stick because both share VID 231D / PID 0201
  {
    id: 'vkb-gladiator-evo-omni',
    name: 'VKB Gladiator NXT EVO Omni-Throttle (OTA)',
    shortName: 'VKB EVO Omni (OTA)',
    manufacturer: 'VKB',
    category: 'omni-throttle',
    hardwareFamily: 'vkb-gladiator-nxt-evo-scg',
    handedness: 'left',
    defaultProductName: 'VKBsim Gladiator EVO L OTA {0201231D-0000-0000-0000-504944564944}',
    description: 'Left-hand Space Combat Grip mounted on the 45° angled Omni-Throttle Adapter for 6DOF strafe control.',
    imageUrl: '/images/hardware/vkb-gladiator-evo-omni.png',
    imageAspectRatio: '1 / 1',
    vidPids: [],
    namePatterns: [
      /vkb.*gladiator.*(omni|ota|\bot\b)/i,
      /gladiator.*evo.*(omni|ota|\bot\b)/i,
      /vkb.*omni[\s-]*throttle/i,
      /omni[\s-]*throttle.*vkb/i
    ],
    controls: buildVkbEvoControls('omni')
  },
  {
    id: 'vkb-gladiator-evo-r',
    name: 'VKB Gladiator NXT EVO (Right SCG)',
    shortName: 'VKB EVO Right',
    manufacturer: 'VKB',
    category: 'flight-stick',
    hardwareFamily: 'vkb-gladiator-nxt-evo-scg',
    handedness: 'right',
    defaultProductName: 'VKBsim Gladiator EVO R {0200231D-0000-0000-0000-504944564944}',
    description: 'Right-hand VKB Gladiator NXT EVO Space Combat Edition (SCG Premium) with 3x 4-way hats, 8-way ministick, dual triggers, and base encoders.',
    imageUrl: '/images/hardware/vkb-gladiator-evo-r.png',
    imageAspectRatio: '10 / 11',
    vidPids: [{ vid: '231d', pid: '0200' }],
    namePatterns: [
      /vkb.*gladiator.*\b(r|right)\b/i,
      /gladiator.*(nxt|evo).*\b(r|right)\b/i,
      /vkb.*scg.*\b(r|right)\b/i
    ],
    controls: buildVkbEvoControls('right')
  },
  {
    id: 'vkb-gladiator-evo-l',
    name: 'VKB Gladiator NXT EVO (Left SCG)',
    shortName: 'VKB EVO Left',
    manufacturer: 'VKB',
    category: 'flight-stick',
    hardwareFamily: 'vkb-gladiator-nxt-evo-scg',
    handedness: 'left',
    defaultProductName: 'VKBsim Gladiator EVO L {0201231D-0000-0000-0000-504944564944}',
    description: 'Left-hand VKB Gladiator NXT EVO Space Combat Edition (SCG Premium) upright HOSAS grip.',
    imageUrl: '/images/hardware/vkb-gladiator-evo-l.png',
    imageAspectRatio: '10 / 11',
    vidPids: [{ vid: '231d', pid: '0201' }],
    namePatterns: [
      /vkb.*gladiator.*\b(l|left)\b/i,
      /gladiator.*(nxt|evo).*\b(l|left)\b/i,
      /vkb.*scg.*\b(l|left)\b/i
    ],
    controls: buildVkbEvoControls('left')
  },
  {
    id: 'warthog-stick',
    name: 'Thrustmaster HOTAS Warthog Flight Stick',
    shortName: 'Warthog Stick',
    manufacturer: 'Thrustmaster',
    category: 'flight-stick',
    hardwareFamily: 'tm-warthog-stick',
    handedness: 'right',
    defaultProductName: 'Joystick - HOTAS Warthog {0402044F-0000-0000-0000-504944564944}',
    description: 'All-metal A-10C replica flight stick with dual-stage trigger, Trim POV hat, TMS, DMS, CMS, Weapon Release, Master Mode, and Pinkie Paddle.',
    imageUrl: '/images/hardware/warthog-stick.png',
    imageAspectRatio: '4 / 5',
    vidPids: [{ vid: '044f', pid: '0402' }],
    namePatterns: [
      /joystick.*warthog/i,
      /warthog.*(joystick|stick|flight\s*stick)/i,
      /thrustmaster.*warthog.*stick/i
    ],
    controls: [
      {
        id: 'weapon_release',
        title: 'Weapon Release (S2)',
        subtitle: 'Red Top Button (B2)',
        controlType: 'button',
        anchor: { x: 36.5, y: 11.5 },
        rail: 'left',
        order: 1,
        slots: [{ label: 'Press', shortTag: 'B2', matchKeys: ['button2'], primaryCode: 'button2' }]
      },
      {
        id: 'tms_hat',
        title: 'TMS Hat (H2)',
        subtitle: 'Target Mgmt (B7–B10)',
        controlType: 'hat4',
        anchor: { x: 38.5, y: 22.0 },
        rail: 'left',
        order: 2,
        slots: [
          { label: 'Up', shortTag: 'B7', matchKeys: ['button7'], primaryCode: 'button7' },
          { label: 'Right', shortTag: 'B8', matchKeys: ['button8'], primaryCode: 'button8' },
          { label: 'Down', shortTag: 'B9', matchKeys: ['button9'], primaryCode: 'button9' },
          { label: 'Left', shortTag: 'B10', matchKeys: ['button10'], primaryCode: 'button10' }
        ]
      },
      {
        id: 'warthog_trigger',
        title: 'Dual-Stage Trigger (TG1 / TG2)',
        subtitle: 'Buttons 1 & 6',
        controlType: 'trigger',
        anchor: { x: 28.0, y: 26.5 },
        rail: 'left',
        order: 3,
        slots: [
          { label: 'Stage 1 (TG1)', shortTag: 'B1', matchKeys: ['button1'], primaryCode: 'button1' },
          { label: 'Stage 2 (TG2)', shortTag: 'B6', matchKeys: ['button6'], primaryCode: 'button6' }
        ]
      },
      {
        id: 'cms_hat',
        title: 'CMS Hat (H4)',
        subtitle: 'Countermeasures (B15–B19)',
        controlType: 'hat4',
        anchor: { x: 32.5, y: 38.5 },
        rail: 'left',
        order: 4,
        slots: [
          { label: 'Forward / Up', shortTag: 'B15', matchKeys: ['button15'], primaryCode: 'button15' },
          { label: 'Right', shortTag: 'B16', matchKeys: ['button16'], primaryCode: 'button16' },
          { label: 'Aft / Down', shortTag: 'B17', matchKeys: ['button17'], primaryCode: 'button17' },
          { label: 'Left', shortTag: 'B18', matchKeys: ['button18'], primaryCode: 'button18' },
          { label: 'Push', shortTag: 'B19', matchKeys: ['button19'], primaryCode: 'button19' }
        ]
      },
      {
        id: 'pinkie_lever',
        title: 'Paddle Switch Lever (S4)',
        subtitle: 'Lower Grip Lever (B4)',
        controlType: 'trigger',
        anchor: { x: 30.5, y: 56.5 },
        rail: 'left',
        order: 5,
        slots: [
          { label: 'Lever Pull (S4)', shortTag: 'B4', matchKeys: ['button4'], primaryCode: 'button4' }
        ]
      },
      {
        id: 'pinkie_button',
        title: 'Pinkie / NWS Button (S3)',
        subtitle: 'Base Push Button (B3)',
        controlType: 'button',
        anchor: { x: 38.0, y: 62.5 },
        rail: 'left',
        order: 6,
        slots: [
          { label: 'Press (S3)', shortTag: 'B3', matchKeys: ['button3'], primaryCode: 'button3' }
        ]
      },
      {
        id: 'trim_hat',
        title: 'Trim Hat (H1)',
        subtitle: '8-Way POV Hat 1',
        controlType: 'hat8',
        anchor: { x: 52.5, y: 10.5 },
        rail: 'right',
        order: 1,
        slots: [
          { label: 'Up', shortTag: '↑', matchKeys: ['hat1_up'], primaryCode: 'hat1_up' },
          { label: 'Right', shortTag: '→', matchKeys: ['hat1_right'], primaryCode: 'hat1_right' },
          { label: 'Down', shortTag: '↓', matchKeys: ['hat1_down'], primaryCode: 'hat1_down' },
          { label: 'Left', shortTag: '←', matchKeys: ['hat1_left'], primaryCode: 'hat1_left' }
        ]
      },
      {
        id: 'master_mode',
        title: 'Master Mode Button (S1)',
        subtitle: 'Side Index Red (B5)',
        controlType: 'button',
        anchor: { x: 58.5, y: 14.5 },
        rail: 'right',
        order: 2,
        slots: [{ label: 'Press', shortTag: 'B5', matchKeys: ['button5'], primaryCode: 'button5' }]
      },
      {
        id: 'dms_hat',
        title: 'DMS Hat (H3)',
        subtitle: 'Data Mgmt (B11–B14)',
        controlType: 'hat4',
        anchor: { x: 53.5, y: 22.5 },
        rail: 'right',
        order: 3,
        slots: [
          { label: 'Up', shortTag: 'B11', matchKeys: ['button11'], primaryCode: 'button11' },
          { label: 'Right', shortTag: 'B12', matchKeys: ['button12'], primaryCode: 'button12' },
          { label: 'Down', shortTag: 'B13', matchKeys: ['button13'], primaryCode: 'button13' },
          { label: 'Left', shortTag: 'B14', matchKeys: ['button14'], primaryCode: 'button14' }
        ]
      },
      {
        id: 'warthog_axes',
        title: 'Flight Gimbal Axes',
        subtitle: 'Pitch (Y) & Roll / Yaw (X)',
        controlType: 'axis',
        anchor: { x: 49.0, y: 88.0 },
        rail: 'bottom',
        order: 1,
        slots: [
          { label: 'X Axis (Roll / Yaw)', shortTag: 'X', matchKeys: ['x', 'roll', 'yaw'], primaryCode: 'x' },
          { label: 'Y Axis (Pitch)', shortTag: 'Y', matchKeys: ['y', 'pitch'], primaryCode: 'y' }
        ]
      }
    ]
  },
  {
    id: 'warthog-throttle',
    name: 'Thrustmaster HOTAS Warthog Dual Throttle',
    shortName: 'Warthog Throttle',
    manufacturer: 'Thrustmaster',
    category: 'throttle',
    hardwareFamily: 'tm-warthog-throttle',
    handedness: 'left',
    defaultProductName: 'Throttle - HOTAS Warthog {0404044F-0000-0000-0000-504944564944}',
    description: '2-section diagram showing the full dual-throttle console panel above and zoomed-in right/left handle switches below.',
    imageUrl: '/images/hardware/warthog-throttle.png',
    imageAspectRatio: '9 / 10',
    vidPids: [{ vid: '044f', pid: '0404' }],
    namePatterns: [
      /throttle.*warthog/i,
      /warthog.*throttle/i,
      /thrustmaster.*warthog.*throttle/i
    ],
    controls: [
      {
        id: 'throttle_axes',
        title: 'Dual Throttle Levers',
        subtitle: 'Z / RotZ Axes',
        controlType: 'axis',
        anchor: { x: 46.5, y: 12.5 },
        rail: 'left',
        order: 1,
        slots: [
          { label: 'Right Throttle (Z)', shortTag: 'Z', matchKeys: ['z', 'throttle'], primaryCode: 'z' },
          { label: 'Left Throttle (RotZ)', shortTag: 'RZ', matchKeys: ['rotz'], primaryCode: 'rotz' }
        ]
      },
      {
        id: 'panel_flaps',
        title: 'Flaps Lever (UP / MVR / DN)',
        subtitle: 'Buttons 22–23',
        controlType: 'toggle',
        anchor: { x: 33.5, y: 27.5 },
        rail: 'left',
        order: 2,
        slots: [
          { label: 'Flaps Up', shortTag: 'B22', matchKeys: ['button22'], primaryCode: 'button22' },
          { label: 'Flaps Down', shortTag: 'B23', matchKeys: ['button23'], primaryCode: 'button23' }
        ]
      },
      {
        id: 'panel_autopilot',
        title: 'EAC, RDR ALTM & Autopilot',
        subtitle: 'Base Panel (B24–B28)',
        controlType: 'switch-bank',
        anchor: { x: 43.0, y: 39.5 },
        rail: 'left',
        order: 3,
        slots: [
          { label: 'EAC Arm', shortTag: 'B24', matchKeys: ['button24'], primaryCode: 'button24' },
          { label: 'RDR ALTM', shortTag: 'B25', matchKeys: ['button25'], primaryCode: 'button25' },
          { label: 'AP Engage / Disengage', shortTag: 'B26', matchKeys: ['button26'], primaryCode: 'button26' },
          { label: 'LASTE Path (Up)', shortTag: 'B27', matchKeys: ['button27'], primaryCode: 'button27' },
          { label: 'LASTE Alt (Down)', shortTag: 'B28', matchKeys: ['button28'], primaryCode: 'button28' }
        ]
      },
      {
        id: 'mic_switch',
        title: 'MIC Switch (MS)',
        subtitle: 'Zoomed Right Grip Side (B2–B6)',
        controlType: 'hat4',
        anchor: { x: 24.5, y: 71.0 },
        rail: 'left',
        order: 4,
        slots: [
          { label: 'Push', shortTag: 'B2', matchKeys: ['button2'], primaryCode: 'button2' },
          { label: 'Up', shortTag: 'B3', matchKeys: ['button3'], primaryCode: 'button3' },
          { label: 'Forward / Right', shortTag: 'B4', matchKeys: ['button4'], primaryCode: 'button4' },
          { label: 'Down', shortTag: 'B5', matchKeys: ['button5'], primaryCode: 'button5' },
          { label: 'Aft / Left', shortTag: 'B6', matchKeys: ['button6'], primaryCode: 'button6' }
        ]
      },
      {
        id: 'speedbrake',
        title: 'Speedbrake Switch (SPD)',
        subtitle: 'Zoomed Right Grip (B7–B8)',
        controlType: 'toggle',
        anchor: { x: 26.0, y: 79.5 },
        rail: 'left',
        order: 5,
        slots: [
          { label: 'Forward (Hold)', shortTag: 'B7', matchKeys: ['button7'], primaryCode: 'button7' },
          { label: 'Aft (Momentary)', shortTag: 'B8', matchKeys: ['button8'], primaryCode: 'button8' }
        ]
      },
      {
        id: 'boat_switch',
        title: 'Boat Switch (BS)',
        subtitle: 'Zoomed Right Grip (B9–B10)',
        controlType: 'toggle',
        anchor: { x: 26.5, y: 85.5 },
        rail: 'left',
        order: 6,
        slots: [
          { label: 'Forward', shortTag: 'B9', matchKeys: ['button9'], primaryCode: 'button9' },
          { label: 'Aft', shortTag: 'B10', matchKeys: ['button10'], primaryCode: 'button10' }
        ]
      },
      {
        id: 'china_hat',
        title: 'China Hat (CH)',
        subtitle: 'Zoomed Right Grip (B11–B12)',
        controlType: 'toggle',
        anchor: { x: 26.5, y: 91.5 },
        rail: 'left',
        order: 7,
        slots: [
          { label: 'Forward', shortTag: 'B11', matchKeys: ['button11'], primaryCode: 'button11' },
          { label: 'Aft', shortTag: 'B12', matchKeys: ['button12'], primaryCode: 'button12' }
        ]
      },
      {
        id: 'panel_engine',
        title: 'Engine Fuel Flow & Operate',
        subtitle: 'Base Panel (B16–B19, B31–B32)',
        controlType: 'switch-bank',
        anchor: { x: 64.5, y: 23.5 },
        rail: 'right',
        order: 1,
        slots: [
          { label: 'Fuel Flow Left (NORM)', shortTag: 'B16', matchKeys: ['button16'], primaryCode: 'button16' },
          { label: 'Fuel Flow Right (NORM)', shortTag: 'B17', matchKeys: ['button17'], primaryCode: 'button17' },
          { label: 'Eng Oper Left Up (IGN)', shortTag: 'B31', matchKeys: ['button31'], primaryCode: 'button31' },
          { label: 'Eng Oper Left Down (MOTOR)', shortTag: 'B18', matchKeys: ['button18'], primaryCode: 'button18' },
          { label: 'Eng Oper Right Up (IGN)', shortTag: 'B32', matchKeys: ['button32'], primaryCode: 'button32' },
          { label: 'Eng Oper Right Down (MOTOR)', shortTag: 'B19', matchKeys: ['button19'], primaryCode: 'button19' }
        ]
      },
      {
        id: 'panel_apu_lg',
        title: 'APU, L/G Silence & Idle Cutoffs',
        subtitle: 'Base Panel (B20–B21, B29–B30)',
        controlType: 'switch-bank',
        anchor: { x: 58.0, y: 31.0 },
        rail: 'right',
        order: 2,
        slots: [
          { label: 'APU Start', shortTag: 'B20', matchKeys: ['button20'], primaryCode: 'button20' },
          { label: 'L/G Warn Silence', shortTag: 'B21', matchKeys: ['button21'], primaryCode: 'button21' },
          { label: 'Throttle Idle / Off R', shortTag: 'B29', matchKeys: ['button29'], primaryCode: 'button29' },
          { label: 'Throttle Idle / Off L', shortTag: 'B30', matchKeys: ['button30'], primaryCode: 'button30' }
        ]
      },
      {
        id: 'throttle_friction',
        title: 'Friction Control Slider',
        subtitle: 'Base Panel (Slider1)',
        controlType: 'axis',
        anchor: { x: 61.5, y: 35.5 },
        rail: 'right',
        order: 3,
        slots: [
          { label: 'Friction Slider', shortTag: 'SL1', matchKeys: ['slider1', 'slider2'], primaryCode: 'slider1' }
        ]
      },
      {
        id: 'left_throttle_btn',
        title: 'Left Throttle Button (LTB)',
        subtitle: 'Zoomed Left Grip Red (B15)',
        controlType: 'button',
        anchor: { x: 64.0, y: 74.5 },
        rail: 'right',
        order: 4,
        slots: [{ label: 'Press', shortTag: 'B15', matchKeys: ['button15'], primaryCode: 'button15' }]
      },
      {
        id: 'pinky_switch',
        title: 'Pinky Switch (PS)',
        subtitle: 'Zoomed Left Grip Outer (B13–B14)',
        controlType: 'toggle',
        anchor: { x: 74.5, y: 82.5 },
        rail: 'right',
        order: 5,
        slots: [
          { label: 'Forward / Up', shortTag: 'B13', matchKeys: ['button13'], primaryCode: 'button13' },
          { label: 'Aft / Down', shortTag: 'B14', matchKeys: ['button14'], primaryCode: 'button14' }
        ]
      },
      {
        id: 'coolie_hat',
        title: 'Coolie Switch (CS)',
        subtitle: 'Zoomed Right Grip (POV Hat 1)',
        controlType: 'hat4',
        anchor: { x: 37.5, y: 70.5 },
        rail: 'bottom',
        order: 1,
        slots: [
          { label: 'Up', shortTag: '↑', matchKeys: ['hat1_up'], primaryCode: 'hat1_up' },
          { label: 'Right', shortTag: '→', matchKeys: ['hat1_right'], primaryCode: 'hat1_right' },
          { label: 'Down', shortTag: '↓', matchKeys: ['hat1_down'], primaryCode: 'hat1_down' },
          { label: 'Left', shortTag: '←', matchKeys: ['hat1_left'], primaryCode: 'hat1_left' }
        ]
      },
      {
        id: 'slew_control',
        title: 'Slew Control (SC)',
        subtitle: 'Zoomed Right Grip (B1, X/Y)',
        controlType: 'axis',
        anchor: { x: 46.0, y: 73.5 },
        rail: 'bottom',
        order: 2,
        slots: [
          { label: 'Slew Push', shortTag: 'B1', matchKeys: ['button1'], primaryCode: 'button1' },
          { label: 'Slew X Axis', shortTag: 'X', matchKeys: ['x'], primaryCode: 'x' },
          { label: 'Slew Y Axis', shortTag: 'Y', matchKeys: ['y'], primaryCode: 'y' }
        ]
      }
    ]
  },
  {
    id: 'saitek-rudder-pedals',
    name: 'Saitek / Logitech G Pro Flight Rudder Pedals',
    shortName: 'Saitek Rudder Pedals',
    manufacturer: 'Saitek / Logitech',
    category: 'pedals',
    hardwareFamily: 'saitek-rudder-pedals',
    handedness: 'feet',
    defaultProductName: 'Saitek Pro Flight Rudder Pedals {076306A3-0000-0000-0000-504944564944}',
    description: '3-axis flight rudder pedals with independent Left & Right proportional toe brakes and parallel sliding rudder rail.',
    imageUrl: '/images/hardware/saitek-rudder-pedals.png',
    imageAspectRatio: '11 / 10',
    vidPids: [
      { vid: '06a3', pid: '0763' },
      { vid: '06a3', pid: '0764' }
    ],
    namePatterns: [
      /saitek.*rudder/i,
      /saitek.*pedal/i,
      /pro\s*flight.*(combat\s*)?rudder\s*pedals/i,
      /logitech.*rudder\s*pedals/i
    ],
    controls: [
      {
        id: 'left_toe_brake',
        title: 'Left Toe Brake',
        subtitle: 'X Axis (Differential Left)',
        controlType: 'axis',
        anchor: { x: 18.0, y: 30.0 },
        rail: 'left',
        order: 1,
        slots: [
          {
            label: 'Left Pedal Press',
            shortTag: 'X',
            matchKeys: ['x', 'rotx', 'slider1'],
            primaryCode: 'x'
          }
        ]
      },
      {
        id: 'right_toe_brake',
        title: 'Right Toe Brake',
        subtitle: 'Y Axis (Differential Right)',
        controlType: 'axis',
        anchor: { x: 82.0, y: 30.0 },
        rail: 'right',
        order: 1,
        slots: [
          {
            label: 'Right Pedal Press',
            shortTag: 'Y',
            matchKeys: ['y', 'roty', 'slider2'],
            primaryCode: 'y'
          }
        ]
      },
      {
        id: 'rudder_axis',
        title: 'Rudder Slide Axis',
        subtitle: 'RotZ / Z Axis (Left ↔ Right Slide)',
        controlType: 'axis',
        anchor: { x: 50.0, y: 41.0 },
        rail: 'bottom',
        order: 1,
        slots: [
          {
            label: 'Main Rudder Slide',
            shortTag: 'RZ',
            matchKeys: ['rotz', 'z', 'yaw', 'roll'],
            primaryCode: 'rotz'
          }
        ]
      }
    ]
  }
];

export function getVisualTemplateById(id: JoystickLayoutId): JoystickVisualTemplate | undefined {
  return JOYSTICK_VISUAL_TEMPLATES.find(t => t.id === id);
}

/**
 * Returns all visual templates sharing the same electrical/DirectInput hardware family.
 */
export function getTemplatesByHardwareFamily(familyId: HardwareFamilyId): JoystickVisualTemplate[] {
  return JOYSTICK_VISUAL_TEMPLATES.filter(t => t.hardwareFamily === familyId);
}

/**
 * Collects all verified DirectInput hardwareKey tokens (lowercase) exposed by a visual template.
 */
export function getValidHardwareKeysForTemplate(templateId: JoystickLayoutId): Set<string> {
  const tpl = getVisualTemplateById(templateId);
  const keys = new Set<string>();
  if (!tpl) return keys;
  for (const ctrl of tpl.controls) {
    for (const slot of ctrl.slots) {
      keys.add(slot.primaryCode.toLowerCase());
      for (const mk of slot.matchKeys) {
        keys.add(mk.toLowerCase());
      }
    }
  }
  return keys;
}

/**
 * Collects all verified DirectInput hardwareKey tokens for an electrical hardware family.
 */
export function getValidHardwareKeysForFamily(familyId: HardwareFamilyId): Set<string> {
  const keys = new Set<string>();
  for (const tpl of getTemplatesByHardwareFamily(familyId)) {
    for (const key of getValidHardwareKeysForTemplate(tpl.id)) {
      keys.add(key);
    }
  }
  return keys;
}

/**
 * Evaluates compatibility between a ControllerModule and a user's physical controller variant.
 * Accounts for identical underlying hardware with physical form-factor differences
 * (e.g. VKB Gladiator NXT EVO Left vs VKB Gladiator NXT EVO Omni-Throttle OTA).
 */
export function getHardwareFamilyCompatibility(
  module: Pick<ControllerModule, 'hardwareFamily' | 'preferredVariantId' | 'compatibleVariantIds'>,
  targetVariantId: JoystickLayoutId
): HardwareCompatibilityLevel {
  if (module.preferredVariantId === targetVariantId) {
    return 'exact';
  }
  if (module.compatibleVariantIds.includes(targetVariantId)) {
    return 'same-family';
  }
  const targetTpl = getVisualTemplateById(targetVariantId);
  if (!targetTpl || targetTpl.hardwareFamily !== module.hardwareFamily) {
    return 'incompatible';
  }
  const preferredTpl = getVisualTemplateById(module.preferredVariantId as JoystickLayoutId);
  if (preferredTpl && preferredTpl.handedness === targetTpl.handedness) {
    return 'same-family';
  }
  return 'same-family-handed';
}

/**
 * Matches a Star Citizen XML Joystick device (by productName/displayName or USB VID:PID)
 * to one of the registered visual hardware chart templates.
 */
export function matchDeviceToVisualTemplate(device: {
  productName?: string;
  displayName?: string;
  vidPid?: VidPid | null;
}): DeviceTemplateMatch | null {
  const candidates = [device.displayName, device.productName].filter(
    (s): s is string => Boolean(s && s.trim())
  );

  // 1. Name pattern matching first (crucial for distinguishing VKB Left SCG vs VKB Left Omni-Throttle OTA)
  for (const template of JOYSTICK_VISUAL_TEMPLATES) {
    for (const candidate of candidates) {
      if (template.namePatterns.some(rx => rx.test(candidate))) {
        return { template, matchReason: 'name' };
      }
    }
  }

  // 2. USB VID:PID exact matching
  if (device.vidPid) {
    const vid = device.vidPid.vid.toLowerCase();
    const pid = device.vidPid.pid.toLowerCase();
    for (const template of JOYSTICK_VISUAL_TEMPLATES) {
      if (template.vidPids.some(vp => vp.vid === vid && vp.pid === pid)) {
        return { template, matchReason: 'vidpid' };
      }
    }
  }

  return null;
}
