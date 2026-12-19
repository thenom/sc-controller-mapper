import { describe, it, expect } from 'vitest';
import { TemporalEvaluator } from '../TemporalEvaluator';
import { ConflictSeverity } from '@sc-mapping/shared-types';
import type { ActionBinding, BindingInput } from '@sc-mapping/shared-types';

function mockInput(
  input: string,
  bindType: 'rebind' | 'addbind' = 'rebind',
  activationMode?: 'press' | 'hold' | 'double_tap' | 'delayed_press' | 'smart_toggle',
  multiTap?: number
): BindingInput {
  const prefixMatch = input.match(/^([a-z0-9]+)_(.*)$/i);
  return {
    input,
    devicePrefix: (prefixMatch ? prefixMatch[1].toLowerCase() : 'js1') as any,
    hardwareKey: prefixMatch ? prefixMatch[2] : input,
    bindType,
    activationMode,
    multiTap
  };
}

describe('TemporalEvaluator', () => {
  const baseActionA: ActionBinding = { name: 'v_lights', inputs: [] };
  const baseActionB: ActionBinding = { name: 'v_radar', inputs: [] };

  it('should return Fatal collision when activationMode and multiTap are identical', () => {
    const inputA = mockInput('js1_button1', 'rebind', 'press', 1);
    const inputB = mockInput('js1_button1', 'rebind', 'press', 1);

    const result = TemporalEvaluator.evaluate(baseActionA, inputA, baseActionB, inputB);
    expect(result.severity).toBe(ConflictSeverity.Fatal);
    expect(result.reason).toContain('Direct Action Collision');
  });

  it('should detect Warning with latency buffer for multiTap 2 vs 1', () => {
    const inputA = mockInput('js1_button2', 'rebind', undefined, 1);
    const inputB = mockInput('js1_button2', 'rebind', undefined, 2);

    const result = TemporalEvaluator.evaluate(baseActionA, inputA, baseActionB, inputB);
    expect(result.severity).toBe(ConflictSeverity.Warning);
    expect(result.reason).toContain('Input Latency Buffer (~250ms)');
  });

  it('should return Warning for hold vs press on benign non-destructive actions', () => {
    const inputA = mockInput('js1_button3', 'rebind', 'press');
    const inputB = mockInput('js1_button3', 'rebind', 'hold');

    const result = TemporalEvaluator.evaluate(baseActionA, inputA, baseActionB, inputB);
    expect(result.severity).toBe(ConflictSeverity.Warning);
    expect(result.reason).toContain('Contextual Activation Conflict');
  });

  it('should escalate to Fatal if hold vs press involves a destructive action (v_self_destruct)', () => {
    const destructAction: ActionBinding = { name: 'v_self_destruct', inputs: [] };
    const inputA = mockInput('js1_button4', 'rebind', 'hold');
    const inputB = mockInput('js1_button4', 'rebind', 'press');

    const result = TemporalEvaluator.evaluate(destructAction, inputA, baseActionB, inputB);
    expect(result.severity).toBe(ConflictSeverity.Fatal);
    expect(result.reason).toContain('Destructive Action Safety Conflict');
  });

  it('should detect inherent hold actions like v_toggle_qdrive_engagement and return None when paired with tap', () => {
    const qdriveAction: ActionBinding = {
      name: 'v_toggle_qdrive_engagement',
      label: 'Engage Quantum Drive (Hold)',
      description: 'Engages the quantum drive.',
      inputs: []
    };
    const mmCycleAction: ActionBinding = {
      name: 'v_master_mode_cycle',
      inputs: []
    };

    const inputA = mockInput('js2_button3', 'rebind'); // activationMode omitted in user XML
    const inputB = mockInput('js2_button3', 'rebind'); // activationMode omitted in user XML

    const result = TemporalEvaluator.evaluate(mmCycleAction, inputA, qdriveAction, inputB);
    expect(result.severity).toBe(ConflictSeverity.None);
    expect(result.reason).toContain('Compatible Tap vs. Hold combination');
  });

  it('should query CatalogManager when activationMode, label, and description are omitted', () => {
    const rawQdrive: ActionBinding = { name: 'v_toggle_qdrive_engagement', inputs: [] };
    const rawCycle: ActionBinding = { name: 'v_master_mode_cycle', inputs: [] };
    const inputA = mockInput('js2_button3', 'rebind');
    const inputB = mockInput('js2_button3', 'rebind');

    const modeA = TemporalEvaluator.resolveEffectiveActivationMode(rawCycle, inputA);
    const modeB = TemporalEvaluator.resolveEffectiveActivationMode(rawQdrive, inputB);
    expect(modeA).toBe('tap');
    expect(modeB).toBe('delayed_press');

    const evalResult = TemporalEvaluator.evaluate(rawCycle, inputA, rawQdrive, inputB);
    expect(evalResult.severity).toBe(ConflictSeverity.None);
  });

  it('should resolve fallback activation modes from label/description cues and naming suffixes for non-catalog actions', () => {
    const labelHold: ActionBinding = {
      name: 'custom_unknown_a',
      label: 'Activate Shield Overdrive (Hold)',
      inputs: []
    };
    const descLongPress: ActionBinding = {
      name: 'custom_unknown_b',
      description: 'Requires long press to engage',
      inputs: []
    };
    const suffixHold: ActionBinding = { name: 'custom_overdrive_hold', inputs: [] };
    const suffixLong: ActionBinding = { name: 'custom_overdrive_long', inputs: [] };
    const suffixDelayed: ActionBinding = { name: 'custom_overdrive_delayed', inputs: [] };
    const suffixTap: ActionBinding = { name: 'custom_overdrive_tap', inputs: [] };
    const plainAction: ActionBinding = { name: 'custom_overdrive_plain', inputs: [] };

    const blankInput = mockInput('js1_button8', 'rebind');
    expect(TemporalEvaluator.resolveEffectiveActivationMode(labelHold, blankInput)).toBe('delayed_press');
    expect(TemporalEvaluator.resolveEffectiveActivationMode(descLongPress, blankInput)).toBe('delayed_press');
    expect(TemporalEvaluator.resolveEffectiveActivationMode(suffixHold, blankInput)).toBe('delayed_press');
    expect(TemporalEvaluator.resolveEffectiveActivationMode(suffixLong, blankInput)).toBe('delayed_press');
    expect(TemporalEvaluator.resolveEffectiveActivationMode(suffixDelayed, blankInput)).toBe('delayed_press');
    expect(TemporalEvaluator.resolveEffectiveActivationMode(suffixTap, blankInput)).toBe('tap');
    expect(TemporalEvaluator.resolveEffectiveActivationMode(plainAction, blankInput)).toBe('press');
  });

  it('should detect Rule A latency warning for double_tap vs press and allow compatible non-interfering modes', () => {
    const doubleTapInput = mockInput('js1_button6', 'rebind', 'double_tap');
    const pressInput = mockInput('js1_button6', 'rebind', 'press');
    const smartToggleInput = mockInput('js1_button6', 'rebind', 'smart_toggle');

    const ruleAResult = TemporalEvaluator.evaluate(baseActionA, doubleTapInput, baseActionB, pressInput);
    expect(ruleAResult.severity).toBe(ConflictSeverity.Warning);
    expect(ruleAResult.reason).toContain('Input Latency Penalty');

    const compatibleResult = TemporalEvaluator.evaluate(baseActionA, smartToggleInput, baseActionB, pressInput);
    expect(compatibleResult.severity).toBe(ConflictSeverity.None);
  });
});
