import React, { useState, useMemo, useRef, useLayoutEffect, useEffect, useCallback } from 'react';
import type {
  ActionBinding,
  ActionMapsDocument,
  ConflictReport
} from '@sc-mapping/shared-types';
import {
  X,
  Gamepad2,
  Eye,
  EyeOff,
  AlertOctagon,
  AlertTriangle,
  Printer,
  Crosshair,
  Sliders,
  Compass,
  ToggleLeft,
  CircleDot,
  Sparkles,
  Info,
  Edit3
} from 'lucide-react';
import {
  JOYSTICK_VISUAL_TEMPLATES,
  getVisualTemplateById,
  matchDeviceToVisualTemplate,
  type ControlVisualType,
  type JoystickLayoutId,
  type JoystickVisualTemplate
} from '../data/joystickLayouts';
import {
  BINDING_CATEGORIES,
  BINDING_CATEGORY_LIST,
  buildVisualChartBindings,
  type BindingCategoryId,
  type MappedActionEntry,
  type PopulatedControlCallout
} from '../utils/visualChartBindings';
import type { ResolvedJoystickDevice } from '../utils/devicePairing';
import { evaluateDeviceErgonomics } from '../utils/ergonomicsEvaluator';
import { ErgonomicsFlag } from './ErgonomicsFlag';

export interface JoystickVisualMapModalProps {
  isOpen: boolean;
  onClose: () => void;
  device: ResolvedJoystickDevice | null;
  doc: ActionMapsDocument | null;
  conflictReport?: ConflictReport | null;
  hardwareMapping?: Map<number, number>;
  previewRemapped?: boolean;
  onEditAction?: (mapName: string, action: ActionBinding) => void;
  onSelectAction?: (actionName: string) => void;
}

interface ComputedLeaderLine {
  controlId: string;
  pathD: string;
  anchorX: number;
  anchorY: number;
  cardX: number;
  cardY: number;
  hasBindings: boolean;
  conflictLevel?: 'fatal' | 'warning';
  accentColor: string;
}

type PrintPhase = 'idle' | 'measuring' | 'printing';

interface PrintLayoutMetrics {
  stageWidth: number;
  stageHeight: number;
  scale: number;
}

const PRINT_MAX_STAGE_WIDTH = 1000;
const PRINT_MAX_STAGE_HEIGHT = 625;
const PRINT_MIN_SCALE = 0.45;

function getControlTypeIcon(type: ControlVisualType) {
  switch (type) {
    case 'hat8':
    case 'hat4':
      return <Compass className="w-3.5 h-3.5 shrink-0" />;
    case 'trigger':
      return <Crosshair className="w-3.5 h-3.5 shrink-0" />;
    case 'axis':
      return <Sliders className="w-3.5 h-3.5 shrink-0" />;
    case 'toggle':
    case 'encoder':
    case 'switch-bank':
      return <ToggleLeft className="w-3.5 h-3.5 shrink-0" />;
    default:
      return <CircleDot className="w-3.5 h-3.5 shrink-0" />;
  }
}

