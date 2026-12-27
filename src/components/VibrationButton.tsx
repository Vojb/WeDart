import React from "react";
import { Button, ButtonProps } from "@mui/material";
import { vibrateDevice } from "../theme/ThemeProvider";
import { useStore } from "../store/useStore";
import { fastTap } from "../utils/fastTap";

interface VibrationButtonProps extends ButtonProps {
  vibrationPattern?: number | number[]; // Duration in ms or pattern array
}

/**
 * Button with haptic feedback that fires reliably on touch screens.
 *
 * The action runs on pointer-up (see utils/fastTap) instead of waiting for the
 * browser's click, which touch devices drop when the finger drifts slightly or
 * two taps land close together.
 */
const VibrationButton: React.FC<VibrationButtonProps> = ({
  vibrationPattern = 50,
  onClick,
  onPointerDown,
  onPointerUp,
  onPointerCancel,
  disabled,
  children,
  ...props
}) => {
  const handleTap = (
    e: React.PointerEvent<HTMLButtonElement> | React.MouseEvent<HTMLButtonElement>,
  ) => {
    const state = useStore.getState();
    if (!state.hasUserActivation) state.setUserActivation(true);
    if (state.vibrationEnabled) vibrateDevice(vibrationPattern);
    onClick?.(e as React.MouseEvent<HTMLButtonElement>);
  };

  // Links navigate on the native click, which fast-tap swallows, so they keep
  // ordinary click handling.
  const isLink =
    "href" in props ||
    ("component" in props && (props as { component?: unknown }).component !== "button");

  if (isLink) {
    return (
      <Button
        disabled={disabled}
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
        {...props}
        onClick={handleTap}
      >
        {children}
      </Button>
    );
  }

  const tapHandlers = fastTap<HTMLButtonElement>(handleTap, {
    disabled: !!disabled,
    onPointerDown,
    onPointerUp,
    onPointerCancel,
  });

  return (
    <Button disabled={disabled} {...props} {...tapHandlers}>
      {children}
    </Button>
  );
};

export default VibrationButton;
