/* 程序化声音：滋滋声、操作音效与轻量环境旋律全部由 Web Audio 生成。 */
(function () {
  'use strict';
  window.SZ = window.SZ || {};
  const C = window.SZ.CONFIG;
  const AC = window.AudioContext || window.webkitAudioContext;
  const audio = {};
  let ctx = null;
  let sfxBus = null;
  let musicBus = null;
  let sizzleGain = null;
  let sizzleDesired = 0;
  let sizzleApplied = -1;
  let musicTimer = null;
  let musicStep = 0;
  let settings = Object.assign({}, C.defaultSettings);

  function safe(fn, fallback) {
    try { return fn(); } catch (e) { return fallback; }
  }

  function applyGains() {
    if (!ctx) return;
    const now = ctx.currentTime;
    const sfxTarget = settings.soundOn ? Math.max(0, Math.min(1, settings.sfxVolume)) * 0.72 : 0;
    const musicTarget = settings.soundOn && settings.musicOn ? Math.max(0, Math.min(1, settings.musicVolume)) * 0.32 : 0;
    sfxBus.gain.cancelScheduledValues(now);
    sfxBus.gain.setTargetAtTime(sfxTarget, now, 0.04);
    musicBus.gain.cancelScheduledValues(now);
    musicBus.gain.setTargetAtTime(musicTarget, now, 0.08);
  }

  function createSizzle() {
    if (!ctx || sizzleGain) return;
    const seconds = 2;
    const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 2700;
    filter.Q.value = 0.75;
    const high = ctx.createBiquadFilter();
    high.type = 'highpass';
    high.frequency.value = 900;
    sizzleGain = ctx.createGain();
    sizzleGain.gain.value = 0;
    source.connect(filter);
    filter.connect(high);
    high.connect(sizzleGain);
    sizzleGain.connect(sfxBus);
    source.start();
  }

  function tone(freq, dur, type, vol, delay, endFreq, bus) {
    if (!ctx) return;
    const busNode = bus || sfxBus;
    const t0 = ctx.currentTime + (delay || 0);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(Math.max(20, freq), t0);
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t0 + dur);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t0 + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(busNode);
    osc.start(t0);
    osc.stop(t0 + dur + 0.06);
  }

  function noiseBurst(dur, vol, filterType, freq, delay, q) {
    if (!ctx) return;
    const t0 = ctx.currentTime + (delay || 0);
    const length = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = filterType || 'bandpass';
    filter.frequency.value = freq || 2000;
    filter.Q.value = q || 0.8;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(Math.max(0.0002, vol), t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(sfxBus);
    src.start(t0);
    src.stop(t0 + dur + 0.05);
  }

  function musicTone(freq, dur, vol, type, delay) {
    if (!ctx) return;
    const t0 = ctx.currentTime + (delay || 0);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || 'triangle';
    osc.frequency.setValueAtTime(freq, t0);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0003, vol), t0 + 0.035);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(musicBus);
    osc.start(t0);
    osc.stop(t0 + dur + 0.08);
  }

  function scheduleMusicStep() {
    if (!ctx || !settings.soundOn || !settings.musicOn) return;
    const root = 261.63;
    const pattern = [0, 4, 7, 9, 7, 4, 2, 0, 0, 4, 7, 12, 11, 9, 7, 4];
    const semi = pattern[musicStep % pattern.length];
    const freq = root * Math.pow(2, semi / 12);
    musicTone(freq, 0.62, 0.05, 'triangle', 0.01);
    if (musicStep % 16 === 0) musicTone(root * 0.5, 1.5, 0.032, 'sine', 0.01);
    if (musicStep % 16 === 8) musicTone(root * 0.75, 1.2, 0.022, 'sine', 0.01);
    if (musicStep % 8 === 4) musicTone(freq * 0.5, 0.7, 0.018, 'sine', 0.02);
    musicStep += 1;
  }

  function startMusic() {
    if (musicTimer || !ctx) return;
    if (!settings.soundOn || !settings.musicOn) return;
    musicStep = 0;
    musicTimer = window.setInterval(scheduleMusicStep, 480);
  }
  function stopMusic() {
    if (musicTimer) {
      window.clearInterval(musicTimer);
      musicTimer = null;
    }
  }

  function refreshSizzle(force) {
    if (!ctx || !sizzleGain) return;
    if (!force && Math.abs(sizzleDesired - sizzleApplied) < 0.015) return;
    sizzleApplied = sizzleDesired;
    const target = settings.soundOn ? sizzleDesired * 0.18 : 0;
    sizzleGain.gain.setTargetAtTime(target, ctx.currentTime, 0.12);
  }

  audio.ensure = function () {
    if (!AC) return false;
    if (!ctx) {
      try {
        ctx = new AC();
        sfxBus = ctx.createGain();
        musicBus = ctx.createGain();
        sfxBus.gain.value = 0;
        musicBus.gain.value = 0;
        sfxBus.connect(ctx.destination);
        musicBus.connect(ctx.destination);
        createSizzle();
        applyGains();
        refreshSizzle(true);
      } catch (e) {
        ctx = null;
        sfxBus = null;
        musicBus = null;
        sizzleGain = null;
        return false;
      }
    }
    if (ctx.state === 'suspended') {
      safe(() => ctx.resume(), null);
    }
    if (settings.soundOn && settings.musicOn) startMusic();
    return true;
  };

  audio.setSettings = function (next) {
    settings = Object.assign({}, settings, next || {});
    if (ctx) {
      applyGains();
      if (settings.soundOn && settings.musicOn) startMusic(); else stopMusic();
      refreshSizzle(true);
    }
  };

  audio.setSizzle = function (level) {
    sizzleDesired = Math.max(0, Math.min(1, Number(level) || 0));
    refreshSizzle(false);
  };

  audio.play = function (name) {
    if (!AC) return;
    if (!ctx) audio.ensure();
    if (!ctx || !settings.soundOn) return;
    if (ctx.state === 'suspended') safe(() => ctx.resume(), null);
    safe(() => {
      switch (name) {
        case 'click':
          tone(620, 0.055, 'triangle', 0.11, 0, 520);
          break;
        case 'select':
          tone(760, 0.07, 'triangle', 0.1, 0, 860);
          break;
        case 'place':
          tone(190, 0.1, 'sine', 0.18, 0, 120);
          noiseBurst(0.06, 0.05, 'highpass', 1800, 0);
          break;
        case 'move':
          tone(420, 0.06, 'triangle', 0.09, 0, 320);
          break;
        case 'discard':
          tone(240, 0.14, 'triangle', 0.1, 0, 130);
          break;
        case 'serve':
          tone(660, 0.09, 'triangle', 0.14, 0, 760);
          tone(880, 0.1, 'triangle', 0.1, 0.06, 920);
          break;
        case 'perfect':
          tone(880, 0.12, 'sine', 0.14, 0, 990);
          tone(1320, 0.17, 'sine', 0.11, 0.07, 1480);
          tone(1760, 0.18, 'sine', 0.06, 0.14, 1760);
          break;
        case 'tip':
        case 'coin':
          tone(1320, 0.07, 'triangle', 0.12, 0, 1500);
          tone(1760, 0.12, 'triangle', 0.1, 0.055, 1880);
          break;
        case 'error':
          tone(190, 0.15, 'sawtooth', 0.07, 0, 120);
          break;
        case 'burn':
          noiseBurst(0.32, 0.12, 'highpass', 2400, 0);
          tone(150, 0.2, 'sawtooth', 0.04, 0, 90);
          break;
        case 'walkout':
          tone(330, 0.14, 'triangle', 0.1, 0, 260);
          tone(220, 0.22, 'triangle', 0.09, 0.13, 150);
          break;
        case 'bell':
          tone(880, 0.5, 'triangle', 0.11, 0, 880);
          tone(1320, 0.4, 'sine', 0.05, 0.05, 1320);
          break;
        case 'vip':
          tone(784, 0.3, 'triangle', 0.12, 0, 784);
          tone(988, 0.3, 'triangle', 0.1, 0.12, 988);
          tone(1175, 0.4, 'sine', 0.09, 0.24, 1175);
          break;
        case 'upgrade':
          [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, 0.18, 'triangle', 0.1, i * 0.085, f));
          break;
        case 'levelup':
          [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => tone(f, 0.28, 'triangle', 0.12, i * 0.11, f));
          break;
        case 'dayend':
          [392, 523.25, 659.25].forEach((f, i) => tone(f, 0.35, 'triangle', 0.1, i * 0.14, f));
          break;
        case 'achievement':
          [659.25, 783.99, 1046.5].forEach((f, i) => tone(f, 0.22, 'triangle', 0.11, i * 0.09, f));
          tone(1318.5, 0.32, 'sine', 0.08, 0.27, 1318.5);
          break;
        case 'start':
          noiseBurst(0.28, 0.06, 'bandpass', 1200, 0, 0.6);
          tone(220, 0.28, 'sine', 0.1, 0, 440);
          break;
        default:
          break;
      }
    }, null);
  };

  audio.debugState = function () {
    return { hasContext: !!ctx, state: ctx ? ctx.state : 'none', sizzle: sizzleDesired, musicRunning: !!musicTimer };
  };

  audio._settings = function () { return Object.assign({}, settings); };

  window.SZ.audio = audio;
})();
