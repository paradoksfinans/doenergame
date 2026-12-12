// platform.js – Anbindung an die Social-Reward-Plattform (Game SDK).
//
// Läuft das Spiel in der Social-Reward-App (iframe), verbindet sich das SDK mit der Haupt-App:
//   • Fortschritt (Stadt-Level, neue Stadt, Erfolge, Prestige) meldet das Spiel als Belohnungs-Anfrage.
//     Wie viele SRC es dafür gibt, entscheidet allein der Server (Admin → Spiele → Belohnungsregeln).
//   • Videos zeigt die Haupt-App (siehe ads.js), Käufe laufen über SRC statt echtem Geld (siehe iap.js).
//   • Der Lebenszeit-Umsatz landet in der Rangliste der Plattform.
// Wird das Spiel direkt geöffnet (Browser, GitHub Pages, eigene Android-App), ist `sr.connected` false
// und alles hier tut nichts – das Spiel läuft wie bisher.
import { init } from '../vendor/social-reward-sdk.js';

// Only accept the Social Reward host app (web, iOS, Android); the local dev host only when the game itself runs locally.
const HOST_ORIGINS = ['https://play.socialrewardcoin.com', 'capacitor://localhost', 'https://localhost'].concat(/^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? ['http://localhost:5173'] : []);
let sr = null;
const queue = [];

/** Verbundener SDK-Client oder null (Standalone). */
export const platform = () => (sr && sr.connected ? sr : null);
export const inPlatform = () => !!platform();

// SKUs der SRC-Artikel dieses Spiels (im Admin unter Spiele → Gegenstände für SRC angelegt)
export const SRC_ITEMS = {
  dp_muenzen_30: { gems: 30 },
  dp_muenzen_100: { gems: 100 },
  dp_outfit_sultan: { outfit: 'sultan' },
};

let onReadyCbs = [];
/** fn(sr) wird aufgerufen, sobald die Verbindung zur Plattform steht (nur in der Plattform). */
export function onPlatform(fn) {
  if (platform()) fn(sr);
  else onReadyCbs.push(fn);
}

export function toastSrc(text) {
  const d = document.createElement('div');
  d.className = 'adtoast srctoast';
  d.textContent = text;
  document.body.append(d);
  setTimeout(() => d.remove(), 2600);
}

/**
 * Belohnung beim Server anfragen. `key` muss für dasselbe Ereignis immer gleich sein,
 * dann gibt es auch bei Wiederholung (Neuladen, Netzfehler) keine doppelte Gutschrift.
 */
export function reward(rule, key, score) {
  if (!sr) return void queue.push([rule, key, score]);
  const p = platform();
  if (!p) return;
  p.claimReward(rule, { key: `dp-${key}`, score })
    .then(r => {
      if (r.granted > 0 && !r.replayed) toastSrc(`+${r.granted} SRC`);
    })
    .catch(() => {}); // Limits (Tageslimit, Abklingzeit …) sind normal und werden still ignoriert
}

let lastScore = -1,
  lastScoreAt = 0;
/** Lebenszeit-Umsatz an die Rangliste melden (höchstens alle 2 Minuten). */
export function submitEarnings(total) {
  const p = platform();
  const s = Math.floor(total || 0);
  if (!p || s <= 0 || s <= lastScore || Date.now() - lastScoreAt < 120000) return;
  lastScore = s;
  lastScoreAt = Date.now();
  p.submitScore(s).catch(() => (lastScore = -1));
}

export async function initPlatform() {
  try {
    sr = await init({ timeout: 3000, hostOrigins: HOST_ORIGINS });
  } catch (e) {
    sr = null;
    queue.length = 0;
    return;
  }
  if (!sr.connected) {
    queue.length = 0;
    return;
  }
  document.documentElement.classList.add('in-platform');
  sr.ready();
  for (const [rule, key, score] of queue.splice(0)) reward(rule, key, score);
  for (const fn of onReadyCbs.splice(0)) fn(sr);
}
