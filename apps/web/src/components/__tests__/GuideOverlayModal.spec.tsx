import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { GuideOverlayModal } from '../GuideOverlayModal';

describe('GuideOverlayModal & DomainArchitectureDiagram', () => {
  it('renders nothing when isOpen is false', () => {
    const { container } = render(
      <GuideOverlayModal isOpen={false} onClose={vi.fn()} />
    );
    expect(container.firstChild).toBeNull();
  });

  it('renders the 4-layer Domain Architecture Diagram and terminology translation table by default', () => {
    render(
      <GuideOverlayModal isOpen={true} initialSection="architecture" onClose={vi.fn()} />
    );

    expect(screen.getByTestId('guide-overlay-modal')).toBeDefined();
    expect(screen.getByTestId('domain-architecture-diagram')).toBeDefined();
    expect(screen.getByText(/Layer 1 • Physical Desk Hardware/i)).toBeDefined();
    expect(screen.getByText(/Layer 2 • Enumeration Layer/i)).toBeDefined();
    expect(screen.getByText(/Layer 3 • Star Citizen Game Engine/i)).toBeDefined();
    expect(screen.getByText(/Layer 4 • Exported Snapshots & scbind Management Layer/i)).toBeDefined();
    expect(screen.getByText(/Quick Terminology Translation Table/i)).toBeDefined();
    expect(screen.getByTestId('guide-standalone-link').getAttribute('href')).toBe('/guides.html#domain-map');
  });

  it('switches between all 4 guide tabs and updates the standalone anchor link', () => {
    render(
      <GuideOverlayModal isOpen={true} initialSection="architecture" onClose={vi.fn()} />
    );

    // Tab 2: Swapped Sticks & pp_resortdevices
    fireEvent.click(screen.getByTestId('guide-tab-swapped-sticks'));
    expect(screen.getByText(/pp_resortdevices <device_type> <slot_A> <slot_B>/i)).toBeDefined();
    expect(screen.getByText(/The 4-Device Ceiling:/i)).toBeDefined();
    expect(screen.getByTestId('guide-standalone-link').getAttribute('href')).toBe('/guides.html#pp-resortdevices');

    // Tab 3: Which scbind Tool?
    fireEvent.click(screen.getByTestId('guide-tab-tools'));
    expect(screen.getByText(/Choosing the Right Tool Inside scbind/i)).toBeDefined();
    expect(screen.getByText(/Quick Import & In-Game Loading Workflow/i)).toBeDefined();
    expect(screen.getByTestId('guide-standalone-link').getAttribute('href')).toBe('/guides.html#scbind-tools');

    // Tab 4: Conflicts, Master Modes & XML
    fireEvent.click(screen.getByTestId('guide-tab-conflicts'));
    expect(screen.getByText(/4-Tier Conflict Severity Spectrum/i)).toBeDefined();
    expect(screen.getByText(/Lossless CryEngine XML Rules/i)).toBeDefined();
    expect(screen.getByTestId('guide-standalone-link').getAttribute('href')).toBe('/guides.html#conflicts-faq');
  });

  it('calls onClose when Close button or X icon is clicked', () => {
    const onClose = vi.fn();
    render(
      <GuideOverlayModal isOpen={true} initialSection="swapped-sticks" onClose={onClose} />
    );

    fireEvent.click(screen.getByText('Close'));
    expect(onClose).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByLabelText('Close guides overlay'));
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});
