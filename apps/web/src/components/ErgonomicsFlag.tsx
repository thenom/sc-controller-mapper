import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle2, Flag, Lightbulb } from 'lucide-react';
import {
  ERGONOMICS_GUIDELINES,
  type ErgonomicsReport
} from '../utils/ergonomicsEvaluator';

interface ErgonomicsFlagProps {
  report: ErgonomicsReport;
  align?: 'left' | 'right';
  testId?: string;
}

const POPOVER_WIDTH_PX = 368;
const VIEWPORT_MARGIN_PX = 12;

/**
 * Compact advisory green/amber Ergonomics Flag pill with a portaled hover/click popover.
 * Uses a body portal with fixed viewport positioning so backdrop-filter glass panels
 * and scroll containers never clip or trap the popover behind sibling cards.
 */
export const ErgonomicsFlag: React.FC<ErgonomicsFlagProps> = ({
  report,
  align = 'left',
  testId
}) => {
  const [open, setOpen] = useState(false);
  const [pinned, setPinned] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number; width: number }>({
    top: 0,
    left: VIEWPORT_MARGIN_PX,
    width: POPOVER_WIDTH_PX
  });

  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const closeTimerRef = useRef<number | null>(null);

  const isGood = report.status === 'good';
  const showPopover = open || pinned;

  const cancelScheduledClose = () => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  const scheduleClose = () => {
    cancelScheduledClose();
    closeTimerRef.current = window.setTimeout(() => {
      setOpen(false);
      closeTimerRef.current = null;
    }, 100);
  };

  const updateCoords = useCallback(() => {
    const btn = buttonRef.current;
    if (!btn) return;
    const rect = btn.getBoundingClientRect();
    const viewportW = typeof window !== 'undefined' ? window.innerWidth : 1280;
    const width = Math.min(POPOVER_WIDTH_PX, Math.max(260, viewportW - VIEWPORT_MARGIN_PX * 2));
    const rawLeft = align === 'right' ? rect.right - width : rect.left;
    const clampedLeft = Math.max(
      VIEWPORT_MARGIN_PX,
      Math.min(rawLeft, viewportW - width - VIEWPORT_MARGIN_PX)
    );
    setCoords({
      top: rect.bottom + 6,
      left: clampedLeft,
      width
    });
  }, [align]);

  useLayoutEffect(() => {
    if (!showPopover) return;
    updateCoords();
  }, [showPopover, updateCoords]);

  useEffect(() => {
    if (!showPopover) return;
    const handleReposition = () => updateCoords();
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        setPinned(false);
      }
    };
    window.addEventListener('resize', handleReposition);
    window.addEventListener('scroll', handleReposition, true);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleReposition, true);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [showPopover, updateCoords]);

  useEffect(() => () => cancelScheduledClose(), []);

  const popoverNode =
    showPopover && typeof document !== 'undefined'
      ? createPortal(
          <div
            role="tooltip"
            data-testid={testId ? `${testId}-popover` : 'ergonomics-flag-popover'}
            onMouseEnter={cancelScheduledClose}
            onMouseLeave={scheduleClose}
            onClick={e => e.stopPropagation()}
            style={{
              position: 'fixed',
              top: `${coords.top}px`,
              left: `${coords.left}px`,
              width: `${coords.width}px`,
              zIndex: 9999
            }}
            className={`p-3.5 rounded-lg bg-[#090e1a] border shadow-[0_14px_40px_rgba(0,0,0,0.85)] text-left text-xs ${
              isGood ? 'border-[#00ff88]/50' : 'border-[#ffb700]/60'
            }`}
          >
            <div className="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-[#2d415f]">
              <div className="flex items-center gap-1.5 font-bold text-white">
                {isGood ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#00ff88] shrink-0" />
                ) : (
                  <Lightbulb className="w-3.5 h-3.5 text-[#ffb700] shrink-0" />
                )}
                <span>
                  {isGood
                    ? 'HOTAS / HOSAS Ergonomics Look Solid'
                    : `Ergonomics Suggestions (${report.tips.length})`}
                </span>
              </div>
              <span className="text-[9px] font-mono uppercase tracking-wider px-1.5 py-0.5 rounded bg-[#141c2c] text-[#94a3b8]">
                Advisory Only
              </span>
            </div>

            {isGood ? (
              <div className="space-y-2 text-[11px] text-[#cbd5e1] leading-relaxed">
                <p>
                  All {report.evaluatedActionCount} mapped inputs align cleanly with our HOTAS/HOSAS ergonomics guidelines (coherent hats, role-aligned hands, hands-on-grip combat controls, and guarded destructive bindings).
                </p>
                <div className="pt-2 border-t border-[#2d415f]/60 space-y-1 text-[10px] text-[#94a3b8]">
                  <div className="font-mono uppercase tracking-wider text-[#64748b]">
                    Guidelines Checked:
                  </div>
                  {ERGONOMICS_GUIDELINES.map(g => (
                    <div key={g.id}>
                      <strong className="text-[#e2e8f0]">{g.title}:</strong> {g.summary}
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="space-y-2.5 text-[11px]">
                <p className="text-[#94a3b8] leading-snug">
                  These are soft usability guidelines—not hard rules. Personal preferences or off-hand reach are completely fine:
                </p>
                <ul className="space-y-2 max-h-72 overflow-y-auto pr-0.5">
                  {report.tips.map(tip => (
                    <li
                      key={tip.id}
                      className="p-2 rounded bg-[rgba(255,183,0,0.08)] border border-[#ffb700]/30 text-[#e2e8f0] leading-relaxed"
                    >
                      <div className="text-[10px] font-mono font-bold text-[#ffb700] uppercase tracking-wider mb-0.5">
                        {tip.guidelineTitle}
                        {tip.controlTitle ? ` · ${tip.controlTitle}` : ''}
                      </div>
                      <div>{tip.message}</div>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>,
          document.body
        )
      : null;

  return (
    <div
      className="relative inline-flex items-center"
      onMouseEnter={() => {
        cancelScheduledClose();
        setOpen(true);
      }}
      onMouseLeave={scheduleClose}
    >
      <button
        ref={buttonRef}
        type="button"
        data-testid={testId || 'ergonomics-flag-btn'}
        aria-expanded={showPopover}
        aria-label={
          isGood
            ? 'Ergonomics guidelines passed — hover or click for details'
            : `${report.tips.length} ergonomics suggestions — hover or click for details`
        }
        onClick={e => {
          e.stopPropagation();
          setPinned(prev => !prev);
        }}
        onFocus={() => {
          cancelScheduledClose();
          setOpen(true);
        }}
        onBlur={() => {
          setOpen(false);
          setPinned(false);
        }}
        className={`text-[10px] font-mono px-2 py-0.5 rounded border inline-flex items-center gap-1 transition-all cursor-pointer ${
          isGood
            ? 'bg-[rgba(0,255,136,0.12)] text-[#00ff88] border-[#00ff88]/35 hover:bg-[rgba(0,255,136,0.2)]'
            : 'bg-[rgba(255,183,0,0.14)] text-[#ffb700] border-[#ffb700]/45 hover:bg-[rgba(255,183,0,0.24)]'
        }`}
      >
        <Flag className="w-2.5 h-2.5 shrink-0" />
        <span>
          {isGood
            ? 'Ergonomics ✓'
            : `${report.tips.length} Ergonomic ${report.tips.length === 1 ? 'Tip' : 'Tips'}`}
        </span>
      </button>
      {popoverNode}
    </div>
  );
};
