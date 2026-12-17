// Backups: plain (v2), encrypted (AES-256-GCM, key from passphrase via PBKDF2-SHA256), and legacy v0.1 text.
import { sanitize, fromLegacy } from './schema.js';
const subtle = globalThis.crypto && globalThis.crypto.subtle;
const ITER = 600000, enc = new TextEncoder(), dec = new TextDecoder();
export const b64 = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s) };
export const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
async function deriveKey(pass, salt, iter) {
  const base = await subtle.importKey('raw', enc.encode(pass), 'PBKDF2', false, ['deriveKey']);
  return subtle.deriveKey({ name: 'PBKDF2', salt, iterations: iter, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
/** The part of the state that is backed up (the PIN lock is deliberately not included). */
export function snapshot(S) {
  const { meta, profile, loc, set, days, goals, journal, qada, quran, tasbih, ramadan } = S;
  return { meta, profile, loc, set, days, goals, journal, qada, quran, tasbih, ramadan };
}
export const makePlain = S => JSON.stringify({ app: 'istiqama', v: 2, created: new Date().toISOString(), data: snapshot(S) });
export async function makeEncrypted(S, pass, iter = ITER) {
  if (!subtle) throw new Error('crypto unavailable'); if (!pass || pass.length < 6) throw new Error('weak passphrase');
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12)), key = await deriveKey(pass, salt, iter);
  const ct = new Uint8Array(await subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify(snapshot(S)))));
  return JSON.stringify({ app: 'istiqama', v: 2, created: new Date().toISOString(), enc: { alg: 'AES-256-GCM', kdf: 'PBKDF2-SHA256', iter, salt: b64(salt), iv: b64(iv) }, ct: b64(ct) });
}
/** Returns { kind, data } where data is a sanitized state, or throws Error with code 'format' | 'password' | 'needPassword'. */
export async function readBackup(text, pass) {
  let o; try { o = JSON.parse(String(text).trim()) } catch (e) { throw coded('format') }
  if (!o || typeof o !== 'object') throw coded('format');
  if (o.app === 'istiqama' && o.enc && o.ct) {
    if (!pass) throw coded('needPassword');
    if (!subtle || o.enc.alg !== 'AES-256-GCM' || o.enc.kdf !== 'PBKDF2-SHA256' || !(o.enc.iter >= 100000 && o.enc.iter <= 5e6)) throw coded('format');
    let plain; try { const key = await deriveKey(pass, unb64(o.enc.salt), o.enc.iter); plain = dec.decode(await subtle.decrypt({ name: 'AES-GCM', iv: unb64(o.enc.iv) }, key, unb64(o.ct))) } catch (e) { throw coded('password') }
    let inner; try { inner = JSON.parse(plain) } catch (e) { throw coded('format') }
    const data = sanitize(inner); if (!data) throw coded('format'); return { kind: 'encrypted', data };
  }
  if (o.app === 'istiqama' && o.data) { const data = sanitize(o.data); if (!data) throw coded('format'); return { kind: 'plain', data } }
  const legacy = fromLegacy(o); if (legacy) return { kind: 'legacy', data: legacy };
  throw coded('format');
}
export const hasContent = d => !!d && (Object.keys(d.days).length || d.goals.length || Object.keys(d.journal).length || d.profile.onboarded || d.tasbih.counters.length || d.quran.bookmarks.length);
function coded(code) { const e = new Error(code); e.code = code; return e }
export async function hashPin(pin, saltB64) {
  const salt = saltB64 ? unb64(saltB64) : crypto.getRandomValues(new Uint8Array(16));
  const base = await subtle.importKey('raw', enc.encode(pin), 'PBKDF2', false, ['deriveBits']);
  const bits = new Uint8Array(await subtle.deriveBits({ name: 'PBKDF2', salt, iterations: 150000, hash: 'SHA-256' }, base, 256));
  return { salt: b64(salt), hash: b64(bits) };
}
