const THEMES = new Set(["system", "light", "dark"]);
const THEME_STORAGE_KEY = "jobtracker-theme";

export function applyTheme(theme) {
  const root = document.documentElement;
  const selectedTheme = THEMES.has(theme) ? theme : "system";
  root.dataset.themePreference = selectedTheme;
  root.dataset.theme = root.dataset.themeOverride ?? selectedTheme;
}

export function cacheThemePreference(theme) {
  const selectedTheme = THEMES.has(theme) ? theme : "system";
  try {
    localStorage.setItem(THEME_STORAGE_KEY, selectedTheme);
  } catch {
    // Theme caching is optional; the current page can still apply the selection.
  }
}

export function clearCachedThemePreference() {
  try {
    localStorage.removeItem(THEME_STORAGE_KEY);
  } catch {
    // Theme caching is optional; the current page can still apply the selection.
  }
}

export function applyThemeOverride(theme) {
  const root = document.documentElement;
  const previousTheme = root.dataset.theme ?? "system";
  const previousOverride = root.dataset.themeOverride;
  root.dataset.themeOverride = THEMES.has(theme) ? theme : "system";
  root.dataset.theme = root.dataset.themeOverride;

  return () => {
    if (previousOverride === undefined) {
      delete root.dataset.themeOverride;
    } else {
      root.dataset.themeOverride = previousOverride;
    }
    root.dataset.theme =
      root.dataset.themeOverride ?? root.dataset.themePreference ?? previousTheme;
  };
}
