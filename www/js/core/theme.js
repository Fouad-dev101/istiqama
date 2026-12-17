import { S } from './state.js';
export function applyTheme() {
  const th = S.set.theme, light = th === 'light' || (th === 'auto' && window.matchMedia && matchMedia('(prefers-color-scheme: light)').matches);
  document.documentElement.dataset.theme = light ? 'light' : 'dark';
  const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = light ? '#F5F0E6' : '#0A1226';
}
