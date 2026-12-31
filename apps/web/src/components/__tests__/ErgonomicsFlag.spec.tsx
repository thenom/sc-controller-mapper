import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { ErgonomicsFlag } from '../ErgonomicsFlag';
import type { ErgonomicsReport } from '../../utils/ergonomicsEvaluator';

describe('ErgonomicsFlag', () => {
  it('renders green flag pill and opens/closes guidelines popover on hover and click', () => {
    const goodReport: ErgonomicsReport = {
      status: 'good',
      tips: [],
      evaluatedActionCount: 24
    };

    render(<ErgonomicsFlag report={goodReport} testId="good-flag" />);

    const btn = screen.getByTestId('good-flag');
    expect(btn.textContent).toContain('Ergonomics ✓');
    expect(screen.queryByTestId('good-flag-popover')).toBeNull();

    // Hover opens popover
    fireEvent.mouseEnter(btn.parentElement!);
    expect(screen.getByTestId('good-flag-popover')).toBeDefined();
    expect(screen.getByText(/HOTAS \/ HOSAS Ergonomics Look Solid/i)).toBeDefined();
    expect(screen.getByText(/All 24 mapped inputs/i)).toBeDefined();

    // Mouse leave closes popover when not pinned
    fireEvent.mouseLeave(btn.parentElement!);
    expect(screen.queryByTestId('good-flag-popover')).toBeNull();

    // Click pins popover open, blur closes
    fireEvent.click(btn);
    expect(screen.getByTestId('good-flag-popover')).toBeDefined();
    fireEvent.blur(btn);
    expect(screen.queryByTestId('good-flag-popover')).toBeNull();
  });

  it('renders amber flag pill with tip count and lists all advisory suggestions in popover', () => {
    const tipsReport: ErgonomicsReport = {
      status: 'tips',
      evaluatedActionCount: 18,
      tips: [
        {
          id: 'tip-1',
          guidelineId: 'hat-coherence',
          guidelineTitle: 'Hat & Switch Coherence',
          controlTitle: 'Coolie Hat',
          actionNames: ['v_view_cycle_fwd', 'v_master_mode_cycle_long'],
          message: 'Coolie Hat mixes Camera & View + Quantum & Scanning.'
        },
        {
          id: 'tip-2',
          guidelineId: 'destructive-guard',
          guidelineTitle: 'Destructive Action Guard',
          actionNames: ['v_eject'],
          message: '`v_eject` is bound to a single-tap press.'
        }
      ]
    };

    render(<ErgonomicsFlag report={tipsReport} align="right" testId="tips-flag" />);

    const btn = screen.getByTestId('tips-flag');
    expect(btn.textContent).toContain('2 Ergonomic Tips');

    fireEvent.focus(btn);
    const popover = screen.getByTestId('tips-flag-popover');
    expect(popover).toBeDefined();
    expect(popover.textContent).toContain('Ergonomics Suggestions (2)');
    expect(popover.textContent).toContain('Coolie Hat mixes Camera & View + Quantum & Scanning.');
    expect(popover.textContent).toContain('`v_eject` is bound to a single-tap press.');
  });
});
