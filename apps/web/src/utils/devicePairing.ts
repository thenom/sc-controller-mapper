import type { ActionMapsDocument, JoystickDeviceOption } from '@sc-mapping/shared-types';

export interface VidPid {
  vid: string;
  pid: string;
}

export interface ResolvedJoystickDevice extends JoystickDeviceOption {
  /** Clean product name with trailing {GUID} stripped for concise UI badges */
  displayName: string;
  /** True when jsX_ bindings exist in <actionmap> without an explicit <options type="joystick"> block */
  isOrphan: boolean;
  /** Total active (non-empty) bindings referencing this jsX instance */
  bindingCount: number;
  /** 1-based row position among JoyStick entries in Star Citizen's Load Control Profile screen */
  loadScreenRow?: number;
  /** How loadScreenRow was determined */
  loadScreenSource: 'header' | 'inferred' | 'missing';
  /** Parsed USB Vendor ID + Product ID if available in ProductGUID or Product string */
  vidPid: VidPid | null;
}

export interface BrowserGamepadInfo {
  /** 0-based navigator.getGamepads() slot index */
  index: number;
  /** Raw gamepad.id string reported by browser */
  id: string;
  /** Cleaned display name without vendor/product boilerplate */
  displayName: string;
  buttons: number;
  axes: number;
  vidPid: VidPid | null;
}

export type PairingOrigin = 'manual' | 'auto-vidpid' | 'auto-name';

export interface DevicePairingEntry {
  browserIndex: number;
  xmlInstance: number;
  origin: PairingOrigin;
}

export interface GamepadPairingSummary {
  /** Confirmed pairings: browser gamepad.index -> XML jsX instance (1-based) */
  browserToXml: Map<number, number>;
  /** Reverse lookup: XML jsX instance (1-based) -> paired browser slot & origin */
  xmlToBrowser: Map<number, DevicePairingEntry>;
  /** Browser slots that matched multiple XML devices or share identical hardware with another slot */
  ambiguousBrowserIndices: Set<number>;
  /** Connected browser slots that did not match any XML device */
  unmatchedBrowserIndices: Set<number>;
}

/**
 * Strips DirectInput {GUID}, Chromium "(Vendor: xxxx Product: xxxx)" / "(STANDARD GAMEPAD ...)",
 * and Firefox "xxxx-xxxx-" prefixes to produce a clean human-readable device name.
 */
export function formatDeviceDisplayName(rawName: string): string {
  if (!rawName) return 'Unknown Joystick';
  let cleaned = rawName
    // Strip trailing DirectInput GUID like {0200231D-0000-0000-0000-504944564944}
    .replace(/\s*\{[0-9a-fA-F-]{8,}\}\s*$/g, '')
    // Strip Chromium/Edge "(Vendor: 231d Product: 0200)" or "(STANDARD GAMEPAD Vendor: ...)"
    .replace(/\s*\([^)]*Vendor:\s*[0-9a-fA-F]{4}[^)]*Product:\s*[0-9a-fA-F]{4}[^)]*\)\s*$/i, '')
    // Strip Firefox/Linux leading "231d-0200-" prefix
    .replace(/^[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-/, '')
    .trim();

  return cleaned || rawName.trim();
}

/**
 * Extracts USB VID/PID from a Windows DirectInput ProductGUID string.
 * DirectInput encodes ProductGUID as {PPPPVVVV-0000-0000-0000-504944564944},
 * where the first 4 hex digits are PID and the next 4 hex digits are VID.
 */
export function extractVidPidFromGuid(text?: string): VidPid | null {
  if (!text) return null;
  const match = text.match(/\{?([0-9a-fA-F]{4})([0-9a-fA-F]{4})-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}\}?/);
  if (!match) return null;
  return {
    pid: match[1].toLowerCase(),
    vid: match[2].toLowerCase()
  };
}

/**
 * Extracts VID/PID from a Star Citizen XML JoystickDeviceOption (checks productGuid and productName).
 */
export function extractVidPidFromXmlDevice(
  dev: Pick<JoystickDeviceOption, 'productName' | 'productGuid'>
): VidPid | null {
  return extractVidPidFromGuid(dev.productGuid) || extractVidPidFromGuid(dev.productName);
}

/**
 * Extracts VID/PID from a browser Gamepad.id string across Chromium, Edge, Firefox, and Windows HID formats.
 */
