import { useCallback, useSyncExternalStore } from "react";
import { BrowserEnvironment } from "@src/app/environment/BrowserEnvironment";
import { useService } from "@src/app/services/ServiceProvider";

export function useDevices() {
  const browser = useService(BrowserEnvironment).window;
  const subscribe = useCallback(
    (listener: () => void) => {
      browser.addEventListener("resize", listener);

      return () => browser.removeEventListener("resize", listener);
    },
    [browser],
  );
  const readWidth = useCallback(() => browser.innerWidth, [browser]);
  const width = useSyncExternalStore(subscribe, readWidth, readWidth);

  return {
    isMobile: width <= 768,
    isTablet: width <= 1024,
    isDesktop: width <= 1920,
    isDesktopBig: width > 1920,
  };
}

export function useDevice() {
  const { isMobile, isTablet, isDesktop } = useDevices();

  return isMobile
    ? "mobile"
    : isTablet
      ? "tablet"
      : isDesktop
        ? "desktop"
        : "desktopBig";
}
