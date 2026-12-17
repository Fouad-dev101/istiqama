const routes = [];
export const register = (pattern, tab, fn, opts = {}) => routes.push({ parts: pattern.split('/'), tab, fn, opts });
export function match(path) {
  const p = path.split('/').filter(Boolean);
  for (const r of routes) {
    if (r.parts.length !== p.length) continue; const params = {}; let ok = true;
    r.parts.forEach((x, i) => { if (x[0] === ':') params[x.slice(1)] = decodeURIComponent(p[i]); else if (x !== p[i]) ok = false });
    if (ok) return { route: r, params };
  }
  return null;
}
export const current = () => location.hash.replace(/^#\/?/, '').split('?')[0] || 'home';
export const go = path => { location.hash = '#/' + path };
export const replace = path => { history.replaceState(null, '', '#/' + path) };
