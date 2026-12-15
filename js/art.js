/* 2D 美术：全部用内联 SVG 与 CSS 生成，不依赖任何外部图片。 */
(function () {
  'use strict';
  window.SZ = window.SZ || {};
  const art = {};

  function hashStr(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i += 1) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }
  function shade(hex, factor) {
    const n = parseInt(hex.slice(1), 16);
    let r = (n >> 16) & 255; let g = (n >> 8) & 255; let b = n & 255;
    r = Math.max(0, Math.min(255, Math.round(r * factor)));
    g = Math.max(0, Math.min(255, Math.round(g * factor)));
    b = Math.max(0, Math.min(255, Math.round(b * factor)));
    return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
  }

  // ---------- 烤肠 ----------
  art.sausage = function (flavorId, state, opts) {
    state = state || 'raw';
    opts = opts || {};
    let topping = '';
    if (flavorId === 'spicy') {
      topping = `<g class="topping chili">
        <circle cx="55" cy="31" r="2.3"/><circle cx="64" cy="45" r="2"/><circle cx="75" cy="34" r="2.5"/>
        <circle cx="88" cy="47" r="2.1"/><circle cx="99" cy="30" r="2.2"/><circle cx="112" cy="44" r="2.6"/>
        <circle cx="123" cy="33" r="2"/><circle cx="134" cy="45" r="2.3"/><circle cx="143" cy="34" r="2.1"/>
      </g>`;
    } else if (flavorId === 'cheese') {
      topping = `<g class="topping cheese">
        <rect x="54" y="27" width="11" height="9" rx="2.6" transform="rotate(-16 59 31)"/>
        <rect x="80" y="38" width="12" height="9" rx="2.6" transform="rotate(12 86 42)"/>
        <rect x="105" y="26" width="10" height="9" rx="2.6" transform="rotate(-9 110 30)"/>
        <rect x="126" y="38" width="12" height="9" rx="2.6" transform="rotate(18 132 42)"/>
        <circle cx="70" cy="45" r="2.4"/>
      </g>`;
    } else if (flavorId === 'pepper') {
      topping = `<g class="topping pepper">
        <circle cx="56" cy="34" r="1.9"/><circle cx="68" cy="44" r="1.6"/><circle cx="78" cy="29" r="2"/>
        <circle cx="92" cy="47" r="1.9"/><circle cx="103" cy="35" r="1.7"/><circle cx="117" cy="45" r="2"/>
        <circle cx="130" cy="30" r="1.8"/><circle cx="141" cy="42" r="1.6"/><circle cx="87" cy="33" r="1.3"/>
      </g>
      <path class="topping sauce-light" d="M48 39 C66 33 83 45 101 38 C119 32 135 43 147 39"/>`;
    } else if (flavorId === 'cheeseBomb') {
      topping = `<g class="topping cheese bomb-cheese">
        <ellipse cx="80" cy="38" rx="13" ry="10"/>
        <ellipse cx="109" cy="35" rx="10" ry="8"/>
        <path d="M91 42 C95 52 107 54 112 43 C105 46 99 45 91 42Z"/>
        <circle cx="66" cy="34" r="4"/><circle cx="129" cy="44" r="4.5"/>
      </g>`;
    } else {
      topping = `<path class="topping sauce" d="M46 38 C64 31 80 45 100 38 S133 34 147 39"/>`;
    }
    const cls = 'sausage-svg state-' + state + (opts.small ? ' small' : '') + (opts.className ? ' ' + opts.className : '');
    return `<svg class="${cls}" viewBox="0 0 190 76" aria-hidden="true" focusable="false">
      <g class="s-sticks">
        <line x1="4" y1="42" x2="41" y2="42"/>
        <line x1="149" y1="42" x2="186" y2="42"/>
      </g>
      <rect class="s-body" x="32" y="18" width="126" height="47" rx="23.5"/>
      <path class="s-shade" d="M38 50 C60 63 130 63 152 50 C146 59 131 65 95 65 C59 65 45 59 38 50Z"/>
      <path class="s-shine" d="M51 29 C68 23 95 22 118 25 C96 27 70 28 54 34Z"/>
      <g class="s-marks">
        <path d="M58 26 L53 57"/><path d="M78 24 L73 58"/><path d="M98 24 L93 58"/>
        <path d="M118 24 L113 58"/><path d="M138 26 L133 57"/>
      </g>
      ${topping}
      <g class="s-spark">
        <path d="M157 15 l2.2 5.6 5.6 2.2 -5.6 2.2 -2.2 5.6 -2.2 -5.6 -5.6 -2.2 5.6 -2.2z"/>
        <path d="M144 59 l1.4 3.4 3.4 1.4 -3.4 1.4 -1.4 3.4 -1.4 -3.4 -3.4 -1.4 3.4 -1.4z"/>
      </g>
    </svg>`;
  };

  // ---------- 顾客头像 ----------
  const SKINS = [
    ['#f6d2b8', '#e8b89a'], ['#edc09f', '#d9a585'], ['#d99e76', '#c18560'], ['#f2c7a5', '#dfae8c'], ['#c9875f', '#ad6e4b']
  ];
  const HAIRS = ['#2b1b16', '#4b2c20', '#6b4226', '#8a5a34', '#b18a5e'];
  const TYPE_BG = { neighbor: '#e5a05e', student: '#55a6a0', office: '#5d82b0', foodie: '#b371ad', vip: '#dfa63d' };
  const SHIRTS = {
    neighbor: ['#9d3e2f', '#2f6f61', '#7a4a2c', '#b96a32'],
    student: ['#f2b33d', '#4f7bc2', '#e86e4d', '#3f9d90'],
    office: ['#2f3d5c', '#6d3a44', '#49575f', '#354f72'],
    foodie: ['#7d3b74', '#2f6d56', '#c45b4d', '#3e5f92'],
    vip: ['#32262a', '#6d2f35', '#614a2a', '#262b45']
  };
  const ACCENTS = ['#f26b38', '#ffc857', '#5db7a6', '#f6e4c4', '#d94f3b', '#7f9ad8'];

  art.avatar = function (typeId, seed) {
    const type = TYPE_BG[typeId] ? typeId : 'neighbor';
    const h = hashStr(type + '|' + String(seed == null ? 1 : seed));
    const skin = SKINS[h % SKINS.length];
    const skinDark = skin[1];
    const hair = HAIRS[(h >>> 3) % HAIRS.length];
    const shirtList = SHIRTS[type] || SHIRTS.neighbor;
    const shirt = shirtList[(h >>> 5) % shirtList.length];
    const accent = ACCENTS[(h >>> 8) % ACCENTS.length];
    const accent2 = ACCENTS[(h >>> 11) % ACCENTS.length];
    const bg = TYPE_BG[type];
    const dark = '#2b1a15';
    const haveGlasses = ((h >>> 13) % 4) === 0 || type === 'office';
    let hairPath = `<path d="M18 34 C17 15 28 9 36 9 C47 9 55 16 54 34 C49 24 43 21 36 21 C29 22 23 27 18 34Z" fill="${hair}"/>`;
    let extra = '';
    let neck = `<rect x="31" y="44" width="10" height="12" rx="4" fill="${skinDark}"/>`;

    if (type === 'student') {
      hairPath = `<path d="M18 34 C18 14 28 9 36 9 C47 9 54 17 54 34 C50 25 45 22 39 22 C35 27 27 28 21 31Z" fill="${hair}"/>`;
      extra = `<path d="M16 33 C14 8 58 8 56 33" fill="none" stroke="${accent}" stroke-width="4.2" stroke-linecap="round"/>
        <rect x="11.5" y="27" width="8.5" height="12" rx="4.2" fill="${accent}"/>
        <rect x="52" y="27" width="8.5" height="12" rx="4.2" fill="${accent}"/>
        <path d="M27 55 C24 63 24 68 25 72" fill="none" stroke="#fff5e4" stroke-width="1.8" opacity=".75"/>
        <path d="M45 55 C48 63 48 68 47 72" fill="none" stroke="#fff5e4" stroke-width="1.8" opacity=".75"/>`;
    } else if (type === 'office') {
      hairPath = `<path d="M19 33 C18 16 28 10 37 10 C48 10 54 17 53 33 C48 24 44 20 36 20 C29 21 24 26 19 33Z" fill="${hair}"/>
        <path d="M37 10 C45 10 51 15 52 23 C47 18 42 16 37 17Z" fill="${shade(hair, 0.85)}"/>`;
      extra = `<path d="M28 53 L36 58 L44 53 L47 72 H25Z" fill="#fff7e8" opacity=".94"/>
        <path d="M33.5 56 L38.5 56 L40.5 67 L36 71 L31.5 67Z" fill="${accent}"/>
        <path d="M28 53 L35 57 L30 62Z M44 53 L37 57 L42 62Z" fill="#e9dcc5"/>`;
      if (haveGlasses) {
        extra += `<g class="glasses"><circle cx="29.5" cy="33" r="5.2"/><circle cx="42.5" cy="33" r="5.2"/><path d="M34.7 33h2.6"/></g>`;
      }
    } else if (type === 'foodie') {
      hairPath = `<path d="M18 36 C17 25 24 18 36 18 C48 18 55 25 54 36 C47 30 42 29 36 29 C30 29 24 31 18 36Z" fill="${hair}"/>`;
      extra = `<path d="M17 29 C17 9 55 9 55 29Z" fill="${accent}"/>
        <rect x="15" y="26" width="42" height="7.5" rx="3.8" fill="${shade(accent, 0.82)}"/>
        <circle cx="36" cy="7.5" r="4.4" fill="${accent2}"/>
        <path d="M20 73 C20 61 28 55 36 55 C44 55 52 61 52 73Z" fill="${accent}" opacity=".22"/>`;
      if (haveGlasses) {
        extra += `<g class="glasses"><circle cx="29.5" cy="34" r="5" /><circle cx="42.5" cy="34" r="5" /><path d="M34.5 34h3"/></g>`;
      }
    } else if (type === 'vip') {
      hairPath = `<path d="M19 33 C18 15 29 9 37 9 C48 9 55 17 53 33 C48 23 43 20 36 20 C29 21 24 26 19 33Z" fill="${hair}"/>
        <path d="M34 10 C42 11 48 14 51 20 C45 16 40 15 34 16Z" fill="${shade(hair, 0.8)}"/>`;
      extra = `<path d="M23 52 C29 61 43 61 49 52" fill="none" stroke="#3a2a26" stroke-width="2.2"/>
        <rect x="27" y="57" width="19" height="12" rx="3.2" fill="#2c2625"/>
        <circle cx="37" cy="63" r="4.1" fill="#d9e0e8"/><circle cx="37" cy="63" r="2" fill="#4a5a6e"/>
        <rect x="40" y="55.5" width="4" height="3" rx="1" fill="#f6e4c4"/>
        <path d="M53 10 l1.8 4.4 4.4 1.8 -4.4 1.8 -1.8 4.4 -1.8 -4.4 -4.4 -1.8 4.4 -1.8z" fill="#fff0a8"/>`;
      if (haveGlasses) {
        extra += `<g class="glasses"><circle cx="29.5" cy="33" r="5" /><circle cx="42.5" cy="33" r="5" /><path d="M34.5 33h3"/></g>`;
      }
    } else {
      hairPath = `<path d="M18 34 C17 15 28 9 36 9 C47 9 55 16 54 34 C49 24 43 21 36 21 C29 22 23 27 18 34Z" fill="${hair}"/>`;
      extra = `<path d="M21 52 C29 57 43 57 51 52 L53 59 C44 64 28 64 19 59Z" fill="${accent}"/>
        <path d="M21 55 C29 60 43 60 51 55" fill="none" stroke="${shade(accent, 0.78)}" stroke-width="2" opacity=".7"/>`;
      if (haveGlasses) {
        extra += `<g class="glasses"><circle cx="29.5" cy="33" r="5" /><circle cx="42.5" cy="33" r="5" /><path d="M34.5 33h3"/></g>`;
      }
    }

    return `<svg class="avatar-svg avatar-${type}" viewBox="0 0 72 72" aria-hidden="true" focusable="false">
      <rect width="72" height="72" fill="${bg}"/>
      <circle cx="58" cy="16" r="26" fill="#fff" opacity=".09"/>
      <path d="M2 72 C5 57 19 51 36 51 C53 51 67 57 70 72Z" fill="${shirt}"/>
      ${type === 'student' ? `<path d="M13 72 C14 63 20 58 24 56 L26 72Z M59 72 C58 63 52 58 48 56 L46 72Z" fill="${shade(shirt, 0.78)}"/>` : ''}
      ${neck}
      <circle cx="18" cy="33" r="3.6" fill="${skin}"/>
      <circle cx="54" cy="33" r="3.6" fill="${skin}"/>
      <ellipse cx="36" cy="32" rx="17" ry="18.7" fill="${skin}"/>
      ${hairPath}
      <g class="avatar-face">
        <circle cx="29.5" cy="33" r="1.75" fill="${dark}"/>
        <circle cx="42.5" cy="33" r="1.75" fill="${dark}"/>
        <circle cx="30.1" cy="32.4" r=".6" fill="#fff" opacity=".8"/>
        <circle cx="43.1" cy="32.4" r=".6" fill="#fff" opacity=".8"/>
        <path d="M25.5 27.5 Q29.4 26 33 27.5" fill="none" stroke="${dark}" stroke-width="1.3" stroke-linecap="round" opacity=".75"/>
        <path d="M39 27.5 Q42.6 26 46.5 27.5" fill="none" stroke="${dark}" stroke-width="1.3" stroke-linecap="round" opacity=".75"/>
        <circle cx="23.5" cy="39.5" r="2.6" fill="#e5756c" opacity=".35"/>
        <circle cx="48.5" cy="39.5" r="2.6" fill="#e5756c" opacity=".35"/>
        <path d="M31.5 40.5 Q36 44.6 40.5 40.5" fill="none" stroke="#7d3d33" stroke-width="1.6" stroke-linecap="round"/>
      </g>
      ${extra}
    </svg>`;
  };

  // ---------- 事件图标 ----------
  const EV_PATHS = {
    sunny: '<circle cx="24" cy="24" r="8.2"/><path d="M24 6.5v6M24 35.5v6M6.5 24h6M35.5 24h6M11.6 11.6l4.2 4.2M32.2 32.2l4.2 4.2M36.4 11.6l-4.2 4.2M15.8 32.2l-4.2 4.2"/>',
    rain: '<path d="M14 27h20.5a7.5 7.5 0 0 0 1-14.9A10.5 10.5 0 0 0 16 15.7 6 6 0 0 0 14 27z"/><path d="M16.5 33.5l-2 5M24 33.5l-2 5M31.5 33.5l-2 5"/>',
    cold: '<path d="M24 7v34M9.5 15.5l29 17M38.5 15.5l-29 17"/><path d="M19 9.5l5 3 5-3M19 38.5l5-3 5 3M12 20l5 1-2 5M34 22l-2 5 5 1M36 20l-5 1 2 5M14 22l2 5-5 1"/>',
    communityNight: '<path d="M32 11a14 14 0 1 0 7 26 12 12 0 0 1-7-26z"/><path d="M35 11l1.5 3.1 3.1 1.5-3.1 1.5L35 20l-1.5-3.1-3.1-1.5 3.1-1.5z" fill="currentColor" stroke="none"/><path d="M11 37.5h26" opacity=".35"/>',
    schoolRush: '<path d="M24 9c-7.3 0-11.2 5.2-11.2 12.2V28l-4.2 5.5h30.8L35.2 28v-6.8C35.2 14.2 31.3 9 24 9z"/><path d="M20 37.5a4 4 0 0 0 8 0"/><path d="M24 6v3"/>',
    payday: '<rect x="7" y="14.5" width="34" height="20" rx="4"/><circle cx="24" cy="24.5" r="5"/><path d="M12 19.5h3M33 29.5h3"/>',
    nightMarket: '<path d="M6 13c11 8 25 8 36 0"/><path d="M9 17l3.5 8 4.5-6.5zM19 20l4 7.5 4-6.7zM29 19l4.5 6.2 3.5-6.8z"/><path d="M9 36c10 4 20 4 30 0" opacity=".35"/>',
    priceRise: '<path d="M26 7H38a3 3 0 0 1 3 3v12L24 39 8 23 26 7z"/><circle cx="33" cy="15" r="2.2"/><path d="M24 31V19M19.5 23.5L24 19l4.5 4.5"/>',
    blogger: '<rect x="7" y="14" width="34" height="24" rx="5"/><circle cx="24" cy="26" r="6.3"/><path d="M17 14l2.2-4h9.6l2.2 4"/><path d="M35 19.5h1.5"/>',
    star: '<path d="M24 6.5l5.3 11 12 1.6-8.8 8.4 2.2 12L24 33.7l-10.7 5.8 2.2-12-8.8-8.4 12-1.6z" fill="currentColor" stroke="none"/>'
  };
  art.eventIcon = function (eventId) {
    const body = EV_PATHS[eventId] || EV_PATHS.sunny;
    return `<svg class="ev-svg" viewBox="0 0 48 48" aria-hidden="true" focusable="false">${body}</svg>`;
  };

  // ---------- 小型界面图标 ----------
  const ICONS = {
    sound: '<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16 8.5a5 5 0 0 1 0 7M19 6a9 9 0 0 1 0 12"/>',
    muted: '<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16 9l5 6M21 9l-5 6"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6"/>',
    lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
    flame: '<path d="M12 3c1 4 5 5.5 5 10a5 5 0 0 1-10 0c0-2 1-3.5 2-4.5 0 2 .7 3.2 1.7 3.2C12 9.5 11 6.5 12 3z"/>',
    pause: '<rect x="6" y="4" width="4" height="16" rx="1.2" fill="currentColor" stroke="none"/><rect x="14" y="4" width="4" height="16" rx="1.2" fill="currentColor" stroke="none"/>',
    play: '<path d="M7 4l13 8-13 8z" fill="currentColor" stroke="none"/>',
    arrowRight: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    arrowLeft: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
    check: '<path d="M4 12l5 5L20 6"/>',
    home: '<path d="M3 11l9-7 9 7M5 10v10h5v-6h4v6h5V10"/>',
    gear: '<circle cx="12" cy="12" r="3.2"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.2 5.2l2.1 2.1M16.7 16.7l2.1 2.1M18.8 5.2l-2.1 2.1M7.3 16.7l-2.1 2.1"/>',
    camera: '<rect x="3" y="6.5" width="18" height="13" rx="3"/><circle cx="12" cy="13" r="3.6"/><path d="M8 6.5l1.3-2.5h5.4L16 6.5"/>',
    coin: '<circle cx="12" cy="12" r="8.6"/><path d="M8.5 8.5L12 12l3.5-3.5M12 12v3M9 12h6M9 15h6"/>'
  };
  art.icon = function (name) {
    const body = ICONS[name] || '';
    return `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${body}</svg>`;
  };

  // ---------- 星星评分 ----------
  art.starMeter = function (stars, max) {
    max = max || 5;
    const pct = Math.max(0, Math.min(100, (stars / max) * 100));
    return `<span class="star-meter" aria-hidden="true"><span class="star-meter-bg">★★★★★</span><span class="star-meter-fill" style="width:${pct}%">★★★★★</span></span>`;
  };

  window.SZ.art = Object.assign(window.SZ.art || {}, art);
})();