export function extractVidPidFromBrowserId(id: string): VidPid | null {
  if (!id) return null;

  // Chromium / Edge: "VKBsim Gladiator EVO R (Vendor: 231d Product: 0200)"
  const chromiumMatch = id.match(/Vendor:\s*([0-9a-fA-F]{4})\s+Product:\s*([0-9a-fA-F]{4})/i);
  if (chromiumMatch) {
    return {
      vid: chromiumMatch[1].toLowerCase(),
      pid: chromiumMatch[2].toLowerCase()
    };
  }

  // Firefox / Linux: "231d-0200-VKBsim Gladiator EVO R"
  const firefoxMatch = id.match(/^([0-9a-fA-F]{4})-([0-9a-fA-F]{4})-/);
  if (firefoxMatch) {
    return {
      vid: firefoxMatch[1].toLowerCase(),
      pid: firefoxMatch[2].toLowerCase()
    };
  }

  // Windows HID style: "VID_044F&PID_B10A"
  const hidMatch = id.match(/VID_([0-9a-fA-F]{4})&PID_([0-9a-fA-F]{4})/i);
  if (hidMatch) {
    return {
      vid: hidMatch[1].toLowerCase(),
      pid: hidMatch[2].toLowerCase()
    };
  }

  // Embedded DirectInput GUID fallback
  return extractVidPidFromGuid(id);
}

/**
 * Normalizes a device name for deterministic comparison (strips GUIDs, vendor tags, punctuation).
 */
