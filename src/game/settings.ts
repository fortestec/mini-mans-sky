export type KeyActionId =
  | 'scan'
  | 'directionalScan'
  | 'filterScan'
  | 'interact'
  | 'secondary'
  | 'craft'
  | 'inventory'
  | 'galaxy'
  | 'ship'
  | 'briefing'
  | 'build'
  | 'decor'
  | 'shortcutsHelp'
  | 'settings';

export type KeyBindings = Record<KeyActionId, string>;

export type HotbarScrollMode = 'all' | 'weapons' | 'off';

export interface GameSettings {
  cameraZoom: number;
  muted: boolean;
  sfxVolume: number;
  hotbarScrollMode: HotbarScrollMode;
  showShortcutsHelp: boolean;
  showLandingOverlay: boolean;
  showTouchControls: boolean;
  keyBindings: KeyBindings;
}

export const SETTINGS_STORAGE_KEY = 'astropixel_settings_v1';

export const DEFAULT_KEY_BINDINGS: KeyBindings = {
  scan: 'KeyE',
  directionalScan: 'KeyQ',
  filterScan: 'KeyX',
  interact: 'KeyF',
  secondary: 'KeyR',
  craft: 'KeyK',
  inventory: 'KeyI',
  galaxy: 'KeyM',
  ship: 'KeyH',
  briefing: 'KeyB',
  build: 'KeyV',
  decor: 'KeyC',
  shortcutsHelp: 'F1',
  settings: 'KeyO',
};

export const KEY_ACTION_LABELS: Array<{ id: KeyActionId; label: string; group: string }> = [
  { id: 'interact', label: 'Interagir / Colocar', group: 'Exploração' },
  { id: 'secondary', label: 'Ação Secundária', group: 'Exploração' },
  { id: 'scan', label: 'Scan de Pulso', group: 'Exploração' },
  { id: 'directionalScan', label: 'Visor Direcional', group: 'Exploração' },
  { id: 'filterScan', label: 'Trocar Filtro do Visor', group: 'Exploração' },
  { id: 'build', label: 'Construir Estação', group: 'Construção' },
  { id: 'decor', label: 'Decorar Cabine', group: 'Construção' },
  { id: 'craft', label: 'Oficina de Craft', group: 'Menus' },
  { id: 'inventory', label: 'Inventário & Codex', group: 'Menus' },
  { id: 'galaxy', label: 'Mapa Estelar', group: 'Menus' },
  { id: 'ship', label: 'Hangar da Nave', group: 'Menus' },
  { id: 'briefing', label: 'Relatório do Planeta', group: 'Menus' },
  { id: 'shortcutsHelp', label: 'Guia de Atalhos na Tela', group: 'Sistema' },
  { id: 'settings', label: 'Abrir Opções', group: 'Sistema' },
];

export function detectDefaultTouchControls(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    'ontouchstart' in window ||
    navigator.maxTouchPoints > 0 ||
    window.innerWidth < 860
  );
}

export function getDefaultSettings(): GameSettings {
  return {
    cameraZoom: 1,
    muted: false,
    sfxVolume: 0.85,
    hotbarScrollMode: 'all',
    showShortcutsHelp: false,
    showLandingOverlay: true,
    showTouchControls: detectDefaultTouchControls(),
    keyBindings: { ...DEFAULT_KEY_BINDINGS },
  };
}

export function loadGameSettings(): GameSettings {
  const defaults = getDefaultSettings();
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    const cameraZoom =
      typeof parsed.cameraZoom === 'number' && Number.isFinite(parsed.cameraZoom)
        ? Math.max(0.55, Math.min(1.85, parsed.cameraZoom))
        : defaults.cameraZoom;
    const sfxVolume =
      typeof parsed.sfxVolume === 'number' && Number.isFinite(parsed.sfxVolume)
        ? Math.max(0, Math.min(1, parsed.sfxVolume))
        : defaults.sfxVolume;
    const hotbarScrollMode: HotbarScrollMode =
      parsed.hotbarScrollMode === 'weapons' || parsed.hotbarScrollMode === 'off'
        ? parsed.hotbarScrollMode
        : 'all';

    return {
      cameraZoom,
      muted: typeof parsed.muted === 'boolean' ? parsed.muted : defaults.muted,
      sfxVolume,
      hotbarScrollMode,
      showShortcutsHelp:
        typeof parsed.showShortcutsHelp === 'boolean'
          ? parsed.showShortcutsHelp
          : defaults.showShortcutsHelp,
      showLandingOverlay:
        typeof parsed.showLandingOverlay === 'boolean'
          ? parsed.showLandingOverlay
          : defaults.showLandingOverlay,
      showTouchControls:
        typeof parsed.showTouchControls === 'boolean'
          ? parsed.showTouchControls
          : defaults.showTouchControls,
      keyBindings: {
        ...DEFAULT_KEY_BINDINGS,
        ...(parsed.keyBindings || {}),
      },
    };
  } catch {
    return defaults;
  }
}

export function saveGameSettings(settings: GameSettings): void {
  try {
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage quota errors
  }
}

export function formatKeyCode(code: string): string {
  if (!code) return '—';
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Numpad')) return `Num ${code.slice(6)}`;
  switch (code) {
    case 'Space':
      return 'Espaço';
    case 'Tab':
      return 'Tab';
    case 'Enter':
      return 'Enter';
    case 'ShiftLeft':
    case 'ShiftRight':
      return 'Shift';
    case 'ControlLeft':
    case 'ControlRight':
      return 'Ctrl';
    case 'AltLeft':
    case 'AltRight':
      return 'Alt';
    case 'Slash':
      return '/';
    case 'Backquote':
      return '`';
    case 'BracketLeft':
      return '[';
    case 'BracketRight':
      return ']';
    case 'Minus':
      return '-';
    case 'Equal':
      return '=';
    default:
      return code;
  }
}
