import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

export const STUDIO_PREFERENCES_KEY = "doctis.ui.preferences.v1";
export const DEFAULT_STUDIO_PREFERENCES = Object.freeze({ theme: "light", simpleUI: false, sidebarCollapsed: false });

function normalizePreferences(value) {
  return {
    theme: ["dark", "system"].includes(value?.theme) ? value.theme : "light",
    simpleUI: value?.simpleUI === true,
    sidebarCollapsed: value?.sidebarCollapsed === true,
  };
}

export function readStudioPreferences() {
  try {
    return normalizePreferences(JSON.parse(window.localStorage.getItem(STUDIO_PREFERENCES_KEY) || "null"));
  } catch {
    return { ...DEFAULT_STUDIO_PREFERENCES };
  }
}

const noop = () => {};
const StudioPreferencesContext = createContext({
  ...DEFAULT_STUDIO_PREFERENCES,
  deviceTilt: false, setDeviceTilt: noop,
  setTheme: noop, toggleTheme: noop,
  setSimpleUI: noop, toggleSimpleUI: noop,
  setSidebarCollapsed: noop, toggleSidebarCollapsed: noop,
});

export function StudioPreferencesProvider({ children }) {
  const [preferences, setPreferences] = useState(readStudioPreferences);
  const [systemDark, setSystemDark] = useState(() => Boolean(window.matchMedia?.("(prefers-color-scheme: dark)").matches));
  const theme = preferences.theme === "system" ? systemDark ? "dark" : "light" : preferences.theme;
  useEffect(() => {
    const media = window.matchMedia?.("(prefers-color-scheme: dark)");
    const sync = () => setSystemDark(Boolean(media?.matches));
    media?.addEventListener?.("change", sync);
    return () => media?.removeEventListener?.("change", sync);
  }, []);
  useEffect(() => { document.documentElement.dataset.doctisTheme = theme; }, [theme]);
  // Sensor permission is a per-session opt-in and is never written to storage.
  const [deviceTilt, setDeviceTilt] = useState(false);
  useEffect(() => {
    try { window.localStorage.setItem(STUDIO_PREFERENCES_KEY, JSON.stringify(preferences)); } catch { /* Private/storage-restricted mode still works in memory. */ }
  }, [preferences]);
  useEffect(() => {
    const sync = event => {
      if (event.key !== STUDIO_PREFERENCES_KEY && event.key !== null) return;
      setPreferences(readStudioPreferences());
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);

  const setTheme = useCallback(theme => setPreferences(current => ({ ...current, theme: ["dark", "system"].includes(theme) ? theme : "light" })), []);
  const toggleTheme = useCallback(() => setPreferences(current => ({ ...current, theme: theme === "dark" ? "light" : "dark" })), [theme]);
  const setSimpleUI = useCallback(value => setPreferences(current => ({ ...current, simpleUI: Boolean(value) })), []);
  const toggleSimpleUI = useCallback(() => setPreferences(current => ({ ...current, simpleUI: !current.simpleUI })), []);
  const setSidebarCollapsed = useCallback(value => setPreferences(current => ({ ...current, sidebarCollapsed: Boolean(value) })), []);
  const toggleSidebarCollapsed = useCallback(() => setPreferences(current => ({ ...current, sidebarCollapsed: !current.sidebarCollapsed })), []);
  const value = useMemo(() => ({ ...preferences, theme, themePreference: preferences.theme, deviceTilt, setDeviceTilt, setTheme, toggleTheme, setSimpleUI, toggleSimpleUI, setSidebarCollapsed, toggleSidebarCollapsed }),
    [preferences, theme, deviceTilt, setTheme, toggleTheme, setSimpleUI, toggleSimpleUI, setSidebarCollapsed, toggleSidebarCollapsed]);
  return <StudioPreferencesContext.Provider value={value}>{children}</StudioPreferencesContext.Provider>;
}

export function useStudioPreferences() {
  return useContext(StudioPreferencesContext);
}
