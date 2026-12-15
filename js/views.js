/* 页面模板：只生成 HTML 字符串，交互与动态更新在 ui.js。 */
(function () {
  'use strict';
  window.SZ = window.SZ || {};
  const C = window.SZ.CONFIG;
  const E = window.SZ.engine;
  const art = window.SZ.art;
  const app = window.SZ.app;
  const views = {};

  // ---------- 格式化与小组件 ----------
  function fmtUnit(n) {
    const v = Math.round(Number(n) * 10) / 10;
    return Number.isInteger(v) ? String(v) : v.toFixed(1);
  }
  function money(n) { return '¥' + fmtUnit(n); }
  function starsText(n) { return (Math.round(Number(n) * 10) / 10).toFixed(1); }
  function pct(n) { return Math.round((Number(n) || 0) * 100) + '%'; }
  function levelBar(level, extraClass) {
    return `<span class="level-bar ${extraClass || ''}"><i style="width:${Math.max(0, Math.min(100, level.progress * 100)).toFixed(1)}%"></i></span>`;
  }
  function soundBtn() {
    const on = app.settings.soundOn;
    return `<button type="button" class="icon-btn${on ? '' : ' is-muted'}" data-action="toggle-sound" data-sound-toggle title="声音：${on ? '开' : '关'}" aria-label="${on ? '关闭声音' : '打开声音'}">${art.icon(on ? 'sound' : 'muted')}</button>`;
  }
  function actionButtons(opts) {
    opts = opts || {};
    return `<div class="top-actions">
      ${soundBtn()}
      ${opts.settings !== false ? `<button type="button" class="icon-btn" data-action="open-settings" title="设置" aria-label="设置">${art.icon('gear')}</button>` : ''}
      ${opts.home ? `<button type="button" class="icon-btn" data-action="back-title" title="回到标题（进度自动保存）" aria-label="回到标题">${art.icon('home')}</button>` : ''}
      ${opts.pause ? `<button type="button" class="btn btn-pause btn-sm" data-action="pause-game">暂停</button>` : ''}
    </div>`;
  }
  function hudChips() {
    const c = app.campaign;
    const lvl = E.getLevelInfo(c.repXp);
    return `<div class="hud-chips">
      <div class="hud-chip"><span class="hud-label">现金</span><b>${money(c.cash)}</b></div>
      <div class="hud-chip hud-chip-rep"><span class="hud-label">口碑</span><b>Lv.${lvl.level}</b>${levelBar(lvl, 'hud-bar')}</div>
      ${c.debt > 0 ? `<div class="hud-chip hud-chip-debt"><span class="hud-label">赊账</span><b>${money(c.debt)}</b></div>` : ''}
    </div>`;
  }
  function topbar(opts) {
    opts = opts || {};
    return `<header class="topbar">
      <div class="top-left">
        <span class="top-brand">滋滋烤肠摊</span>
        ${(opts.kicker || opts.title) ? `<span class="top-title">${opts.kicker ? `<span class="top-kicker">${opts.kicker}</span>` : ''}${opts.title ? `<strong>${opts.title}</strong>` : ''}</span>` : ''}
      </div>
      ${hudChips()}
      ${actionButtons({ home: opts.home, settings: opts.settings, pause: opts.pause })}
    </header>`;
  }
  function eventChip(eventId, label) {
    return `<span class="event-chip" data-event="${eventId}">${art.eventIcon(eventId)}<span>${label}</span></span>`;
  }
  function ratingText(stars) {
    if (stars >= 4.8) return '客人笑着离开';
    if (stars >= 4.2) return '今天很稳';
    if (stars >= 3.5) return '有惊无险';
    if (stars >= 2.5) return '有点手忙脚乱';
    return '明天再稳一点';
  }
  function qtyOf(stock) { return Object.keys(stock || {}).reduce((s, k) => s + (Number(stock[k]) || 0), 0); }
  function prepDraftStock() {
    const draft = app.active && app.active.prepDraft ? app.active.prepDraft.stock : {};
    return draft || {};
  }

  // ---------- 标题页 ----------
  views.title = function () {
    const hasCampaign = !!app.campaign;
    const storageOk = window.SZ.save.storageAvailable();
    return `<div class="screen title-screen">
      <div class="title-art">${art.heroScene()}</div>
      <div class="title-scrim"></div>
      <div class="title-content">
        <h1 class="game-logo"><span class="logo-sizzle">滋滋</span><span class="logo-main">烤肠摊</span></h1>
        <p class="title-tagline">把一根烤肠，烤到恰到好处。</p>
        <div class="title-actions">
          ${hasCampaign
            ? `<button type="button" class="btn btn-primary btn-xl" data-action="continue-game">继续摆摊</button>
               <button type="button" class="btn btn-outline-light" data-action="request-new-game">重新开一摊</button>`
            : `<button type="button" class="btn btn-primary btn-xl" data-action="new-game">开始摆摊</button>`}
        </div>
        <div class="title-links">
          <button type="button" class="text-link" data-action="open-settings">设置</button>
        </div>
      </div>
      ${storageOk ? '' : '<div class="title-storage-note">当前浏览器无法本地存档，进度只在本次打开保留。</div>'}
    </div>`;
  };

  // ---------- 夜市地图 ----------
  views.map = function () {
    const c = app.campaign;
    const total = E.getTotalStars(c);
    const allCleared = c.cleared && c.cleared.every(Boolean);
    const firstRun = c.stats.daysWorked === 0;
    const cards = C.locations.map((loc, i) => {
      const unlocked = i < c.unlockedLocations;
      const cleared = c.cleared && c.cleared[i];
      const best = c.bestStars ? (c.bestStars[i] || 0) : 0;
      const buttonText = !unlocked ? '尚未解锁' : (cleared ? '再次营业' : '开始营业');
      const curve = loc.trafficCurve || [1];
      const guestMin = Math.min.apply(null, curve);
      const guestMax = Math.max.apply(null, curve);
      return `<article class="location-card${unlocked ? '' : ' locked'}${cleared ? ' cleared' : ''}" data-location="${i}">
        <div class="location-art">
          ${art.locationScene(i)}
          <span class="location-index">0${i + 1}</span>
          ${cleared && best > 0 ? `<span class="location-best">★ ${starsText(best)}</span>` : ''}
          ${!unlocked ? `<span class="location-lock">${art.icon('lock')} 完成上一站后开放</span>` : ''}
        </div>
        <div class="location-body">
          <div class="location-topline">
            <h2>${loc.name}</h2>
            ${cleared ? '<span class="mini-tag done">本站完成</span>' : (unlocked ? `<span class="mini-tag">${loc.days} 天</span>` : '')}
          </div>
          <p class="location-sub">${loc.subtitle}</p>
          <p class="location-blurb">${loc.blurb}</p>
          <div class="location-meta">
            <span>摊位费 ${money(loc.fee)}/天</span>
            <span>约 ${guestMin}–${guestMax} 位客/天</span>
          </div>
          <button type="button" class="btn ${unlocked ? 'btn-primary' : 'btn-disabled'} btn-full" data-action="start-location" data-location="${i}" ${unlocked ? '' : 'disabled'}>${buttonText}</button>
        </div>
      </article>`;
    }).join('');

    return `<div class="screen map-screen"><div class="screen-scroll">
      ${topbar({ kicker: '滋滋烤肠摊', title: '夜市地图', home: true, settings: true })}
      <main class="map-main">
        <section class="map-heading">
          <div>
            <p class="eyebrow">从街角，到整条美食街</p>
            <h1>今晚，在哪儿出摊？</h1>
            <p class="map-sub">完成一站的 5 天营业，下一站就会亮起来。之后随时可以回来重刷星级。</p>
          </div>
          <div class="map-total">
            <span class="map-total-label">历史最佳</span>
            <div class="map-total-number">${starsText(total)}<small>/ 20 ★</small></div>
            <div class="map-total-bar">${art.starMeter(total / 4)}</div>
          </div>
        </section>
        ${firstRun ? '<div class="map-tip"><span class="map-tip-pin">第一站</span>小区门口节奏最慢。先照推荐备货，把火候练熟，再出发去下一站。</div>' : ''}
        <div class="location-grid">${cards}</div>
        ${allCleared ? `<section class="map-finale"><div><p class="eyebrow">四站走完</p><h2>你的烤肠摊，已经有了自己的故事。</h2></div><button type="button" class="btn btn-primary" data-action="open-ending">查看结局</button></section>` : ''}
      </main>
    </div></div>`;
  };

  // ---------- 备货与升级 ----------
  function stockRows(forecast, info, draft) {
    const unlocked = forecast.unlocked;
    return C.meals.filter((m) => unlocked.indexOf(m.id) !== -1).map((m) => {
      const count = Number(draft[m.id]) || 0;
      const rec = forecast.recommendation[m.id] || 0;
      const unitCost = m.cost * info.costMod;
      const atMin = count <= 0;
      const atMax = count >= C.maxStockPerMeal;
      return `<div class="stock-row" data-flavor="${m.id}">
        <div class="stock-art">${art.sausage(m.id, 'raw', { small: true })}</div>
        <div class="stock-info">
          <div class="stock-name">${m.name}<span class="stock-tag">${m.tag}</span></div>
          <div class="stock-sub">售价 ${money(m.price)} <span class="dot">·</span> 今日进价 ${money(unitCost)}/根 <span class="dot">·</span> 建议 <b>${rec}</b> 根</div>
        </div>
        <div class="stock-stepper" aria-label="${m.name} 备货数量">
          <button type="button" class="step-btn" data-action="stock-minus" data-flavor="${m.id}" aria-label="${m.name} 减一根" ${atMin ? 'disabled' : ''}>−</button>
          <span class="step-value">${count}</span>
          <button type="button" class="step-btn" data-action="stock-plus" data-flavor="${m.id}" aria-label="${m.name} 加一根" ${atMax ? 'disabled' : ''}>+</button>
        </div>
      </div>`;
    }).join('');
  }

  function preferenceRows(forecast) {
    if (!forecast.flavorTable.length) return '';
    return forecast.flavorTable.map((f) => {
      const meal = C.meals.find((m) => m.id === f.id) || { short: f.id };
      const width = Math.max(2, Math.min(100, Math.round(f.share * 100)));
      return `<div class="pref-row">
        <span class="pref-name">${meal.short}</span>
        <span class="pref-bar"><i style="width:${width}%"></i></span>
        <span class="pref-pct">${pct(f.share)}</span>
      </div>`;
    }).join('');
  }

  function upgradeCards(campaign, level) {
    return C.upgrades.map((u) => {
      const owned = E.hasUpgrade(campaign, u.id);
      const unlocked = level.level >= u.level;
      const affordable = campaign.cash >= u.cost;
      let action = '';
      if (owned) action = `<span class="upgrade-owned">${art.icon('check')} 已拥有</span>`;
      else if (!unlocked) action = `<span class="upgrade-locked">${art.icon('lock')} 口碑 Lv.${u.level} 解锁</span>`;
      else action = `<button type="button" class="btn btn-primary btn-sm" data-action="buy-upgrade" data-upgrade="${u.id}" ${affordable ? '' : 'disabled'}>${money(u.cost)} 升级</button>`;
      return `<article class="upgrade-card${owned ? ' owned' : ''}${unlocked ? '' : ' locked'}">
        <div class="upgrade-glyph">${u.glyph}</div>
        <div class="upgrade-main">
          <h3>${u.name}</h3>
          <p class="upgrade-desc">${u.desc}</p>
          <p class="upgrade-detail">${u.detail}</p>
        </div>
        <div class="upgrade-foot">${action}</div>
      </article>`;
    }).join('');
  }

  function menuCollection(unlocked) {
    return `<div class="menu-grid">${C.meals.map((m) => {
      const open = unlocked.indexOf(m.id) !== -1;
      return `<div class="menu-card${open ? '' : ' locked'}">
        <div class="menu-art">${art.sausage(m.id, open ? 'perfect' : 'raw', { small: true })}</div>
        <div><b>${m.name}</b><small>${open ? `售价 ${money(m.price)}` : `口碑 Lv.${m.unlockLevel} 解锁`}</small></div>
      </div>`;
    }).join('')}</div>`;
  }

  views.prep = function () {
    app.ensureDraft();
    const active = app.active;
    const c = app.campaign;
    const loc = C.locations[active.locationIndex];
    const forecast = E.buildForecast(c, active);
    const info = forecast.info;
    const level = E.getLevelInfo(c.repXp);
    const draft = prepDraftStock();
    const calc = E.computeStockCost(c, active, draft);
    const totalQty = qtyOf(draft);
    const credit = Math.max(0, calc.due - c.cash);
    const cashAfter = Math.max(0, c.cash - calc.due);
    const tab = app.prepTab === 'upgrade' ? 'upgrade' : 'stock';
    const eventNote = info.negated ? ' 防雨棚已生效，客流不受影响。' : '';
    const firstPrepTip = !c.flags.prepTipSeen && tab === 'stock';
    const upgradeTip = level.level >= 2 && !c.flags.upgradeTipSeen && c.upgrades.length === 0 && tab === 'stock';
    const availableUpgrades = C.upgrades.filter((u) => !E.hasUpgrade(c, u.id) && level.level >= u.level).length;
    const guestText = forecast.minN === forecast.maxN ? String(forecast.minN) : `${forecast.minN}–${forecast.maxN}`;

    const forecastPanel = `<section class="panel event-panel">
      <div class="event-main">
        <span class="event-badge" data-event="${info.eventId}">${art.eventIcon(info.eventId)}</span>
        <div class="event-copy">
          <p class="eyebrow">今日事件</p>
          <h2>${info.eventName}</h2>
          <p>${info.ev.text}${eventNote}</p>
        </div>
      </div>
      <div class="event-facts">
        <span class="fact-chip">预计客人 <b>${guestText}</b> 位</span>
        <span class="fact-chip">人均 <b>${fmtUnit(forecast.avgOrder)}</b> 根</span>
        ${info.orderCap === 1 ? '<span class="fact-chip">练习日：每单 1 根</span>' : ''}
        ${forecast.vipCount ? `<span class="fact-chip vip">${art.icon('camera')} 压轴客人 +1</span>` : ''}
      </div>
      <div class="pref-block">
        <div class="pref-title">口味倾向 <span>按今日人群和事件估算</span></div>
        ${preferenceRows(forecast)}
      </div>
    </section>
    <section class="panel stock-panel">
      <div class="panel-head">
        <div><p class="eyebrow">备货</p><h2>今天烤多少根？</h2></div>
        <button type="button" class="btn btn-ghost-dark btn-xs" data-action="refill-stock">按推荐重填</button>
      </div>
      <div class="stock-list">${stockRows(forecast, info, draft)}</div>
    </section>`;

    const upgradePanel = `<section class="panel level-panel">
        <div class="level-main">
          <div>
            <p class="eyebrow">口碑等级</p>
            <h2>Lv.${level.level} · ${level.name}</h2>
            <p>${level.nextXp !== null ? `再获得 <b>${level.nextXp - c.repXp}</b> 点口碑，升到 Lv.${level.nextLevel}。` : '口碑已满级，整条街都认识你了。'}</p>
          </div>
          <div class="level-pct">${Math.round(level.progress * 100)}%</div>
        </div>
        ${levelBar(level, 'level-bar-big')}
      </section>
      <section class="panel upgrades-panel">
        <div class="panel-head">
          <div><p class="eyebrow">改装摊位</p><h2>让忙乱变得从容</h2></div>
        </div>
        <div class="upgrade-grid">${upgradeCards(c, level)}</div>
      </section>
      <section class="panel menu-panel">
        <div class="panel-head">
          <div><p class="eyebrow">菜单图鉴</p><h2>已经学会的手艺</h2></div>
        </div>
        ${menuCollection(forecast.unlocked)}
      </section>`;

    const sidePanel = `<aside class="prep-side">
      <section class="panel order-slip">
        <div class="order-slip-top">
          <span class="order-slip-brand">今日出摊单</span>
          <span class="order-slip-day">第 ${active.day} / ${loc.days} 天</span>
        </div>
        <div class="order-slip-event">${eventChip(info.eventId, info.eventName)}</div>
        <div class="slip-row"><span>备货</span><b>${totalQty} 根</b></div>
        <div class="slip-row"><span>生肠成本</span><b>${money(calc.total - calc.fee)}</b></div>
        <div class="slip-row"><span>摊位费</span><b>${money(calc.fee)}</b></div>
        <div class="slip-row total"><span>合计支出</span><b>${money(calc.due)}</b></div>
        <div class="slip-divider"></div>
        <div class="slip-row"><span>当前现金</span><b>${money(c.cash)}</b></div>
        <div class="slip-row highlight"><span>开摊后现金</span><b>${money(credit > 0 ? 0 : cashAfter)}</b></div>
        ${credit > 0 ? `<p class="credit-warning">现金不够，街坊会先赊你 <b>${money(credit)}</b>。今天日结后自动还。</p>` : ''}
        <p class="slip-note">卖不完的生肠会按 ${E.hasUpgrade(c, 'fridge') ? '100%' : '50%'} 回收，${E.hasUpgrade(c, 'fridge') ? '有冷藏箱，基本不亏。' : '下次可以少备一点。'}</p>
      </section>
      <section class="panel tip-panel">
        <div class="tip-mark">!</div>
        <div>
          <h3>火候小贴士</h3>
          <p>先大火烤到金黄，再按需要转到小火。金字招牌的秘诀不是快，是刚刚好。</p>
        </div>
      </section>
    </aside>`;

    return `<div class="screen prep-screen"><div class="screen-scroll">
      ${topbar({ kicker: loc.name, title: `第 ${active.day} / ${loc.days} 天`, home: true, settings: true })}
      <main class="prep-main">
        <div class="prep-heading">
          <div>
            <p class="eyebrow">${loc.subtitle}</p>
            <h1>备货与改装</h1>
          </div>
          <div class="prep-stamp">${art.sausage('origin', 'perfect', { className: 'prep-stamp-art' })}</div>
        </div>
        ${firstPrepTip ? `<div class="coach-card">
          <div class="coach-mark">新手</div>
          <p>推荐备货量已经按今日预告填好了。卖不完的生肠只回收一半，先照着推荐来，熟悉了再自己调整。</p>
          <button type="button" class="btn btn-ghost-dark btn-xs" data-action="dismiss-prep-tip">知道了</button>
        </div>` : ''}
        ${upgradeTip ? `<div class="coach-card coach-upgrade">
          <div class="coach-mark">升级</div>
          <p>口碑升到 Lv.${level.level} 了！去“改装摊位”看看刚解锁的升级，让手忙脚乱的时刻少一点。</p>
          <button type="button" class="btn btn-primary btn-xs" data-action="set-prep-tab" data-tab="upgrade">去改装摊位</button>
          <button type="button" class="btn btn-ghost-dark btn-xs" data-action="dismiss-upgrade-tip">稍后</button>
        </div>` : ''}
        ${info.focus ? `<div class="focus-strip"><span class="focus-label">今日重点</span><span class="focus-text">${info.focus}</span></div>` : ''}
        <div class="prep-tabs" role="tablist" aria-label="备货与改装">
          <button type="button" class="prep-tab${tab === 'stock' ? ' active' : ''}" role="tab" aria-selected="${tab === 'stock'}" data-action="set-prep-tab" data-tab="stock">备货</button>
          <button type="button" class="prep-tab${tab === 'upgrade' ? ' active' : ''}" role="tab" aria-selected="${tab === 'upgrade'}" data-action="set-prep-tab" data-tab="upgrade">改装摊位${availableUpgrades > 0 ? `<span class="tab-badge" aria-label="有 ${availableUpgrades} 项可升级">${availableUpgrades}</span>` : ''}</button>
        </div>
        <div class="prep-layout">
          <div class="prep-content">${tab === 'upgrade' ? upgradePanel : forecastPanel}</div>
          ${sidePanel}
        </div>
      </main>
      <div class="prep-footer">
        <div class="prep-footer-info">
          <span>今日备货 <b>${totalQty} 根</b></span>
          <span>合计支出 <b>${money(calc.due)}</b></span>
          ${credit > 0 ? `<span class="credit-inline">需赊货 ${money(credit)}</span>` : ''}
        </div>
        <div class="prep-footer-actions">
          ${tab === 'upgrade' ? `<button type="button" class="btn btn-outline-light" data-action="set-prep-tab" data-tab="stock">返回备货</button>` : ''}
          <button type="button" class="btn btn-primary btn-lg" data-action="start-day" ${totalQty <= 0 ? 'disabled' : ''}>开烤！</button>
        </div>
      </div>
    </div></div>`;
  };

  // ---------- 营业 ----------
  views.service = function (sim) {
    const c = app.campaign;
    const loc = sim.location;
    const info = sim.info;
    const showTutorial = !!sim.tutorialDay && !c.flags.serviceTipSeen;
    const normalGuideText = info.focus ? '今日重点：' + info.focus : '点选烤肠后再点目标，或直接拖拽。按 Esc 可以暂停。';
    const guideText = showTutorial ? '点一下生肠盒里的生肠，再点一个空烤位；也可以直接拖上去。' : normalGuideText;

    const rawButtons = sim.unlocked.map((id) => {
      const m = C.meals.find((x) => x.id === id);
      const count = sim.stock[id] || 0;
      return `<button type="button" class="raw-item" data-raw-flavor="${id}" aria-label="${m.name}，剩余 ${count} 根" ${count <= 0 ? 'disabled' : ''}>
        <span class="raw-art">${art.sausage(id, 'raw', { small: true })}</span>
        <span class="raw-name">${m.short}</span>
        <span class="raw-count" data-raw-count="${id}">×${count}</span>
      </button>`;
    }).join('');

    const zones = C.zoneOrder.map((zone) => {
      const z = C.zones[zone];
      const list = sim.slots.filter((s) => s.zone === zone);
      const slots = list.map((s) => `<button type="button" class="slot empty" data-slot-id="${s.id}" aria-label="${z.name}烤位，空"><span class="slot-empty-mark">空位</span></button>`).join('');
      return `<div class="heat-zone zone-${zone}" data-zone="${zone}">
        <div class="zone-head">
          <span class="zone-flame">${art.icon('flame')}</span>
          <div class="zone-title"><b>${z.name}</b><small>${z.hint} · +${z.rate}/秒</small></div>
          ${zone === 'low' && sim.upgrades.thermo ? '<span class="thermo-tag">恒温烤盘</span>' : ''}
        </div>
        <div class="zone-slots">${slots}</div>
      </div>`;
    }).join('');

    return `<div class="screen service-screen" data-guide="${showTutorial ? '1' : ''}">
      <header class="topbar service-topbar">
        <div class="top-left">
          <span class="top-brand">滋滋烤肠摊</span>
          <span class="top-title"><span class="top-kicker">${loc.name}</span><strong>第 ${sim.day} / ${loc.days} 天</strong></span>
        </div>
        <div class="hud-chips service-chips">
          <div class="hud-chip"><span class="hud-label">现金</span><b id="svc-cash">${money(sim.cash)}</b></div>
          <div class="hud-chip"><span class="hud-label">客人</span><b id="svc-capacity">0 / ${sim.capacity}</b></div>
          ${sim.vipCount ? `<div class="hud-chip hud-chip-vip"><span class="hud-label">压轴</span><b>${sim.vipLabel}</b></div>` : ''}
        </div>
        ${actionButtons({ settings: false, pause: true })}
      </header>
      <div class="service-progress">
        <span class="phase-label" id="svc-phase">来客中</span>
        <div class="progress-track" aria-hidden="true">
          <div class="progress-fill" id="svc-progress"></div>
          ${sim.vipCount ? `<span class="progress-vip" style="left:${sim.vipAt * 100}%" title="压轴客人出现">★</span>` : ''}
        </div>
        <span class="service-clock" id="svc-clock">${Math.ceil(sim.duration)}s</span>
      </div>
      <main class="playfield">
        <aside class="raw-tray panel-dark">
          <div class="area-head"><h2>生肠盒</h2><span>点选或拖出</span></div>
          <div class="raw-list">${rawButtons}</div>
        </aside>
        <section class="grill-area">
          <div class="area-head">
            <h2>炭火烤炉</h2>
            <div class="area-head-right">
              <span class="area-hint">金黄区出餐最佳</span>
              <button type="button" class="trash-btn" data-trash aria-label="废料桶：丢弃选中的烤肠">${art.icon('trash')}<span>废料桶</span></button>
            </div>
          </div>
          <div class="grill">
            ${zones}
          </div>
        </section>
        <aside class="customer-panel panel-dark">
          <div class="area-head"><h2>客人</h2><span>按订单上餐</span></div>
          <div class="customer-list" id="customer-list"></div>
          <div class="customer-empty" id="customer-empty">第一位客人马上就到…</div>
        </aside>
      </main>
      <div class="guide-bar" id="service-guide">
        <span class="guide-mark">${showTutorial ? '?' : (info.focus ? '★' : '?')}</span>
        <span class="guide-text" id="guide-text">${guideText}</span>
        ${showTutorial ? '<button type="button" class="guide-skip" data-action="dismiss-service-guide">跳过引导</button>' : ''}
      </div>
      <div class="sr-only" id="service-live" aria-live="polite"></div>
    </div>
    <div class="tutorial-coach" id="tutorial-coach" hidden aria-hidden="true"><span class="coach-num"></span><span class="coach-label"></span></div>`;
  };

  // ---------- 日结 ----------
  views.settlement = function () {
    const a = app.active;
    const s = a.settlement;
    const loc = C.locations[a.locationIndex];
    const level = E.getLevelInfo(s.xpAfter);
    const isFinalDay = s.day >= loc.days;
    const unlockNames = [].concat(s.newUnlocks.meals || [], s.newUnlocks.upgrades || []);
    const rawAccepted = s.rawAccepted || 0;
    const rawRejected = s.rawRejected || 0;
    const rawTotal = rawAccepted + rawRejected;
    const rawPenalty = s.rawPenalty || 0;
    const xpSign = s.xpGain > 0 ? '+' : (s.xpGain < 0 ? '−' : '');
    const badges = [];
    if (s.served > 0 && s.perfect === s.served && s.burnt === 0) badges.push('全金黄出餐');
    if (s.walkouts === 0 && s.completed > 0) badges.push('零跑单');
    if (s.ratingAvg >= 100) badges.push('满分一天');
    if (s.locationIndex === 0 && s.day === 1 && app.campaign.stats.daysWorked === 1) badges.push('开张大吉');
    return `<div class="screen result-screen"><div class="screen-scroll">
      ${topbar({ kicker: loc.name, title: `第 ${s.day} 天 · 日结`, settings: true })}
      <main class="result-main">
        <section class="result-card">
          <div class="result-head">
            <div>
              <p class="eyebrow">${s.vip ? '压轴日' : '营业结束'}</p>
              <h1>${s.vip ? '压轴客人也来过了' : '今天收摊啦'}</h1>
            </div>
            ${eventChip(s.eventId, s.eventName)}
          </div>
          <div class="result-rating">
            <div class="rating-big"><span class="rating-number">${starsText(s.stars)}</span><span class="rating-max">/ 5</span></div>
            <div class="rating-side">${art.starMeter(s.stars)}<p>${ratingText(s.stars)}</p></div>
          </div>
          ${badges.length ? `<div class="result-badges">${badges.map((b) => `<span class="result-badge">${b}</span>`).join('')}</div>` : ''}
          <p class="result-quip">“${s.quip}”</p>
          ${rawTotal > 0 ? `<div class="raw-incident"><span class="raw-incident-mark">生肠</span><p>今天有 ${rawTotal} 次把生肠直接端上桌：被收下 ${rawAccepted} 根、被退回 ${rawRejected} 根${rawPenalty > 0 ? `，口碑惩罚 −${rawPenalty}` : ''}。</p></div>` : ''}
          <div class="result-grid">
            <div class="result-block">
              <h3>今天的账</h3>
              <div class="money-row"><span>营业款</span><b>+${money(s.baseRevenue)}</b></div>
              <div class="money-row"><span>小费</span><b>+${money(s.tips)}</b></div>
              <div class="money-row"><span>生肠回收</span><b>+${money(s.refund)}</b></div>
              <div class="money-row cost"><span>食材成本</span><b>−${money(s.stockCost)}</b></div>
              <div class="money-row cost"><span>摊位费</span><b>−${money(s.fee)}</b></div>
              <div class="money-row total"><span>今日净赚</span><b>${s.net >= 0 ? '+' : '−'}${money(Math.abs(s.net))}</b></div>
            </div>
            <div class="result-block">
              <h3>今天的手艺</h3>
              <div class="stat-grid">
                <div><span>接待客人</span><b>${s.arrived}</b></div>
                <div><span>完成订单</span><b>${s.completed}</b></div>
                <div><span>金黄出餐</span><b>${s.perfect}</b></div>
                <div><span>烤糊</span><b>${s.burnt}</b></div>
                <div><span>跑单</span><b>${s.walkouts}</b></div>
                <div><span>上餐总数</span><b>${s.served}</b></div>
                ${rawAccepted > 0 ? `<div class="stat-raw"><span>生肠被收下</span><b>${rawAccepted}</b></div>` : ''}
                ${rawRejected > 0 ? `<div class="stat-raw"><span>生肠被退回</span><b>${rawRejected}</b></div>` : ''}
              </div>
            </div>
          </div>
          ${s.levelAfter > s.levelBefore ? `<div class="unlock-banner">
            <span class="unlock-seal">升级</span>
            <div><h3>口碑升到 Lv.${s.levelAfter}！</h3><p>${unlockNames.length ? '新解锁：' + unlockNames.join('、') : '离整条街的招牌又近了一步。'}</p></div>
          </div>` : ''}
          <div class="xp-row">
            <div class="xp-label"><span>口碑 Lv.${level.level} · ${level.name}</span><b>${xpSign}${Math.abs(s.xpGain)} 口碑</b></div>
            ${levelBar(level, 'xp-bar')}
            <small>${level.nextXp !== null ? `累计 ${level.xp} / 下一级 ${level.nextXp}` : `累计 ${level.xp} · 已满级`}</small>
          </div>
          <div class="cash-after">
            <div><span>现金余额</span><b>${money(s.cashAfter)}</b></div>
            ${s.repay > 0 ? `<div><span>已还赊账</span><b>−${money(s.repay)}</b></div>` : ''}
            ${s.debtAfter > 0 ? `<div class="warn"><span>剩余赊账</span><b>${money(s.debtAfter)}</b></div>` : ''}
          </div>
          <div class="result-actions">
            <button type="button" class="btn btn-primary btn-xl" data-action="settlement-continue">${isFinalDay ? '查看本地点成绩' : '继续下一天'}</button>
          </div>
        </section>
      </main>
    </div></div>`;
  };

  // ---------- 地点报告 ----------
  views.report = function () {
    const a = app.active;
    const r = a.report;
    const loc = C.locations[a.locationIndex];
    const nextLoc = r.nextIndex !== null ? C.locations[r.nextIndex] : null;
    const days = r.ratings.map((st, i) => `<div class="report-day">
      <span class="report-day-name">第 ${i + 1} 天</span>
      <span class="report-day-meter">${art.starMeter(st)}</span>
      <b>${starsText(st)}</b>
    </div>`).join('');
    return `<div class="screen report-screen"><div class="screen-scroll">
      ${topbar({ kicker: loc.name, title: '五天一周期 · 地点报告', settings: true })}
      <main class="report-main">
        <section class="report-card">
          <div class="report-hero">
            ${art.locationScene(a.locationIndex)}
            <div class="report-hero-scrim"></div>
            <div class="report-hero-copy">
              <p class="eyebrow">本站营业报告</p>
              <h1>${loc.name}</h1>
              <p>${loc.subtitle}</p>
            </div>
          </div>
          <div class="report-body">
            <div class="report-rating">
              <div class="report-rating-number">${starsText(r.cycleStar)}<small>/ 5</small></div>
              <div>${art.starMeter(r.cycleStar)}<p>本周期平均星级</p></div>
              <div class="report-badges">
                ${r.firstClear ? '<span class="mini-tag done">首次完成</span>' : ''}
                ${r.newBest ? '<span class="mini-tag best">刷新最佳</span>' : ''}
              </div>
            </div>
            <div class="report-best-row">
              <span>历史最佳 <b>★ ${starsText(r.bestStar)}</b></span>
              <span>本周期 <b>★ ${starsText(r.cycleStar)}</b></span>
            </div>
            <div class="report-days">${days}</div>
            ${nextLoc ? `<div class="report-unlock"><span class="report-unlock-icon">${art.icon('arrowRight')}</span><div><b>新地点已解锁：${nextLoc.name}</b><span>${nextLoc.subtitle}</span></div></div>`
              : `<div class="report-unlock final"><span class="report-unlock-icon">★</span><div><b>四站营业全部完成</b><span>去看看这一路烤出来的结局吧。</span></div></div>`}
            <div class="report-actions">
              <button type="button" class="btn btn-primary btn-xl" data-action="report-continue">${nextLoc ? '回到夜市地图' : '迎接结局'}</button>
            </div>
          </div>
        </section>
      </main>
    </div></div>`;
  };

  // ---------- 结局 ----------
  views.ending = function () {
    const c = app.campaign;
    const ending = E.getEnding(c);
    const total = ending.total;
    const locations = C.locations.map((loc, i) => `<div class="ending-location">
      <div class="ending-location-art">${art.locationScene(i)}</div>
      <div class="ending-location-row"><span>${loc.name}</span><b>★ ${starsText(c.bestStars[i] || 0)}</b></div>
    </div>`).join('');
    return `<div class="screen ending-screen">
      <div class="ending-art">${art.heroScene()}</div>
      <div class="ending-scrim"></div>
      <div class="ending-top">${actionButtons({ settings: true })}</div>
      <main class="ending-card">
        <div class="ending-grade grade-${ending.grade}">${ending.grade}</div>
        <p class="eyebrow">滋滋烤肠摊 · 结局</p>
        <h1>${ending.title}</h1>
        <p class="ending-line">${ending.line}</p>
        <div class="ending-total">
          <span class="ending-total-label">四站历史最佳</span>
          <div class="ending-total-number">${starsText(total)}<small>/ 20 ★</small></div>
          <div class="ending-total-meter">${art.starMeter(total / 4)}</div>
        </div>
        <div class="ending-locations">${locations}</div>
        <div class="ending-stats">
          <div><span>出摊天数</span><b>${c.stats.daysWorked}</b></div>
          <div><span>卖出烤肠</span><b>${c.stats.served}</b></div>
          <div><span>金黄出餐</span><b>${c.stats.perfect}</b></div>
          <div><span>累计营收</span><b>${money(c.stats.totalRevenue)}</b></div>
        </div>
        <p class="ending-note">结局之后还可以继续摆摊，重刷任意地点，刷新你的最高星级。</p>
        <div class="ending-actions">
          <button type="button" class="btn btn-primary btn-xl" data-action="ending-continue">继续摆摊</button>
          <button type="button" class="btn btn-ghost-dark" data-action="request-new-game">重新开始</button>
        </div>
      </main>
    </div>`;
  };

  // ---------- 设置 / 暂停 ----------
  views.settingsBody = function () {
    const s = app.settings;
    return `<div class="settings-body">
      <div class="setting-row">
        <div><label for="set-sound">声音</label><small>关闭所有音效和背景音乐</small></div>
        <label class="switch"><input id="set-sound" type="checkbox" data-setting="soundOn" ${s.soundOn ? 'checked' : ''}><span></span></label>
      </div>
      <div class="setting-row">
        <div><label for="set-music">背景音乐</label><small>轻柔的夜市小曲</small></div>
        <label class="switch"><input id="set-music" type="checkbox" data-setting="musicOn" ${s.musicOn ? 'checked' : ''}><span></span></label>
      </div>
      <div class="setting-row slider-row">
        <div><label for="set-sfx">音效音量</label><small>滋啦声、提示音和金币声</small></div>
        <div class="slider-wrap"><input id="set-sfx" type="range" min="0" max="1" step="0.05" value="${s.sfxVolume}" data-setting="sfxVolume"><output data-setting-output="sfxVolume">${Math.round(s.sfxVolume * 100)}%</output></div>
      </div>
      <div class="setting-row slider-row">
        <div><label for="set-music-vol">音乐音量</label><small>不会盖过烤肠的滋滋声</small></div>
        <div class="slider-wrap"><input id="set-music-vol" type="range" min="0" max="1" step="0.05" value="${s.musicVolume}" data-setting="musicVolume"><output data-setting-output="musicVolume">${Math.round(s.musicVolume * 100)}%</output></div>
      </div>
      <div class="setting-row">
        <div><label for="set-motion">减少动态效果</label><small>关闭大部分动画和飘动效果</small></div>
        <label class="switch"><input id="set-motion" type="checkbox" data-setting="reduceMotion" ${s.reduceMotion ? 'checked' : ''}><span></span></label>
      </div>
      <p class="settings-note">设置会自动保存。当前版本是单机网页版，没有账号和云端存档。</p>
    </div>`;
  };

  views.pauseBody = function (auto) {
    return `<div class="pause-body">
      <div class="pause-emoji">${art.sausage('origin', 'perfect', { className: 'pause-sausage' })}</div>
      <p class="pause-title">${auto ? '你离开了一会儿，摊位已自动暂停。' : '先歇口气，炭火还亮着。'}</p>
      <p class="pause-hint">继续后，客人和烤肠的时间会一起恢复流动。</p>
    </div>`;
  };

  window.SZ.views = views;
})();
