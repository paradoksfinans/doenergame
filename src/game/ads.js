// ads.js – freiwillige Belohnungs-Videos („Video ansehen → Bonus“).
// In der Social-Reward-App zeigt die Haupt-App das Video (nativ über AppLovin MAX bzw. Unity LevelPlay);
// das Spiel selbst enthält KEIN Werbe-SDK mehr (Google AdMob wurde entfernt).
// Im Browser ohne Plattform gibt es weiter die simulierte 5-Sekunden-Werbung zum Testen.
// In der eigenständigen Android-App gibt es ohne Plattform keine Videos.
import { t } from './i18n.js';
import { audioInit } from './audio.js';
import { M } from './meta.js';
import { platform } from './platform.js';

const native = () =>
  !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());

/** Gibt es gerade überhaupt Videos? (Nicht in der eigenständigen Android-App ohne Plattform.) */
export const adsAvailable = () => !!platform() || !!(M.iap && M.iap.werbefrei) || !native();

/** Zeigt ein Belohnungs-Video. Ergebnis: true = bis zum Ende angesehen (Belohnung geben). */
export async function showRewarded(placement = 'bonus') {
  audioInit();
  const sr = platform();
  if (sr) {
    try {
      const r = await sr.showRewardedAd(`doener_${placement}`);
      return !!(r && r.rewarded);
    } catch (e) {
      toast(t('Gerade ist kein Video verfügbar – versuch es gleich nochmal'));
      return false;
    }
  }
  // Werbefrei gekauft (nur eigenständige App): Belohnung sofort, ohne Video
  if (M.iap && M.iap.werbefrei) return true;
  if (!native()) return simulated();
  toast(t('Gerade ist kein Video verfügbar – versuch es gleich nochmal'));
  return false;
}

// ---------------------------------------------------------------- Simulation im Browser
function simulated() {
  return new Promise(res => {
    const ov = document.createElement('div');
    ov.className = 'adsim';
    ov.innerHTML = `<div class="adbox"><small>${t('Werbung (Test)')}</small><b>DÖNER PALAST</b><span class="adt"></span><button type="button">${t('Schließen')}</button></div>`;
    document.body.append(ov);
    let s = 5;
    const lab = ov.querySelector('.adt'),
      btn = ov.querySelector('button');
    const tick = () => {
      lab.textContent = s > 0 ? t('Belohnung in {s} s', { s }) : t('Belohnung erhalten!');
      btn.textContent = s > 0 ? t('Abbrechen') : t('Weiter');
    };
    tick();
    const iv = setInterval(() => {
      s--;
      tick();
      if (s <= 0) clearInterval(iv);
    }, 1000);
    btn.onclick = () => {
      clearInterval(iv);
      ov.remove();
      res(s <= 0);
    };
  });
}

function toast(msg) {
  const d = document.createElement('div');
  d.className = 'adtoast';
  d.textContent = msg;
  document.body.append(d);
  setTimeout(() => d.remove(), 2600);
}

export function initAds() {
  // Vorladen übernimmt die Haupt-App der Plattform.
}
