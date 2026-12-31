import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { ErgonomicsFlag } from '../ErgonomicsFlag';
import type { ErgonomicsReport } from '../../utils/ergonomicsEvaluator';

describe('ErgonomicsFlag', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('renders green flag pill and portals popover to document.body above glass panels', () => {
    vi.useFakeTimers();
    const goodReport: ErgonomicsReport = {
      status: 'good',
      tips: [],
      evaluatedActionCount: 24
    };

    render(<ErgonomicsFlag report={goodReport} testId="good-flag" />);

    const btn = screen.getByTestId('good-flag');
    expect(btn.textContent).toContain('Ergonomics ✓');
    expect(screen.queryByTestId('good-flag-popover')).toBeNull();

    // Hover opens portaled popover in document.body with top-layer z-index
    fireEvent.mouseEnter(btn.parentElement!);
    const popover = screen.getByTestId('good-flag-popover');
    expect(popover.parentElement).toBe(document.body);
    expect(popover.style.position).toBe('fixed');
    expect(popover.style.zIndex).toBe('9999');
    expect(screen.getByText(/HOTAS \/ HOSAS Ergonomics Look Solid/i)).toBeDefined();
    expect(screen.getByText(/All 24 mapped inputs/i)).toBeDefined();

    // Moving mouse into popover cancels scheduled close
    fireEvent.mouseLeave(btn.parentElement!);
    fireEvent.mouseEnter(popover);
    act(() => {
      vi.advanceTimersByTime(150);
    });
    expect(screen.getByTestId('good-flag-popover')).toBeDefined();

    // Leaving popover closes after short delay
    fireEvent.mouseLeave(popover);
    act(() => {
      vi.advanceTimersByTime(150);
    });
    expect(screen.queryByTestId('good-flag-popover')).toBeNull();

    // Click pins popover open, Escape closes it
    fireEvent.click(btn);
    expect(screen.getByTestId('good-flag-popover')).toBeDefined();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByTestId('good-flag-popover')).toBeNull();

    // Focus opens, blur closes
    fireEvent.focus(btn);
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

    // Repositioning on resize/scroll keeps popover visible cleanly
    fireEvent.resize(window);
    fireEvent.scroll(window);
    expect(screen.getByTestId('tips-flag-popover')).toBeDefined();
  });
});
