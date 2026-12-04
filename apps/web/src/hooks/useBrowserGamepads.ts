import { useEffect, useState, useCallback, useRef } from 'react';
import { toBrowserGamepadInfo, type BrowserGamepadInfo } from '../utils/devicePairing';

interface UseBrowserGamepadsOptions {
  /** When non-null, polls connected gamepads for any button press to identify which browser slot maps to this XML jsX instance */
  pairingTargetJs?: number | null;
  /** Invoked when a physical button press is detected during pairing capture */
  onGamepadIdentified?: (browserIndex: number, targetXmlInstance: number) => void;
}

function readConnectedGamepads(): BrowserGamepadInfo[] {
  if (typeof navigator === 'undefined' || !navigator.getGamepads) return [];
  const pads = navigator.getGamepads();
  const list: BrowserGamepadInfo[] = [];
  for (let i = 0; i < pads.length; i++) {
    const gp = pads[i];
    if (gp && gp.connected) {
      list.push(
        toBrowserGamepadInfo({
          index: gp.index ?? i,
          id: gp.id,
          buttons: gp.buttons,
          axes: gp.axes
        })
      );
    }
  }
  return list;
}

function areGamepadListsEqual(a: BrowserGamepadInfo[], b: BrowserGamepadInfo[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (
      a[i].index !== b[i].index ||
      a[i].id !== b[i].id ||
      a[i].buttons !== b[i].buttons ||
      a[i].axes !== b[i].axes
    ) {
      return false;
    }
  }
  return true;
}

/**
 * Tracks connected HTML5 Gamepads via gamepadconnected/disconnected events
 * and supports one-click "Press any button to pair" capture for identifying physical sticks.
 */
export function useBrowserGamepads({
  pairingTargetJs = null,
  onGamepadIdentified
}: UseBrowserGamepadsOptions = {}) {
  const [connectedGamepads, setConnectedGamepads] = useState<BrowserGamepadInfo[]>(() =>
    readConnectedGamepads()
  );

  const onIdentifiedRef = useRef(onGamepadIdentified);
  onIdentifiedRef.current = onGamepadIdentified;

  const refreshGamepads = useCallback(() => {
    const next = readConnectedGamepads();
    setConnectedGamepads(prev => (areGamepadListsEqual(prev, next) ? prev : next));
  }, []);

  // Listen to browser connect/disconnect events
  useEffect(() => {
    refreshGamepads();
    const handleEvent = () => refreshGamepads();
    window.addEventListener('gamepadconnected', handleEvent);
    window.addEventListener('gamepaddisconnected', handleEvent);
    return () => {
      window.removeEventListener('gamepadconnected', handleEvent);
      window.removeEventListener('gamepaddisconnected', handleEvent);
    };
  }, [refreshGamepads]);

  // Leading-edge button capture loop while pairingTargetJs !== null
  useEffect(() => {
    if (pairingTargetJs === null) return;
    if (typeof navigator === 'undefined' || !navigator.getGamepads) return;

    let rafId: number | null = null;
    const prevPressed = new Map<string, boolean>();
    let initialized = false;

    const pollForPair = () => {
      const pads = navigator.getGamepads();
      const liveList: BrowserGamepadInfo[] = [];

      for (let i = 0; i < pads.length; i++) {
        const gp = pads[i];
        if (!gp || !gp.connected) continue;
        const gIdx = gp.index ?? i;
        liveList.push(
          toBrowserGamepadInfo({
            index: gIdx,
            id: gp.id,
            buttons: gp.buttons,
            axes: gp.axes
          })
        );

        for (let b = 0; b < gp.buttons.length; b++) {
          const btn = gp.buttons[b];
          const key = `${gIdx}_${b}`;
          const isPressed = Boolean(btn.pressed || btn.value > 0.5);
          const wasPressed = prevPressed.get(key) || false;
          prevPressed.set(key, isPressed);

          // Ignore buttons already held at the moment pairing started
          if (initialized && isPressed && !wasPressed) {
            setConnectedGamepads(prev => (areGamepadListsEqual(prev, liveList) ? prev : liveList));
            onIdentifiedRef.current?.(gIdx, pairingTargetJs);
            return;
          }
        }
      }

      initialized = true;
      setConnectedGamepads(prev => (areGamepadListsEqual(prev, liveList) ? prev : liveList));
      rafId = requestAnimationFrame(pollForPair);
    };

    rafId = requestAnimationFrame(pollForPair);
    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, [pairingTargetJs]);

  return {
    connectedGamepads,
    refreshGamepads
  };
}
