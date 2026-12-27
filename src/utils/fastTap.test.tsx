import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { fastTap, resetFastTapForTests } from "./fastTap";

// jsdom has no PointerEvent, so fireEvent would drop clientX/pointerId.
if (typeof window.PointerEvent === "undefined") {
  class PointerEventPolyfill extends MouseEvent {
    pointerId: number;
    pointerType: string;
    constructor(type: string, init: PointerEventInit = {}) {
      super(type, init);
      this.pointerId = init.pointerId ?? 0;
      this.pointerType = init.pointerType ?? "touch";
    }
  }
  window.PointerEvent = PointerEventPolyfill as unknown as typeof PointerEvent;
}

afterEach(() => resetFastTapForTests());

const renderButton = (onTap: () => void, disabled = false) =>
  render(<button {...fastTap(onTap, { disabled })}>Tap</button>);

const tap = (el: HTMLElement, from = { x: 10, y: 10 }, to = from) => {
  fireEvent.pointerDown(el, { pointerId: 1, clientX: from.x, clientY: from.y, button: 0 });
  fireEvent.pointerUp(el, { pointerId: 1, clientX: to.x, clientY: to.y });
  // The browser's own click follows at the release point.
  fireEvent.click(el, { clientX: to.x, clientY: to.y, detail: 1 });
};

describe("fastTap", () => {
  it("fires once per tap, ignoring the trailing native click", () => {
    const onTap = vi.fn();
    renderButton(onTap);
    tap(screen.getByText("Tap"));
    expect(onTap).toHaveBeenCalledTimes(1);
  });

  it("still fires when the finger drifts a little", () => {
    const onTap = vi.fn();
    renderButton(onTap);
    tap(screen.getByText("Tap"), { x: 10, y: 10 }, { x: 22, y: 25 });
    expect(onTap).toHaveBeenCalledTimes(1);
  });

  it("registers rapid repeat taps on the same spot", () => {
    const onTap = vi.fn();
    renderButton(onTap);
    const el = screen.getByText("Tap");
    tap(el);
    tap(el);
    tap(el);
    expect(onTap).toHaveBeenCalledTimes(3);
  });

  it("ignores a swipe", () => {
    const onTap = vi.fn();
    renderButton(onTap);
    const el = screen.getByText("Tap");
    fireEvent.pointerDown(el, { pointerId: 1, clientX: 0, clientY: 0, button: 0 });
    fireEvent.pointerUp(el, { pointerId: 1, clientX: 0, clientY: 120 });
    expect(onTap).not.toHaveBeenCalled();
  });

  it("works from the keyboard (click without a pointer)", () => {
    const onTap = vi.fn();
    renderButton(onTap);
    fireEvent.click(screen.getByText("Tap"), { detail: 0 });
    expect(onTap).toHaveBeenCalledTimes(1);
  });

  it("does nothing when disabled", () => {
    const onTap = vi.fn();
    renderButton(onTap, true);
    tap(screen.getByText("Tap"));
    expect(onTap).not.toHaveBeenCalled();
  });
});
