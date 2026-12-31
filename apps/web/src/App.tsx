import React, { useState, useMemo, useEffect } from 'react';
import {
  ActionMapsParser,
  ActionMapsExporter,
  LocalizationMerger,
  extractModuleFromDocument,
  GAME_METADATA
} from '@sc-mapping/parser';
import {
  ConflictResolver,
  ConflictSeverity
} from '@sc-mapping/resolver';
import type {
  ActionMapsDocument,
  JoystickDeviceOption,
  ActionBinding,
  BindingInput,
  ConflictDetails,
  ControllerModule,
  SavedRigPreset
} from '@sc-mapping/shared-types';
import { DeviceRack } from './components/DeviceRack';
import { ConflictViewer } from './components/ConflictViewer';
import { BindingTable } from './components/BindingTable';
import { BindingEditorModal } from './components/BindingEditorModal';
import { HardwareInspector } from './components/HardwareInspector';
import { HardwareGeneratorModal } from './components/HardwareGeneratorModal';
import { JoystickVisualMapModal } from './components/JoystickVisualMapModal';
import { GuideOverlayModal, type GuideSectionId } from './components/GuideOverlayModal';
import {
  RigCombiner,
  DEFAULT_COMBINER_WORKBENCH,
  type CombinerWorkbenchState
} from './components/RigCombiner';
import { ExtractModuleModal } from './components/ExtractModuleModal';
import { WorkspaceBar } from './components/WorkspaceBar';
import { defaultModuleCatalogProvider } from './utils/moduleCatalogProvider';
import { validateProfileName } from './utils/profileNameValidation';
import { evaluateWorkspaceErgonomics } from './utils/ergonomicsEvaluator';
import {
  getTemplatesByHardwareFamily,
  matchDeviceToVisualTemplate
} from './data/joystickLayouts';
import { SupporterFuelBadge } from './components/MonetizationSlot';
import { ReferralCodeCard } from './components/ReferralCodeCard';
import { useGamepadListener } from './hooks/useGamepadListener';
import { useBrowserGamepads } from './hooks/useBrowserGamepads';
import { useWebMCP } from './hooks/useWebMCP';
import {
  resolveDocumentJoysticks,
  autoPairBrowserGamepads,
  hasActiveHardwareSwaps,
  getSwapSummaryPairs,
  type ResolvedJoystickDevice
} from './utils/devicePairing';
import {
  Upload,
  Download,
  Cpu,
  Database,
  RefreshCw,
  Sparkles,
  Gamepad2,
  Table,
  ShieldAlert,
  Crosshair,
  Layers,
  CheckCircle2,
  AlertTriangle,
  AlertOctagon,
  Info,
  ShieldCheck,
  Terminal,
  Bug,
  ExternalLink,
  ArrowRightLeft,
  Eye,
  BookOpen,
  Compass,
  Combine,
  X
} from 'lucide-react';

const SAMPLE_XML = `<?xml version="1.0" encoding="utf-8"?>
<ActionMaps version="1" optionsVersion="2" rebindVersion="2" profileName="dual_vkb_evo_scm">
  <options type="joystick" instance="1" Product="VKBsim Gladiator EVO R">
    <invert axis="pitch" val="1"/>
    <invert axis="throttle" val="0"/>
  </options>
  <options type="joystick" instance="2" Product="VKBsim Gladiator EVO L">
  </options>
  <actionmap name="spaceship_movement">
    <action name="v_pitch">
      <rebind input="js1_pitch"/>
      <addbind input="js2_rotx" activationMode="press"/>
    </action>
    <action name="v_yaw">
      <rebind input="js1_yaw"/>
    </action>
    <action name="v_roll">
      <rebind input="js1_roll"/>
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
    <action name="v_toggle_qdrive_engagement">
      <rebind input="js1_button3" activationMode="press"/>
    </action>
    <action name="v_master_mode_cycle">
      <rebind input="js1_button3" activationMode="press"/>
    </action>
  </actionmap>
  <actionmap name="spaceship_weapons">
    <action name="v_attack_group1">
      <rebind input="js1_button1" activationMode="press"/>
    </action>
  </actionmap>
  <actionmap name="player">
    <action name="attack1">
      <rebind input="js1_button1" activationMode="press"/>
    </action>
  </actionmap>
</ActionMaps>`;

const ACTIVE_WORKSPACE_STORAGE_NAME = 'scbind.activeWorkspace.v1';

function buildDefaultSampleDocument(): ActionMapsDocument | null {
  try {
    const parsed = ActionMapsParser.parseXML(SAMPLE_XML);
    const merger = new LocalizationMerger();
    merger.loadDictionary({
      'v_pitch': 'Pitch (Elevator)',
      'v_yaw': 'Yaw (Rudder)',
      'v_roll': 'Roll (Ailerons)',
      'v_boost': 'Engine Boost / Afterburner',
      'v_space_brake': 'Space Brake',
      'v_eject': 'Emergency Ejection',
      'v_toggle_headlights': 'Exterior Ship Lights',
      'v_attack_group1': 'Primary Weapon Group 1'
    });
    merger.enrichDocument(parsed);
    return parsed;
  } catch {
    return null;
  }
}

function buildBlankWorkspaceDocument(): ActionMapsDocument {
  return {
    version: 1,
    optionsVersion: 2,
    rebindVersion: 2,
    profileName: 'Custom_Workspace',
    customisationUIHeader: {
      label: 'Custom_Workspace',
      description: 'Blank Star Citizen workspace',
      image: '',
      devices: [
        { type: 'keyboard', instance: 1 },
        { type: 'mouse', instance: 1 }
      ],
      categories: [
        '@ui_CCSeatGeneral',
        '@ui_CCSpaceFlight',
        '@ui_CCTurrets',
        '@ui_CGLightControllerDesc',
        '@ui_CCFPS',
        '@ui_CCVehicle',
        '@ui_CGEASpectator',
        '@ui_CGUIGeneral',
        '@ui_CGOpticalTracking',
        '@ui_CGInteraction'
      ]
    },
    devices: [
      { type: 'keyboard', instance: 1 },
      { type: 'mouse', instance: 1 }
    ],
    actionMaps: {}
  };
}

function loadSavedActiveWorkspace(): { doc: ActionMapsDocument | null; source: string } | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(ACTIVE_WORKSPACE_STORAGE_NAME);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { doc?: ActionMapsDocument; source?: string };
    if (parsed && parsed.doc && typeof parsed.doc.profileName === 'string' && parsed.doc.actionMaps) {
      return {
        doc: parsed.doc,
        source: parsed.source || 'Saved Workspace'
      };
    }
  } catch {
    // Ignore storage access or parse errors
  }
  return null;
}

function buildWorkspaceSlotModules(
  targetDoc: ActionMapsDocument | null,
  devices: ResolvedJoystickDevice[]
): ControllerModule[] {
  if (!targetDoc || devices.length === 0) return [];
  return devices.map(dev => {
    const match = matchDeviceToVisualTemplate(dev);
    const family = match ? match.template.hardwareFamily : 'generic-joystick';
    const preferredVariantId = match ? match.template.id : 'generic-joystick';
    const compatibleVariantIds =
      family !== 'generic-joystick'
        ? getTemplatesByHardwareFamily(family).map(v => v.id)
        : ['generic-joystick'];

    const extracted = extractModuleFromDocument(targetDoc, dev.instance, {
      id: `workspace-current-js${dev.instance}`,
      name: `${dev.displayName || dev.productName} (Workspace js${dev.instance})`,
      description: `Imported from active workspace "${targetDoc.profileName || 'Custom'}" (js${dev.instance}).`,
      role: 'custom',
      hardwareFamily: family,
      preferredVariantId,
      compatibleVariantIds,
      source: 'workspace-current',
      author: 'Active Workspace'
    });

    return {
      ...extracted,
      source: 'workspace-current',
      status: 'complete'
    };
  });
}

function buildWorkbenchFromDocument(
  targetDoc: ActionMapsDocument,
  devices: ResolvedJoystickDevice[]
): CombinerWorkbenchState {
  const rawName = (targetDoc.profileName || '').trim();
  const safeName = validateProfileName(rawName).valid ? rawName : 'Imported_Rig';
  return {
    profileName: safeName,
    slots: devices.map((dev, idx) => {
      const match = matchDeviceToVisualTemplate(dev);
      return {
        uid: `ws-slot-${dev.instance}-${Date.now()}-${idx}`,
        slotInstance: idx + 1,
        moduleId: `workspace-current-js${dev.instance}`,
        targetVariantId: match ? match.template.id : 'generic-joystick'
      };
    }),
    overlapResolutions: {}
  };
}

