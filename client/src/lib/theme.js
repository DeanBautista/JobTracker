const THEMES = new Set(["system", "light", "dark"]);

export function applyTheme(theme) {
  document.documentElement.dataset.theme = THEMES.has(theme) ? theme : "system";
}
