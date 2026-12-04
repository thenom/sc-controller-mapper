import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useBrowserGamepads } from '../useBrowserGamepads';

describe('useBrowserGamepads hook', () => {
  let rafCallbacks: Array<FrameRequestCallback> = [];
  let nextRafId = 1;
  let originalGetGamepads: any;

  beforeEach(() => {
    rafCallbacks = [];
    nextRafId = 1;
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
      rafCallbacks.push(cb);
      return nextRafId++;
    });
    vi.stubGlobal('cancelAnimationFrame', vi.fn());
    originalGetGamepads = navigator.getGamepads;
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    if (originalGetGamepads) {
      Object.defineProperty(navigator, 'getGamepads', {
        value: originalGetGamepads,
        configurable: true,
        writable: true
      });
    }
  });

  function triggerRaf() {
    const cbs = [...rafCallbacks];
    rafCallbacks = [];
    cbs.forEach(cb => cb(performance.now()));
  }

  function mockGamepads(pads: Array<Partial<Gamepad> | null>) {
    Object.defineProperty(navigator, 'getGamepads', {
      value: vi.fn(() => pads as Gamepad[]),
      configurable: true,
      writable: true
    });
  }

  it('tracks connected gamepads and updates on gamepadconnected / gamepaddisconnected events', () => {
    const pad0: Partial<Gamepad> = {
      index: 0,
      id: 'VKBsim Gladiator EVO R (Vendor: 231d Product: 0200)',
      connected: true,
      buttons: [],
      axes: []
    };
    mockGamepads([]);

    const { result } = renderHook(() => useBrowserGamepads());
    expect(result.current.connectedGamepads).toEqual([]);

    mockGamepads([pad0]);
    act(() => {
      window.dispatchEvent(new Event('gamepadconnected'));
    });

    expect(result.current.connectedGamepads.length).toBe(1);
    expect(result.current.connectedGamepads[0].index).toBe(0);
    expect(result.current.connectedGamepads[0].vidPid).toEqual({ vid: '231d', pid: '0200' });

    mockGamepads([]);
    act(() => {
      window.dispatchEvent(new Event('gamepaddisconnected'));
    });
    expect(result.current.connectedGamepads).toEqual([]);
  });

  it('identifies physical gamepad on leading-edge button press during pairing capture mode', () => {
    const btnSlot0 = { pressed: true, value: 1.0 }; // already held before capture starts
    const btnSlot1 = { pressed: false, value: 0.0 };
    const pad0: Partial<Gamepad> = {
      index: 0,
      id: 'T.16000M (Vendor: 044f Product: b10a)',
      connected: true,
      buttons: [btnSlot0 as GamepadButton],
      axes: []
    };
    const pad1: Partial<Gamepad> = {
      index: 1,
      id: 'T.16000M (Vendor: 044f Product: b10a)',
      connected: true,
      buttons: [btnSlot1 as GamepadButton],
      axes: []
    };
    mockGamepads([pad0, pad1]);

    const onIdentified = vi.fn();
    renderHook(() =>
      useBrowserGamepads({
        pairingTargetJs: 1,
        onGamepadIdentified: onIdentified
      })
    );

    // Frame 1: initializes baseline states — already-held button on slot 0 must NOT trigger pairing
    act(() => { triggerRaf(); });
    expect(onIdentified).not.toHaveBeenCalled();

    // Frame 2: user pulls trigger on slot 1 -> identifies browser slot 1 as XML js1
    btnSlot1.pressed = true;
    btnSlot1.value = 1.0;
    act(() => { triggerRaf(); });

    expect(onIdentified).toHaveBeenCalledTimes(1);
    expect(onIdentified).toHaveBeenCalledWith(1, 1);
  });
});
