/* 本地存档：进度与设置分开存，避免营业中改设置破坏当日快照。 */
(function () {
  'use strict';
  window.SZ = window.SZ || {};
  const C = window.SZ.CONFIG;
  const SAVE_KEY = 'sizzle_sausage_save_v1';
  const SETTINGS_KEY = 'sizzle_sausage_settings_v1';

  let memoryGame = null;
  let memorySettings = null;

  function storageAvailable() {
    try {
      const k = '__sizzle_test__';
      window.localStorage.setItem(k, '1');
      window.localStorage.removeItem(k);
      return true;
    } catch (e) {
      return false;
    }
  }

  function readJSON(key) {
    try {
      const raw = window.localStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  function writeJSON(key, value) {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (e) {
      return false;
    }
  }

  function normalizeSettings(raw) {
    const out = Object.assign({}, C.defaultSettings);
    if (!raw || typeof raw !== 'object') return out;
    out.soundOn = raw.soundOn !== false;
    out.musicOn = raw.musicOn !== false;
    out.reduceMotion = raw.reduceMotion === true;
    out.sfxVolume = Math.max(0, Math.min(1, Number(raw.sfxVolume)));
    out.musicVolume = Math.max(0, Math.min(1, Number(raw.musicVolume)));
    if (!Number.isFinite(out.sfxVolume)) out.sfxVolume = C.defaultSettings.sfxVolume;
    if (!Number.isFinite(out.musicVolume)) out.musicVolume = C.defaultSettings.musicVolume;
    return out;
  }

  function loadSettings() {
    if (!storageAvailable()) {
      if (!memorySettings) memorySettings = normalizeSettings(null);
      return Object.assign({}, memorySettings);
    }
    return normalizeSettings(readJSON(SETTINGS_KEY));
  }

  function saveSettings(settings) {
    const normalized = normalizeSettings(settings);
    if (!storageAvailable()) {
      memorySettings = normalized;
      return false;
    }
    return writeJSON(SETTINGS_KEY, normalized);
  }

  function normalizeCampaign(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const base = {
      cash: Number.isFinite(raw.cash) ? raw.cash : C.startingCash,
      debt: Number.isFinite(raw.debt) ? raw.debt : 0,
      repXp: Number.isFinite(raw.repXp) ? raw.repXp : 0,
      upgrades: Array.isArray(raw.upgrades) ? raw.upgrades.filter((id) => C.upgrades.some((u) => u.id === id)) : [],
      unlockedLocations: Number.isFinite(raw.unlockedLocations) ? Math.max(1, Math.min(C.locations.length, raw.unlockedLocations)) : 1,
      cleared: C.locations.map((loc, i) => !!(raw.cleared && raw.cleared[i])),
      bestStars: C.locations.map((loc, i) => Number.isFinite(raw.bestStars && raw.bestStars[i]) ? raw.bestStars[i] : 0),
      stats: Object.assign({
        daysWorked: 0, served: 0, perfect: 0, cooked: 0, overdone: 0, burnt: 0, walkouts: 0,
        ordersCompleted: 0, totalRevenue: 0, totalTips: 0, totalRefunds: 0, discarded: 0, vipServed: 0, rawAccepted: 0, rawRejected: 0
      }, raw.stats && typeof raw.stats === 'object' ? raw.stats : {}),
      flags: Object.assign({ prepTipSeen: false, serviceTipSeen: false, upgradeTipSeen: false, lowHeatTipSeen: false, vipTipSeen: false }, raw.flags && typeof raw.flags === 'object' ? raw.flags : {}),
      pendingEnding: raw.pendingEnding === true
    };
    return base;
  }

  function validActive(active) {
    if (!active || typeof active !== 'object') return false;
    const loc = C.locations[active.locationIndex];
    if (!loc) return false;
    if (!Number.isInteger(active.day) || active.day < 1 || active.day > loc.days) return false;
    if (!Array.isArray(active.events) || active.events.length !== loc.days) return false;
    if (['prep', 'service', 'settlement', 'report'].indexOf(active.stage) === -1) return false;
    if (active.stage === 'service' && !active.opening) return false;
    return true;
  }

  function loadGame() {
    let raw;
    if (!storageAvailable()) {
      raw = memoryGame;
    } else {
      raw = readJSON(SAVE_KEY);
    }
    if (!raw || raw.version !== C.version || !raw.campaign) return null;
    const campaign = normalizeCampaign(raw.campaign);
    if (!campaign) return null;
    let active = raw.active || null;
    if (active && !validActive(active)) active = null;
    return { campaign, active };
  }

  function saveGame(campaign, active) {
    if (!campaign) return false;
    const payload = { version: C.version, savedAt: Date.now(), campaign, active: active || null };
    if (!storageAvailable()) {
      memoryGame = payload;
      return false;
    }
    return writeJSON(SAVE_KEY, payload);
  }

  function clearGame() {
    if (!storageAvailable()) {
      memoryGame = null;
      return;
    }
    try { window.localStorage.removeItem(SAVE_KEY); } catch (e) { /* ignore */ }
  }

  window.SZ.save = {
    loadSettings, saveSettings, loadGame, saveGame, clearGame,
    storageAvailable,
    normalizeSettings,
    _keys: { SAVE_KEY, SETTINGS_KEY }
  };
})();