export const App: React.FC = () => {
  const initialWorkspace = useMemo(() => loadSavedActiveWorkspace(), []);
  const [doc, setDoc] = useState<ActionMapsDocument | null>(() =>
    initialWorkspace ? initialWorkspace.doc : buildDefaultSampleDocument()
  );

  const [activeTab, setActiveTab] = useState<'matrix' | 'inspector' | 'conflicts' | 'combiner'>('matrix');
  const [hardwareMapping, setHardwareMapping] = useState<Map<number, number>>(new Map());
  const [previewRemapped, setPreviewRemapped] = useState<boolean>(false);
  const [manualGamepadPairing, setManualGamepadPairing] = useState<Map<number, number>>(new Map());
  const [pairingTargetJs, setPairingTargetJs] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [isListeningMode, setIsListeningMode] = useState(false);
  const [lastDetectedInput, setLastDetectedInput] = useState<string | null>(null);
  const [isLoadingLive, setIsLoadingLive] = useState(false);
  const [daemonStatus, setDaemonStatus] = useState<string | null>(null);
  const [activePreset, setActivePreset] = useState<string>(() =>
    initialWorkspace ? initialWorkspace.source : 'Dual VKB EVO Sample'
  );
  const [deviceScope, setDeviceScope] = useState<string>('js'); // Default to joysticks
  const [inspectorDeviceIndex, setInspectorDeviceIndex] = useState<number>(0);
  const [inspectorSelectedInput, setInspectorSelectedInput] = useState<string | null>(null);

  // Game Version & Suite Versioning State (automatically sourced synchronously from daemon-extracted GAME_METADATA)
  const [gameVersion, setGameVersion] = useState<string>(GAME_METADATA.gameVersion);
  const [gameBranch, setGameBranch] = useState<string>(GAME_METADATA.gameBranch);
  const [gameBuildDate, setGameBuildDate] = useState<string>(GAME_METADATA.gameBuildDate);
  const suiteVersion = '1.0.0';
  const appLastUpdated = typeof __APP_LAST_UPDATED__ !== 'undefined'
    ? __APP_LAST_UPDATED__
    : new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: '2-digit', timeZone: 'UTC' });
  const [isVersionInfoOpen, setIsVersionInfoOpen] = useState(false);

  // Hardware Generator / Submission Studio Modal State
  const [isHardwareStudioOpen, setIsHardwareStudioOpen] = useState(false);
  const [visualMapDeviceInstance, setVisualMapDeviceInstance] = useState<number | null>(null);
  const [extractModuleDeviceInstance, setExtractModuleDeviceInstance] = useState<number | null>(null);
  const [combinerVisualPreview, setCombinerVisualPreview] = useState<{
    doc: ActionMapsDocument;
    device: ResolvedJoystickDevice;
  } | null>(null);
  const [catalogModules, setCatalogModules] = useState<ControllerModule[]>(() =>
    defaultModuleCatalogProvider.listModules()
  );
  const [savedRigs, setSavedRigs] = useState<SavedRigPreset[]>(() =>
    defaultModuleCatalogProvider.listSavedRigs()
  );
  const [combinerWorkbench, setCombinerWorkbench] = useState<CombinerWorkbenchState>(() => {
    try {
      const raw = window.localStorage.getItem('scbind.combinerWorkbench.v1');
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<CombinerWorkbenchState>;
        if (parsed && Array.isArray(parsed.slots) && typeof parsed.profileName === 'string') {
          return {
            profileName: parsed.profileName,
            slots: parsed.slots,
            overlapResolutions: parsed.overlapResolutions || {}
          };
        }
      }
    } catch {
      // Ignore storage access errors and fall back to default workbench
    }
    return DEFAULT_COMBINER_WORKBENCH;
  });
  const handleCombinerWorkbenchChange = (
    updater:
      | CombinerWorkbenchState
      | ((prev: CombinerWorkbenchState) => CombinerWorkbenchState)
  ) => {
    setCombinerWorkbench(prev => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      try {
        window.localStorage.setItem('scbind.combinerWorkbench.v1', JSON.stringify(next));
      } catch {
        // Ignore storage quota or private-mode errors
      }
      return next;
    });
  };
  const [isContributorToolsOpen, setIsContributorToolsOpen] = useState(false);
  const [isPrivacyModalOpen, setIsPrivacyModalOpen] = useState(false);
  const [guideSection, setGuideSection] = useState<GuideSectionId | null>(null);
  const [isDisclaimerDismissed, setIsDisclaimerDismissed] = useState(false);

  // Modal State for Interactive Binding Editor
  const [editingTarget, setEditingTarget] = useState<{
    mapName: string;
    action: ActionBinding;
  } | null>(null);

  // Extract Joysticks from parsed Document (explicit <options> + synthesized orphan jsX_ bindings)
  const joystickDevices = useMemo<ResolvedJoystickDevice[]>(() => {
    return resolveDocumentJoysticks(doc);
  }, [doc]);

  // Synthesize live ephemeral modules for every joystick in the active workspace
  // so Rig Combiner can reflect imported XMLs, swap single sticks, or add new hardware.
  const workspaceSlotModules = useMemo<ControllerModule[]>(() => {
    return buildWorkspaceSlotModules(doc, joystickDevices);
  }, [doc, joystickDevices]);

  const combinerModules = useMemo<ControllerModule[]>(() => {
    return [...workspaceSlotModules, ...catalogModules];
  }, [workspaceSlotModules, catalogModules]);

  const workspaceErgonomics = useMemo(() => {
    return evaluateWorkspaceErgonomics(doc, joystickDevices);
  }, [doc, joystickDevices]);

  const visualMapDevice = useMemo<ResolvedJoystickDevice | null>(() => {
    if (combinerVisualPreview) return combinerVisualPreview.device;
    if (visualMapDeviceInstance === null) return null;
    return joystickDevices.find(d => d.instance === visualMapDeviceInstance) ?? null;
  }, [joystickDevices, visualMapDeviceInstance, combinerVisualPreview]);

  const extractModuleDevice = useMemo<ResolvedJoystickDevice | null>(() => {
    if (extractModuleDeviceInstance === null) return null;
    return joystickDevices.find(d => d.instance === extractModuleDeviceInstance) ?? null;
  }, [joystickDevices, extractModuleDeviceInstance]);

  const handleSaveLocalModule = (mod: ControllerModule) => {
    const result = defaultModuleCatalogProvider.saveLocalModule(mod);
    setCatalogModules(defaultModuleCatalogProvider.listModules());
    return result;
  };

  const handleDeleteLocalModule = (id: string) => {
    defaultModuleCatalogProvider.deleteLocalModule(id);
    setCatalogModules(defaultModuleCatalogProvider.listModules());
  };

  const handleSaveRigPreset = (rig: SavedRigPreset) => {
    defaultModuleCatalogProvider.saveRig(rig);
    setSavedRigs(defaultModuleCatalogProvider.listSavedRigs());
  };

  const handleDeleteRigPreset = (id: string) => {
    defaultModuleCatalogProvider.deleteRig(id);
    setSavedRigs(defaultModuleCatalogProvider.listSavedRigs());
  };

  const handleLoadCombinedDocument = (combinedDoc: ActionMapsDocument, label: string) => {
    setDoc(combinedDoc);
    setHardwareMapping(new Map());
    setPreviewRemapped(false);
    setActivePreset(label);
    handleCombinerWorkbenchChange(prev => ({
      ...prev,
      slots: prev.slots.map(s =>
        s.moduleId.startsWith('workspace-current-js')
          ? { ...s, moduleId: `workspace-current-js${s.slotInstance}` }
          : s
      )
    }));
    setActiveTab('matrix');
  };

  const handleRenameWorkspace = (nextName: string) => {
    setDoc(prev => {
      if (!prev) return prev;
      return {
        ...prev,
        profileName: nextName,
        customisationUIHeader: prev.customisationUIHeader
          ? { ...prev.customisationUIHeader, label: nextName }
          : prev.customisationUIHeader
      };
    });
  };

  const handleClearWorkspace = () => {
    setDoc(buildBlankWorkspaceDocument());
    setHardwareMapping(new Map());
    setPreviewRemapped(false);
    setManualGamepadPairing(new Map());
    setPairingTargetJs(null);
    setActivePreset('Blank Workspace');
    handleCombinerWorkbenchChange(prev =>
      prev.slots.some(s => s.moduleId.startsWith('workspace-current-js'))
        ? {
            ...prev,
            slots: prev.slots
              .filter(s => !s.moduleId.startsWith('workspace-current-js'))
              .map((s, idx) => ({ ...s, slotInstance: idx + 1 }))
          }
        : prev
    );
  };

  const handleResetToSampleWorkspace = () => {
    const sample = buildDefaultSampleDocument();
    setDoc(sample);
    setHardwareMapping(new Map());
    setPreviewRemapped(false);
    setManualGamepadPairing(new Map());
    setPairingTargetJs(null);
    setActivePreset('Dual VKB EVO Sample');
  };

  // Persist active workspace locally so work-in-progress survives page reloads
  useEffect(() => {
    if (!doc) return;
    try {
      window.localStorage.setItem(
        ACTIVE_WORKSPACE_STORAGE_NAME,
        JSON.stringify({ doc, source: activePreset })
      );
    } catch {
      // Ignore storage quota or private-mode errors
    }
  }, [doc, activePreset]);

  // Manual Browser-to-XML Gamepad Pairing handlers
  const handleManualPair = (browserIndex: number, xmlInstance: number) => {
    setManualGamepadPairing(prev => {
      const next = new Map(prev);
      for (const [bIdx, xInst] of next.entries()) {
        if (xInst === xmlInstance || bIdx === browserIndex) {
          next.delete(bIdx);
        }
      }
      next.set(browserIndex, xmlInstance);
      return next;
    });
  };

  const handleClearPairing = (xmlInstance: number) => {
    setManualGamepadPairing(prev => {
      const next = new Map(prev);
      for (const [bIdx, xInst] of next.entries()) {
        if (xInst === xmlInstance) {
          next.delete(bIdx);
        }
      }
      return next;
    });
  };

  // Track live connected browser gamepads & support one-click "Identify / Press Button" capture
  const { connectedGamepads } = useBrowserGamepads({
    pairingTargetJs,
    onGamepadIdentified: (browserIdx, xmlInstance) => {
      handleManualPair(browserIdx, xmlInstance);
      setPairingTargetJs(null);
    }
  });

  // Compute active browser-to-XML pairing (manual overrides + unambiguous VID/PID or name auto-matching)
  const pairingSummary = useMemo(() => {
    return autoPairBrowserGamepads(connectedGamepads, joystickDevices, manualGamepadPairing);
  }, [connectedGamepads, joystickDevices, manualGamepadPairing]);

  // Swap preview summary
  const hasActiveSwaps = useMemo(() => hasActiveHardwareSwaps(hardwareMapping), [hardwareMapping]);
  const swapSummaryPairs = useMemo(() => getSwapSummaryPairs(hardwareMapping), [hardwareMapping]);
  const effectivePreviewRemapped = previewRemapped && hasActiveSwaps;

  const handleMappingChange = (nextMapping: Map<number, number>) => {
    setHardwareMapping(nextMapping);
    if (!hasActiveHardwareSwaps(nextMapping)) {
      setPreviewRemapped(false);
    }
  };

  const handleResetHardwareMapping = () => {
    const identity = new Map<number, number>();
    joystickDevices.forEach(d => identity.set(d.instance, d.instance));
    setHardwareMapping(identity);
    setPreviewRemapped(false);
  };

  // HTML5 Gamepad Listening Hook (uses active browser-to-XML pairing!)
  const { activeDevices } = useGamepadListener({
    isListening: isListeningMode,
    gamepadToXmlMap: pairingSummary.browserToXml,
    onInputDetected: (evt) => {
      setLastDetectedInput(evt.scInputString);
      setSearchQuery(evt.scInputString);
    }
  });

  // Run Conflict Audit with active device scope
  const conflictReport = useMemo(() => {
    if (!doc) return null;
    return ConflictResolver.auditDocument(doc, { deviceFilter: deviceScope });
  }, [doc, deviceScope]);

  // Total action counts
  const totalActionsCount = useMemo(() => {
    if (!doc) return 0;
    let count = 0;
    for (const group of Object.values(doc.actionMaps)) {
      count += Object.keys(group.actions).length;
    }
    return count;
  }, [doc]);

  const loadGameDataConfig = (data: any, presetName: string = 'live') => {
    if (!data.default_profile_xml) {
      throw new Error("Invalid config: missing default_profile_xml");
    }
    const parsed = ActionMapsParser.parseXML(data.default_profile_xml);
    if (data.localization && Object.keys(data.localization).length > 0) {
      const merger = new LocalizationMerger();
      merger.loadDictionary(data.localization);
      merger.enrichDocument(parsed);
    }
    if (data.game_version) setGameVersion(data.game_version);
    if (data.game_branch) setGameBranch(data.game_branch);
    if (data.game_build_date) {
      setGameBuildDate(data.game_build_date);
    } else if (data.extracted_at) {
      setGameBuildDate(new Date(data.extracted_at).toDateString());
    }
    setDoc(parsed);
    const initialMap = new Map<number, number>();
    resolveDocumentJoysticks(parsed).forEach(d => {
      initialMap.set(d.instance, d.instance);
    });
    setHardwareMapping(initialMap);
    setPreviewRemapped(false);
    setManualGamepadPairing(new Map());
    setPairingTargetJs(null);
    setActivePreset(presetName);
  };

  const handleApplyDeviceOptions = (newDevice: JoystickDeviceOption) => {
    setDoc((prevDoc) => {
      if (!prevDoc) return prevDoc;
      const nextDoc: ActionMapsDocument = JSON.parse(JSON.stringify(prevDoc));
      const existingIndex = nextDoc.devices.findIndex(
        d => d.type === 'joystick' && d.instance === newDevice.instance
      );
      if (existingIndex >= 0) {
        nextDoc.devices[existingIndex] = newDevice;
      } else {
        nextDoc.devices.push(newDevice);
      }
      return nextDoc;
    });
    setHardwareMapping((prevMap) => {
      const nextMap = new Map(prevMap);
      nextMap.set(newDevice.instance, newDevice.instance);
      return nextMap;
    });
  };

  // Load from local static /game-data.json
  const handleLoadLiveData = async () => {
    setIsLoadingLive(true);
    try {
      const res = await fetch('/game-data.json');
      if (!res.ok) throw new Error(`HTTP ${res.status}: Failed to load /game-data.json`);
      const data = await res.json();
      loadGameDataConfig(data, 'Star Citizen LIVE');
    } catch (err: any) {
      alert(`Error loading LIVE game data: ${err.message}`);
    } finally {
      setIsLoadingLive(false);
    }
  };

  // Load Sample Preset XML
  const handleLoadSamplePreset = async (fileName: string, presetName: string) => {
    setIsLoadingLive(true);
    try {
      const res = await fetch(`/samples/${fileName}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}: Could not load sample profile`);
      const xml = await res.text();
      const parsed = ActionMapsParser.parseXML(xml);
      setDoc(parsed);
      const initialMap = new Map<number, number>();
      resolveDocumentJoysticks(parsed).forEach(d => {
        initialMap.set(d.instance, d.instance);
      });
      setHardwareMapping(initialMap);
      setPreviewRemapped(false);
      setManualGamepadPairing(new Map());
      setPairingTargetJs(null);
      setActivePreset(presetName);
    } catch (err: any) {
      alert(`Error loading preset: ${err.message}`);
    } finally {
      setIsLoadingLive(false);
    }
  };

  // Sync from Go Daemon HTTP API
  const handleSyncDaemon = async () => {
    setDaemonStatus('Connecting...');
    try {
      const res = await fetch('http://127.0.0.1:8765/api/v1/game-data');
      if (!res.ok) throw new Error(`HTTP ${res.status}: Daemon returned error`);
      const data = await res.json();
      loadGameDataConfig(data, 'Daemon LIVE');
      setDaemonStatus('Connected v1.0.0');
    } catch (err: any) {
      setDaemonStatus('Offline');
      alert(`Could not connect to sc-daemon at http://127.0.0.1:8765: ${err.message}\nMake sure to run: npm run daemon:serve (or ./daemon/bin/sc-daemon --daemon)`);
    }
  };

  // File Upload Handler (.xml or .json)
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      try {
        if (file.name.endsWith('.json')) {
          const data = JSON.parse(content);
          loadGameDataConfig(data, file.name);
        } else {
          const parsed = ActionMapsParser.parseXML(content);
          setDoc(parsed);
          const resolvedDevs = resolveDocumentJoysticks(parsed);
          const initialMap = new Map<number, number>();
          resolvedDevs.forEach(d => {
            initialMap.set(d.instance, d.instance);
          });
          setHardwareMapping(initialMap);
          setPreviewRemapped(false);
          setManualGamepadPairing(new Map());
          setPairingTargetJs(null);
          setActivePreset(file.name);
          if (resolvedDevs.length > 0) {
            handleCombinerWorkbenchChange(buildWorkbenchFromDocument(parsed, resolvedDevs));
          }
        }
      } catch (err: any) {
        alert(`Error parsing file: ${err.message}`);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const workspaceNameValidation = useMemo(
    () => validateProfileName(doc?.profileName),
    [doc?.profileName]
  );

  // Export XML with device remapping applied (strictly requires a valid profile/filename)
  const handleExportXML = (): string | null => {
    if (!doc) return null;
    const validation = validateProfileName(doc.profileName);
    if (!validation.valid || !validation.exportFileName) return null;
    const xml = ActionMapsExporter.exportToXML(doc, hardwareMapping);
    const fileName = validation.exportFileName;
    const blob = new Blob([xml], { type: 'application/xml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(url);
    return fileName;
  };

  // Save modified binding inputs from modal or WebMCP (functional state update prevents batch/parallel overwrites)
  const handleSaveActionInputs = (mapName: string, actionName: string, inputs: BindingInput[], label?: string) => {
    setDoc((prevDoc) => {
      if (!prevDoc) return prevDoc;
      const nextDoc: ActionMapsDocument = JSON.parse(JSON.stringify(prevDoc));
      const existingMapKey = Object.keys(nextDoc.actionMaps).find(
        key => key.toLowerCase() === mapName.toLowerCase()
      );
      const targetMapKey = existingMapKey ?? mapName;

      if (!nextDoc.actionMaps[targetMapKey]) {
        nextDoc.actionMaps[targetMapKey] = {
          name: targetMapKey,
          actions: {}
        };
      }

      const existingActionKey = Object.keys(nextDoc.actionMaps[targetMapKey].actions).find(
        key => key.toLowerCase() === actionName.toLowerCase()
      );
      const targetActionKey = existingActionKey ?? actionName;

      if (!nextDoc.actionMaps[targetMapKey].actions[targetActionKey]) {
        nextDoc.actionMaps[targetMapKey].actions[targetActionKey] = {
          name: targetActionKey,
          label: label,
          inputs: []
        };
      }
      nextDoc.actionMaps[targetMapKey].actions[targetActionKey].inputs = inputs;
      if (label && !nextDoc.actionMaps[targetMapKey].actions[targetActionKey].label) {
        nextDoc.actionMaps[targetMapKey].actions[targetActionKey].label = label;
      }
      return nextDoc;
    });
  };

  const handleAutoFix = (conflict: ConflictDetails) => {
    if (!conflict.deprecatedAction) return;
    const targetActionNames = conflict.deprecatedAction.split(',').map(s => s.trim().toLowerCase());

    setDoc((prevDoc) => {
      if (!prevDoc) return prevDoc;
      const nextDoc: ActionMapsDocument = JSON.parse(JSON.stringify(prevDoc));
      let modified = false;

      for (const actionMap of Object.values(nextDoc.actionMaps)) {
        for (const [actName, actionObj] of Object.entries(actionMap.actions)) {
          if (targetActionNames.includes(actName.toLowerCase())) {
            const initialLen = actionObj.inputs.length;
            actionObj.inputs = actionObj.inputs.filter(
              inp => inp.input.toLowerCase() !== conflict.sharedInput.toLowerCase()
            );
            if (actionObj.inputs.length !== initialLen) {
              modified = true;
            }
          }
        }
      }

      return modified ? nextDoc : prevDoc;
    });
  };

  // WebMCP Browser AI Agent Integration (document.modelContext / navigator.modelContext)
  const {
    registeredTools: webMcpTools,
    isNativeSupport: isWebMcpNative,
    nativeTarget: webMcpNativeTarget,
    nativeRegisteredCount: webMcpRegisteredCount,
    registrationErrors: webMcpRegistrationErrors,
    lastToolCall: lastWebMcpCall,
    executeRegisteredTool: executeWebMcpTool
  } = useWebMCP({
    doc,
    activePreset,
    gameVersion,
    gameBranch,
    gameBuildDate,
    suiteVersion,
    hardwareMapping,
    conflictReport,
    deviceScope,
    activeTab,
    searchQuery,
    onSetActiveTab: setActiveTab,
    onSetSearchQuery: setSearchQuery,
    onSetDeviceScope: setDeviceScope,
    onSetHardwareMapping: handleMappingChange,
    onApplyDeviceOptions: handleApplyDeviceOptions,
    onSaveActionInputs: handleSaveActionInputs,
    onAutoFixConflict: handleAutoFix,
    onLoadSamplePreset: handleLoadSamplePreset,
    onExportXml: handleExportXML
  });

  const [selectedWebMcpTool, setSelectedWebMcpTool] = useState<string>('get_profile_summary');
  const [webMcpTestOutput, setWebMcpTestOutput] = useState<string | null>(null);

  const handleRunWebMcpDiagnostic = async (toolName: string) => {
    try {
      const sampleInputs: Record<string, Record<string, unknown>> = {
        get_profile_summary: {},
        audit_conflicts: { deviceScope: 'js', severity: 'all', limit: 10 },
        search_bindings_and_catalog: { query: 'eject', limit: 5 },
        find_unused_joystick_inputs: { deviceInstance: 1, maxButtons: 16 }
      };
      const result = await executeWebMcpTool(toolName, sampleInputs[toolName] || {});
      setWebMcpTestOutput(JSON.stringify(result, null, 2));
    } catch (err: any) {
      setWebMcpTestOutput(JSON.stringify({ error: err.message }, null, 2));
    }
  };

  return (
    <div className="w-full max-w-7xl mx-auto px-4 py-8">
      {/* Pilot Safety & XML Backup Advisory Banner */}
      {!isDisclaimerDismissed && (
        <div className="mb-5 px-3.5 py-2.5 rounded bg-[rgba(255,183,0,0.07)] border border-[#ffb700]/30 flex items-center justify-between gap-3 text-xs text-[#e2e8f0] shadow-sm">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="w-4 h-4 text-[#ffb700] shrink-0" />
            <p className="text-[11px] leading-snug">
              <strong className="text-[#ffb700] font-semibold">XML Profile Backup Notice:</strong> Always retain backup copies of your original and working Star Citizen keybinding XML files (<code className="text-[#00f0ff] font-mono text-[10px]">LIVE/USER/Client/0/Controls/Mappings/</code>) before importing, re-indexing, or exporting profiles. Provided as-is without warranty; maintainers assume no liability for lost or altered files.
            </p>
          </div>
          <button
            onClick={() => setIsDisclaimerDismissed(true)}
            className="text-[#94a3b8] hover:text-white p-1 rounded hover:bg-white/10 transition-colors shrink-0"
            title="Dismiss advisory"
            aria-label="Dismiss advisory"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Cockpit HUD Header */}
      <header className="flex flex-col gap-4 pb-5 border-b border-[#2d415f] mb-6">
        {/* Top Row: Full-Width Brand & Metadata + Standalone Fuel Server Badge */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 w-full">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <div className="p-2.5 rounded bg-[rgba(0,240,255,0.1)] border border-[#00f0ff]/40 text-[#00f0ff] shrink-0">
              <Cpu className="w-7 h-7 animate-pulse" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="text-2xl font-black tracking-wider text-white">
                  STAR CITIZEN KEYBINDING ARCHITECT
                </h1>
              </div>
              <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                <button
                  onClick={() => setIsVersionInfoOpen(true)}
                  className="flex items-center gap-1.5 px-2 py-0.5 rounded bg-[rgba(0,240,255,0.08)] border border-[#00f0ff]/30 text-[#00f0ff] hover:bg-[rgba(0,240,255,0.18)] transition-colors text-[11px] font-mono cursor-pointer"
                  title="Click to view Star Citizen Game Version Compatibility details"
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-[#00ff88]" />
                  <span>Target Game: <strong>Star Citizen Alpha {gameBranch.replace(/^sc-alpha-|^alpha-\s*|^sc-/i, '')}</strong> (Build {gameVersion})</span>
                  <Info className="w-3 h-3 text-[#94a3b8]" />
                </button>
                <span
                  className="text-[11px] text-[#94a3b8] font-mono"
                  title="Date of the Star Citizen game engine build (Data.p4k) this action catalog was extracted from"
                >
                  • Game Build: <span className="text-[#cbd5e1]">{gameBuildDate}</span>
                </span>
                <span
                  data-testid="site-updated-badge"
                  className="text-[11px] text-[#94a3b8] font-mono"
                  title="Last deploy/update date for scbind.com features, UI, and game data"
                >
                  • Site Updated: <span className="text-[#cbd5e1]">{appLastUpdated}</span>
                </span>
                <span className="text-[11px] text-[#64748b] font-mono">•</span>
                <button
                  type="button"
                  data-testid="webmcp-header-badge"
                  onClick={() => setIsContributorToolsOpen(true)}
                  className={`flex items-center gap-1.5 px-2 py-0.5 rounded transition-colors text-[11px] font-mono cursor-pointer ${
                    isWebMcpNative
                      ? 'bg-[rgba(0,255,136,0.08)] border border-[#00ff88]/40 text-[#00ff88] hover:bg-[rgba(0,255,136,0.18)]'
                      : 'bg-[rgba(0,240,255,0.08)] border border-[#00f0ff]/35 text-[#00f0ff] hover:bg-[rgba(0,240,255,0.18)]'
                  }`}
                  title={
                    isWebMcpNative
                      ? `Native W3C WebMCP active (${webMcpNativeTarget}): ${webMcpTools.length} browser AI tools registered.`
                      : 'WebMCP Polyfill Active: Click to inspect tools or see how to enable native WebMCP in Chrome (chrome://flags/#enable-webmcp-testing).'
                  }
                >
                  <Sparkles className={`w-3 h-3 ${isWebMcpNative ? 'text-[#00ff88]' : 'text-[#00f0ff]'}`} />
                  <span>WebMCP: <strong>{webMcpTools.length} AI Tools</strong> ({isWebMcpNative ? 'Native' : 'Polyfill'})</span>
                </button>
              </div>
            </div>
          </div>

          {/* Standalone Fuel Server CTA */}
          <div className="shrink-0 self-start sm:self-center">
            <SupporterFuelBadge />
          </div>
        </div>

        {/* Full-Width Global Action Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-3 border-t border-[#2d415f]/40 w-full">
          <div className="flex items-center flex-wrap gap-2.5">
            <button
              onClick={() => setIsHardwareStudioOpen(true)}
              className="btn-sci-fi text-[#ffb700] border-[#ffb700] hover:bg-[rgba(255,183,0,0.12)] shadow-[0_0_12px_rgba(255,183,0,0.25)]"
              title="Open Hardware Studio: add or edit a single device's XML <options> block (name, GUID, axis inversions) or generate a starter XML"
            >
              <Gamepad2 className="w-4 h-4" />
              Hardware Studio
            </button>

            <label className="btn-sci-fi cursor-pointer" title="Import an actionmaps.xml or custom profile">
              <Upload className="w-4 h-4" />
              Import XML
              <input type="file" accept=".xml,.json" onChange={handleFileUpload} className="hidden" />
            </label>

            <button
              onClick={handleExportXML}
              className="btn-sci-fi disabled:opacity-40 disabled:cursor-not-allowed"
              disabled={!doc || !workspaceNameValidation.valid}
              title={
                !doc
                  ? 'No active workspace to export'
                  : !workspaceNameValidation.valid
                    ? `Cannot export: ${workspaceNameValidation.error}`
                    : `Export ${workspaceNameValidation.exportFileName} with device swaps applied`
              }
            >
              <Download className="w-4 h-4" />
              Export XML
            </button>
          </div>

          <div className="flex items-center flex-wrap gap-2.5">
            <button
              type="button"
              data-testid="header-guides-button"
              onClick={() => setGuideSection('architecture')}
              className="btn-sci-fi text-[#cbd5e1] border-[#2d415f] hover:text-[#00f0ff] hover:border-[#00f0ff]"
              title="Open Setup Guides, Domain Architecture Diagram & FAQ overlay"
            >
              <BookOpen className="w-4 h-4 text-[#00f0ff]" />
              Guides &amp; FAQ
            </button>

            <button
              onClick={() => setIsContributorToolsOpen(true)}
              className="btn-sci-fi text-[#8492a6] border-[#2d415f] hover:text-[#00e5ff] hover:border-[#00e5ff]"
              title="Developer & Contributor Hub: sc-daemon extraction, local sync, and game patch PR tools"
            >
              <Terminal className="w-4 h-4" />
              Contributor Tools
            </button>

            <a
              href="https://github.com/thenom/sc-controller-mapper/issues"
              target="_blank"
              rel="noopener noreferrer"
              className="btn-sci-fi text-[#8492a6] border-[#2d415f] hover:text-[#ff4455] hover:border-[#ff4455] flex items-center gap-1.5"
              title="Report an issue or bug on GitHub"
            >
              <Bug className="w-4 h-4 text-[#ff4455]" />
              Report Issue
            </a>
          </div>
        </div>
      </header>

      {/* Active Workspace Management & Live Telemetry Bar */}
      <WorkspaceBar
        doc={doc}
        workspaceSource={activePreset}
        joystickCount={joystickDevices.length}
        totalActionsCount={totalActionsCount}
        conflictReport={conflictReport}
        ergonomicsReport={workspaceErgonomics}
        activeTab={activeTab}
        onRenameWorkspace={handleRenameWorkspace}
        onClearWorkspace={handleClearWorkspace}
        onResetToSample={handleResetToSampleWorkspace}
        onOpenCombiner={() => setActiveTab('combiner')}
        onOpenConflicts={() => setActiveTab('conflicts')}
      />

      {/* Primary HUD Navigation Tabs */}
      <div className="flex items-center gap-2 border-b border-[#2d415f] mb-6">
        <button
          onClick={() => setActiveTab('matrix')}
          className={`hud-tab ${activeTab === 'matrix' ? 'hud-tab-active' : 'hud-tab-inactive'}`}
        >
          <Table className="w-4 h-4" />
          Keybinding Matrix
        </button>

        <button
          onClick={() => setActiveTab('inspector')}
          className={`hud-tab ${activeTab === 'inspector' ? 'hud-tab-active' : 'hud-tab-inactive'}`}
        >
          <Crosshair className="w-4 h-4" />
          Device Inspector & Live HUD
        </button>

        <button
          onClick={() => setActiveTab('conflicts')}
          className={`hud-tab ${activeTab === 'conflicts' ? 'hud-tab-active' : 'hud-tab-inactive'}`}
        >
          <ShieldAlert className="w-4 h-4" />
          Conflict Diagnostics
          {conflictReport && conflictReport.conflicts.length > 0 && (
            <span className={`ml-1 px-1.5 py-0.2 rounded-full text-[10px] font-mono ${
              conflictReport.hasFatalConflicts ? 'bg-[#ff2a4b] text-white' : 'bg-[#ffb700] text-black font-bold'
            }`}>
              {conflictReport.conflicts.length}
            </span>
          )}
        </button>

        <button
          data-testid="tab-rig-combiner"
          onClick={() => setActiveTab('combiner')}
          className={`hud-tab ${activeTab === 'combiner' ? 'hud-tab-active' : 'hud-tab-inactive'}`}
        >
          <Combine className="w-4 h-4" />
          Rig Combiner
          <span className="ml-1 px-1.5 py-0.2 rounded-full text-[10px] font-mono bg-[rgba(0,240,255,0.2)] text-[#00f0ff]">
            {catalogModules.length}
          </span>
        </button>
      </div>

      {/* Active Device Swap Preview Banner (visible across all tabs when swaps are staged) */}
      {hasActiveSwaps && (
        <div
          data-testid="swap-preview-banner"
          className="mb-6 p-3.5 rounded-lg border border-[#ffaa00]/50 bg-[rgba(255,170,0,0.09)] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs shadow-[0_0_18px_rgba(255,170,0,0.12)]"
        >
          <div className="flex items-start sm:items-center gap-2.5 flex-wrap">
            <ArrowRightLeft className="w-4 h-4 text-[#ffaa00] shrink-0 mt-0.5 sm:mt-0" />
            <div className="flex items-center flex-wrap gap-2">
              <strong className="text-[#ffaa00] font-semibold">
                Staged Device Swap Active:
              </strong>
              <div className="flex items-center gap-1.5 flex-wrap">
                {swapSummaryPairs.map(pair => (
                  <span
                    key={`${pair.from}-${pair.to}`}
                    className="font-mono px-2 py-0.5 rounded bg-[#090d15] border border-[#ffaa00]/40 text-[#ffaa00] font-bold text-[11px]"
                  >
                    js{pair.from} → js{pair.to}
                  </span>
                ))}
              </div>
              <span
                className={`font-mono text-[11px] px-2 py-0.5 rounded border ${
                  effectivePreviewRemapped
                    ? 'bg-[rgba(255,170,0,0.2)] text-[#ffaa00] border-[#ffaa00]/50 font-bold'
                    : 'bg-[rgba(0,240,255,0.12)] text-[#00f0ff] border-[#00f0ff]/35'
                }`}
              >
                {effectivePreviewRemapped ? 'Viewing: Export Target IDs' : 'Viewing: Original XML IDs'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              data-testid="toggle-swap-preview"
              onClick={() => setPreviewRemapped(prev => !prev)}
              className={`px-3 py-1 rounded text-xs font-mono font-semibold transition-all inline-flex items-center gap-1.5 border ${
                effectivePreviewRemapped
                  ? 'bg-[#ffaa00] text-black border-[#ffaa00]'
                  : 'bg-[#090d15] text-[#ffaa00] border-[#ffaa00]/50 hover:bg-[#ffaa00] hover:text-black'
              }`}
              title="Toggle between viewing Original XML jsX IDs and remapped Export Target jsX IDs"
            >
              <Eye className="w-3.5 h-3.5" />
              {effectivePreviewRemapped ? 'Show Original XML IDs' : 'Preview Export IDs'}
            </button>
            <button
              type="button"
              onClick={handleResetHardwareMapping}
              className="px-2.5 py-1 rounded text-xs font-mono text-[#cbd5e1] hover:text-white bg-[#090d15] border border-[#2d415f] hover:border-[#00f0ff] transition-colors"
            >
              Reset Swaps
            </button>
          </div>
        </div>
      )}

      {/* TAB 1: Keybinding Matrix & Device Rack */}
      {activeTab === 'matrix' && (
        <div className="space-y-6">
          {/* Hardware Device Rack */}
          {doc && (
            <DeviceRack
              devices={joystickDevices}
              mapping={hardwareMapping}
              onMappingChange={handleMappingChange}
              activeGamepadIds={activeDevices}
              connectedGamepads={connectedGamepads}
              pairingSummary={pairingSummary}
              pairingTargetJs={pairingTargetJs}
              onStartPairing={setPairingTargetJs}
              onCancelPairing={() => setPairingTargetJs(null)}
              onManualPair={handleManualPair}
              onClearPairing={handleClearPairing}
              onOpenVisualMap={setVisualMapDeviceInstance}
              onExtractModule={setExtractModuleDeviceInstance}
              onOpenHardwareStudio={() => setIsHardwareStudioOpen(true)}
              onOpenGuide={setGuideSection}
            />
          )}

          {/* Filterable Binding Table */}
          <BindingTable
            doc={doc}
            conflictReport={conflictReport}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            isListeningMode={isListeningMode}
            onToggleListening={() => setIsListeningMode(!isListeningMode)}
            lastDetectedInput={lastDetectedInput}
            onEditAction={(mapName, action) => {
              setEditingTarget({ mapName, action });
            }}
            devices={joystickDevices}
            hardwareMapping={hardwareMapping}
            previewRemapped={effectivePreviewRemapped}
            onOpenGuide={setGuideSection}
          />
        </div>
      )}

      {/* TAB 2: Hardware Device Inspector ("Show what it sees") */}
      {activeTab === 'inspector' && (
        <div className="space-y-6">
          <HardwareInspector
            doc={doc}
            selectedDeviceIndex={inspectorDeviceIndex}
            onSelectDeviceIndex={setInspectorDeviceIndex}
            selectedInput={inspectorSelectedInput}
            onSelectInput={setInspectorSelectedInput}
            resolvedDevices={joystickDevices}
            connectedGamepads={connectedGamepads}
            pairingSummary={pairingSummary}
            pairingTargetJs={pairingTargetJs}
            onStartPairing={setPairingTargetJs}
            onCancelPairing={() => setPairingTargetJs(null)}
            onManualPair={handleManualPair}
            onClearPairing={handleClearPairing}
            hardwareMapping={hardwareMapping}
            previewRemapped={effectivePreviewRemapped}
            onOpenGuide={setGuideSection}
            onSelectAction={(actionName) => {
              setSearchQuery(actionName);
              setActiveTab('matrix');
            }}
            onEditAction={(mapName, action) => {
              setEditingTarget({ mapName, action });
            }}
          />

          {/* Quick rack remapper below */}
          {doc && (
            <DeviceRack
              devices={joystickDevices}
              mapping={hardwareMapping}
              onMappingChange={handleMappingChange}
              activeGamepadIds={activeDevices}
              connectedGamepads={connectedGamepads}
              pairingSummary={pairingSummary}
              pairingTargetJs={pairingTargetJs}
              onStartPairing={setPairingTargetJs}
              onCancelPairing={() => setPairingTargetJs(null)}
              onManualPair={handleManualPair}
              onClearPairing={handleClearPairing}
              onOpenVisualMap={setVisualMapDeviceInstance}
              onExtractModule={setExtractModuleDeviceInstance}
              onOpenHardwareStudio={() => setIsHardwareStudioOpen(true)}
              onOpenGuide={setGuideSection}
            />
          )}
        </div>
      )}

      {/* TAB 3: Conflict Diagnostics */}
      {activeTab === 'conflicts' && (
        <div>
          <ConflictViewer
            report={conflictReport}
            deviceScope={deviceScope}
            onDeviceScopeChange={setDeviceScope}
            onSelectAction={(actionName) => {
              setSearchQuery(actionName);
              setActiveTab('matrix');
            }}
            onAutoFix={handleAutoFix}
            devices={joystickDevices}
            hardwareMapping={hardwareMapping}
            previewRemapped={effectivePreviewRemapped}
            onOpenGuide={setGuideSection}
          />
        </div>
      )}

      {/* TAB 4: Mix-and-Match Rig Combiner & Local Module Library */}
      {activeTab === 'combiner' && (
        <div>
          <RigCombiner
            modules={combinerModules}
            savedRigs={savedRigs}
            activeWorkspaceDoc={doc}
            activeWorkspaceLabel={activePreset}
            workbench={combinerWorkbench}
            onWorkbenchChange={handleCombinerWorkbenchChange}
            onLoadCombinedDocument={handleLoadCombinedDocument}
            onSaveLocalModule={mod => {
              handleSaveLocalModule(mod);
            }}
            onDeleteLocalModule={handleDeleteLocalModule}
            onSaveRig={handleSaveRigPreset}
            onDeleteRig={handleDeleteRigPreset}
            onPreviewModuleVisualMap={(slotDoc, mod) => {
              const resolved = resolveDocumentJoysticks(slotDoc)[0];
              if (resolved) {
                setCombinerVisualPreview({ doc: slotDoc, device: resolved });
              } else {
                setCombinerVisualPreview({
                  doc: slotDoc,
                  device: {
                    ...mod.deviceOptions,
                    displayName: mod.name,
                    isOrphan: false,
                    bindingCount: 0,
                    loadScreenRow: 1,
                    loadScreenSource: 'header',
                    vidPid: null
                  }
                });
              }
            }}
          />
        </div>
      )}

      {/* Community Referral Telemetry */}
      <section className="mt-8 space-y-4">
        <ReferralCodeCard />
      </section>

      {/* Compact Setup Guides & Domain Architecture Hub Strip (opens in-app overlay or standalone /guides.html) */}
      <section
        data-testid="guides-hub-strip"
        className="mt-8"
        aria-label="Star Citizen Keybinding Setup Guides and Architecture Reference"
      >
        <div className="glass-panel p-4 border border-[#2d415f]/70 rounded-lg space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-[#00f0ff] shrink-0" />
              <h2 className="text-xs font-bold text-[#e2e8f0] tracking-wider uppercase">
                Setup Guides, Stick ID Domain Map &amp; FAQ
              </h2>
            </div>
            <a
              href="/guides.html"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[11px] font-mono text-[#00f0ff] hover:underline inline-flex items-center gap-1"
            >
              <span>Open Standalone Guide Page (/guides.html)</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-left text-xs">
            <button
              type="button"
              onClick={() => setGuideSection('architecture')}
              className="p-3 rounded bg-[#090d15] border border-[#2d415f] hover:border-[#00f0ff] transition-all text-left space-y-1 cursor-pointer"
            >
              <div className="font-semibold text-white flex items-center gap-1.5 text-[11px]">
                <Layers className="w-3.5 h-3.5 text-[#00f0ff] shrink-0" />
                <span>Domain Map &amp; Stick IDs</span>
              </div>
              <p className="text-[10px] text-[#94a3b8] leading-snug">
                Visual layer diagram: USB Hardware → DirectInput vs. Browser Slots → Star Citizen XML.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setGuideSection('swapped-sticks')}
              className="p-3 rounded bg-[#090d15] border border-[#2d415f] hover:border-[#ffb700] transition-all text-left space-y-1 cursor-pointer"
            >
              <div className="font-semibold text-white flex items-center gap-1.5 text-[11px]">
                <Terminal className="w-3.5 h-3.5 text-[#ffb700] shrink-0" />
                <span>pp_resortdevices &amp; Swaps</span>
              </div>
              <p className="text-[10px] text-[#94a3b8] leading-snug">
                How <code className="text-[#00f0ff]">joystick 1 2</code> works, <code className="text-[#00f0ff]">i_DumpDeviceInformation</code>, and the 4-device limit.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setGuideSection('tools')}
              className="p-3 rounded bg-[#090d15] border border-[#2d415f] hover:border-[#00ff88] transition-all text-left space-y-1 cursor-pointer"
            >
              <div className="font-semibold text-white flex items-center gap-1.5 text-[11px]">
                <Compass className="w-3.5 h-3.5 text-[#00ff88] shrink-0" />
                <span>Which scbind Tool?</span>
              </div>
              <p className="text-[10px] text-[#94a3b8] leading-snug">
                Compare Rack remapping, Live HUD testing, Hardware Studio &amp; Starter Profiles.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setGuideSection('conflicts')}
              className="p-3 rounded bg-[#090d15] border border-[#2d415f] hover:border-[#c084fc] transition-all text-left space-y-1 cursor-pointer"
            >
              <div className="font-semibold text-white flex items-center gap-1.5 text-[11px]">
                <ShieldAlert className="w-3.5 h-3.5 text-[#c084fc] shrink-0" />
                <span>Conflicts &amp; XML FAQ</span>
              </div>
              <p className="text-[10px] text-[#94a3b8] leading-snug">
                Master Modes SCM/NAV, 4-tier severity rules, <code className="text-[#00f0ff]">rebind</code>/<code className="text-[#00f0ff]">addbind</code> &amp; explicit unbinds.
              </p>
            </button>
          </div>
        </div>
      </section>

      {/* Cockpit HUD Footer */}
      <footer className="mt-10 pt-6 border-t border-[#2d415f]/60 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#64748b]">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="font-semibold text-[#8492a6]">Star Citizen Keybinding Architect</span>
          <span>•</span>
          <span className="font-mono">Updated {appLastUpdated}</span>
          <span>•</span>
          <span>Target SC {gameBranch.replace('sc-alpha-', '')}</span>
          <span>•</span>
          <span>Open Source (AGPL-3.0)</span>
        </div>
        <div className="flex items-center gap-4 flex-wrap">
          <a
            href="/guides.html"
            onClick={(e) => {
              e.preventDefault();
              setGuideSection('architecture');
            }}
            data-testid="footer-guides-link"
            className="text-[#94a3b8] hover:text-[#00e5ff] transition-colors"
            title="Open Setup Guides, Domain Architecture Diagram & FAQ"
          >
            Guides &amp; FAQ
          </a>
          <a
            href="/privacy.html"
            onClick={(e) => {
              e.preventDefault();
              setIsPrivacyModalOpen(true);
            }}
            data-testid="footer-privacy-link"
            className="text-[#94a3b8] hover:text-[#00e5ff] transition-colors"
            title="View Privacy Policy and Terms of Use"
          >
            Privacy &amp; Terms
          </a>
          <a
            href="https://github.com/thenom/sc-controller-mapper"
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#94a3b8] hover:text-[#00e5ff] transition-colors flex items-center gap-1.5"
          >
            <span>GitHub Repository</span>
            <ExternalLink className="w-3 h-3" />
          </a>
          <a
            href="https://github.com/thenom/sc-controller-mapper/issues"
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#ff5566] hover:text-[#ff7788] transition-colors flex items-center gap-1.5 font-medium"
          >
            <Bug className="w-3.5 h-3.5" />
            <span>Report an Issue</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      </footer>

      {/* Privacy Policy & Terms Modal */}
      {isPrivacyModalOpen && (
        <div
          data-testid="privacy-policy-modal"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200"
        >
          <div className="glass-panel w-full max-w-xl p-6 shadow-2xl border border-[#00f0ff]/40 rounded-lg space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-[#2d415f]">
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="w-5 h-5 text-[#00f0ff]" />
                <h2 className="text-base font-bold text-white tracking-wide">
                  Privacy Policy &amp; Terms of Use
                </h2>
              </div>
              <button
                onClick={() => setIsPrivacyModalOpen(false)}
                className="text-[#94a3b8] hover:text-white p-1 rounded hover:bg-white/10 transition-colors"
                aria-label="Close privacy modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs text-[#cbd5e1] leading-relaxed">
              <div>
                <h3 className="font-semibold text-[#00f0ff] mb-1">1. 100% Client-Side XML &amp; Gamepad Processing</h3>
                <p className="text-[11px]">
                  All Star Citizen <code className="text-[#00f0ff]">actionmaps.xml</code> profile parsing, conflict diagnostics, device re-indexing, and HTML5 Gamepad API controller listening run locally inside your browser. Your personal keybinding files are never uploaded to or stored on our servers.
                </p>
              </div>

              <div>
                <h3 className="font-semibold text-[#00f0ff] mb-1">2. Zero Advertising &amp; Privacy-First Analytics</h3>
                <p className="text-[11px]">
                  <code className="text-[#00f0ff]">scbind.com</code> displays no third-party advertisements and sets no advertising or cross-site tracking cookies. Basic, cookieless aggregated traffic telemetry is provided by Cloudflare Pages Web Analytics.
                </p>
              </div>

              <div>
                <h3 className="font-semibold text-[#00f0ff] mb-1">3. Voluntary Support &amp; Unofficial Fan Tool Disclaimer</h3>
                <p className="text-[11px]">
                  This site is free and open-source (AGPL-3.0), optionally supported via voluntary Ko-fi tips and the community Star Citizen Referral Code pool. Star Citizen Keybinding Architect is an independent fan project and is not affiliated with or endorsed by Cloud Imperium Games (CIG) or Roberts Space Industries (RSI).
                </p>
              </div>
            </div>

            <div className="pt-2 flex items-center justify-between border-t border-[#2d415f]/60">
              <a
                href="/privacy.html"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[11px] font-mono text-[#00f0ff] hover:underline flex items-center gap-1"
              >
                <span>Open Standalone Privacy Page (/privacy.html)</span>
                <ExternalLink className="w-3 h-3" />
              </a>
              <button
                onClick={() => setIsPrivacyModalOpen(false)}
                className="px-4 py-1.5 rounded bg-[#1e293b] hover:bg-[#334155] text-white text-xs font-semibold transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Visual Joystick Binding Map Modal (rendered before BindingEditorModal so inline action edits layer on top) */}
      <JoystickVisualMapModal
        isOpen={visualMapDevice !== null}
        onClose={() => {
          setVisualMapDeviceInstance(null);
          setCombinerVisualPreview(null);
        }}
        device={visualMapDevice}
        doc={combinerVisualPreview ? combinerVisualPreview.doc : doc}
        conflictReport={combinerVisualPreview ? null : conflictReport}
        hardwareMapping={combinerVisualPreview ? new Map() : hardwareMapping}
        previewRemapped={combinerVisualPreview ? false : effectivePreviewRemapped}
        onEditAction={
          combinerVisualPreview
            ? undefined
            : (mapName, action) => {
                setEditingTarget({ mapName, action });
              }
        }
        onSelectAction={(actionName) => {
          setCombinerVisualPreview(null);
          setSearchQuery(actionName);
          setActiveTab('matrix');
        }}
      />

      {/* Extract Single-Device Role Module Modal */}
      <ExtractModuleModal
        isOpen={extractModuleDevice !== null}
        onClose={() => setExtractModuleDeviceInstance(null)}
        doc={doc}
        device={extractModuleDevice}
        onSaveModule={handleSaveLocalModule}
      />

      {/* Interactive Binding Editor Modal */}
      {editingTarget && (
        <BindingEditorModal
          mapName={editingTarget.mapName}
          action={editingTarget.action}
          isOpen={!!editingTarget}
          onClose={() => setEditingTarget(null)}
          onSave={handleSaveActionInputs}
          gamepadToXmlMap={pairingSummary.browserToXml}
          devices={joystickDevices}
        />
      )}

      {/* Setup Guides, Domain Architecture Diagram & FAQ Overlay */}
      <GuideOverlayModal
        isOpen={guideSection !== null}
        initialSection={guideSection || 'architecture'}
        onClose={() => setGuideSection(null)}
      />

      {/* Hardware Studio & Submission Generator Modal */}
      <HardwareGeneratorModal
        isOpen={isHardwareStudioOpen}
        onClose={() => setIsHardwareStudioOpen(false)}
        onApplyOptions={handleApplyDeviceOptions}
      />

      {/* Game Version Compatibility Modal */}
      {isVersionInfoOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200">
          <div className="glass-panel w-full max-w-xl p-6 shadow-2xl border border-[#00f0ff]/40 rounded-lg space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#2d415f]">
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="w-6 h-6 text-[#00ff88]" />
                <h2 className="text-lg font-bold text-white tracking-wide">
                  Game Version Compatibility & Architecture
                </h2>
              </div>
              <button
                onClick={() => setIsVersionInfoOpen(false)}
                className="text-[#94a3b8] hover:text-white p-1 rounded hover:bg-white/10 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3.5 text-xs text-[#cbd5e1] leading-relaxed">
              <div className="p-3.5 rounded bg-[#090d15] border border-[#2d415f] space-y-2 font-mono">
                <div className="flex justify-between items-center">
                  <span className="text-[#94a3b8]">Target Game Branch:</span>
                  <strong className="text-[#00f0ff]">{gameBranch}</strong>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-[#94a3b8]">Star Citizen Build:</span>
                  <strong className="text-white">{gameVersion}</strong>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-[#94a3b8]">Game Build Date:</span>
                  <span className="text-[#94a3b8]">{gameBuildDate}</span>
                </div>
                <div className="flex justify-between items-center pt-1 border-t border-[#2d415f]/50">
                  <span className="text-[#94a3b8]">Site Last Updated:</span>
                  <strong className="text-[#00ff88]">{appLastUpdated}</strong>
                </div>
              </div>

              <p>
                <strong>How Compatibility Works:</strong> The action map definitions, default input codes, and localized descriptions are extracted directly from Star Citizen's official CryEngine <code className="text-[#00f0ff]">Data.p4k</code> archive (<code className="text-[#00f0ff]">defaultProfile.xml</code> and <code className="text-[#00f0ff]">global.ini</code>).
              </p>

              <div className="p-3 rounded bg-[rgba(255,183,0,0.08)] border border-[#ffb700]/30 space-y-1.5">
                <div className="text-[#ffb700] font-semibold flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4" />
                  What happens when Star Citizen updates? (e.g. 4.10.3)
                </div>
                <p className="text-[11px] text-[#e2e8f0]">
                  If a new patch introduces new flight actions, targeting modes, or changes action names, your existing profiles will continue to function safely. However, newly added game features won't appear in the binding catalog until the game data is refreshed.
                </p>
                <p className="text-[11px] text-[#00f0ff]">
                  Action catalogs on <strong>scbind.com</strong> are updated alongside each Star Citizen release. Contributors can also extract new patches locally via <strong>Contributor Tools</strong>.
                </p>
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                onClick={() => setIsVersionInfoOpen(false)}
                className="px-4 py-1.5 rounded bg-[#1e293b] hover:bg-[#334155] text-white text-xs font-semibold transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Contributor & Maintainer Tools Modal */}
      {isContributorToolsOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="glass-panel w-full max-w-xl max-h-[90vh] overflow-y-auto p-6 border-[#2d415f] shadow-[0_0_30px_rgba(0,0,0,0.8)] space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#2d415f]">
              <div className="flex items-center gap-2 text-[#00f0ff]">
                <Terminal className="w-5 h-5" />
                <h3 className="text-base font-bold text-white tracking-wide">
                  Contributor Hub & Extraction Daemon (<code className="text-[#00f0ff]">sc-daemon</code>)
                </h3>
              </div>
              <button
                onClick={() => setIsContributorToolsOpen(false)}
                className="text-[#94a3b8] hover:text-white p-1 rounded hover:bg-white/10 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3.5 text-xs text-[#cbd5e1] leading-relaxed">
              <div className="p-3 rounded bg-[rgba(0,240,255,0.06)] border border-[#00f0ff]/30 space-y-1.5">
                <div className="text-[#00f0ff] font-semibold flex items-center gap-1.5">
                  <Info className="w-4 h-4" />
                  Architecture & Contributor Role
                </div>
                <p className="text-[11px] text-[#e2e8f0]">
                  Keybinding Architect is a <strong>stateless, client-side application</strong> deployed via immutable Nginx containers. Game definitions and catalogs are <strong>not updated at runtime</strong> — any runtime updates to a container would be permanently lost upon restart.
                </p>
                <p className="text-[11px] text-[#e2e8f0]">
                  Instead, game patches are extracted by contributors on their local machine, committed to git, and submitted via a <strong>Pull Request</strong> so the updated catalogs are baked into the container image for everyone.
                </p>
              </div>

              <div className="space-y-1.5">
                <span className="text-[11px] font-semibold text-[#94a3b8]">Contributor Patch Extraction & PR Workflow:</span>
                <pre className="p-2.5 rounded bg-[#090d15] border border-[#2d415f] text-[11px] font-mono text-[#00f0ff] overflow-x-auto leading-relaxed">
{`# 1. Compile the extraction daemon binary
npm run daemon:build

# 2. Extract Data.p4k & update git-tracked catalogs (--gb is required)
./daemon/bin/sc-daemon -gb "sc-alpha-4.10.3" -u
# Or specify explicit game directory / Data.p4k path:
./daemon/bin/sc-daemon -p "C:\\Program Files\\Roberts Space Industries\\StarCitizen" -gb "sc-alpha-4.10.3" -u

# 3. Verify tests and TypeScript compilation
npm test && npm run build

# 4. Commit and submit Pull Request
git commit -am "chore(catalog): update actions & tokens for Star Citizen 4.x"`}
                </pre>
                <p className="text-[10px] text-[#64748b]">
                  Running with <code className="text-[#00f0ff]">-u</code> updates <code className="text-[#94a3b8]">sc_action_catalog.json</code> and <code className="text-[#94a3b8]">game-data.json</code> directly in the codebase for git tracking.
                </p>
                <p className="text-[10px] text-[#00ff88]/90">
                  ★ <strong>Community Perk:</strong> PR contributors and Ko-fi supporters can add their Star Citizen referral code to the community randomizer pool in <code className="text-[#00f0ff]">apps/web/src/data/referralCodes.ts</code>!
                </p>
              </div>

              <div className="p-3 rounded bg-[#090d15] border border-[#2d415f] space-y-2">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-[#94a3b8] font-semibold">Web App Data Verification:</span>
                  <span className={`font-mono text-[10px] ${daemonStatus ? 'text-[#00ff88]' : 'text-[#8492a6]'}`}>
                    {daemonStatus ? `Dev Sync: ${daemonStatus}` : 'Daemon: Offline'}
                  </span>
                </div>
                <div className="flex items-center gap-2 pt-1 border-t border-[#2d415f]/50">
                  <button
                    onClick={handleLoadLiveData}
                    className="btn-sci-fi text-[#00f0ff] border-[#00f0ff] hover:bg-[rgba(0,240,255,0.12)] text-xs flex-1"
                    disabled={isLoadingLive}
                    title="Load bundled static game-data.json baked into this build"
                  >
                    <Database className="w-3.5 h-3.5" />
                    {isLoadingLive ? 'Loading...' : 'Preview Bundled LIVE Data'}
                  </button>
                  <button
                    onClick={handleSyncDaemon}
                    className="btn-sci-fi text-[#8492a6] border-[#2d415f] hover:text-[#00ff88] hover:border-[#00ff88] text-xs flex-1"
                    title="Developer diagnostic: Connect to ephemeral local daemon at 127.0.0.1:8765"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Local Dev Sync (127.0.0.1:8765)
                  </button>
                </div>
                <p className="text-[10px] text-[#64748b]">
                  "Preview Bundled LIVE Data" tests the static catalog committed to git. "Local Dev Sync" is strictly an optional diagnostic when testing the Go daemon before writing files.
                </p>
              </div>

              {/* WebMCP Browser AI Agent Bridge Diagnostic Panel */}
              <div
                data-testid="webmcp-bridge-panel"
                className="p-3 rounded bg-[#090d15] border border-[#2d415f] space-y-2"
              >
                <div className="flex items-center justify-between text-[11px] gap-2 flex-wrap">
                  <span className="text-[#00f0ff] font-semibold flex items-center gap-1.5">
                    <Cpu className="w-3.5 h-3.5" />
                    WebMCP AI Agent Bridge (<code className="text-[#00f0ff]">{webMcpNativeTarget ?? 'document.modelContext'}</code>)
                  </span>
                  <span className={`font-mono text-[10px] ${isWebMcpNative ? 'text-[#00ff88]' : 'text-[#ffb700]'}`}>
                    {webMcpTools.length} Tools Ready ({isWebMcpNative ? `Native W3C • ${webMcpRegisteredCount}/${webMcpTools.length}` : 'Polyfill Active'})
                  </span>
                </div>
                <p className="text-[10px] text-[#94a3b8]">
                  Exposes structured client-side tools so browser-embedded AI agents can audit conflicts, search the 50-map catalog, re-index <code className="text-[#00f0ff]">jsX_</code> sticks, edit bindings, and download updated XML without DOM scraping.
                </p>
                {!isWebMcpNative && (
                  <div
                    data-testid="webmcp-polyfill-notice"
                    className="p-2 rounded bg-[rgba(255,183,0,0.08)] border border-[#ffb700]/30 text-[10px] text-[#e2e8f0] leading-relaxed"
                  >
                    <strong className="text-[#ffb700]">Browser Runtime Note:</strong> No native <code className="text-[#00f0ff]">document.modelContext</code> was detected in this browser. Standard read-only AI sidebars can read page text but cannot invoke WebMCP tools to edit bindings directly. To enable live AI editing in Chrome, turn on <code className="text-[#00f0ff]">chrome://flags/#enable-webmcp-testing</code> and use a WebMCP-compatible agent host (such as Chrome&apos;s Model Context Tool Inspector).
                  </div>
                )}
                {webMcpRegistrationErrors.length > 0 && (
                  <div
                    data-testid="webmcp-registration-errors"
                    className="p-2 rounded bg-[rgba(255,68,85,0.1)] border border-[#ff4455]/40 text-[10px] font-mono text-[#ff8899]"
                  >
                    Native registration failed for {webMcpRegistrationErrors.length} tool(s):{' '}
                    {webMcpRegistrationErrors.map((e) => `${e.toolName} (${e.error})`).join(', ')}
                  </div>
                )}
                <div className="flex items-center gap-2 pt-1">
                  <select
                    aria-label="Select WebMCP tool to test"
                    value={selectedWebMcpTool}
                    onChange={(e) => setSelectedWebMcpTool(e.target.value)}
                    className="bg-[#0b111e] border border-[#2d415f] rounded px-2 py-1 text-[11px] font-mono text-white flex-1"
                  >
                    {webMcpTools.map((t) => (
                      <option key={t.name} value={t.name}>
                        {t.name} {t.readOnlyHint ? '(read)' : '(write)'}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => handleRunWebMcpDiagnostic(selectedWebMcpTool)}
                    className="btn-sci-fi text-[#00ff88] border-[#00ff88] hover:bg-[rgba(0,255,136,0.12)] text-[11px] py-1 px-2.5"
                  >
                    Run Tool
                  </button>
                </div>
                {lastWebMcpCall && (
                  <div className="text-[10px] font-mono text-[#94a3b8]">
                    Last Invocation: <strong className="text-white">{lastWebMcpCall.toolName}</strong> ({lastWebMcpCall.status})
                  </div>
                )}
                {webMcpTestOutput && (
                  <pre
                    data-testid="webmcp-test-output"
                    className="p-2 rounded bg-black/60 border border-[#2d415f] text-[10px] font-mono text-[#00ff88] max-h-36 overflow-y-auto"
                  >
                    {webMcpTestOutput}
                  </pre>
                )}
              </div>
            </div>

            <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-[#2d415f]/60">
              <a
                href="https://github.com/thenom/sc-controller-mapper/issues"
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs text-[#ff5566] hover:text-[#ff7788] transition-colors flex items-center gap-1.5 font-medium"
              >
                <Bug className="w-3.5 h-3.5" />
                <span>Submit Issue or Suggestion on GitHub</span>
                <ExternalLink className="w-3 h-3" />
              </a>
              <button
                onClick={() => setIsContributorToolsOpen(false)}
                className="px-4 py-1.5 rounded bg-[#1e293b] hover:bg-[#334155] text-white text-xs font-semibold transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
export default App;
