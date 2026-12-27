import React, { ReactNode, useEffect, useLayoutEffect } from "react";
import { ThemeProvider as MuiThemeProvider } from "@mui/material/styles";
import { CssBaseline } from "@mui/material";
import { MotionConfig } from "framer-motion";
import { useStore } from "../store/useStore";
import { createAppTheme } from "./theme";

/** Fire a haptic pulse if the user has vibration enabled and the device supports it. */
export const vibrateDevice = (pattern: number | number[]): boolean => {
  if (useStore.getState().vibrationEnabled === false) return false;
  if (typeof navigator.vibrate !== "function") return false;
  try {
    return navigator.vibrate(pattern);
  } catch {
    return false;
  }
};

interface ThemeProviderProps {
  children: ReactNode;
}

const ThemeProvider: React.FC<ThemeProviderProps> = ({ children }) => {
  const {
    themeColors,
    themeMode,
    setUserActivation,
    hasUserActivation,
    performanceMode,
  } = useStore();

  useLayoutEffect(() => {
    document.documentElement.classList.toggle(
      "performance-mode",
      performanceMode,
    );
  }, [performanceMode]);

  // Verify theme loading on component mount (for debugging)
  useEffect(() => {
    // Check if theme colors were loaded from localStorage
    const storedTheme = localStorage.getItem("wedart-storage");
    if (storedTheme) {
      console.log("Theme successfully loaded from localStorage");
    } else {
      console.log("No stored theme found in localStorage, using defaults");
    }

    // Log the current theme values being applied
    console.log("Current theme mode:", themeMode);
    console.log("Current theme colors:", themeColors);

    // Log light mode colors if available
    if (themeColors.light) {
      console.log("Light mode colors available:", themeColors.light);
    } else {
      console.log("No light mode colors defined, will use fallbacks");
    }
  }, [themeMode, themeColors]);

  // Add effect to detect PWA installation
  useEffect(() => {
    const handleAppInstalled = () => {
      console.log("PWA was installed");
      // Vibrate when app is installed (200ms vibration)
      vibrateDevice(200);
    };

    window.addEventListener("appinstalled", handleAppInstalled);

    return () => {
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  // Setup sticky activation detection
  useEffect(() => {
    // List of events that would trigger user activation
    const activatingEvents = ["click", "keydown", "touchstart", "pointerdown"];

    // Handler to set sticky activation state
    const activationHandler = () => {
      if (!hasUserActivation) {
        console.log(
          "[Activation] User activation detected - enabling sticky activation"
        );
        setUserActivation(true);

        // Try to wake up the vibration API with a minimal vibration (will only work on Android)
        if (typeof navigator.vibrate === "function") {
          try {
            navigator.vibrate(1);
          } catch (e) {
            console.error("[Activation] Failed to test vibration:", e);
          }
        }

        // Remove event listeners after first activation
        activatingEvents.forEach((eventType) => {
          window.removeEventListener(eventType, activationHandler);
        });
      }
    };

    // Add activation event listeners
    activatingEvents.forEach((eventType) => {
      window.addEventListener(eventType, activationHandler, { passive: true });
    });

    // Cleanup
    return () => {
      activatingEvents.forEach((eventType) => {
        window.removeEventListener(eventType, activationHandler);
      });
    };
  }, [hasUserActivation, setUserActivation]);

  // Add effect to handle service worker and offline status
  useEffect(() => {
    // Check if service worker is active
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.ready
        .then((registration) => {
          console.log("Service Worker is ready:", registration.active?.state);

          // When the service worker is ready, we can notify that the app is offline-ready
          if (registration.active) {
            setTimeout(() => {
              // Send message to components that care about offline status
              window.dispatchEvent(new CustomEvent("offlineReady"));
            }, 1000);
          }
        })
        .catch((err) => {
          console.error("Service Worker error:", err);
        });

      // Handle online/offline status
      const handleOnlineStatus = () => {
        console.log("Network status changed. Online:", navigator.onLine);
      };

      window.addEventListener("online", handleOnlineStatus);
      window.addEventListener("offline", handleOnlineStatus);

      return () => {
        window.removeEventListener("online", handleOnlineStatus);
        window.removeEventListener("offline", handleOnlineStatus);
      };
    }
  }, []);

  // Create the theme using our new theme creator
  const theme = createAppTheme(themeMode, themeColors, performanceMode);

  return (
    <MuiThemeProvider theme={theme}>
      <CssBaseline />
      <MotionConfig reducedMotion={performanceMode ? "always" : "user"}>
        {children}
      </MotionConfig>
    </MuiThemeProvider>
  );
};

export default ThemeProvider;