export function normalizeDeviceName(name: string): string {
  return formatDeviceDisplayName(name)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/**
 * Extracts the 1-based joystick instance number from a Star Citizen input string
 * (handles direct inputs like "js2_button4" and chorded modifiers like "lalt+js3_hat1_up").
 */
export function extractJsInstanceFromInput(rawInput: string): number | null {
  if (!rawInput) return null;
  const match = rawInput.match(/(?:^|\+)js(\d+)_/i);
  if (!match) return null;
  const inst = parseInt(match[1], 10);
  return Number.isFinite(inst) && inst >= 1 ? inst : null;
}

/**
 * Builds the complete list of joystick devices in an ActionMapsDocument:
 * 1. Explicit <options type="joystick" instance="X"> entries
 * 2. Orphan jsX_ instances referenced in <actionmap> bindings without an <options> block
 * Also computes each device's Star Citizen "Load Control Profile" JoyStick row position
 * derived from <CustomisationUIHeader><devices> (or inferred from export order when omitted).
 */
export function resolveDocumentJoysticks(doc: ActionMapsDocument | null): ResolvedJoystickDevice[] {
  if (!doc) return [];

  const explicitMap = new Map<number, JoystickDeviceOption>();
  const explicitOrder: number[] = [];

  for (const dev of doc.devices) {
    if (dev.type === 'joystick') {
      if (!explicitMap.has(dev.instance)) {
        explicitOrder.push(dev.instance);
      }
      explicitMap.set(dev.instance, dev);
    }
  }

  // Count active bindings per jsX instance and discover orphan instances
  const bindingCounts = new Map<number, number>();
  const allInstances = new Set<number>(explicitOrder);

  for (const group of Object.values(doc.actionMaps)) {
    for (const action of Object.values(group.actions)) {
      for (const inp of action.inputs || []) {
        const trimmed = (inp.input || '').trim();
        if (!trimmed || !inp.hardwareKey || trimmed.endsWith('_')) continue;

        let inst = extractJsInstanceFromInput(trimmed);
        if (inst === null && inp.devicePrefix) {
          const prefMatch = inp.devicePrefix.match(/^js(\d+)$/i);
          if (prefMatch) {
            inst = parseInt(prefMatch[1], 10);
          }
        }

        if (inst !== null && inst >= 1) {
          allInstances.add(inst);
          bindingCounts.set(inst, (bindingCounts.get(inst) || 0) + 1);
        }
      }
    }
  }

  // Derive Star Citizen "Load Control Profile" JoyStick row mapping from <CustomisationUIHeader><devices>
  const headerRowByInstance = new Map<number, number>();
  const hasExplicitHeaderDevices = Boolean(
    doc.customisationUIHeader &&
    Array.isArray(doc.customisationUIHeader.devices) &&
    doc.customisationUIHeader.devices.some(d => d.type === 'joystick')
  );

  if (hasExplicitHeaderDevices && doc.customisationUIHeader) {
    let row = 0;
    for (const dev of doc.customisationUIHeader.devices) {
      if (dev.type === 'joystick') {
        row += 1;
        if (!headerRowByInstance.has(dev.instance)) {
          headerRowByInstance.set(dev.instance, row);
        }
      }
    }
  }

  const inferredRowByInstance = new Map<number, number>();
  if (!hasExplicitHeaderDevices) {
    explicitOrder.forEach((inst, idx) => {
      inferredRowByInstance.set(inst, idx + 1);
    });
  }

  const resolved: ResolvedJoystickDevice[] = [];
  const sortedInstances = Array.from(allInstances).sort((a, b) => a - b);

  for (const inst of sortedInstances) {
    const explicit = explicitMap.get(inst);
    const bindingCount = bindingCounts.get(inst) || 0;

    let loadScreenRow: number | undefined;
    let loadScreenSource: 'header' | 'inferred' | 'missing';

    if (hasExplicitHeaderDevices) {
      const hdrRow = headerRowByInstance.get(inst);
      if (hdrRow !== undefined) {
        loadScreenRow = hdrRow;
        loadScreenSource = 'header';
      } else {
        loadScreenSource = 'missing';
      }
    } else if (inferredRowByInstance.has(inst)) {
      loadScreenRow = inferredRowByInstance.get(inst);
      loadScreenSource = 'inferred';
    } else {
      loadScreenSource = 'missing';
    }

    if (explicit) {
      resolved.push({
        ...explicit,
        displayName: formatDeviceDisplayName(explicit.productName),
        isOrphan: false,
        bindingCount,
        loadScreenRow,
        loadScreenSource,
        vidPid: extractVidPidFromXmlDevice(explicit)
      });
    } else {
      const synthName = `Unregistered Device (js${inst})`;
      resolved.push({
        type: 'joystick',
        instance: inst,
        productName: synthName,
        inversions: {},
        displayName: synthName,
        isOrphan: true,
        bindingCount,
        loadScreenRow,
        loadScreenSource,
        vidPid: null
      });
    }
  }

  return resolved;
}

/**
 * Looks up the XML device name for a Star Citizen input string (e.g. "js2_button4" or "lalt+js2_button4").
 */
export function getDeviceContextForInput(
  rawInput: string,
  devices: ResolvedJoystickDevice[]
): { instance: number; displayName: string; fullName: string; isOrphan: boolean } | null {
  const inst = extractJsInstanceFromInput(rawInput);
  if (inst === null) return null;
  const dev = devices.find(d => d.instance === inst);
  if (!dev) {
    return {
      instance: inst,
      displayName: `Joystick ${inst}`,
      fullName: `Joystick ${inst}`,
      isOrphan: true
    };
  }
  return {
    instance: inst,
    displayName: dev.displayName,
    fullName: dev.productName,
    isOrphan: dev.isOrphan
  };
}

/**
 * Automatically pairs connected browser gamepads to XML jsX instances when unambiguous,
 * respecting any manual user overrides first.
 *
 * Matching precedence:
 * 1. Explicit manual overrides (user clicked "Identify / Press Button" or picked from dropdown)
 * 2. Exact VID+PID match (only when 1 browser gamepad matches 1 XML device — identical dual sticks stay ambiguous)
 * 3. Normalized product name match (only when 1-to-1 unambiguous)
 */
export function autoPairBrowserGamepads(
  browserGamepads: BrowserGamepadInfo[],
  xmlDevices: ResolvedJoystickDevice[],
  manualOverrides: Map<number, number> = new Map()
): GamepadPairingSummary {
  const browserToXml = new Map<number, number>();
  const xmlToBrowser = new Map<number, DevicePairingEntry>();
  const ambiguousBrowserIndices = new Set<number>();
  const unmatchedBrowserIndices = new Set<number>();

  const connectedBrowserSet = new Set(browserGamepads.map(g => g.index));
  const validXmlSet = new Set(xmlDevices.map(d => d.instance));
  const claimedBrowser = new Set<number>();
  const claimedXml = new Set<number>();

  // 1. Apply valid manual overrides (1-to-1)
  for (const [bIdx, xmlInst] of manualOverrides.entries()) {
    if (!connectedBrowserSet.has(bIdx) || !validXmlSet.has(xmlInst)) continue;
    if (claimedBrowser.has(bIdx) || claimedXml.has(xmlInst)) continue;

    browserToXml.set(bIdx, xmlInst);
    xmlToBrowser.set(xmlInst, { browserIndex: bIdx, xmlInstance: xmlInst, origin: 'manual' });
    claimedBrowser.add(bIdx);
    claimedXml.add(xmlInst);
  }

  // 2. Pass 1: Unambiguous VID+PID matching
  const remBrowsersAfterManual = browserGamepads.filter(g => !claimedBrowser.has(g.index));
  const remXmlAfterManual = xmlDevices.filter(d => !claimedXml.has(d.instance));

  const browsersByVidPid = new Map<string, BrowserGamepadInfo[]>();
  for (const gp of remBrowsersAfterManual) {
    if (!gp.vidPid) continue;
    const key = `${gp.vidPid.vid}:${gp.vidPid.pid}`;
    const list = browsersByVidPid.get(key) || [];
    list.push(gp);
    browsersByVidPid.set(key, list);
  }

  const xmlByVidPid = new Map<string, ResolvedJoystickDevice[]>();
  for (const dev of remXmlAfterManual) {
    if (!dev.vidPid) continue;
    const key = `${dev.vidPid.vid}:${dev.vidPid.pid}`;
    const list = xmlByVidPid.get(key) || [];
    list.push(dev);
    xmlByVidPid.set(key, list);
  }

  for (const [key, bList] of browsersByVidPid.entries()) {
    const xList = xmlByVidPid.get(key);
    if (!xList || xList.length === 0) continue;

    if (bList.length === 1 && xList.length === 1) {
      const gp = bList[0];
      const dev = xList[0];
      browserToXml.set(gp.index, dev.instance);
      xmlToBrowser.set(dev.instance, {
        browserIndex: gp.index,
        xmlInstance: dev.instance,
        origin: 'auto-vidpid'
      });
      claimedBrowser.add(gp.index);
      claimedXml.add(dev.instance);
    } else {
      // Multiple identical sticks share the same VID+PID — require manual identification
      for (const gp of bList) {
        ambiguousBrowserIndices.add(gp.index);
      }
    }
  }

  // 3. Pass 2: Unambiguous normalized product name matching (for devices without GUID or non-matching GUID)
  const remBrowsersForName = browserGamepads.filter(
    g => !claimedBrowser.has(g.index) && !ambiguousBrowserIndices.has(g.index)
  );
  const remXmlForName = xmlDevices.filter(d => !claimedXml.has(d.instance) && !d.isOrphan);

  const namesMatch = (normA: string, normB: string): boolean => {
    if (!normA || !normB) return false;
    if (normA === normB) return true;
    // Allow substring match when both names are descriptive (>= 5 chars)
    if (normA.length >= 5 && normB.length >= 5) {
      return normA.includes(normB) || normB.includes(normA);
    }
    return false;
  };

  // Build bipartite match adjacency between remaining browser gamepads and remaining XML devices
  const browserCandidates = new Map<number, ResolvedJoystickDevice[]>();
  const xmlCandidates = new Map<number, BrowserGamepadInfo[]>();

  for (const gp of remBrowsersForName) {
    const normGp = normalizeDeviceName(gp.id);
    for (const dev of remXmlForName) {
      const normDev = normalizeDeviceName(dev.productName);
      if (namesMatch(normGp, normDev)) {
        const bArr = browserCandidates.get(gp.index) || [];
        bArr.push(dev);
        browserCandidates.set(gp.index, bArr);

        const xArr = xmlCandidates.get(dev.instance) || [];
        xArr.push(gp);
        xmlCandidates.set(dev.instance, xArr);
      }
    }
  }

  for (const gp of remBrowsersForName) {
    const matchedDevs = browserCandidates.get(gp.index) || [];
    if (matchedDevs.length === 1) {
      const dev = matchedDevs[0];
      const competingBrowsers = xmlCandidates.get(dev.instance) || [];
      if (competingBrowsers.length === 1) {
        browserToXml.set(gp.index, dev.instance);
        xmlToBrowser.set(dev.instance, {
          browserIndex: gp.index,
          xmlInstance: dev.instance,
          origin: 'auto-name'
        });
        claimedBrowser.add(gp.index);
        claimedXml.add(dev.instance);
      } else {
        ambiguousBrowserIndices.add(gp.index);
      }
    } else if (matchedDevs.length > 1) {
      ambiguousBrowserIndices.add(gp.index);
    }
  }

  // 4. Mark any remaining connected browser gamepads as unmatched
  for (const gp of browserGamepads) {
    if (!claimedBrowser.has(gp.index) && !ambiguousBrowserIndices.has(gp.index)) {
      unmatchedBrowserIndices.add(gp.index);
    }
  }

  return {
    browserToXml,
    xmlToBrowser,
    ambiguousBrowserIndices,
    unmatchedBrowserIndices
  };
}

/**
 * Returns true if any device in hardwareMapping is mapped to a different target instance.
 */
export function hasActiveHardwareSwaps(mapping?: Map<number, number>): boolean {
  if (!mapping || mapping.size === 0) return false;
  for (const [src, dst] of mapping.entries()) {
    if (src !== dst) return true;
  }
  return false;
}

/**
 * Returns sorted list of active swaps ({ from, to } where from !== to).
 */
export function getSwapSummaryPairs(mapping?: Map<number, number>): Array<{ from: number; to: number }> {
  if (!mapping) return [];
  const pairs: Array<{ from: number; to: number }> = [];
  for (const [from, to] of mapping.entries()) {
    if (from !== to) {
      pairs.push({ from, to });
    }
  }
  return pairs.sort((a, b) => a.from - b.from);
}

/**
 * Builds a BrowserGamepadInfo object from an HTML5 Gamepad instance.
 */
export function toBrowserGamepadInfo(gp: Pick<Gamepad, 'index' | 'id' | 'buttons' | 'axes'>): BrowserGamepadInfo {
  return {
    index: gp.index,
    id: gp.id,
    displayName: formatDeviceDisplayName(gp.id),
    buttons: gp.buttons.length,
    axes: gp.axes.length,
    vidPid: extractVidPidFromBrowserId(gp.id)
  };
}
