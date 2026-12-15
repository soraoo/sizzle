/* 场景插画：地点明信片与标题页夜市摊位。全部内联 SVG。 */
(function () {
  'use strict';
  window.SZ = window.SZ || {};
  window.SZ.art = window.SZ.art || {};
  const art = window.SZ.art;

  function makeRng(seed) {
    let s = seed >>> 0;
    return function () {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }
  function starDots(width, height, count, seed, twinkle) {
    const r = makeRng(seed);
    let out = '';
    for (let i = 0; i < count; i += 1) {
      const x = (r() * width).toFixed(1);
      const y = (r() * height).toFixed(1);
      const radius = (0.7 + r() * 1.5).toFixed(2);
      const op = (0.35 + r() * 0.55).toFixed(2);
      out += `<circle class="${twinkle ? 'twinkle' : ''}" cx="${x}" cy="${y}" r="${radius}" fill="#fff2d2" opacity="${op}"${twinkle ? ` style="animation-delay:-${(r() * 4).toFixed(2)}s"` : ''}/>`;
    }
    return out;
  }
  function quad(x1, y1, cx, cy, x2, y2, t) {
    const u = 1 - t;
    return [
      u * u * x1 + 2 * u * t * cx + t * t * x2,
      u * u * y1 + 2 * u * t * cy + t * t * y2
    ];
  }
  function stringLights(x1, y1, cx, cy, x2, y2, count) {
    let out = `<path d="M${x1} ${y1} Q${cx} ${cy} ${x2} ${y2}" fill="none" stroke="#1b1116" stroke-width="3" opacity=".8"/>`;
    for (let i = 0; i < count; i += 1) {
      const t = (i + 0.5) / count;
      const p = quad(x1, y1, cx, cy, x2, y2, t);
      out += `<g class="bulb" style="animation-delay:-${(i * 0.37).toFixed(2)}s">`
        + `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="16" fill="#ffbb52" opacity=".1"/>`
        + `<circle cx="${p[0].toFixed(1)}" cy="${(p[1] + 5).toFixed(1)}" r="6" fill="#ffdb7a"/>`
        + `<circle cx="${(p[0] - 2).toFixed(1)}" cy="${(p[1] + 3).toFixed(1)}" r="2" fill="#fff9dc" opacity=".85"/>`
        + `</g>`;
    }
    return out;
  }
  function moon(cx, cy, r, fill) {
    return `<circle cx="${cx}" cy="${cy}" r="${r * 2.2}" fill="#ffe2a0" opacity=".06"/>`
      + `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}"/>`
      + `<circle cx="${cx - r * 0.25}" cy="${cy - r * 0.2}" r="${r * 0.22}" fill="#f2c47e" opacity=".55"/>`
      + `<circle cx="${cx + r * 0.3}" cy="${cy + r * 0.2}" r="${r * 0.14}" fill="#f2c47e" opacity=".45"/>`;
  }
  function windowDots(x, y, rows, cols, gapX, gapY, fill, w, h, opacity) {
    let out = '';
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        out += `<rect x="${x + c * gapX}" y="${y + r * gapY}" width="${w}" height="${h}" rx="1.2" fill="${fill}" opacity="${opacity}"/>`;
      }
    }
    return out;
  }

  function locationScene(index) {
    const i = Math.max(0, Math.min(3, index));
    const id = 'ls' + i;
    const skies = [
      ['#33234c', '#a8556b', '#f1a56d'],
      ['#3d3059', '#bd6472', '#f3b47d'],
      ['#101a3c', '#293b68', '#73546e'],
      ['#21143d', '#5d2c59', '#b9565e']
    ];
    const sky = skies[i];
    const skyGrad = `<linearGradient id="${id}-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sky[0]}"/><stop offset=".55" stop-color="${sky[1]}"/><stop offset="1" stop-color="${sky[2]}"/></linearGradient>`;
    let content = '';
    let defsExtra = '';

    if (i === 0) {
      content += moon(252, 38, 16, '#ffe3a5');
      content += starDots(320, 72, 12, 11, false);
      content += `<path d="M0 112 C50 98 110 102 160 112 C218 102 270 100 320 108 L320 150 L0 150Z" fill="#4b2b3b" opacity=".72"/>`;
      content += `<circle cx="141" cy="69" r="29" fill="#ffd98a" opacity=".12"/>`;
      content += `<rect x="30" y="82" width="64" height="44" rx="2" fill="#4b2938"/><path d="M22 84L62 58l40 26z" fill="#2c1927"/><rect x="40" y="95" width="15" height="15" rx="1.5" fill="#ffcf75"/><rect x="65" y="95" width="15" height="15" rx="1.5" fill="#ffcf75"/><rect x="52" y="113" width="14" height="19" fill="#2a1821"/>`;
      content += `<rect x="208" y="78" width="76" height="48" rx="2" fill="#462635"/><path d="M199 80l47-28 47 28z" fill="#291724"/><rect x="219" y="91" width="15" height="15" rx="1.5" fill="#ffce76"/><rect x="245" y="91" width="15" height="15" rx="1.5" fill="#ffce76"/><rect x="230" y="112" width="13" height="14" fill="#26161f"/>`;
      content += `<rect x="156" y="94" width="8" height="32" fill="#2a1822"/><circle cx="160" cy="80" r="20" fill="#352331"/><circle cx="146" cy="88" r="15" fill="#3b2635"/><circle cx="174" cy="88" r="15" fill="#3b2635"/>`;
      content += `<rect x="139" y="76" width="4" height="50" fill="#1f131b"/><circle cx="141" cy="69" r="11" fill="#ffd88e"/><circle cx="141" cy="69" r="5" fill="#fff4cf"/>`;
      content += `<rect x="0" y="126" width="320" height="24" fill="#20141d"/><rect x="0" y="126" width="320" height="3" fill="#6c3e3f" opacity=".65"/>`;
      content += `<path d="M0 138h320" stroke="#56343c" stroke-width="1.5" stroke-dasharray="10 14" opacity=".6"/>`;
      content += `<g opacity=".8"><rect x="92" y="119" width="3" height="13" fill="#2d1c24"/><rect x="101" y="119" width="3" height="13" fill="#2d1c24"/><rect x="110" y="119" width="3" height="13" fill="#2d1c24"/><rect x="90" y="124" width="26" height="2.4" fill="#2d1c24"/></g>`;
    } else if (i === 1) {
      content += moon(262, 36, 14, '#ffe6ae');
      content += starDots(320, 60, 9, 22, false);
      content += `<path d="M0 116 C80 100 220 100 320 113 L320 150 L0 150Z" fill="#4f2d3d" opacity=".65"/>`;
      content += `<rect x="62" y="74" width="196" height="60" rx="3" fill="#6d3b50"/>`;
      content += `<path d="M54 76L160 42l106 34z" fill="#3a1e2e"/><rect x="139" y="46" width="42" height="86" rx="2" fill="#7b4656"/><path d="M134 48L160 30l26 18z" fill="#351a2a"/>`;
      content += `<circle cx="160" cy="63" r="12" fill="#f6e0b7"/><circle cx="160" cy="63" r="9.5" fill="#d7b581"/><path d="M160 55v8l6 3" fill="none" stroke="#5f3c33" stroke-width="2" stroke-linecap="round"/>`;
      content += windowDots(78, 88, 2, 3, 22, 22, '#ffd27d', 12, 12, 0.9);
      content += windowDots(194, 88, 2, 3, 22, 22, '#ffd27d', 12, 12, 0.9);
      content += `<rect x="139" y="94" width="42" height="40" rx="2" fill="#3d1e2e"/><rect x="150" y="102" width="20" height="32" rx="2" fill="#ffcf76" opacity=".75"/><path d="M160 102v32" stroke="#3d1e2e" stroke-width="2"/>`;
      content += `<rect x="20" y="108" width="38" height="28" rx="2" fill="#3c2231"/><path d="M17 108l22-18 22 18z" fill="#2a1824"/>`;
      content += `<rect x="0" y="126" width="320" height="24" fill="#21151f"/><path d="M0 127h320" stroke="#75424a" stroke-width="2.4" opacity=".6"/>`;
      content += `<g fill="#33202b"><rect x="18" y="117" width="4" height="12"/><rect x="28" y="117" width="4" height="12"/><rect x="38" y="117" width="4" height="12"/><rect x="48" y="117" width="4" height="12"/><rect x="58" y="117" width="4" height="12"/></g><rect x="16" y="122" width="48" height="2.4" fill="#33202b"/>`;
      content += `<g><rect x="270" y="92" width="9" height="34" fill="#2a1923"/><circle cx="274.5" cy="80" r="19" fill="#392534"/><circle cx="286" cy="88" r="13" fill="#3c2837"/></g>`;
    } else if (i === 2) {
      content += moon(254, 34, 15, '#fff0c0');
      content += starDots(320, 64, 16, 33, false);
      content += `<g fill="#19213c">`;
      content += `<rect x="0" y="84" width="30" height="30"/><rect x="28" y="62" width="24" height="52"/><rect x="56" y="78" width="30" height="36"/><rect x="92" y="54" width="22" height="60"/><rect x="119" y="74" width="34" height="40"/><rect x="158" y="64" width="26" height="50"/><rect x="190" y="82" width="34" height="32"/><rect x="230" y="58" width="24" height="56"/><rect x="258" y="76" width="28" height="38"/><rect x="290" y="66" width="30" height="48"/>`;
      content += `</g>`;
      content += `<g fill="#ffd27e" opacity=".8">${windowDots(32, 68, 3, 2, 8, 11, '#ffd27e', 4, 5, 1)}${windowDots(96, 60, 4, 1, 8, 10, '#ffd27e', 4, 5, 1)}${windowDots(162, 70, 3, 2, 8, 10, '#ffd27e', 4, 5, 1)}${windowDots(234, 64, 3, 2, 7, 10, '#ffd27e', 4, 5, 1)}</g>`;
      content += `<rect x="0" y="112" width="320" height="38" fill="url(#${id}-water)"/>`;
      defsExtra += `<linearGradient id="${id}-water" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#24365c"/><stop offset="1" stop-color="#151a32"/></linearGradient>`;
      content += `<path d="M0 110 C80 92 180 92 320 108" fill="none" stroke="#1a1528" stroke-width="9"/><path d="M0 104 C90 84 180 86 320 100" fill="none" stroke="#4e3c4d" stroke-width="4"/>`;
      content += `<g stroke="#b56a4d" stroke-width="2" stroke-linecap="round" opacity=".65"><path d="M30 124h24M72 132h14M128 122h30M184 136h22M228 126h16M278 138h20"/><path d="M48 142h16M156 142h12M246 146h14"/></g>`;
      content += `<g class="lantern-row"><path d="M116 112 Q160 128 204 112" fill="none" stroke="#2a1c28" stroke-width="2"/><circle cx="132" cy="119" r="4" fill="#ffb64e"/><circle cx="160" cy="123" r="4" fill="#ffb64e"/><circle cx="188" cy="118" r="4" fill="#ffb64e"/></g>`;
      content += `<circle cx="254" cy="34" r="46" fill="#ffd88e" opacity=".05"/>`;
    } else {
      content += starDots(320, 76, 18, 44, false);
      content += `<circle cx="62" cy="42" r="30" fill="none" stroke="#ffd687" stroke-width="2" stroke-opacity=".55"/><circle cx="62" cy="42" r="43" fill="none" stroke="#ffd687" stroke-width="1.4" stroke-opacity=".3"/>`;
      content += `<path d="M62 42l10-28M62 42l24-10M62 42l24 12M62 42l6 30M62 42l-20 22M62 42l-26-6M62 42l-6-28" stroke="#ffd687" stroke-width="2.2" stroke-linecap="round" opacity=".8"/>`;
      content += `<circle cx="252" cy="48" r="26" fill="none" stroke="#ff9d7a" stroke-width="2" stroke-opacity=".5"/><path d="M252 48l8-24M252 48l20-6M252 48l18 14M252 48l-2 26M252 48l-20 12M252 48l-24-8M252 48l-8-22" stroke="#ffb18c" stroke-width="2" stroke-linecap="round" opacity=".7"/>`;
      content += `<path d="M0 130 C70 112 250 112 320 130 L320 150 L0 150Z" fill="#311b3b"/>`;
      content += `<rect x="86" y="82" width="150" height="54" rx="3" fill="#402346"/><path d="M72 82L161 46l89 36z" fill="#22152f"/>`;
      content += `<g>${Array.from({ length: 8 }).map((_, n) => `<rect x="${92 + n * 18}" y="54" width="9" height="28" fill="${n % 2 ? '#ffe2af' : '#e85f58'}"/>`).join('')}</g>`;
      content += `<circle cx="161" cy="64" r="11" fill="#ffe3a1"/><circle cx="161" cy="64" r="6" fill="#f06b4e"/>`;
      content += `<rect x="100" y="96" width="122" height="40" rx="2" fill="#2d1734"/><rect x="108" y="102" width="106" height="8" rx="3" fill="#ffb84d" opacity=".65"/>`;
      content += `<g fill="#1c1226"><circle cx="20" cy="128" r="10"/><circle cx="46" cy="132" r="11"/><circle cx="74" cy="129" r="9"/><circle cx="250" cy="130" r="10"/><circle cx="278" cy="126" r="12"/><circle cx="305" cy="132" r="9"/></g>`;
      content += `<g fill="#2b1a35"><path d="M20 137c-5-13 10-18 15-6l2 18H19z"/><path d="M44 140c-5-14 11-20 17-7l2 16H44z"/><path d="M247 138c-4-13 11-17 15-5l1 16h-16z"/><path d="M273 134c-4-14 12-19 17-6l1 21h-18z"/></g>`;
      content += `<g><path d="M18 50 Q60 78 112 58" fill="none" stroke="#2d1b2c" stroke-width="2"/><circle cx="35" cy="63" r="4" fill="#ffc05a"/><circle cx="70" cy="70" r="4" fill="#ffc05a"/><circle cx="101" cy="62" r="4" fill="#ffc05a"/></g>`;
      content += `<g><path d="M206 42 Q250 76 310 48" fill="none" stroke="#2d1b2c" stroke-width="2"/><circle cx="227" cy="58" r="4" fill="#ffc05a"/><circle cx="262" cy="68" r="4" fill="#ffc05a"/><circle cx="296" cy="55" r="4" fill="#ffc05a"/></g>`;
    }

    return `<svg class="location-scene" viewBox="0 0 320 150" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
      <defs>${skyGrad}${defsExtra}</defs>
      <rect width="320" height="150" fill="url(#${id}-sky)"/>
      ${content}
    </svg>`;
  }

  function heroScene() {
    const rng = makeRng(20261215);
    let stars = '';
    for (let i = 0; i < 46; i += 1) {
      const x = rng() * 1200;
      const y = rng() * 330;
      const radius = 0.8 + rng() * 1.8;
      stars += `<circle class="twinkle" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${radius.toFixed(2)}" fill="#fff2d2" opacity="${(0.35 + rng() * 0.5).toFixed(2)}" style="animation-delay:-${(rng() * 4).toFixed(2)}s"/>`;
    }
    // 摊位遮阳棚的条纹
    let awning = '';
    const stripeCount = 8;
    const awningX = 668;
    const stripeW = 460 / stripeCount;
    for (let i = 0; i < stripeCount; i += 1) {
      const x = (awningX + i * stripeW).toFixed(1);
      const fill = i % 2 === 0 ? '#f16b3d' : '#ffe1b5';
      awning += `<path d="M${x} 296h${stripeW.toFixed(1)}v70a${(stripeW / 2).toFixed(1)} ${(stripeW / 2).toFixed(1)} 0 0 1-${stripeW.toFixed(1)} 0z" fill="${fill}"/>`;
    }

    // 城市天际线
    const skyline = `<g fill="#171220" opacity=".68">
      <rect x="0" y="560" width="70" height="110"/><rect x="72" y="530" width="45" height="140"/>
      <rect x="120" y="575" width="75" height="95"/><rect x="200" y="545" width="42" height="125"/>
      <rect x="245" y="590" width="80" height="80"/><rect x="330" y="555" width="35" height="115"/>
      <rect x="455" y="520" width="40" height="150"/><rect x="500" y="565" width="60" height="105"/>
      <rect x="800" y="575" width="80" height="95"/><rect x="980" y="550" width="40" height="120"/>
      <rect x="1025" y="580" width="90" height="90"/><rect x="1120" y="530" width="80" height="140"/>
    </g>`;
    let skylineWindows = '';
    for (let i = 0; i < 34; i += 1) {
      const x = 10 + Math.floor(rng() * 27) * 44 + rng() * 20;
      const y = 555 + rng() * 95;
      if (x > 560 && x < 780) continue;
      skylineWindows += `<rect x="${x.toFixed(0)}" y="${y.toFixed(0)}" width="3.5" height="4.5" fill="#ffca72" opacity="${(0.25 + rng() * 0.5).toFixed(2)}"/>`;
    }

    // 烤架上的烟与火
    const flames = `<g class="grill-flames">
      <path class="flame" d="M790 432c-9-10 3-21 7-28 1 8 10 10 8 19-1 7-8 12-15 9z" fill="#ff9a3b"/>
      <path class="flame flame-2" d="M850 434c-8-11 3-23 9-30 1 8 9 11 7 21-1 6-8 11-16 9z" fill="#ffb347"/>
      <path class="flame flame-3" d="M936 433c-9-10 3-22 7-29 1 8 11 11 8 20-1 7-8 11-15 9z" fill="#ff8d36"/>
      <path class="flame flame-4" d="M982 434c-7-9 2-18 6-24 1 7 7 9 6 17-1 5-6 9-12 7z" fill="#ffb347"/>
    </g>`;
    const steam = `<g class="steam-group" fill="none" stroke="#fff2d8" stroke-linecap="round">
      <path class="steam steam-1" d="M812 398c-14-30 18-44 4-74s16-42 4-72" stroke-width="15" opacity=".16"/>
      <path class="steam steam-2" d="M892 392c-12-28 16-40 4-68s14-38 2-62" stroke-width="19" opacity=".13"/>
      <path class="steam steam-3" d="M962 396c-13-26 16-42 3-68s13-36 2-56" stroke-width="13" opacity=".15"/>
    </g>`;

    return `<svg class="hero-svg" viewBox="0 0 1200 800" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="hero-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#0c0a20"/><stop offset=".46" stop-color="#261735"/>
          <stop offset=".75" stop-color="#5e303d"/><stop offset="1" stop-color="#985437"/>
        </linearGradient>
        <radialGradient id="hero-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0" stop-color="#ffc66c" stop-opacity=".5"/>
          <stop offset=".45" stop-color="#ff8d49" stop-opacity=".18"/>
          <stop offset="1" stop-color="#ff8d49" stop-opacity="0"/>
        </radialGradient>
        <linearGradient id="hero-wood" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stop-color="#6a3524"/><stop offset=".45" stop-color="#8b4a2d"/><stop offset="1" stop-color="#5a2b1f"/>
        </linearGradient>
        <linearGradient id="hero-counter" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#9e5c38"/><stop offset="1" stop-color="#5e2f20"/>
        </linearGradient>
        <linearGradient id="hero-ground" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#23171d"/><stop offset="1" stop-color="#0c090f"/>
        </linearGradient>
      </defs>
      <rect width="1200" height="800" fill="url(#hero-sky)"/>
      ${stars}
      <circle cx="980" cy="126" r="140" fill="#ffdf9e" opacity=".06"/>
      <circle cx="980" cy="126" r="54" fill="#ffe6ae" opacity=".94"/>
      <circle cx="964" cy="112" r="12" fill="#f1c680" opacity=".45"/>
      <circle cx="1002" cy="142" r="8" fill="#f1c680" opacity=".4"/>
      <!-- 远处城市 -->
      ${skyline}
      ${skylineWindows}
      <rect x="0" y="650" width="1200" height="150" fill="url(#hero-ground)"/>
      <ellipse cx="890" cy="660" rx="520" ry="240" fill="url(#hero-glow)"/>
      <!-- 灯串 -->
      ${stringLights(-20, 120, 250, 240, 560, 128, 10)}
      ${stringLights(560, 128, 860, 250, 1220, 118, 12)}
      <!-- 价格小黑板 -->
      <g transform="translate(610 520)">
        <rect x="0" y="0" width="92" height="78" rx="8" fill="#2c1b1c" stroke="#c68d57" stroke-width="4"/>
        <rect x="10" y="12" width="72" height="7" rx="3.5" fill="#ffcf76" opacity=".8"/>
        <rect x="10" y="28" width="54" height="5" rx="2.5" fill="#f9e7c4" opacity=".55"/>
        <rect x="10" y="41" width="64" height="5" rx="2.5" fill="#f9e7c4" opacity=".45"/>
        <rect x="10" y="54" width="38" height="5" rx="2.5" fill="#f9e7c4" opacity=".4"/>
        <path d="M22 78v26M70 78v26" stroke="#513022" stroke-width="5" stroke-linecap="round"/>
      </g>
      <!-- 摊位：招牌 -->
      <g class="hero-sign" transform="translate(780 226)">
        <rect x="0" y="0" width="252" height="64" rx="14" fill="#f7e6c5" stroke="#55291c" stroke-width="5"/>
        <rect x="10" y="10" width="232" height="44" rx="8" fill="none" stroke="#d7a56f" stroke-width="1.5" stroke-dasharray="5 5"/>
        <text x="126" y="45" text-anchor="middle" font-size="38" font-weight="900" fill="#3f1e15" letter-spacing="4" font-family="'Microsoft YaHei','PingFang SC','Hiragino Sans GB',sans-serif">滋滋烤肠</text>
        <circle cx="12" cy="12" r="3.5" fill="#9d6a44"/><circle cx="240" cy="12" r="3.5" fill="#9d6a44"/>
        <circle cx="12" cy="52" r="3.5" fill="#9d6a44"/><circle cx="240" cy="52" r="3.5" fill="#9d6a44"/>
      </g>
      <!-- 摊位支柱 -->
      <rect x="668" y="366" width="15" height="106" fill="#33201a"/>
      <rect x="1112" y="366" width="15" height="106" fill="#33201a"/>
      <!-- 遮阳棚 -->
      <g>${awning}<path d="M668 296h460" stroke="#481f18" stroke-width="7" stroke-linecap="round"/>
        <path d="M668 364h460" stroke="#fff1d3" stroke-width="4" opacity=".38"/>
      </g>
      <!-- 摊位车身 -->
      <rect x="690" y="470" width="420" height="240" rx="10" fill="url(#hero-wood)" stroke="#3c2118" stroke-width="6"/>
      <g stroke="#4c281c" stroke-width="3" opacity=".65">
        <path d="M690 520h420M690 572h420M690 624h420M690 672h420"/>
        <path d="M800 470v240M910 470v240M1020 470v240"/>
      </g>
      <rect x="703" y="483" width="394" height="214" rx="6" fill="none" stroke="#db9d64" stroke-width="2" opacity=".32"/>
      <rect x="662" y="446" width="476" height="28" rx="9" fill="url(#hero-counter)" stroke="#3a2018" stroke-width="5"/>
      <!-- 烤架 -->
      <rect x="752" y="409" width="248" height="40" rx="12" fill="#1d1718" stroke="#4c2d21" stroke-width="5"/>
      <rect x="768" y="417" width="216" height="24" rx="7" fill="#0e0c0f"/>
      <g stroke="#80553d" stroke-width="2.4" opacity=".7">
        <path d="M776 416v27M802 416v27M828 416v27M854 416v27M880 416v27M906 416v27M932 416v27M958 416v27"/>
        <path d="M762 428h226"/>
      </g>
      <g>
        <ellipse cx="800" cy="440" rx="30" ry="5" fill="#ff7a33" opacity=".7"/>
        <ellipse cx="890" cy="440" rx="44" ry="6" fill="#ff9d43" opacity=".55"/>
        <ellipse cx="964" cy="440" rx="25" ry="5" fill="#ff7a33" opacity=".6"/>
      </g>
      ${flames}
      <!-- 烤肠 -->
      <g>
        <line x1="792" y1="426" x2="788" y2="404" stroke="#c79a63" stroke-width="3" stroke-linecap="round"/>
        <rect x="800" y="420" width="44" height="15" rx="7.5" fill="#d7833f" stroke="#6c3a20" stroke-width="2" transform="rotate(-5 822 427)"/>
        <path d="M808 421c6-4 18-4 26-1" fill="none" stroke="#ffd38d" stroke-width="2" opacity=".7"/>
        <line x1="872" y1="420" x2="868" y2="396" stroke="#c79a63" stroke-width="3" stroke-linecap="round"/>
        <rect x="884" y="413" width="48" height="16" rx="8" fill="#c97333" stroke="#6c3a20" stroke-width="2" transform="rotate(4 908 421)"/>
        <path d="M891 416c8-4 21-4 30-1" fill="none" stroke="#ffd38d" stroke-width="2" opacity=".7"/>
        <line x1="952" y1="420" x2="948" y2="395" stroke="#c79a63" stroke-width="3" stroke-linecap="round"/>
        <rect x="962" y="411" width="43" height="16" rx="8" fill="#d17937" stroke="#6c3a20" stroke-width="2" transform="rotate(-7 983 419)"/>
      </g>
      ${steam}
      <!-- 台面小物：纸杯与酱料瓶 -->
      <g>
        <rect x="708" y="424" width="28" height="22" rx="3" fill="#fff1d5"/><rect x="711" y="412" width="22" height="14" rx="2" fill="#f1dfc2"/><rect x="714" y="426" width="16" height="4" rx="2" fill="#e36e44"/>
        <rect x="1040" y="420" width="15" height="27" rx="4" fill="#c84933"/><rect x="1044" y="411" width="7" height="11" rx="2" fill="#f2dfbf"/>
        <rect x="1062" y="418" width="15" height="29" rx="4" fill="#d59a2f"/><rect x="1066" y="409" width="7" height="11" rx="2" fill="#f2dfbf"/>
        <rect x="1084" y="424" width="30" height="22" rx="4" fill="#efe0c4"/><path d="M1090 430h18M1090 436h12" stroke="#9d6c4f" stroke-width="2" stroke-linecap="round"/>
      </g>
      <!-- 灯笼 -->
      <g>
        <path d="M642 350v40" stroke="#2c1a17" stroke-width="3"/>
        <ellipse cx="642" cy="406" rx="26" ry="30" fill="#e4523c" stroke="#7d251c" stroke-width="4"/>
        <path d="M618 400h48M618 412h48M642 376v60" stroke="#f08958" stroke-width="2" opacity=".55"/>
        <rect x="634" y="432" width="16" height="8" rx="3" fill="#e9b45a"/>
        <path d="M642 438v20" stroke="#e9b45a" stroke-width="3" stroke-linecap="round"/>
      </g>
      <g>
        <path d="M1152 344v38" stroke="#2c1a17" stroke-width="3"/>
        <ellipse cx="1152" cy="404" rx="24" ry="28" fill="#ffb349" stroke="#8a5025" stroke-width="4"/>
        <path d="M1129 398h46M1129 410h46M1152 376v56" stroke="#ffe2a4" stroke-width="2" opacity=".55"/>
        <rect x="1144" y="428" width="16" height="8" rx="3" fill="#f6e0ad"/>
        <path d="M1152 434v18" stroke="#f6e0ad" stroke-width="3" stroke-linecap="round"/>
      </g>
      <!-- 木箱和汽水箱 -->
      <g>
        <rect x="600" y="684" width="78" height="58" rx="4" fill="#7a452b" stroke="#3c2118" stroke-width="4"/>
        <path d="M600 702h78M600 724h78M625 684v58M652 684v58" stroke="#4c2a1c" stroke-width="2.5" opacity=".7"/>
        <rect x="615" y="650" width="46" height="38" rx="5" fill="#c74632" stroke="#5b2118" stroke-width="3"/>
        <path d="M621 659h34M621 669h34" stroke="#f3c27b" stroke-width="2" opacity=".5"/>
        <circle cx="622" cy="688" r="4" fill="#e6b15c"/><circle cx="657" cy="688" r="4" fill="#e6b15c"/>
      </g>
      <!-- 猫 -->
      <g class="cat">
        <path class="cat-tail" d="M548 728c28-4 50-16 44-44" fill="none" stroke="#24171b" stroke-width="11" stroke-linecap="round"/>
        <ellipse cx="520" cy="724" rx="31" ry="37" fill="#2a1b21"/>
        <circle cx="520" cy="680" r="26" fill="#2a1b21"/>
        <path d="M499 668l-3-24 21 14zM540 668l4-24-21 14z" fill="#2a1b21"/>
        <circle cx="510" cy="678" r="3.6" fill="#ffd36d"/><circle cx="530" cy="678" r="3.6" fill="#ffd36d"/>
        <path d="M515 688q5 5 10 0" fill="none" stroke="#e5a58e" stroke-width="2.4" stroke-linecap="round"/>
        <path d="M519 688v4" stroke="#e5a58e" stroke-width="1.6" stroke-linecap="round"/>
        <path d="M500 704c12 8 28 8 40 0" fill="none" stroke="#c2573e" stroke-width="6" stroke-linecap="round" opacity=".85"/>
      </g>
      <!-- 车轮 -->
      <g>
        <circle cx="770" cy="736" r="38" fill="#1a1114" stroke="#4a2b1f" stroke-width="7"/>
        <circle cx="770" cy="736" r="13" fill="#8e5a37"/>
        <path d="M770 699v74M733 736h74" stroke="#5b3523" stroke-width="4"/>
        <circle cx="1030" cy="736" r="38" fill="#1a1114" stroke="#4a2b1f" stroke-width="7"/>
        <circle cx="1030" cy="736" r="13" fill="#8e5a37"/>
        <path d="M1030 699v74M993 736h74" stroke="#5b3523" stroke-width="4"/>
      </g>
      <!-- 前景草丛与路沿 -->
      <path d="M0 776c120-28 230-10 360-22 140-12 230 8 360 2 150-6 300-24 480 22v22H0z" fill="#0b080d"/>
      <g stroke="#1c1218" stroke-width="4" stroke-linecap="round" opacity=".9">
        <path d="M84 780c2-14 10-18 14-30M120 782c0-10 8-16 10-25M168 778c2-10 8-12 12-20M1118 780c0-10 8-16 12-24M1160 782c2-8 6-12 10-18"/>
      </g>
    </svg>`;
  }

  art.locationScene = locationScene;
  art.heroScene = heroScene;
})();
