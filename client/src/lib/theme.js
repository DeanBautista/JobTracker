const THEMES = new Set(["system", "light", "dark"]);

export function applyTheme(theme) {
  const root = document.documentElement;
  const override = root.dataset.themeOverride;
  const selectedTheme = override ?? theme;
  root.dataset.theme = THEMES.has(selectedTheme) ? selectedTheme : "system";
}

export function applyThemeOverride(theme) {
  const root = document.documentElement;
  const previousTheme = root.dataset.theme ?? "system";
  const previousOverride = root.dataset.themeOverride;
  root.dataset.themeOverride = THEMES.has(theme) ? theme : "system";
  applyTheme(theme);

  return () => {
    if (previousOverride === undefined) {
      delete root.dataset.themeOverride;
    } else {
      root.dataset.themeOverride = previousOverride;
    }
    applyTheme(previousTheme);
  };
}