export const JoystickVisualMapModal: React.FC<JoystickVisualMapModalProps> = ({
  isOpen,
  onClose,
  device,
  doc,
  conflictReport,
  hardwareMapping,
  previewRemapped = false,
  onEditAction,
  onSelectAction
}) => {
  const autoMatch = useMemo(() => {
    if (!device) return null;
    return matchDeviceToVisualTemplate(device);
  }, [device]);

  const [selectedTemplateId, setSelectedTemplateId] = useState<JoystickLayoutId>(
    autoMatch?.template.id ?? 'vkb-gladiator-evo-r'
  );
  const [showUnbound, setShowUnbound] = useState<boolean>(true);
  const [activeCategory, setActiveCategory] = useState<BindingCategoryId | 'all'>('all');
  const [hoveredControlId, setHoveredControlId] = useState<string | null>(null);
  const [pinnedControlId, setPinnedControlId] = useState<string | null>(null);
  const [imageLoadedSeq, setImageLoadedSeq] = useState<number>(0);
  const [printPhase, setPrintPhase] = useState<PrintPhase>('idle');
  const [printMetrics, setPrintMetrics] = useState<PrintLayoutMetrics | null>(null);
  const previousDocTitleRef = useRef<string | null>(null);

  const cleanupPrintState = useCallback(() => {
    if (previousDocTitleRef.current !== null) {
      document.title = previousDocTitleRef.current;
      previousDocTitleRef.current = null;
    }
    setPrintPhase('idle');
    setPrintMetrics(null);
  }, []);

  // Mark body while modal is open so @media print can isolate the chart cleanly
  useEffect(() => {
    if (isOpen && device) {
      document.body.classList.add('visual-map-modal-open');
      return () => {
        document.body.classList.remove('visual-map-modal-open');
      };
    }
    document.body.classList.remove('visual-map-modal-open');
    return undefined;
  }, [isOpen, device]);

  // Clean up any pending print state if modal closes or unmounts
  useEffect(() => {
    if (!isOpen || !device) {
      cleanupPrintState();
    }
  }, [isOpen, device, cleanupPrintState]);

  useEffect(() => {
    return () => {
      cleanupPrintState();
    };
  }, [cleanupPrintState]);

  // Sync selected template whenever the inspected device changes
  useEffect(() => {
    if (!isOpen || !device) return;
    const matched = matchDeviceToVisualTemplate(device);
    setSelectedTemplateId(matched?.template.id ?? 'vkb-gladiator-evo-r');
    setActiveCategory('all');
    setHoveredControlId(null);
    setPinnedControlId(null);
  }, [isOpen, device]);

  // Close on Escape key
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const template: JoystickVisualTemplate = useMemo(
    () => getVisualTemplateById(selectedTemplateId) ?? JOYSTICK_VISUAL_TEMPLATES[0],
    [selectedTemplateId]
  );

  const chartData = useMemo(() => {
    if (!device) {
      return buildVisualChartBindings(null, 1, template, conflictReport);
    }
    return buildVisualChartBindings(doc, device.instance, template, conflictReport);
  }, [doc, device, template, conflictReport]);

  const ergonomicsReport = useMemo(() => {
    if (!doc || !device) return null;
    return evaluateDeviceErgonomics(doc, device.instance, template);
  }, [doc, device, template]);

  // Filter callouts by unbound toggle and category selection
  const visibleCallouts = useMemo(() => {
    return chartData.callouts.filter(item => {
      if (activeCategory !== 'all') {
        return item.categoriesPresent.has(activeCategory);
      }
      if (!showUnbound) {
        return item.totalBindings > 0;
      }
      return true;
    });
  }, [chartData.callouts, showUnbound, activeCategory]);

  const leftCallouts = useMemo(
    () =>
      visibleCallouts
        .filter(c => c.callout.rail === 'left')
        .sort((a, b) => a.callout.order - b.callout.order),
    [visibleCallouts]
  );

  const rightCallouts = useMemo(
    () =>
      visibleCallouts
        .filter(c => c.callout.rail === 'right')
        .sort((a, b) => a.callout.order - b.callout.order),
    [visibleCallouts]
  );

  const bottomCallouts = useMemo(
    () =>
      visibleCallouts
        .filter(c => c.callout.rail === 'bottom')
        .sort((a, b) => a.callout.order - b.callout.order),
    [visibleCallouts]
  );

  const visibleUncharted = useMemo(() => {
    if (activeCategory === 'all') return chartData.unchartedBindings;
    return chartData.unchartedBindings.filter(b => b.category === activeCategory);
  }, [chartData.unchartedBindings, activeCategory]);

  // Refs for pixel-accurate SVG leader-line calculation
  const stageRef = useRef<HTMLDivElement | null>(null);
  const imageBoxRef = useRef<HTMLDivElement | null>(null);
  const cardRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const [stageSize, setStageSize] = useState<{ width: number; height: number }>({ width: 0, height: 0 });
  const [leaderLines, setLeaderLines] = useState<ComputedLeaderLine[]>([]);

  const setCardRef = useCallback((controlId: string, el: HTMLDivElement | null) => {
    if (el) {
      cardRefs.current.set(controlId, el);
    } else {
      cardRefs.current.delete(controlId);
    }
  }, []);

  const recomputeLeaderLines = useCallback(() => {
    const stageEl = stageRef.current;
    const imgBoxEl = imageBoxRef.current;
    if (!stageEl || !imgBoxEl) return;

    const stageRect = stageEl.getBoundingClientRect();
    const imgRect = imgBoxEl.getBoundingClientRect();

    if (stageRect.width <= 0 || imgRect.width <= 0) return;

    // Normalize screen-space rects back into local stage coordinates when CSS transform: scale(...) is applied
    const scaleX = stageEl.offsetWidth > 0 ? stageRect.width / stageEl.offsetWidth : 1;
    const scaleY = stageEl.offsetHeight > 0 ? stageRect.height / stageEl.offsetHeight : 1;
    const localStageWidth = stageEl.offsetWidth > 0 ? stageEl.offsetWidth : stageRect.width;
    const localStageHeight = stageEl.offsetHeight > 0 ? stageEl.offsetHeight : stageRect.height;

    const imgLeft = (imgRect.left - stageRect.left) / scaleX;
    const imgTop = (imgRect.top - stageRect.top) / scaleY;
    const imgWidth = imgRect.width / scaleX;
    const imgHeight = imgRect.height / scaleY;

    setStageSize({ width: localStageWidth, height: localStageHeight });

    const lines: ComputedLeaderLine[] = [];

    for (const item of visibleCallouts) {
      const cardEl = cardRefs.current.get(item.callout.id);
      if (!cardEl) continue;

      const cardRect = cardEl.getBoundingClientRect();
      const cardLeft = (cardRect.left - stageRect.left) / scaleX;
      const cardRight = (cardRect.right - stageRect.left) / scaleX;
      const cardTop = (cardRect.top - stageRect.top) / scaleY;
      const cardWidth = cardRect.width / scaleX;
      const cardHeight = cardRect.height / scaleY;

      // Anchor point on the rendered hardware image
      const anchorX = imgLeft + (item.callout.anchor.x / 100) * imgWidth;
      const anchorY = imgTop + (item.callout.anchor.y / 100) * imgHeight;

      let cardX: number;
      let cardY: number;
      let pathD: string;

      if (item.callout.rail === 'left') {
        cardX = cardRight;
        cardY = cardTop + Math.min(24, cardHeight / 2);
        const elbowX = cardX + Math.max(18, Math.min(44, (anchorX - cardX) * 0.35));
        pathD = `M ${cardX.toFixed(1)} ${cardY.toFixed(1)} L ${elbowX.toFixed(1)} ${cardY.toFixed(1)} L ${anchorX.toFixed(1)} ${anchorY.toFixed(1)}`;
      } else if (item.callout.rail === 'right') {
        cardX = cardLeft;
        cardY = cardTop + Math.min(24, cardHeight / 2);
        const elbowX = cardX - Math.max(18, Math.min(44, (cardX - anchorX) * 0.35));
        pathD = `M ${cardX.toFixed(1)} ${cardY.toFixed(1)} L ${elbowX.toFixed(1)} ${cardY.toFixed(1)} L ${anchorX.toFixed(1)} ${anchorY.toFixed(1)}`;
      } else {
        cardX = cardLeft + cardWidth / 2;
        cardY = cardTop;
        const elbowY = cardY - Math.max(14, Math.min(34, (cardY - anchorY) * 0.32));
        pathD = `M ${cardX.toFixed(1)} ${cardY.toFixed(1)} L ${cardX.toFixed(1)} ${elbowY.toFixed(1)} L ${anchorX.toFixed(1)} ${anchorY.toFixed(1)}`;
      }

      // Pick accent color from conflict or primary bound category
      let accentColor = '#64748b';
      if (item.highestConflict === 'fatal') {
        accentColor = '#ff2a4b';
      } else if (item.highestConflict === 'warning') {
        accentColor = '#ffb700';
      } else if (item.totalBindings > 0) {
        const firstCat = item.categoriesPresent.values().next().value as BindingCategoryId | undefined;
        accentColor = firstCat ? BINDING_CATEGORIES[firstCat].color : '#00f0ff';
      }

      lines.push({
        controlId: item.callout.id,
        pathD,
        anchorX,
        anchorY,
        cardX,
        cardY,
        hasBindings: item.totalBindings > 0,
        conflictLevel: item.highestConflict,
        accentColor
      });
    }

    setLeaderLines(lines);
  }, [visibleCallouts]);

  useLayoutEffect(() => {
    if (!isOpen) return;
    recomputeLeaderLines();
    const rafId = requestAnimationFrame(recomputeLeaderLines);

    const observer =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => recomputeLeaderLines())
        : null;

    if (observer && stageRef.current) observer.observe(stageRef.current);
    if (observer && imageBoxRef.current) observer.observe(imageBoxRef.current);
    window.addEventListener('resize', recomputeLeaderLines);
    window.addEventListener('beforeprint', recomputeLeaderLines);

    return () => {
      cancelAnimationFrame(rafId);
      observer?.disconnect();
      window.removeEventListener('resize', recomputeLeaderLines);
      window.removeEventListener('beforeprint', recomputeLeaderLines);
    };
  }, [isOpen, recomputeLeaderLines, selectedTemplateId, showUnbound, activeCategory, imageLoadedSeq, printPhase]);

  // Two-phase print-to-fit flow: measure unscaled print stage -> apply exact scale -> trigger window.print()
  useEffect(() => {
    if (printPhase === 'measuring') {
      const rafId = requestAnimationFrame(() => {
        recomputeLeaderLines();
        const stageEl = stageRef.current;
        const rect = stageEl?.getBoundingClientRect();
        const stageWidth =
          stageEl && stageEl.offsetWidth > 0 ? stageEl.offsetWidth : (rect?.width ?? 0);
        const stageHeight =
          stageEl && stageEl.offsetHeight > 0 ? stageEl.offsetHeight : (rect?.height ?? 0);
        const scale =
          stageWidth > 0 && stageHeight > 0
            ? Math.max(
                PRINT_MIN_SCALE,
                Math.min(1, PRINT_MAX_STAGE_WIDTH / stageWidth, PRINT_MAX_STAGE_HEIGHT / stageHeight)
              )
            : 1;
        setPrintMetrics({ stageWidth, stageHeight, scale });
        setPrintPhase('printing');
      });
      return () => cancelAnimationFrame(rafId);
    }

    if (printPhase === 'printing') {
      window.addEventListener('afterprint', cleanupPrintState, { once: true });
      const rafId = requestAnimationFrame(() => {
        window.print();
      });
      return () => {
        cancelAnimationFrame(rafId);
        window.removeEventListener('afterprint', cleanupPrintState);
      };
    }

    return undefined;
  }, [printPhase, recomputeLeaderLines, cleanupPrintState]);

  const handlePrint = useCallback(() => {
    if (!device) return;
    setHoveredControlId(null);
    setPinnedControlId(null);

    if (previousDocTitleRef.current === null) {
      previousDocTitleRef.current = document.title;
    }
    document.title = `${device.displayName} - Visual Binding Chart (${template.shortName})`;

    const stageWidthNow = stageRef.current?.getBoundingClientRect().width ?? 0;
    if (stageWidthNow <= 0) {
      window.addEventListener('afterprint', cleanupPrintState, { once: true });
      window.print();
      return;
    }

    setPrintMetrics(null);
    setPrintPhase('measuring');
  }, [device, template.shortName, cleanupPrintState]);

  if (!isOpen || !device) return null;

  const targetExportInstance = hardwareMapping?.get(device.instance) ?? device.instance;
  const isSwapped = targetExportInstance !== device.instance;
  const displayedJsNum = previewRemapped && isSwapped ? targetExportInstance : device.instance;
  const focusedControlId = hoveredControlId ?? pinnedControlId;

  const handleActionClick = (entry: MappedActionEntry) => {
    if (onEditAction) {
      onEditAction(entry.mapName, entry.action);
    } else if (onSelectAction) {
      onSelectAction(entry.action.name);
      onClose();
    }
  };

  const renderCalloutCard = (item: PopulatedControlCallout) => {
    const isFocused = focusedControlId === item.callout.id;
    const isDimmed = focusedControlId !== null && !isFocused;
    const hasBindings = item.totalBindings > 0;

    // Filter slots to match active category when a category filter is active
    const boundSlots = item.slots
      .map(s => ({
        slot: s.slot,
        bindings:
          activeCategory === 'all'
            ? s.bindings
            : s.bindings.filter(b => b.category === activeCategory)
      }))
      .filter(s => s.bindings.length > 0);

    const unboundSlots = item.slots.filter(s => s.bindings.length === 0);

    const borderClass = isFocused
      ? 'border-[#00f0ff] bg-[#0b1c2c] shadow-[0_0_20px_rgba(0,240,255,0.28)]'
      : item.highestConflict === 'fatal'
        ? 'border-[#ff2a4b]/75 bg-[#1b0c14]'
        : item.highestConflict === 'warning'
          ? 'border-[#ffb700]/65 bg-[#1a150b]'
          : hasBindings
            ? 'border-[#2d415f] bg-[#0c1220] hover:border-[#00f0ff]/75'
            : 'border-[#1e293b]/80 bg-[#090d15] hover:border-[#334155]';

    return (
      <div
        key={item.callout.id}
        ref={el => setCardRef(item.callout.id, el)}
        data-testid={`visual-callout-${item.callout.id}`}
        onMouseEnter={() => setHoveredControlId(item.callout.id)}
        onMouseLeave={() => setHoveredControlId(null)}
        onClick={() =>
          setPinnedControlId(prev => (prev === item.callout.id ? null : item.callout.id))
        }
        className={`visual-map-callout-card rounded-lg border px-3 py-2 transition-all cursor-pointer select-none ${borderClass} ${
          isDimmed ? 'opacity-45' : 'opacity-100'
        }`}
      >
        {/* Callout Header */}
        <div className="flex items-start justify-between gap-1.5 mb-1">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className={hasBindings ? 'text-[#00f0ff]' : 'text-[#64748b]'}>
                {getControlTypeIcon(item.callout.controlType)}
              </span>
              <span className="text-[11px] font-bold uppercase tracking-wider text-white leading-tight">
                {item.callout.title}
              </span>
            </div>
            {item.callout.subtitle && (
              <div className="text-[9px] font-mono text-[#64748b] pl-5 leading-tight mt-0.5">
                {item.callout.subtitle}
              </div>
            )}
          </div>
          {(item.highestConflict === 'fatal' || item.highestConflict === 'warning') && (
            <div className="flex items-center gap-1 shrink-0 mt-0.5">
              {item.highestConflict === 'fatal' && (
                <span title="Fatal binding conflict on this control">
                  <AlertOctagon className="w-3.5 h-3.5 text-[#ff2a4b]" />
                </span>
              )}
              {item.highestConflict === 'warning' && (
                <span title="Latency warning on this control">
                  <AlertTriangle className="w-3.5 h-3.5 text-[#ffb700]" />
                </span>
              )}
            </div>
          )}
        </div>

        {/* Bound Action Rows */}
        {boundSlots.length > 0 ? (
          <div className="space-y-1">
            {boundSlots.map(({ slot, bindings }) => (
              <div key={slot.primaryCode} className="flex items-start gap-1.5 text-[11px] leading-snug">
                <span
                  className="font-mono text-[9px] font-bold px-1.5 py-0.5 rounded bg-[#162033] text-[#94a3b8] border border-[#2d415f]/80 shrink-0 mt-0.5"
                  title={`${slot.label} (js${displayedJsNum}_${slot.primaryCode})`}
                >
                  {slot.shortTag || slot.label}
                </span>
                <div className="flex-1 min-w-0 space-y-0.5">
                  {bindings.map((entry, idx) => {
                    const catMeta = BINDING_CATEGORIES[entry.category];
                    return (
                      <button
                        key={`${entry.mapName}-${entry.action.name}-${idx}`}
                        type="button"
                        onClick={e => {
                          e.stopPropagation();
                          handleActionClick(entry);
                        }}
                        className="group w-full text-left flex items-center gap-1 rounded px-1 py-0.5 -mx-1 hover:bg-white/10 transition-colors"
                        title={`Click to edit "${entry.displayLabel}" (${entry.mapName} • ${entry.rawInput})`}
                      >
                        {entry.markers.length > 0 && (
                          <span className="font-mono text-[9px] font-bold text-[#ffb700] shrink-0">
                            {entry.markers.join('')}
                          </span>
                        )}
                        <span
                          className="font-medium truncate"
                          style={{ color: catMeta.color }}
                        >
                          {entry.displayLabel}
                        </span>
                        <Edit3 className="visual-map-no-print w-2.5 h-2.5 text-[#94a3b8] opacity-0 group-hover:opacity-100 ml-auto shrink-0 transition-opacity" />
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}

            {/* Compact summary of remaining unbound directions/slots on partially mapped hats */}
            {showUnbound && activeCategory === 'all' && unboundSlots.length > 0 && (
              <div className="pt-1 mt-1 border-t border-[#1e293b]/80 flex items-center flex-wrap gap-1 text-[9px] font-mono text-[#64748b]">
                <span>Free:</span>
                {unboundSlots.map(u => (
                  <span
                    key={u.slot.primaryCode}
                    className="px-1 py-0.2 rounded bg-[#070b12] border border-[#1e293b] text-[#64748b]"
                    title={`${u.slot.label} (js${displayedJsNum}_${u.slot.primaryCode}) — Unbound`}
                  >
                    {u.slot.shortTag || u.slot.label}
                  </span>
                ))}
              </div>
            )}
          </div>
        ) : (
          /* Unbound Control Compact Footer */
          <div className="flex items-center justify-between gap-2 text-[10px] font-mono text-[#64748b]">
            <span className="italic">Unbound</span>
            <div className="flex items-center gap-1 flex-wrap justify-end">
              {item.slots.slice(0, 5).map(s => (
                <span
                  key={s.slot.primaryCode}
                  className="px-1 rounded bg-[#070b12] border border-[#1e293b]/80 text-[9px]"
                  title={`${s.slot.label} (js${displayedJsNum}_${s.slot.primaryCode})`}
                >
                  {s.slot.shortTag || s.slot.primaryCode}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${device.displayName} Visual Binding Chart`}
      data-testid="joystick-visual-map-modal"
      data-print-mode={printPhase !== 'idle' ? 'true' : undefined}
      className={`fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-[#03060c]/95 backdrop-blur-md animate-in fade-in duration-200 ${
        printPhase !== 'idle' ? 'visual-map-print-layout' : ''
      }`}
      onClick={onClose}
    >
      <div
        className="visual-map-sheet w-[96vw] max-w-[1460px] max-h-[94vh] flex flex-col rounded-xl border border-[#00f0ff]/45 bg-[#080c14] shadow-[0_0_50px_rgba(0,240,255,0.2)] overflow-hidden"
        style={{ backgroundColor: '#080c14' }}
        onClick={e => e.stopPropagation()}
      >
        {/* Top Modal Header */}
        <div className="visual-map-header px-4 sm:px-6 py-3 bg-[#0a101d] border-b border-[#2d415f] flex flex-col xl:flex-row xl:items-center justify-between gap-2.5 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2 rounded-lg bg-[rgba(0,240,255,0.12)] border border-[#00f0ff]/40 text-[#00f0ff] shrink-0">
              <Gamepad2 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-sm sm:text-base font-black text-white tracking-wider">
                  {device.displayName} — Visual Binding Chart
                </h2>
                <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-[rgba(0,229,255,0.15)] text-[#00e5ff] border border-[#00e5ff]/35 font-bold">
                  XML ID: js{device.instance}
                </span>
                {isSwapped && (
                  <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-[rgba(255,170,0,0.2)] text-[#ffaa00] border border-[#ffaa00]/45 font-bold">
                    → Export: js{targetExportInstance}
                  </span>
                )}
                {autoMatch ? (
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[rgba(0,255,136,0.12)] text-[#00ff88] border border-[rgba(0,255,136,0.35)] inline-flex items-center gap-1">
                    <Sparkles className="w-3 h-3" />
                    Auto-Detected Layout
                  </span>
                ) : (
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[rgba(255,183,0,0.14)] text-[#ffb700] border border-[rgba(255,183,0,0.35)]">
                    Manual Layout Preview
                  </span>
                )}
                <span className="hidden visual-map-print-only text-[10px] font-mono px-2 py-0.5 rounded bg-[#06090f] border border-[#2d415f] text-[#cbd5e1]">
                  Diagram: {template.name}
                </span>
              </div>
              <div className="flex items-center gap-3 text-[11px] font-mono text-[#94a3b8] mt-0.5 flex-wrap">
                <span>
                  Mapped Actions: <strong className="text-[#00ff88]">{chartData.totalMappedBindings}</strong>
                </span>
                <span>•</span>
                <span>
                  Controls Populated:{' '}
                  <strong className="text-[#00f0ff]">
                    {chartData.mappedControlCount} / {chartData.totalControlCount}
                  </strong>
                </span>
                <span className="visual-map-no-print">•</span>
                {ergonomicsReport && (
                  <span className="visual-map-no-print">
                    <ErgonomicsFlag
                      report={ergonomicsReport}
                      testId="visual-map-ergonomics-flag"
                    />
                  </span>
                )}
                <span className="visual-map-no-print text-[#64748b]">
                  Hover a button or card to trace leader lines · Click any action to edit
                </span>
              </div>
            </div>
          </div>

          {/* Right Toolbar Controls */}
          <div className="visual-map-no-print flex items-center gap-2 flex-wrap shrink-0">
            <label className="flex items-center gap-1.5 text-[11px] font-mono text-[#94a3b8]">
              <span className="hidden xl:inline">Hardware Diagram:</span>
              <select
                data-testid="visual-map-template-select"
                aria-label="Select hardware visual layout"
                value={selectedTemplateId}
                onChange={e => setSelectedTemplateId(e.target.value as JoystickLayoutId)}
                className="text-xs font-mono bg-[#06090f] border border-[#2d415f] rounded px-2.5 py-1.5 text-white focus:border-[#00f0ff] focus:outline-none"
              >
                {JOYSTICK_VISUAL_TEMPLATES.map(tpl => (
                  <option key={tpl.id} value={tpl.id}>
                    {tpl.name}
                  </option>
                ))}
              </select>
            </label>

            <button
              type="button"
              data-testid="visual-map-toggle-unbound"
              onClick={() => setShowUnbound(prev => !prev)}
              className={`px-2.5 py-1.5 rounded text-xs font-mono font-semibold border transition-all inline-flex items-center gap-1.5 ${
                showUnbound
                  ? 'bg-[#090d15] text-[#cbd5e1] border-[#2d415f] hover:border-[#00f0ff]'
                  : 'bg-[rgba(0,240,255,0.16)] text-[#00f0ff] border-[#00f0ff]/60'
              }`}
              title="Toggle showing unbound physical controls on the chart"
            >
              {showUnbound ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              <span>{showUnbound ? 'All Controls' : 'Mapped Only'}</span>
            </button>

            <button
              type="button"
              onClick={handlePrint}
              className="px-2.5 py-1.5 rounded text-xs font-mono bg-[#090d15] text-[#cbd5e1] border border-[#2d415f] hover:border-[#00f0ff] hover:text-[#00f0ff] transition-colors inline-flex items-center gap-1.5"
              title="Print or save binding chart as PDF"
            >
              <Printer className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Print / PDF</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close visual binding map"
              className="p-1.5 rounded text-[#94a3b8] hover:text-white hover:bg-white/10 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Category Filter & Marker Legend Bar */}
        <div className="visual-map-legend-bar px-4 sm:px-6 py-2 bg-[#070b13] border-b border-[#1e293b] flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[10px] font-mono uppercase tracking-wider text-[#64748b] mr-1">
              Categories:
            </span>
            <button
              type="button"
              onClick={() => setActiveCategory('all')}
              className={`visual-map-no-print px-2 py-0.5 rounded text-[11px] font-mono font-semibold border transition-all ${
                activeCategory === 'all'
                  ? 'bg-[#00f0ff] text-black border-[#00f0ff]'
                  : 'bg-[#0b101a] text-[#94a3b8] border-[#2d415f] hover:text-white'
              }`}
            >
              All
            </button>
            {BINDING_CATEGORY_LIST.map(cat => {
              const isSelected = activeCategory === cat.id;
              const isPresent = chartData.activeCategories.has(cat.id);
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setActiveCategory(isSelected ? 'all' : cat.id)}
                  className={`px-2 py-0.5 rounded text-[11px] font-mono border transition-all inline-flex items-center gap-1.5 ${
                    isSelected
                      ? 'font-bold shadow-sm'
                      : isPresent
                        ? 'opacity-90 hover:opacity-100'
                        : 'opacity-40 hover:opacity-75'
                  }`}
                  style={{
                    color: isSelected ? '#050811' : cat.color,
                    backgroundColor: isSelected ? cat.color : cat.bgColor,
                    borderColor: isSelected ? cat.color : cat.borderColor
                  }}
                >
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: isSelected ? '#050811' : cat.color }}
                  />
                  <span>{cat.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2.5 text-[10px] font-mono text-[#64748b]">
            <span><strong className="text-[#ffb700]">[M:…]</strong> Modifier</span>
            <span><strong className="text-[#ffb700]">[H]</strong> Hold</span>
            <span><strong className="text-[#ffb700]">[DT]</strong> Double Tap</span>
            <span><strong className="text-[#ffb700]">[ADD]</strong> AddBind</span>
          </div>
        </div>

        {/* Scrollable Blueprint Canvas */}
        <div className="visual-map-canvas flex-1 overflow-y-auto px-4 sm:px-6 py-5 bg-[#080c14]">
          {/* Unmatched Device Advisory */}
          {!autoMatch && (
            <div className="visual-map-no-print mb-4 px-3.5 py-2.5 rounded-lg bg-[rgba(255,183,0,0.08)] border border-[#ffb700]/35 flex items-start gap-2.5 text-xs text-[#cbd5e1]">
              <Info className="w-4 h-4 text-[#ffb700] shrink-0 mt-0.5" />
              <p className="text-[11px] leading-relaxed">
                No built-in visual diagram automatically matched <strong className="text-white">{device.displayName}</strong>. Showing <strong className="text-[#00f0ff]">{template.name}</strong> — use the <em>Hardware Diagram</em> selector above to preview any supported device (VKB Gladiator NXT EVO, VIRPIL Constellation ALPHA, Thrustmaster Warthog / T.16000M / TWCS, Logitech X56, Saitek Pedals).
              </p>
            </div>
          )}

          {/* Main Interactive Diagram Stage with Measured SVG Leader Lines */}
          <div
            className="visual-map-print-scaler-outer"
            data-print-scaled={printMetrics ? 'true' : 'false'}
            data-print-scale={printMetrics ? printMetrics.scale.toFixed(3) : undefined}
          >
            <div
              ref={stageRef}
              className="visual-map-stage relative w-full py-2"
              data-testid="visual-map-stage"
              style={
                printMetrics
                  ? {
                      width: `${printMetrics.stageWidth}px`,
                      zoom: printMetrics.scale,
                      margin: '0 auto'
                    }
                  : undefined
              }
            >
              {/* Dynamic SVG Leader-Line Overlay (Desktop) — layered ABOVE hardware image (z-10), BELOW callout cards & pins (z-30) */}
              {stageSize.width > 0 && stageSize.height > 0 && (
                <svg
                  className="visual-map-leader-svg pointer-events-none hidden lg:block absolute inset-0 w-full h-full z-20"
                  viewBox={`0 0 ${stageSize.width} ${stageSize.height}`}
                  preserveAspectRatio="none"
                  aria-hidden="true"
                >
                <defs>
                  <filter id="leader-glow" x="-20%" y="-20%" width="140%" height="140%">
                    <feGaussianBlur stdDeviation="2.5" result="blur" />
                    <feMerge>
                      <feMergeNode in="blur" />
                      <feMergeNode in="SourceGraphic" />
                    </feMerge>
                  </filter>
                </defs>
                {leaderLines.map(line => {
                  const isFocused = focusedControlId === line.controlId;
                  const isDimmed = focusedControlId !== null && !isFocused;
                  const strokeColor = isFocused
                    ? '#00f0ff'
                    : line.hasBindings
                      ? line.accentColor
                      : 'rgba(148, 163, 184, 0.42)';
                  const strokeOpacity = isFocused
                    ? 1
                    : isDimmed
                      ? 0.14
                      : line.hasBindings
                        ? 0.88
                        : 0.36;
                  const strokeWidth = isFocused ? 2.5 : line.hasBindings ? 1.6 : 1;

                  return (
                    <g
                      key={line.controlId}
                      style={{ transition: 'opacity 150ms ease' }}
                      opacity={strokeOpacity}
                      filter={isFocused ? 'url(#leader-glow)' : undefined}
                    >
                      {/* Subtle dark halo under leader line so it stays razor sharp across metallic hardware highlights */}
                      <path
                        d={line.pathD}
                        fill="none"
                        stroke="#080c14"
                        strokeWidth={strokeWidth + 2}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        opacity={0.7}
                      />
                      <path
                        d={line.pathD}
                        fill="none"
                        stroke={strokeColor}
                        strokeWidth={strokeWidth}
                        strokeDasharray={line.hasBindings ? undefined : '4 4'}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                      {/* Small socket dot on card edge */}
                      <circle
                        cx={line.cardX}
                        cy={line.cardY}
                        r={isFocused ? 3.5 : 2.5}
                        fill={strokeColor}
                      />
                    </g>
                  );
                })}
              </svg>
            )}

            {/* 3-Column Perimeter + Center Hardware Image Grid */}
            <div className="visual-map-stage-grid grid grid-cols-1 lg:grid-cols-[minmax(260px,1fr)_minmax(320px,430px)_minmax(260px,1fr)] gap-4 lg:gap-9 items-center relative">
              {/* Left Callout Rail */}
              <div className="visual-map-rail-left space-y-2 order-2 lg:order-1 relative z-30">
                {leftCallouts.map(renderCalloutCard)}
              </div>

              {/* Center Hardware Image Stage */}
              <div className="visual-map-rail-center order-1 lg:order-2 flex flex-col items-center justify-center relative z-10">
                {/* Device Model Caption Above Image (never crossed by bottom-rail leader lines) */}
                <div className="mb-1.5 px-3 py-0.5 rounded-full bg-[#0d1424] border border-[#2d415f]/80 text-[10px] font-mono font-bold text-[#94a3b8] uppercase tracking-widest">
                  {template.manufacturer} • {template.shortName}
                </div>

                <div
                  ref={imageBoxRef}
                  className="relative w-full max-w-[430px] mx-auto rounded-2xl overflow-visible select-none"
                  style={{
                    aspectRatio: template.imageAspectRatio,
                    background:
                      'radial-gradient(ellipse at 50% 48%, rgba(56, 189, 248, 0.14) 0%, rgba(15, 23, 42, 0.42) 52%, transparent 74%)'
                  }}
                >
                  <img
                    key={template.imageUrl}
                    src={template.imageUrl}
                    alt={template.name}
                    onLoad={() => setImageLoadedSeq(s => s + 1)}
                    className="w-full h-full object-contain block"
                    style={{
                      filter: 'drop-shadow(0 12px 24px rgba(0, 0, 0, 0.85))'
                    }}
                    draggable={false}
                  />
                </div>
              </div>

              {/* Right Callout Rail */}
              <div className="visual-map-rail-right space-y-2 order-3 relative z-30">
                {rightCallouts.map(renderCalloutCard)}
              </div>
            </div>

            {/* Interactive Control Anchor Pins (rendered at z-30 over SVG leader lines in stage coordinate space) */}
            {leaderLines.map(line => {
              const item = visibleCallouts.find(c => c.callout.id === line.controlId);
              if (!item) return null;
              const isFocused = focusedControlId === item.callout.id;
              const isDimmed = focusedControlId !== null && !isFocused;
              const hasBindings = item.totalBindings > 0;
              const firstCat = item.categoriesPresent.values().next().value as
                | BindingCategoryId
                | undefined;
              const pinColor = isFocused
                ? '#00f0ff'
                : item.highestConflict === 'fatal'
                  ? '#ff2a4b'
                  : item.highestConflict === 'warning'
                    ? '#ffb700'
                    : hasBindings && firstCat
                      ? BINDING_CATEGORIES[firstCat].color
                      : '#64748b';

              return (
                <button
                  key={`pin-${item.callout.id}`}
                  type="button"
                  data-testid={`visual-pin-${item.callout.id}`}
                  aria-label={`${item.callout.title} (${item.totalBindings} mapped)`}
                  title={`${item.callout.title} — ${
                    hasBindings
                      ? `${item.totalBindings} binding${item.totalBindings === 1 ? '' : 's'}`
                      : 'Unbound'
                  }`}
                  onMouseEnter={() => setHoveredControlId(item.callout.id)}
                  onMouseLeave={() => setHoveredControlId(null)}
                  onClick={() =>
                    setPinnedControlId(prev =>
                      prev === item.callout.id ? null : item.callout.id
                    )
                  }
                  className="visual-map-anchor-pin hidden lg:block absolute -translate-x-1/2 -translate-y-1/2 rounded-full transition-all focus:outline-none z-30"
                  style={{
                    left: `${line.anchorX}px`,
                    top: `${line.anchorY}px`,
                    width: isFocused ? '16px' : hasBindings ? '12px' : '9px',
                    height: isFocused ? '16px' : hasBindings ? '12px' : '9px',
                    backgroundColor: pinColor,
                    border: '2px solid #080c14',
                    boxShadow: isFocused
                      ? `0 0 0 3px ${pinColor}55, 0 0 14px ${pinColor}`
                      : hasBindings
                        ? `0 0 10px ${pinColor}aa`
                        : 'none',
                    opacity: isDimmed ? 0.35 : 1
                  }}
                />
              );
            })}

            {/* Bottom Callout Rail (Base Buttons, Encoders, Switches, Rudder Slide Axis) */}
            {bottomCallouts.length > 0 && (
              <div
                data-cols={Math.min(4, bottomCallouts.length)}
                className={`visual-map-bottom-rail mt-5 relative z-30 grid gap-3 ${
                  bottomCallouts.length === 1
                    ? 'grid-cols-1 max-w-md mx-auto'
                    : bottomCallouts.length === 2
                      ? 'grid-cols-1 sm:grid-cols-2 max-w-2xl mx-auto'
                      : bottomCallouts.length === 3
                        ? 'grid-cols-1 sm:grid-cols-3 max-w-4xl mx-auto'
                        : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4'
                }`}
              >
                {bottomCallouts.map(renderCalloutCard)}
              </div>
            )}
            </div>
          </div>

          {/* Empty Filter State */}
          {visibleCallouts.length === 0 && (
            <div className="my-8 p-6 text-center rounded-lg border border-dashed border-[#2d415f] text-xs text-[#94a3b8]">
              No controls match the active filter. Click <strong className="text-[#00f0ff]">All</strong> or toggle <strong className="text-white">All Controls</strong> to display every physical control.
            </div>
          )}

          {/* Additional / Uncharted Mapped Inputs Strip (ensures 100% visibility even for custom virtual buttons) */}
          {visibleUncharted.length > 0 && (
            <div
              data-testid="visual-map-uncharted"
              className="visual-map-uncharted mt-6 p-4 rounded-lg bg-[#0a101d] border border-[#2d415f]"
            >
              <div className="flex items-center justify-between mb-2.5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#cbd5e1]">
                  Additional Mapped Inputs on js{device.instance} ({visibleUncharted.length})
                </h3>
                <span className="text-[10px] font-mono text-[#64748b]">
                  Inputs outside this diagram&apos;s standard button map
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {visibleUncharted.map((entry, idx) => {
                  const catMeta = BINDING_CATEGORIES[entry.category];
                  return (
                    <button
                      key={`${entry.mapName}-${entry.action.name}-${idx}`}
                      type="button"
                      onClick={() => handleActionClick(entry)}
                      className="px-2.5 py-1 rounded text-[11px] font-mono border hover:brightness-125 transition-all inline-flex items-center gap-1.5"
                      style={{
                        color: catMeta.color,
                        backgroundColor: catMeta.bgColor,
                        borderColor: catMeta.borderColor
                      }}
                      title={`${entry.mapName} • Click to edit`}
                    >
                      <span className="text-white font-bold">{entry.rawInput}</span>
                      <span>→</span>
                      <span>
                        {entry.markers.join('')} {entry.displayLabel}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="visual-map-footer px-4 sm:px-6 py-2.5 bg-[#0a101d] border-t border-[#2d415f] flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-[#64748b] shrink-0">
          <span>
            Supported Visual Hardware: VKB Gladiator NXT EVO (R / L / Omni L &amp; R) · VIRPIL Constellation ALPHA (R / L) · Thrustmaster Warthog &amp; T.16000M / TWCS · Logitech X56 · Saitek Rudder Pedals · Hardware photos: EDRefCard (MIT)
          </span>
          <button
            type="button"
            onClick={onClose}
            className="visual-map-no-print px-3.5 py-1 rounded bg-[#1e293b] hover:bg-[#334155] text-white font-semibold transition-colors"
          >
            Close Chart
          </button>
        </div>
      </div>
    </div>
  );
};
