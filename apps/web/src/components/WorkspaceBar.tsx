import React, { useState } from 'react';
import type { ActionMapsDocument, ConflictReport } from '@sc-mapping/shared-types';
import {
  AlertCircle,
  Check,
  Combine,
  Edit3,
  Layers,
  RotateCcw,
  Trash2,
  X
} from 'lucide-react';
import { validateProfileName } from '../utils/profileNameValidation';
import type { ErgonomicsReport } from '../utils/ergonomicsEvaluator';
import { ErgonomicsFlag } from './ErgonomicsFlag';

interface WorkspaceBarProps {
  doc: ActionMapsDocument | null;
  workspaceSource: string;
  joystickCount: number;
  totalActionsCount: number;
  conflictReport: ConflictReport | null;
  ergonomicsReport?: ErgonomicsReport | null;
  activeTab: 'matrix' | 'inspector' | 'conflicts' | 'combiner';
  onRenameWorkspace: (nextName: string) => void;
  onClearWorkspace: () => void;
  onResetToSample: () => void;
  onOpenCombiner: () => void;
  onOpenConflicts: () => void;
}

export const WorkspaceBar: React.FC<WorkspaceBarProps> = ({
  doc,
  workspaceSource,
  joystickCount,
  totalActionsCount,
  conflictReport,
  ergonomicsReport,
  activeTab,
  onRenameWorkspace,
  onClearWorkspace,
  onResetToSample,
  onOpenCombiner,
  onOpenConflicts
}) => {
  const [confirmingClear, setConfirmingClear] = useState(false);

  const profileName = doc?.profileName ?? '';
  const nameValidation = validateProfileName(profileName);
  const actionMapCount = Object.keys(doc?.actionMaps || {}).length;
  const conflictCount = conflictReport?.conflicts.length || 0;
  const isBlank = joystickCount === 0 && totalActionsCount === 0;

  return (
    <div
      data-testid="workspace-bar"
      className="glass-panel p-4 mb-6 border-[#00f0ff]/35 shadow-[0_0_24px_rgba(0,240,255,0.06)] space-y-3 text-xs"
    >
      {/* Top Row: Workspace Identity, Inline Name Editor & Lifecycle Actions */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center flex-wrap gap-2.5 min-w-0">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[rgba(0,240,255,0.14)] border border-[#00f0ff]/45 text-[#00f0ff] font-mono font-bold text-[11px] uppercase tracking-wider shrink-0">
            <Layers className="w-3.5 h-3.5" />
            <span>Active Workspace</span>
          </div>

          <label className="relative inline-flex items-center min-w-[200px] sm:min-w-[250px] flex-1 sm:flex-initial">
            <span className="sr-only">Workspace Profile Name</span>
            <Edit3 className="w-3.5 h-3.5 text-[#64748b] absolute left-2.5 pointer-events-none" />
            <input
              type="text"
              data-testid="workspace-name-input"
              value={profileName}
              onChange={(e) => onRenameWorkspace(e.target.value)}
              placeholder="Untitled_Workspace"
              aria-invalid={!nameValidation.valid}
              title={
                nameValidation.valid
                  ? `Exports as ${nameValidation.exportFileName}`
                  : nameValidation.error || 'Invalid profile name'
              }
              className={`w-full pl-8 pr-3 py-1 rounded bg-[#090d15] border focus:outline-none text-white font-mono font-semibold text-xs transition-colors ${
                nameValidation.valid
                  ? 'border-[#2d415f] hover:border-[#00f0ff]/50 focus:border-[#00f0ff]'
                  : 'border-[#ff3344] focus:border-[#ff3344] shadow-[0_0_10px_rgba(255,51,68,0.25)]'
              }`}
            />
          </label>

          <span
            data-testid="workspace-source-badge"
            className="text-[11px] font-mono px-2 py-0.5 rounded bg-[#090d15] border border-[#2d415f] text-[#cbd5e1] truncate max-w-[240px]"
            title={`Current workspace source: ${workspaceSource}`}
          >
            {workspaceSource}
          </span>

          <span className="text-[10px] font-mono text-[#00ff88]/85 hidden md:inline">
            • Auto-saved locally
          </span>
        </div>

        {/* Workspace Actions */}
        <div className="flex items-center flex-wrap gap-2 shrink-0">
          {activeTab !== 'combiner' && (
            <button
              type="button"
              data-testid="workspace-open-combiner-btn"
              onClick={onOpenCombiner}
              className={`px-3 py-1 rounded font-mono text-xs font-semibold inline-flex items-center gap-1.5 border transition-all ${
                isBlank
                  ? 'bg-[#00f0ff] text-black border-[#00f0ff] shadow-[0_0_12px_rgba(0,240,255,0.35)]'
                  : 'bg-[rgba(0,240,255,0.1)] hover:bg-[#00f0ff] text-[#00f0ff] hover:text-black border-[#00f0ff]/45'
              }`}
              title="Mix and match single-device controller role modules into this workspace"
            >
              <Combine className="w-3.5 h-3.5" />
              <span>Build in Rig Combiner</span>
            </button>
          )}

          <button
            type="button"
            data-testid="reset-sample-workspace-btn"
            onClick={() => {
              setConfirmingClear(false);
              onResetToSample();
            }}
            className="px-2.5 py-1 rounded font-mono text-xs bg-[#090d15] hover:bg-[#162033] text-[#cbd5e1] hover:text-white border border-[#2d415f] hover:border-[#00f0ff]/50 inline-flex items-center gap-1.5 transition-all"
            title="Reload the built-in Dual VKB EVO demo sample into the workspace"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Load Demo</span>
          </button>

          {confirmingClear ? (
            <div className="inline-flex items-center gap-1 bg-[rgba(255,51,68,0.14)] border border-[#ff3344]/60 rounded px-2 py-0.5">
              <span className="text-[11px] font-mono text-[#ff6b81] font-semibold mr-1">
                Clear all binds?
              </span>
              <button
                type="button"
                data-testid="confirm-clear-workspace-btn"
                onClick={() => {
                  setConfirmingClear(false);
                  onClearWorkspace();
                }}
                className="px-2 py-0.5 rounded bg-[#ff3344] hover:bg-[#ff4d5e] text-white font-mono text-[11px] font-bold inline-flex items-center gap-1"
              >
                <Check className="w-3 h-3" /> Yes
              </button>
              <button
                type="button"
                onClick={() => setConfirmingClear(false)}
                className="px-1.5 py-0.5 rounded bg-[#1e293b] hover:bg-[#334155] text-[#cbd5e1] font-mono text-[11px] inline-flex items-center"
                title="Cancel clear"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              data-testid="clear-workspace-btn"
              onClick={() => setConfirmingClear(true)}
              disabled={isBlank}
              className="px-2.5 py-1 rounded font-mono text-xs bg-[#090d15] hover:bg-[rgba(255,51,68,0.12)] disabled:opacity-40 text-[#94a3b8] hover:text-[#ff6b81] border border-[#2d415f] hover:border-[#ff3344]/50 inline-flex items-center gap-1.5 transition-all"
              title="Clear the active workspace to start a blank profile"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear Workspace</span>
            </button>
          )}
        </div>
      </div>

      {/* Strict Validation Banner when Workspace Name is blank or invalid */}
      {!nameValidation.valid && (
        <div
          data-testid="workspace-name-error"
          role="alert"
          className="px-3 py-1.5 rounded bg-[rgba(255,51,68,0.12)] border border-[#ff3344]/50 text-[#ff6b81] text-[11px] flex items-center gap-2"
        >
          <AlertCircle className="w-3.5 h-3.5 shrink-0 text-[#ff3344]" />
          <span>
            <strong>Export XML disabled:</strong> {nameValidation.error}
          </span>
        </div>
      )}

      {/* Bottom Strip: Shared Scope Hint + Live Telemetry */}
      <div className="pt-2.5 border-t border-[#2d415f]/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px]">
        <p className="text-[#8492a6]">
          All 4 tabs operate on this live workspace—combine modules, re-index devices, edit bindings, and resolve conflicts before exporting your final XML.
        </p>

        <div className="flex items-center flex-wrap gap-3 font-mono text-xs text-[#94a3b8] shrink-0">
          <span>
            Devices: <strong className="text-white">{joystickCount}</strong>
          </span>
          <span>•</span>
          <span>
            Action Maps: <strong className="text-[#00f0ff]">{actionMapCount}</strong>
          </span>
          <span>•</span>
          <span>
            Total Actions: <strong className="text-[#00ff88]">{totalActionsCount}</strong>
          </span>
          <span>•</span>
          <button
            type="button"
            onClick={onOpenConflicts}
            className="hover:underline inline-flex items-center gap-1"
            title="View conflicts for this active workspace"
          >
            <span>Conflicts:</span>
            <strong className={conflictReport?.hasFatalConflicts ? 'text-[#ff2a4b]' : conflictCount > 0 ? 'text-[#ffb700]' : 'text-[#00ff88]'}>
              {conflictCount}
            </strong>
          </button>
          {ergonomicsReport && ergonomicsReport.evaluatedActionCount > 0 && (
            <>
              <span>•</span>
              <ErgonomicsFlag
                report={ergonomicsReport}
                align="right"
                testId="workspace-ergonomics-flag"
              />
            </>
          )}
        </div>
      </div>
    </div>
  );
};
