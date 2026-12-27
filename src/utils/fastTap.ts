import type React from "react";

/**
 * Reliable tap handling for touch screens.
 *
 * A browser `click` is dropped when the finger drifts a few pixels between
 * down and up, when two quick taps land on the same spot (double-tap zoom),
 * or when the main thread is busy. Score keypads get tapped fast and hard, so
 * instead we fire on `pointerup` with a generous movement tolerance, and swallow
 * the trailing native click so the action never runs twice (and never lands as
 * a "ghost click" on whatever rendered underneath after the tap).
 *
 * Keyboard activation and programmatic clicks (no preceding pointer) still go
 * through `onClick`.
 */

/** How far a finger may drift between down and up and still count as a tap. */
const MOVE_TOLERANCE_PX = 24;
/** Window after a fast tap during which the browser's own click is ignored. */
const GHOST_CLICK_MS = 600;
/** Radius around the tap point in which a trailing click counts as a ghost. */
const GHOST_CLICK_RADIUS_PX = 40;

interface ActivePointer {
  pointerId: number;
  x: number;
  y: number;
}

const activePointers = new WeakMap<Element, ActivePointer>();
let lastTap: { time: number; x: number; y: number } | null = null;
let ghostGuardInstalled = false;

function installGhostClickGuard() {
  if (ghostGuardInstalled || typeof window === "undefined") return;
  ghostGuardInstalled = true;
  window.addEventListener(
    "click",
    (event) => {
      if (!lastTap) return;
      // detail === 0: keyboard or programmatic click, never a ghost.
      if (event.detail === 0) return;
      if (performance.now() - lastTap.time > GHOST_CLICK_MS) {
        lastTap = null;
        return;
      }
      const dx = event.clientX - lastTap.x;
      const dy = event.clientY - lastTap.y;
      if (dx * dx + dy * dy > GHOST_CLICK_RADIUS_PX * GHOST_CLICK_RADIUS_PX) {
        return;
      }
      lastTap = null;
      event.stopPropagation();
      event.preventDefault();
    },
    { capture: true },
  );
}

export interface FastTapHandlers<E extends Element> {
  onPointerDown: (e: React.PointerEvent<E>) => void;
  onPointerUp: (e: React.PointerEvent<E>) => void;
  onPointerCancel: (e: React.PointerEvent<E>) => void;
  onClick: (e: React.MouseEvent<E>) => void;
}

export interface FastTapOptions<E extends Element> {
  disabled?: boolean;
  onPointerDown?: (e: React.PointerEvent<E>) => void;
  onPointerUp?: (e: React.PointerEvent<E>) => void;
  onPointerCancel?: (e: React.PointerEvent<E>) => void;
}

/**
 * Returns event props to spread onto an element so `onTap` fires reliably on
 * touch. Safe to call inside loops and render helpers (it is not a hook).
 */
export function fastTap<E extends Element = Element>(
  onTap: (e: React.PointerEvent<E> | React.MouseEvent<E>) => void,
  options: FastTapOptions<E> = {},
): FastTapHandlers<E> {
  installGhostClickGuard();
  const { disabled = false } = options;

  return {
    onPointerDown: (e) => {
      options.onPointerDown?.(e);
      if (disabled) return;
      if (e.pointerType === "mouse" && e.button !== 0) return;
      activePointers.set(e.currentTarget, {
        pointerId: e.pointerId,
        x: e.clientX,
        y: e.clientY,
      });
    },
    onPointerUp: (e) => {
      options.onPointerUp?.(e);
      const el = e.currentTarget;
      const start = activePointers.get(el);
      activePointers.delete(el);
      if (disabled || !start || start.pointerId !== e.pointerId) return;
      const dx = e.clientX - start.x;
      const dy = e.clientY - start.y;
      if (dx * dx + dy * dy > MOVE_TOLERANCE_PX * MOVE_TOLERANCE_PX) return;
      lastTap = { time: performance.now(), x: e.clientX, y: e.clientY };
      onTap(e);
    },
    onPointerCancel: (e) => {
      options.onPointerCancel?.(e);
      activePointers.delete(e.currentTarget);
    },
    // Reached only for clicks the ghost guard let through: keyboard,
    // programmatic, or a pointer sequence that did not end in a fast tap.
    onClick: (e) => {
      if (disabled) return;
      onTap(e);
    },
  };
}

/** Test helper: forget the last tap so the ghost-click guard is idle. */
export function resetFastTapForTests() {
  lastTap = null;
}
