/** Light/dark theme: follows the OS until the user toggles, then remembers the choice in this browser. */
export type Theme = 'light' | 'dark';

const STORAGE_KEY = 'kanalen-theme';

class ThemeState {
  mode = $state<Theme>('light');

  init() {
    let stored: string | null = null;
    try {
      stored = localStorage.getItem(STORAGE_KEY);
    } catch {
      // storage blocked – fall back to the OS setting
    }
    this.mode =
      stored === 'light' || stored === 'dark'
        ? stored
        : window.matchMedia('(prefers-color-scheme: dark)').matches
          ? 'dark'
          : 'light';
  }

  toggle() {
    this.mode = this.mode === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = this.mode;
    const dark = document.getElementById('smui-dark') as HTMLLinkElement | null;
    if (dark) dark.media = this.mode === 'dark' ? 'all' : 'not all';
    try {
      localStorage.setItem(STORAGE_KEY, this.mode);
    } catch {
      // ignore
    }
  }
}

export const theme = new ThemeState();
