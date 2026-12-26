// Set to true to re-enable the editor and saved style overrides.
export const styleEditorEnabled = false;

export const styleControls = {
  unchecked: { min: 0, max: 100, step: 1, initial: 60, unit: '%' },
  checked: { min: 0, max: 100, step: 1, initial: 50, unit: '%' },
  cellScale: { min: 100, max: 180, step: 5, initial: 180, unit: '%' },
  scoreFade: { min: 0, max: 2000, step: 50, initial: 2000, unit: ' ms' },
};

export type StyleKey = keyof typeof styleControls;
export type StyleSettings = Record<StyleKey, number>;
export const styleKeys = Object.keys(styleControls) as StyleKey[];
export const styleStorageKey = 'game-sheets.style-settings';

export const defaultStyles: StyleSettings = {
  unchecked: styleControls.unchecked.initial,
  checked: styleControls.checked.initial,
  cellScale: styleControls.cellScale.initial,
  scoreFade: styleControls.scoreFade.initial,
};

export function readStyles(): StyleSettings {
  if (!styleEditorEnabled) return defaultStyles;
  try {
    const saved = JSON.parse(localStorage.getItem(styleStorageKey) ?? '{}');
    const settings = { ...defaultStyles };
    for (const key of styleKeys) {
      const { min, max, step } = styleControls[key];
      const value = saved?.[key];
      if (Number.isInteger(value) && value >= min && value <= max && (value - min) % step === 0) {
        settings[key] = value;
      }
    }
    return settings;
  } catch {
    return defaultStyles;
  }
}
