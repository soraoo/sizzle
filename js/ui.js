/* 交互层：渲染路由、营业操作（点击 + 拖拽）、弹窗、提示与新手引导。 */
(function () {
  'use strict';
  window.SZ = window.SZ || {};
  const C = window.SZ.CONFIG;
  const E = window.SZ.engine;
  const art = window.SZ.art;
  const views = window.SZ.views;
  const app = window.SZ.app;
  const audio = window.SZ.audio;

  const ui = {
    currentView: null,
    service: null,
    modal: null,
    modalOpen: false,
    suppressUntil: 0,
    dpr: 1
  };
  let screenRoot = null;
  let modalRoot = null;
  let fxRoot = null;
  let toastRoot = null;
  let drag = null;
  let suppressTimer = null;
  let modalFocusBefore = null;

  function byId(id) { return document.getElementById(id); }
  function setText(el, text) {
    if (el && el.textContent !== text) el.textContent = text;
  }
  function roundStar(n) { return (Math.round(Number(n) * 10) / 10).toFixed(1); }
  function moneyShort(n) {
    const v = Math.round(Number(n) * 10) / 10;
    return '¥' + (Number.isInteger(v) ? String(v) : v.toFixed(1));
  }
  function now() { return (window.performance && performance.now) ? performance.now() : Date.now(); }

  // ---------- 声音按钮 ----------
  ui.refreshSoundUI = function () {
    const on = app.settings.soundOn;
    const nodes = document.querySelectorAll('[data-sound-toggle]');
    for (let i = 0; i < nodes.length; i += 1) {
      const btn = nodes[i];
      btn.innerHTML = art.icon(on ? 'sound' : 'muted');
      btn.title = '声音：' + (on ? '开' : '关');
      btn.setAttribute('aria-label', on ? '关闭声音' : '打开声音');
      btn.classList.toggle('is-muted', !on);
    }
    const soundToggle = document.querySelector('[data-setting="soundOn"]');
    if (soundToggle && soundToggle.checked !== on) soundToggle.checked = on;
    const musicToggle = document.querySelector('[data-setting="musicOn"]');
    if (musicToggle && musicToggle.checked !== app.settings.musicOn) musicToggle.checked = app.settings.musicOn;
  };

  // ---------- 轻提示 ----------
  ui.toast = function (message, tone) {
    if (!toastRoot) return;
    while (toastRoot.children.length >= 4) toastRoot.removeChild(toastRoot.firstElementChild);
    const el = document.createElement('div');
    el.className = 'toast' + (tone ? ' toast-' + tone : '');
    el.textContent = message;
    toastRoot.appendChild(el);
    window.setTimeout(() => {
      if (el.parentNode) el.parentNode.removeChild(el);
    }, 2400);
  };

  // ---------- 飘字 ----------
  ui.floatFx = function (targetOrRect, text, tone) {
    if (!fxRoot) return;
    let rect;
    if (targetOrRect && targetOrRect.getBoundingClientRect) {
      rect = targetOrRect.getBoundingClientRect();
    } else {
      rect = targetOrRect || { left: window.innerWidth / 2, top: window.innerHeight / 2, width: 0, height: 0 };
    }
    if (rect.width === 0 && rect.height === 0) {
      rect = { left: window.innerWidth / 2, top: window.innerHeight / 2, width: 0, height: 0 };
    }
    const el = document.createElement('div');
    el.className = 'float-fx' + (tone ? ' fx-' + tone : '');
    el.textContent = text;
    el.style.left = (rect.left + rect.width / 2) + 'px';
    el.style.top = (rect.top + rect.height * 0.15) + 'px';
    fxRoot.appendChild(el);
    window.setTimeout(() => { if (el.parentNode) el.parentNode.removeChild(el); }, 1050);
  };

  // ---------- 弹窗 ----------
  function focusableIn(root) {
    return Array.prototype.slice.call(root.querySelectorAll('button:not([disabled]), input:not([disabled]), select, textarea, a[href], [tabindex]:not([tabindex="-1"])'))
      .filter((el) => el.offsetWidth > 0 || el.offsetHeight > 0 || el === document.activeElement);
  }

  ui.hasModal = function () { return !!(modalRoot && modalRoot.firstElementChild); };

  ui.openModal = function (opts) {
    opts = opts || {};
    if (!modalRoot) return;
    if (ui.modal) closeModal(true);
    modalFocusBefore = document.activeElement;
    const titleId = 'modal-title';
    const closeBtn = opts.showClose !== false
      ? `<button type="button" class="modal-close icon-btn" data-modal-close aria-label="关闭">×</button>` : '';
    modalRoot.innerHTML = `<div class="modal-backdrop" data-modal-backdrop>
      <section class="modal ${opts.className || ''}" role="dialog" aria-modal="true" aria-labelledby="${titleId}">
        <header class="modal-head"><h2 id="${titleId}">${opts.title || ''}</h2>${closeBtn}</header>
        <div class="modal-body">${opts.body || ''}</div>
        ${opts.footer ? `<footer class="modal-foot">${opts.footer}</footer>` : ''}
      </section>
    </div>`;
    ui.modal = { opts, prevFocus: modalFocusBefore };
    ui.modalOpen = true;
    document.body.classList.add('modal-open');
    const modalEl = modalRoot.querySelector('.modal');
    let focusTarget = null;
    if (opts.focusSelector) focusTarget = modalEl.querySelector(opts.focusSelector);
    if (!focusTarget) focusTarget = modalEl.querySelector('[data-autofocus]');
    if (!focusTarget) {
      const list = focusableIn(modalEl);
      focusTarget = list[0] || modalEl.querySelector('[data-modal-close]');
    }
    if (focusTarget) {
      try { focusTarget.focus({ preventScroll: true }); } catch (e) { focusTarget.focus(); }
    }
  };

  function closeModal(silent) {
    if (!modalRoot) return;
    modalRoot.innerHTML = '';
    ui.modal = null;
    ui.modalOpen = false;
    document.body.classList.remove('modal-open');
    if (!silent && modalFocusBefore && modalFocusBefore.isConnected) {
      try { modalFocusBefore.focus({ preventScroll: true }); } catch (e) { /* ignore */ }
    }
    modalFocusBefore = null;
  }
  ui.closeModal = closeModal;

  ui.confirm = function (opts) {
    opts = opts || {};
    ui.openModal({
      title: opts.title || '确认',
      body: `<p class="confirm-message">${opts.message || ''}</p>`,
      footer: `<button type="button" class="btn btn-ghost-dark" data-modal-close data-autofocus>${opts.cancelText || '取消'}</button>
        <button type="button" class="btn btn-primary" data-modal-confirm>${opts.confirmText || '确定'}</button>`,
      className: 'confirm-modal',
      onConfirm: opts.onConfirm,
      closeOnBackdrop: true
    });
  };

  ui.openSettings = function () {
    ui.openModal({ title: '设置', body: views.settingsBody(), className: 'settings-modal', focusSelector: '[data-setting]' });
  };

  ui.openPause = function (auto) {
    if (app.view !== 'service' || !app.sim) return;
    ui.openModal({
      title: '歇口气',
      body: views.pauseBody(!!auto),
      footer: `<button type="button" class="btn btn-primary btn-wide" data-modal-close data-autofocus>继续营业</button>`,
      className: 'pause-modal',
      closeOnBackdrop: false
    });
  };

  function autoPauseIfNeeded() {
    if (app.view !== 'service' || !app.sim) return;
    if (ui.hasModal()) return;
    ui.openPause(true);
  }

  // ---------- 渲染 ----------
  function focusDescriptor(el) {
    if (!el || !el.dataset || !el.dataset.action) return null;
    const d = { action: el.dataset.action };
    ['flavor', 'tab', 'upgrade', 'location'].forEach((k) => { if (el.dataset[k] != null) d[k] = el.dataset[k]; });
    return d;
  }
  function findFocusTarget(desc) {
    if (!desc) return null;
    let sel = '[data-action="' + desc.action + '"]';
    ['flavor', 'tab', 'upgrade', 'location'].forEach((k) => {
      if (desc[k] != null) sel += '[data-' + k + '="' + desc[k] + '"]';
    });
    try { return document.querySelector(sel); } catch (e) { return null; }
  }

  ui.render = function () {
    if (!screenRoot) return;
    ui.cancelDrag();
    if (ui.modal) closeModal(true);
    const view = app.view;
    const sameView = ui.currentView === view;
    const oldScroll = screenRoot.scrollTop;
    const focusDesc = sameView ? focusDescriptor(document.activeElement) : null;
    const prevView = ui.currentView;
    ui.currentView = view;
    ui.service = null;
    document.body.dataset.view = view;
    screenRoot.className = 'view view-' + view;
    if (view === 'title') screenRoot.innerHTML = views.title();
    else if (view === 'map') screenRoot.innerHTML = views.map();
    else if (view === 'prep') screenRoot.innerHTML = views.prep();
    else if (view === 'settlement') screenRoot.innerHTML = views.settlement();
    else if (view === 'report') screenRoot.innerHTML = views.report();
    else if (view === 'ending') screenRoot.innerHTML = views.ending();
    else if (view === 'service') {
      if (!app.sim) {
        screenRoot.innerHTML = views.map();
        document.body.dataset.view = 'map';
        ui.currentView = 'map';
        return;
      }
      screenRoot.innerHTML = views.service(app.sim);
      buildService(app.sim);
    }
    ui.refreshSoundUI();
    if (sameView) {
      screenRoot.scrollTop = oldScroll;
      if (focusDesc) {
        const target = findFocusTarget(focusDesc);
        if (target && !target.disabled) {
          try { target.focus({ preventScroll: true }); } catch (e) { /* ignore */ }
        }
      }
    } else if (prevView !== null) {
      screenRoot.scrollTop = 0;
    } else {
      screenRoot.scrollTop = 0;
    }
  };

  // ---------- 营业页 DOM ----------
  function q(root, sel) { return root.querySelector(sel); }
  function slotAria(slot, zoneName, idx, sk) {
    if (!sk) return zoneName + '烤位 ' + idx + '，空';
    const meal = C.meals.find((m) => m.id === sk.flavor);
    return zoneName + '烤位 ' + idx + '，' + (meal ? meal.short : '') + '，' + E.getQuality(sk.doneness).label;
  }

  function buildService(sim) {
    const root = q(screenRoot, '.service-screen');
    if (!root) return;
    const svc = {
      sim,
      root,
      cashEl: byId('svc-cash'),
      capEl: byId('svc-capacity'),
      clockEl: byId('svc-clock'),
      phaseEl: byId('svc-phase'),
      progressEl: byId('svc-progress'),
      customerList: byId('customer-list'),
      customerEmpty: byId('customer-empty'),
      guideEl: byId('service-guide'),
      guideText: byId('guide-text'),
      liveEl: byId('service-live'),
      coachEl: byId('tutorial-coach'),
      coachNum: null,
      coachLabel: null,
      tutorialTargetEl: null,
      lastGuideText: null,
      tutorialDone: false,
      coachFrame: 0,
      rawEls: new Map(),
      slotEls: new Map(),
      customerEls: new Map(),
      selection: null,
      tutorial: root.dataset.guide === '1',
      guideStep: null,
      lastCash: null,
      lastCap: null,
      lastClock: null,
      lastPhase: null,
      lastProgress: null,
      customersCount: -1,
      emptyMarkup: ''
    };
    // 记录初始空槽内容，便于后续清空时一致
    svc.emptyMarkup = '<span class="slot-empty-mark">空位</span>';
    if (svc.coachEl) {
      svc.coachNum = svc.coachEl.querySelector('.coach-num');
      svc.coachLabel = svc.coachEl.querySelector('.coach-label');
    }

    root.querySelectorAll('.raw-item').forEach((btn) => {
      const id = btn.dataset.rawFlavor;
      svc.rawEls.set(id, { btn, countEl: btn.querySelector('[data-raw-count]'), last: null });
    });

    root.querySelectorAll('.slot').forEach((btn) => {
      const id = btn.dataset.slotId;
      const zoneEl = btn.closest('.heat-zone');
      const idx = Number(String(id).split('-')[1]) || 1;
      svc.slotEls.set(id, {
        btn, idx, zoneName: C.zones[zoneEl.dataset.zone].name,
        skewerId: undefined, flavor: null, svg: null, needle: null, stateEl: null, qualityKey: null
      });
    });

    ui.service = svc;
    syncService(sim);
  }

  function customerItemsHtml(c) {
    return c.items.map((it) => {
      const meal = C.meals.find((m) => m.id === it.flavor);
      const done = it.remaining <= 0;
      return `<span class="order-chip flavor-${it.flavor}${done ? ' done' : ''}">${meal ? meal.short : it.flavor}<b>${done ? '✓' : '×' + it.remaining}</b></span>`;
    }).join('');
  }
  function customerProgressText(c) {
    const total = c.orderCount;
    const done = total - c.items.reduce((s, it) => s + it.remaining, 0);
    return '已上 ' + done + ' / ' + total;
  }
  function customerAria(c) {
    const items = c.items.map((it) => {
      const meal = C.meals.find((m) => m.id === it.flavor);
      return (meal ? meal.short : it.flavor) + (it.qty > 1 ? ' ' + it.qty + ' 根' : ' 1 根');
    }).join('、');
    return c.name + '，点了' + items + '。点击上餐。';
  }

  function createCustomerElement(c, sim) {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'customer-card' + (c.vip ? ' vip' : '') + ' customer-enter';
    card.dataset.customerId = String(c.id);
    card.setAttribute('aria-label', customerAria(c));
    card.innerHTML = `<span class="customer-head">
        <span class="customer-avatar">${art.avatar(c.vip ? 'vip' : c.typeId, c.id)}</span>
        <span class="customer-info">
          <span class="customer-name">${c.name}${c.vip ? '<span class="vip-badge">压轴</span>' : ''}</span>
          <span class="served-text"></span>
        </span>
        <span class="patience">
          <span class="patience-bar"><i></i></span>
          <span class="patience-text"></span>
        </span>
      </span>
      <span class="order-items"></span>`;
    return {
      el: card,
      fill: card.querySelector('.patience-bar i'),
      patienceText: card.querySelector('.patience-text'),
      servedText: card.querySelector('.served-text'),
      orderItems: card.querySelector('.order-items'),
      signature: null,
      low: false
    };
  }

  function updateCustomerElement(entry, c) {
    const sig = c.items.map((it) => it.flavor + ':' + it.remaining).join('|');
    if (entry.signature !== sig) {
      entry.signature = sig;
      entry.orderItems.innerHTML = customerItemsHtml(c);
      entry.servedText.textContent = customerProgressText(c);
      entry.el.setAttribute('aria-label', customerAria(c));
    }
    const ratio = c.maxPatience > 0 ? Math.max(0, Math.min(1, c.patience / c.maxPatience)) : 0;
    entry.fill.style.width = (ratio * 100).toFixed(1) + '%';
    const text = Math.max(0, Math.ceil(c.patience)) + 's';
    if (entry.patienceText.textContent !== text) entry.patienceText.textContent = text;
    const low = ratio < 0.28;
    if (entry.low !== low) {
      entry.low = low;
      entry.el.classList.toggle('low', low);
    }
  }

  function buildCustomerList(sim) {
    const svc = ui.service;
    if (!svc) return;
    const map = new Map();
    sim.customers.forEach((c) => { map.set(c.id, c); });
    // 移除已经不存在的顾客
    Array.from(svc.customerEls.keys()).forEach((id) => {
      if (!map.has(id)) {
        const entry = svc.customerEls.get(id);
        if (entry && entry.el.parentNode) entry.el.parentNode.removeChild(entry.el);
        svc.customerEls.delete(id);
      }
    });
    // 创建新顾客
    let newVip = false;
    sim.customers.forEach((c) => {
      if (!svc.customerEls.has(c.id)) {
        const entry = createCustomerElement(c, sim);
        svc.customerEls.set(c.id, entry);
        svc.customerList.appendChild(entry.el);
        if (c.vip) newVip = true;
      }
      updateCustomerElement(svc.customerEls.get(c.id), c);
    });
    if (svc.customersCount !== sim.customers.length) {
      svc.customersCount = sim.customers.length;
      if (svc.customerEmpty) svc.customerEmpty.hidden = sim.customers.length > 0;
    }
    if (newVip && app.campaign && !app.campaign.flags.vipTipSeen) {
      app.campaign.flags.vipTipSeen = true;
      app.persist();
      ui.toast('压轴客人来了！尽量让 Ta 的每一根都金黄。', 'success');
    }
  }

  function buildSkewerContent(entry, sk) {
    const qual = E.getQuality(sk.doneness);
    entry.btn.innerHTML = `<span class="skewer">
      ${art.sausage(sk.flavor, 'raw', { className: 'skewer-art' })}
      <span class="heat-meter">
        <span class="heat-track"><span class="heat-needle"></span></span>
        <span class="heat-state"></span>
      </span>
    </span>`;
    entry.skewerId = sk.id;
    entry.flavor = sk.flavor;
    entry.svg = entry.btn.querySelector('.skewer-art');
    entry.needle = entry.btn.querySelector('.heat-needle');
    entry.stateEl = entry.btn.querySelector('.heat-state');
    entry.qualityKey = qual.key;
    entry.svg.setAttribute('class', 'sausage-svg state-' + qual.key + ' skewer-art');
    entry.stateEl.textContent = qual.short;
    entry.btn.dataset.state = qual.key;
    entry.btn.classList.remove('empty');
    entry.btn.classList.add('occupied');
    entry.btn.setAttribute('aria-label', slotAria({}, entry.zoneName, entry.idx, sk));
  }

  function clearSlotContent(entry) {
    entry.btn.innerHTML = ui.service ? ui.service.emptyMarkup : '<span class="slot-empty-mark">空位</span>';
    entry.skewerId = null;
    entry.flavor = null;
    entry.svg = null;
    entry.needle = null;
    entry.stateEl = null;
    entry.qualityKey = null;
    delete entry.btn.dataset.state;
    entry.btn.classList.remove('occupied');
    entry.btn.classList.add('empty');
    entry.btn.setAttribute('aria-label', entry.zoneName + '烤位 ' + entry.idx + '，空');
  }

  function normalGuideText(sim) {
    const focus = sim && sim.info ? sim.info.focus : null;
    return focus ? '今日重点：' + focus : '点选烤肠后再点目标，或直接拖拽。按 Esc 可以暂停。';
  }
  function rawSelectedWarning(svc) {
    if (!svc || !svc.selection || svc.selection.type !== 'skewer') return null;
    const slot = svc.sim.slots.find((s) => s.id === svc.selection.slotId);
    if (!slot || !slot.skewer || E.getQuality(slot.skewer.doneness).key !== 'raw') return null;
    const rate = Math.round(C.rawServe.accepted.priceRate * 100);
    return '这根还是生的：上给客人可能被退回；收下也只按 ' + rate + '% 结账，还会扣口碑。';
  }
  function hideTutorialCoach(svc) {
    if (svc && svc.coachEl) svc.coachEl.hidden = true;
  }
  function setTutorialTarget(svc, el) {
    if (svc.tutorialTargetEl === el) return;
    if (svc.tutorialTargetEl) svc.tutorialTargetEl.classList.remove('tutorial-target');
    svc.tutorialTargetEl = el || null;
    if (el) el.classList.add('tutorial-target');
  }
  function matchingTutorialCustomerEl(svc, flavor) {
    const sim = svc.sim;
    if (!sim) return null;
    for (let i = 0; i < sim.customers.length; i += 1) {
      const c = sim.customers[i];
      if (c.items.some((it) => it.flavor === flavor && it.remaining > 0)) {
        const entry = svc.customerEls.get(c.id);
        if (entry) return entry.el;
      }
    }
    return null;
  }
  function tutorialStepFor(svc, sim) {
    const sel = svc.selection;
    const rawButton = () => {
      let found = null;
      svc.rawEls.forEach((entry) => {
        if (!found && !entry.btn.disabled) found = entry.btn;
      });
      return found;
    };
    if (sel && sel.type === 'raw') {
      const empty = sim.slots.find((s) => !s.skewer);
      if (empty) {
        const slotEntry = svc.slotEls.get(empty.id);
        return { key: 'place', no: 2, coach: '放到空位', guide: '再点一个空烤位；放上去后，等它变成金黄。', target: slotEntry ? slotEntry.btn : null };
      }
      return { key: 'place', no: 2, coach: '先出餐', guide: '烤炉满了，先把烤好的肠上给客人，或者移到小火。', target: null };
    }
    if (sel && sel.type === 'skewer') {
      const slot = sim.slots.find((s) => s.id === sel.slotId);
      if (slot && slot.skewer) {
        const qual = E.getQuality(slot.skewer.doneness);
        const slotEntry = svc.slotEls.get(slot.id);
        const target = slotEntry ? slotEntry.btn : null;
        if (qual.key === 'perfect') {
          const customerEl = matchingTutorialCustomerEl(svc, slot.skewer.flavor);
          if (customerEl) {
            return { key: 'serve', no: 5, coach: '上给这位客人', guide: '点这位客人，或把烤肠拖过去；想多放几秒就先移到小火。', target: customerEl };
          }
          return { key: 'wait-customer', no: 4, coach: '等对口客人', guide: '这根暂时没人点：先移到小火保温，别让它过火。', target };
        }
        if (qual.key === 'raw') {
          return { key: 'wait', no: 3, coach: '等它变金黄', guide: '现在还是生的：盯住火候条。直接上给客人可能被退回，还会扣口碑。', target };
        }
        return { key: 'wait', no: 3, coach: '等它变金黄', guide: '现在还是“' + qual.label + '”，再等一会儿，进入金黄区出餐更好。', target };
      }
    }
    let goldenWithCustomer = null;
    let goldenAny = null;
    let hottest = null;
    let hottestD = -1;
    for (let i = 0; i < sim.slots.length; i += 1) {
      const slot = sim.slots[i];
      if (!slot.skewer) continue;
      const slotEntry = svc.slotEls.get(slot.id);
      if (!slotEntry) continue;
      const qual = E.getQuality(slot.skewer.doneness);
      if (qual.key === 'perfect') {
        if (!goldenAny) goldenAny = { slot, btn: slotEntry.btn };
        if (!goldenWithCustomer && matchingTutorialCustomerEl(svc, slot.skewer.flavor)) {
          goldenWithCustomer = { slot, btn: slotEntry.btn };
        }
      }
      if (slot.skewer.doneness > hottestD) {
        hottestD = slot.skewer.doneness;
        hottest = { slot, btn: slotEntry.btn };
      }
    }
    if (goldenAny) {
      const choice = goldenWithCustomer || goldenAny;
      return { key: 'golden', no: 4, coach: '点中金黄烤肠', guide: '金黄了！点一下这根烤肠，或直接拖给客人；想多放几秒就先移到小火。', target: choice.btn };
    }
    if (hottest) {
      return { key: 'wait', no: 3, coach: '等它变金黄', guide: '盯住火候条，等它进入金黄区再出餐；变成偏焦就晚了。', target: hottest.btn };
    }
    const raw = rawButton();
    if (raw) {
      return { key: 'pick', no: 1, coach: '拿一根生肠', guide: '点一下生肠盒里的生肠，再点一个空烤位；也可以直接拖上去。', target: raw, preferBelow: true };
    }
    return null;
  }
  function positionTutorialCoach(svc, step) {
    const coach = svc.coachEl;
    if (!coach) return;
    if (!step || !step.target || !step.coach) {
      coach.hidden = true;
      return;
    }
    const textKey = step.no + '|' + step.coach;
    if (svc.coachTextKey !== textKey) {
      svc.coachTextKey = textKey;
      if (svc.coachNum) svc.coachNum.textContent = String(step.no);
      if (svc.coachLabel) svc.coachLabel.textContent = step.coach;
    }
    coach.hidden = false;
    const rect = step.target.getBoundingClientRect();
    const cw = coach.offsetWidth || 130;
    const ch = coach.offsetHeight || 30;
    const margin = 8;
    // 竖屏下生肠盒横排，把“拿一根生肠”的气泡放在生肠右侧，不遮住下一栏标题。
    const portraitLayout = window.matchMedia && window.matchMedia('(orientation: portrait) and (max-width: 900px)').matches;
    if (portraitLayout && step.target.matches && step.target.matches('[data-raw-flavor]') && !step.target.nextElementSibling && rect.right + 10 + cw <= window.innerWidth - margin) {
      const rx = Math.round(rect.right + 10);
      const ry = Math.round(rect.top + rect.height / 2 - ch / 2);
      if (svc.coachX !== rx || svc.coachY !== ry) {
        svc.coachX = rx;
        svc.coachY = ry;
        coach.style.left = rx + 'px';
        coach.style.top = ry + 'px';
      }
      if (coach.classList.contains('coach-above')) coach.classList.remove('coach-above');
      if (coach.classList.contains('coach-below')) coach.classList.remove('coach-below');
      if (!coach.classList.contains('coach-right')) coach.classList.add('coach-right');
      return;
    }
    let x = rect.left + rect.width / 2 - cw / 2;
    x = Math.max(margin, Math.min(window.innerWidth - cw - margin, x));
    let above = !step.preferBelow && rect.top >= ch + 16;
    let y = above ? rect.top - ch - 10 : rect.bottom + 10;
    if (y + ch > window.innerHeight - margin) {
      above = true;
      y = Math.max(margin, rect.top - ch - 10);
    }
    const px = Math.round(x);
    const py = Math.round(y);
    if (svc.coachX !== px || svc.coachY !== py) {
      svc.coachX = px;
      svc.coachY = py;
      coach.style.left = px + 'px';
      coach.style.top = py + 'px';
    }
    const cls = above ? 'coach-above' : 'coach-below';
    if (!coach.classList.contains(cls) || coach.classList.contains('coach-right')) {
      coach.classList.remove('coach-above', 'coach-below', 'coach-right');
      coach.classList.add(cls);
    }
  }
  function finishTutorial(svc, celebrate) {
    if (!svc || !svc.tutorial) return;
    svc.tutorial = false;
    svc.tutorialDone = true;
    if (svc.root) svc.root.dataset.guide = '';
    hideTutorialCoach(svc);
    setTutorialTarget(svc, null);
    const skip = svc.root.querySelector('.guide-skip');
    if (skip && skip.parentNode) skip.parentNode.removeChild(skip);
    const text = normalGuideText(svc.sim);
    if (svc.guideText) svc.guideText.textContent = text;
    svc.lastGuideText = text;
    const mark = svc.root.querySelector('.guide-mark');
    if (mark) mark.textContent = svc.sim && svc.sim.info && svc.sim.info.focus ? '★' : '?';
    if (app.campaign) {
      app.campaign.flags.serviceTipSeen = true;
      app.persist();
    }
    if (celebrate) {
      ui.toast('出师啦！接下来按自己的节奏烤。', 'success');
      audio.play('achievement');
    }
  }
  function syncTutorial(svc, sim) {
    if (!svc || !svc.tutorial) return;
    if (sim.stats.served > 0) {
      finishTutorial(svc, true);
      return;
    }
    const step = tutorialStepFor(svc, sim);
    if (!step) {
      hideTutorialCoach(svc);
      setTutorialTarget(svc, null);
      return;
    }
    if (svc.lastGuideText !== step.guide) {
      svc.lastGuideText = step.guide;
      if (svc.guideText) svc.guideText.textContent = step.guide;
    }
    svc.root.dataset.guide = step.key;
    setTutorialTarget(svc, step.target);
    positionTutorialCoach(svc, step);
  }

  function syncService(sim) {
    const svc = ui.service;
    if (!svc || svc.sim !== sim || !svc.root || !svc.root.isConnected) return;

    // 顶部信息
    const cash = moneyShort(sim.cash);
    if (svc.lastCash !== cash) {
      svc.lastCash = cash;
      setText(svc.cashEl, cash);
    }
    const capText = sim.customers.length + ' / ' + sim.capacity + (sim.customers.length >= sim.capacity ? ' 客满' : '');
    if (svc.lastCap !== capText) {
      svc.lastCap = capText;
      setText(svc.capEl, capText);
      if (svc.capEl) svc.capEl.classList.toggle('is-full', sim.customers.length >= sim.capacity);
    }
    const ended = sim.windowEnded;
    const phase = ended ? '收尾中' : '来客中';
    if (svc.lastPhase !== phase) {
      svc.lastPhase = phase;
      setText(svc.phaseEl, phase);
    }
    let clockValue;
    if (!ended) clockValue = Math.max(0, Math.ceil(sim.duration - sim.elapsed)) + 's';
    else if (sim.closeRemaining > 0) clockValue = Math.max(0, Math.ceil(sim.closeRemaining)) + 's';
    else clockValue = '收尾';
    if (svc.lastClock !== clockValue) {
      svc.lastClock = clockValue;
      setText(svc.clockEl, clockValue);
    }
    const prog = ended ? 100 : Math.max(0, Math.min(100, (sim.elapsed / sim.duration) * 100));
    if (svc.lastProgress == null || Math.abs(svc.lastProgress - prog) > 0.15) {
      svc.lastProgress = prog;
      if (svc.progressEl) svc.progressEl.style.width = prog.toFixed(1) + '%';
    }

    // 生肠盒
    svc.rawEls.forEach((entry, flavor) => {
      const count = sim.stock[flavor] || 0;
      if (entry.last === count) return;
      entry.last = count;
      if (entry.countEl) entry.countEl.textContent = '×' + count;
      entry.btn.disabled = count <= 0;
      const meal = C.meals.find((m) => m.id === flavor);
      entry.btn.setAttribute('aria-label', (meal ? meal.name : flavor) + '，剩余 ' + count + ' 根');
    });

    // 烤位
    sim.slots.forEach((slot) => {
      const entry = svc.slotEls.get(slot.id);
      if (!entry) return;
      const sk = slot.skewer;
      if (!sk) {
        if (entry.skewerId !== null) clearSlotContent(entry);
        return;
      }
      if (entry.skewerId !== sk.id) {
        buildSkewerContent(entry, sk);
      }
      const qual = E.getQuality(sk.doneness);
      if (entry.qualityKey !== qual.key) {
        entry.qualityKey = qual.key;
        entry.btn.dataset.state = qual.key;
        if (entry.svg) entry.svg.setAttribute('class', 'sausage-svg state-' + qual.key + ' skewer-art');
        if (entry.stateEl) entry.stateEl.textContent = qual.short;
        entry.btn.setAttribute('aria-label', slotAria(slot, entry.zoneName, entry.idx, sk));
      }
      const p = Math.max(0, Math.min(100, (sk.doneness / C.doneness.burntAt) * 100));
      if (entry.needle) entry.needle.style.left = p.toFixed(1) + '%';
    });

    // 顾客
    buildCustomerList(sim);

    // 选中状态：如果选中的是已经不存在的烤肠，自动取消
    if (svc.selection) {
      if (svc.selection.type === 'skewer') {
        const slot = sim.slots.find((s) => s.id === svc.selection.slotId);
        if (!slot || !slot.skewer) {
          svc.selection = null;
          sim.heldSkewerId = null;
        }
      }
      applySelection();
    }

    // 新手引导
    syncTutorial(svc, sim);
    if (!svc.tutorial) {
      const guideText = rawSelectedWarning(svc) || normalGuideText(sim);
      if (svc.lastGuideText !== guideText) {
        svc.lastGuideText = guideText;
        if (svc.guideText) svc.guideText.textContent = guideText;
      }
    }
  }
  ui.syncService = syncService;

  // ---------- 选中与目标高亮 ----------
  function announce(text) {
    if (ui.service && ui.service.liveEl) ui.service.liveEl.textContent = text;
  }
  function clearSelectionClasses() {
    const svc = ui.service;
    if (!svc || !svc.root) return;
    svc.root.querySelectorAll('.selected, .drop-ready, .match, .held').forEach((el) => {
      el.classList.remove('selected', 'drop-ready', 'match', 'held');
    });
  }
  function applySelection() {
    const svc = ui.service;
    if (!svc) return;
    clearSelectionClasses();
    const sel = svc.selection;
    if (!sel) return;
    if (sel.type === 'raw') {
      const raw = svc.root.querySelector('[data-raw-flavor="' + sel.flavor + '"]');
      if (raw) raw.classList.add('selected');
      svc.root.querySelectorAll('.slot.empty').forEach((el) => el.classList.add('drop-ready'));
    } else if (sel.type === 'skewer') {
      const slot = svc.sim.slots.find((s) => s.id === sel.slotId);
      if (!slot || !slot.skewer) return;
      const slotEl = svc.slotEls.get(sel.slotId);
      if (slotEl) {
        slotEl.btn.classList.add('selected', 'held');
      }
      svc.root.querySelectorAll('.slot.empty').forEach((el) => el.classList.add('drop-ready'));
      const trash = svc.root.querySelector('[data-trash]');
      if (trash) trash.classList.add('drop-ready');
      svc.root.querySelectorAll('.customer-card').forEach((el) => {
        el.classList.add('drop-ready');
        const c = svc.sim.customers.find((x) => String(x.id) === el.dataset.customerId);
        if (c && c.items.some((it) => it.flavor === slot.skewer.flavor && it.remaining > 0)) {
          el.classList.add('match');
        }
      });
    }
  }
  function setSelection(sel) {
    const svc = ui.service;
    if (!svc) return;
    // 烤肠被拿起时离开火面：暂停火候，放下后恢复。
    if (sel && sel.type === 'skewer') {
      const heldSlot = svc.sim.slots.find((s) => s.id === sel.slotId);
      if (!heldSlot || !heldSlot.skewer) {
        svc.selection = null;
        svc.sim.heldSkewerId = null;
        applySelection();
        announce('');
        syncTutorial(svc, svc.sim);
        return;
      }
      svc.sim.heldSkewerId = heldSlot.skewer.id;
    } else {
      svc.sim.heldSkewerId = null;
    }
    svc.selection = sel;
    applySelection();
    if (!sel) {
      announce('');
    } else if (sel.type === 'raw') {
      const meal = C.meals.find((m) => m.id === sel.flavor);
      announce('已选 ' + (meal ? meal.name : sel.flavor) + '，点一个空烤位。');
    } else {
      const slot = svc.sim.slots.find((s) => s.id === sel.slotId);
      if (slot && slot.skewer) {
        const meal = C.meals.find((m) => m.id === slot.skewer.flavor);
        announce('已拿起 ' + (meal ? meal.name : '') + '，火候已暂停；点客人或空烤位放下。');
      }
    }
    syncTutorial(svc, svc.sim);
  }
  function clearSelection() { setSelection(null); }

  // ---------- 操作结果 ----------
  function errorToast(message) {
    audio.play('error');
    ui.toast(message, 'warn');
  }
  function serveFailureMessage(reason) {
    if (reason === 'wrong-flavor') return '这位客人没点这个口味。';
    if (reason === 'gone') return '客人已经走了，或者烤肠不见了。';
    return '现在不能出餐。';
  }

  function performAdd(slotId, flavor) {
    const sim = app.sim;
    const result = E.addSkewer(sim, slotId, flavor);
    if (!result.ok) {
      if (result.reason === 'empty-stock') errorToast('这种肠已经卖完了。');
      else if (result.reason === 'occupied') errorToast('这个烤位已经有烤肠了。');
      else errorToast('放不上去，再试一次。');
      return false;
    }
    audio.play('place');
    clearSelection();
    syncService(sim);
    return true;
  }

  function performMove(fromSlotId, toSlotId) {
    const sim = app.sim;
    if (fromSlotId === toSlotId) return false;
    const result = E.moveSkewer(sim, fromSlotId, toSlotId);
    if (!result.ok) {
      if (result.reason === 'occupied') errorToast('这个烤位已经有烤肠了。');
      else errorToast('挪不过去，再试一次。');
      return false;
    }
    audio.play('move');
    const movedSlot = sim.slots.find((s) => s.id === toSlotId);
    if (movedSlot && movedSlot.zone === 'low' && movedSlot.skewer && app.campaign && !app.campaign.flags.lowHeatTipSeen) {
      if (E.getQuality(movedSlot.skewer.doneness).key === 'perfect') {
        app.campaign.flags.lowHeatTipSeen = true;
        app.persist();
        ui.toast('移到小火啦：金黄后能多放几秒，不容易焦。', 'success');
      }
    }
    clearSelection();
    syncService(sim);
    return true;
  }

  function performDiscard(slotId) {
    const sim = app.sim;
    const result = E.discardSkewer(sim, slotId);
    if (!result.ok) {
      errorToast('烤炉上已经没有这根肠了。');
      return false;
    }
    audio.play('discard');
    clearSelection();
    syncService(sim);
    return true;
  }

  function afterServeResult(sim, result, rect) {
    if (!result || !result.ok) return;
    if (!rect) rect = { left: window.innerWidth / 2, top: window.innerHeight / 2, width: 0, height: 0 };
    if (result.raw) {
      if (result.accepted) {
        audio.play('serve');
        clearSelection();
        syncService(sim);
        ui.floatFx(rect, '生肠被收下…', 'quality over');
        const rate = Math.round(C.rawServe.accepted.priceRate * 100);
        ui.toast('客人勉强收下了生肠：只按 ' + rate + '% 结账，还很不满意。', 'warn');
      } else {
        audio.play('error');
        clearSelection();
        syncService(sim);
        ui.floatFx(rect, '被退回了！', 'quality over');
        ui.toast('客人把生肠退了回来：“这还没熟呢。” 满意度、耐心和口碑都下降了。', 'warn');
      }
      if (result.completed && result.completion && result.completion.tip > 0) {
        ui.floatFx({ left: rect.left, top: rect.top + 26, width: rect.width, height: 0 }, '小费 +' + moneyShort(result.completion.tip), 'tip');
        audio.play('tip');
      }
      return;
    }
    if (result.quality.key === 'perfect') audio.play('perfect');
    else audio.play('serve');
    clearSelection();
    syncService(sim);
    const label = result.quality.key === 'perfect' ? '金黄！' : (result.quality.key === 'over' ? '偏焦…' : '熟了');
    const tone = result.quality.key === 'perfect' ? 'perfect' : (result.quality.key === 'over' ? 'over' : 'cooked');
    ui.floatFx(rect, label, 'quality ' + tone);
    if (result.completed) {
      if (result.completion && result.completion.tip > 0) {
        ui.floatFx({ left: (rect ? rect.left : window.innerWidth / 2), top: (rect ? rect.top + 26 : window.innerHeight / 2), width: rect ? rect.width : 0, height: 0 }, '小费 +' + moneyShort(result.completion.tip), 'tip');
        audio.play('tip');
      }
      if (result.vip && result.completion && result.completion.satisfaction >= 95) {
        ui.toast('压轴客人满意地走了，镜头里全是金黄。', 'success');
      }
    }
  }

  function performServe(slotId, customerId, targetEl) {
    const sim = app.sim;
    const svc = ui.service;
    if (!sim || !svc) return false;
    const beforeRect = (targetEl && targetEl.getBoundingClientRect) ? targetEl.getBoundingClientRect() : null;
    const result = E.serveSkewer(sim, slotId, customerId);
    if (!result.ok) {
      errorToast(serveFailureMessage(result.reason));
      return false;
    }
    afterServeResult(sim, result, beforeRect);
    return true;
  }

  // ---------- 点击操作 ----------
  function closestServiceTarget(target) {
    if (!target || !target.closest) return null;
    return target.closest('[data-raw-flavor], [data-slot-id], [data-customer-id], [data-trash]');
  }

  function handleServiceTap(target) {
    const sim = app.sim;
    const svc = ui.service;
    if (!sim || !svc) return;
    if (target.matches('[data-raw-flavor]')) {
      const flavor = target.dataset.rawFlavor;
      if ((sim.stock[flavor] || 0) <= 0) { errorToast('这种肠已经卖完了。'); return; }
      if (svc.selection && svc.selection.type === 'raw' && svc.selection.flavor === flavor) {
        setSelection(null);
      } else {
        audio.play('select');
        setSelection({ type: 'raw', flavor });
      }
      return;
    }
    if (target.matches('[data-slot-id]')) {
      const slotId = target.dataset.slotId;
      const slot = sim.slots.find((s) => s.id === slotId);
      if (!slot) return;
      if (slot.skewer) {
        if (svc.selection && svc.selection.type === 'skewer' && svc.selection.slotId === slotId) setSelection(null);
        else { audio.play('select'); setSelection({ type: 'skewer', slotId }); }
        return;
      }
      if (!svc.selection) return;
      if (svc.selection.type === 'raw') {
        performAdd(slotId, svc.selection.flavor);
      } else if (svc.selection.type === 'skewer') {
        performMove(svc.selection.slotId, slotId);
      }
      return;
    }
    if (target.matches('[data-customer-id]')) {
      if (svc.selection && svc.selection.type === 'skewer') {
        performServe(svc.selection.slotId, Number(target.dataset.customerId), target);
      } else if (svc.selection && svc.selection.type === 'raw') {
        errorToast('先把生肠放到烤炉上，再上给客人；生着上也可以，但风险自负。');
      }
      return;
    }
    if (target.matches('[data-trash]')) {
      if (svc.selection && svc.selection.type === 'skewer') {
        performDiscard(svc.selection.slotId);
      } else {
        errorToast('先选中一根烤炉上的烤肠，再丢进废料桶。');
      }
    }
  }

  // ---------- 拖拽 ----------
  function removeDragListeners() {
    window.removeEventListener('pointermove', onDragMove);
    window.removeEventListener('pointerup', onDragEnd);
    window.removeEventListener('pointercancel', onDragCancel);
  }
  function cleanupDragDom(d) {
    const svc = ui.service;
    if (d.ghost && d.ghost.parentNode) d.ghost.parentNode.removeChild(d.ghost);
    if (svc && svc.root) {
      svc.root.classList.remove('dragging-now');
      svc.root.querySelectorAll('.can-drop').forEach((el) => el.classList.remove('can-drop'));
      if (d.dragging) {
        svc.root.querySelectorAll('.held').forEach((el) => el.classList.remove('held'));
        if (svc.sim) svc.sim.heldSkewerId = null;
      }
    }
    if (d.source && d.source.el) d.source.el.classList.remove('is-drag-source');
  }
  function cancelDrag() {
    if (!drag) return;
    removeDragListeners();
    cleanupDragDom(drag);
    drag = null;
  }
  ui.cancelDrag = cancelDrag;

  function beginDrag(d) {
    d.dragging = true;
    const svc = ui.service;
    if (!svc) return;
    clearSelection();
    if (d.source.kind === 'skewer') {
      svc.sim.heldSkewerId = d.source.skewerId;
      const dragSlot = svc.slotEls.get(d.source.slotId);
      if (dragSlot) dragSlot.btn.classList.add('held');
    }
    svc.root.classList.add('dragging-now');
    if (d.source.el) d.source.el.classList.add('is-drag-source');
    const ghost = document.createElement('div');
    ghost.className = 'drag-ghost';
    if (d.source.kind === 'raw') {
      const meal = C.meals.find((m) => m.id === d.source.flavor);
      ghost.innerHTML = `${art.sausage(d.source.flavor, 'raw', { small: true })}<span>${meal ? meal.short : ''}</span>`;
    } else {
      const slot = svc.sim.slots.find((s) => s.id === d.source.slotId);
      const sk = slot ? slot.skewer : null;
      if (sk) {
        const meal = C.meals.find((m) => m.id === sk.flavor);
        const qual = E.getQuality(sk.doneness);
        ghost.innerHTML = `${art.sausage(sk.flavor, qual.key, { small: true })}<span>${meal ? meal.short : ''} · ${qual.short}</span>`;
      }
    }
    document.body.appendChild(ghost);
    d.ghost = ghost;
    // 目标高亮
    svc.root.querySelectorAll('.can-drop').forEach((el) => el.classList.remove('can-drop'));
    if (d.source.kind === 'raw') {
      svc.root.querySelectorAll('.slot.empty').forEach((el) => el.classList.add('can-drop'));
    } else {
      svc.root.querySelectorAll('.slot.empty, .customer-card, [data-trash]').forEach((el) => el.classList.add('can-drop'));
    }
    updateGhost(d, d.lastX, d.lastY);
  }
  function updateGhost(d, x, y) {
    if (!d.ghost) return;
    d.ghost.style.transform = 'translate(' + (x + 14) + 'px,' + (y - 42) + 'px)';
  }
  function onServicePointerDown(e) {
    if (app.view !== 'service' || !app.sim || !ui.service) return;
    if (ui.hasModal()) return;
    if (e.button !== undefined && e.button !== 0) return;
    if (drag) return;
    const target = e.target.closest ? e.target.closest('.raw-item, .slot') : null;
    if (!target || !ui.service.root.contains(target)) return;
    let source = null;
    if (target.classList.contains('raw-item')) {
      const flavor = target.dataset.rawFlavor;
      if ((app.sim.stock[flavor] || 0) <= 0) return;
      source = { kind: 'raw', flavor, el: target };
    } else {
      const slotId = target.dataset.slotId;
      const slot = app.sim.slots.find((s) => s.id === slotId);
      if (!slot || !slot.skewer) return;
      source = { kind: 'skewer', slotId, skewerId: slot.skewer.id, el: target };
    }
    drag = {
      pointerId: e.pointerId, startX: e.clientX, startY: e.clientY, lastX: e.clientX, lastY: e.clientY,
      source, dragging: false, ghost: null
    };
    window.addEventListener('pointermove', onDragMove, { passive: false });
    window.addEventListener('pointerup', onDragEnd);
    window.addEventListener('pointercancel', onDragCancel);
  }
  function onDragMove(e) {
    if (!drag || e.pointerId !== drag.pointerId) return;
    drag.lastX = e.clientX; drag.lastY = e.clientY;
    if (!drag.dragging) {
      const dx = e.clientX - drag.startX;
      const dy = e.clientY - drag.startY;
      if (dx * dx + dy * dy < 49) return;
      beginDrag(drag);
    }
    if (e.cancelable) e.preventDefault();
    updateGhost(drag, e.clientX, e.clientY);
  }
  function finishDragClickSuppression() {
    ui.suppressUntil = now() + 380;
    if (suppressTimer) window.clearTimeout(suppressTimer);
    suppressTimer = window.setTimeout(() => { ui.suppressUntil = 0; suppressTimer = null; }, 400);
  }
  function performDrop(source, targetEl) {
    const sim = app.sim;
    if (!sim) return;
    if (!targetEl) return;
    const slotId = targetEl.dataset ? targetEl.dataset.slotId : null;
    const customerId = targetEl.dataset ? targetEl.dataset.customerId : null;
    const isTrash = targetEl.hasAttribute && targetEl.hasAttribute('data-trash');
    if (source.kind === 'raw') {
      if (slotId) {
        const slot = sim.slots.find((s) => s.id === slotId);
        if (slot && slot.skewer) errorToast('这个烤位已经有烤肠了。');
        else performAdd(slotId, source.flavor);
      } else if (customerId) {
        errorToast('先把生肠放到烤炉上，再上给客人；生着上也可以，但风险自负。');
      }
      return;
    }
    if (slotId) {
      const slot = sim.slots.find((s) => s.id === slotId);
      if (slot && slot.skewer) {
        // 拖到另一个有烤肠的烤位：如果正好是不同烤位，提示位置被占
        errorToast('这个烤位已经有烤肠了。');
      } else {
        performMove(source.slotId, slotId);
      }
      return;
    }
    if (customerId) {
      performServe(source.slotId, Number(customerId), targetEl);
      return;
    }
    if (isTrash) {
      performDiscard(source.slotId);
    }
  }
  function onDragEnd(e) {
    if (!drag || e.pointerId !== drag.pointerId) return;
    const d = drag;
    drag = null;
    removeDragListeners();
    if (!d.dragging) {
      cleanupDragDom(d);
      return;
    }
    const el = document.elementFromPoint(e.clientX, e.clientY);
    const target = el && el.closest ? el.closest('[data-slot-id], [data-customer-id], [data-trash]') : null;
    // 在移除源 DOM 前取目标矩形，供飘字使用
    const targetRect = target ? target.getBoundingClientRect() : null;
    cleanupDragDom(d);
    finishDragClickSuppression();
    if (app.view !== 'service' || !app.sim) return;
    // 为出餐飘字保留目标矩形
    if (target && targetRect && target.dataset && target.dataset.customerId && d.source.kind === 'skewer') {
      performServeWithRect(d.source, Number(target.dataset.customerId), targetRect);
      return;
    }
    performDrop(d.source, target);
  }
  function onDragCancel(e) {
    if (!drag || (e && e.pointerId !== drag.pointerId)) return;
    cancelDrag();
  }
  function performServeWithRect(source, customerId, rect) {
    const sim = app.sim;
    if (!sim || source.kind !== 'skewer') return;
    const result = E.serveSkewer(sim, source.slotId, customerId);
    if (!result.ok) {
      errorToast(serveFailureMessage(result.reason));
      return;
    }
    afterServeResult(sim, result, rect);
  }

  // ---------- 事件委托 ----------
  function actionMap() {
    return {
      'new-game': () => app.newCampaign(),
      'continue-game': () => app.continueGame(),
      'request-new-game': () => app.requestNewGame(),
      'back-title': () => app.backToTitle(),
      'start-location': (el) => app.startLocation(Number(el.dataset.location)),
      'open-ending': () => app.showEndingFromMap(),
      'set-prep-tab': (el) => app.setPrepTab(el.dataset.tab),
      'stock-minus': (el) => app.adjustStock(el.dataset.flavor, -1),
      'stock-plus': (el) => app.adjustStock(el.dataset.flavor, 1),
      'refill-stock': () => app.refillStock(),
      'buy-upgrade': (el) => app.buyUpgrade(el.dataset.upgrade),
      'start-day': () => app.startService(),
      'settlement-continue': () => app.settlementContinue(),
      'report-continue': () => app.reportContinue(),
      'ending-continue': () => app.endingContinue(),
      'dismiss-prep-tip': () => {
        if (app.campaign) app.campaign.flags.prepTipSeen = true;
        app.persist();
        ui.render();
      },
      'dismiss-upgrade-tip': () => {
        if (app.campaign) app.campaign.flags.upgradeTipSeen = true;
        app.persist();
        ui.render();
      },
      'dismiss-service-guide': () => dismissServiceGuide(),
      'open-settings': () => ui.openSettings(),
      'toggle-sound': () => app.toggleSound(),
      'pause-game': () => ui.openPause(false)
    };
  }
  function dismissServiceGuide() {
    if (ui.service) finishTutorial(ui.service, false);
  }
  function handleAction(action, el) {
    const handler = actionMap()[action];
    if (!handler) return;
    const silent = ['toggle-sound', 'stock-minus', 'stock-plus', 'buy-upgrade', 'start-day'];
    if (silent.indexOf(action) === -1) audio.play('click');
    handler(el);
  }

  function onClick(e) {
    audio.ensure();
    const target = e.target;
    if (!target || !target.closest) return;

    // 弹窗交互：遮罩、关闭、确认
    const backdrop = target.closest('[data-modal-backdrop]');
    if (backdrop && target === backdrop) {
      if (ui.modal && ui.modal.opts.closeOnBackdrop !== false) closeModal();
      return;
    }
    const closeBtn = target.closest('[data-modal-close]');
    if (closeBtn) {
      closeModal();
      return;
    }
    const confirmBtn = target.closest('[data-modal-confirm]');
    if (confirmBtn) {
      const cb = ui.modal && ui.modal.opts ? ui.modal.opts.onConfirm : null;
      closeModal();
      if (cb) {
        try { cb(); } catch (err) {
          console.error(err);
          ui.toast('操作没有成功，请再试一次。', 'warn');
        }
      }
      return;
    }

    // 普通按钮动作
    const actionEl = target.closest('[data-action]');
    if (actionEl) {
      if (actionEl.disabled) return;
      try {
        handleAction(actionEl.dataset.action, actionEl);
      } catch (err) {
        console.error(err);
        ui.toast('操作没有成功，请再试一次。', 'warn');
      }
      return;
    }

    // 营业页点击操作
    if (app.view === 'service' && app.sim && ui.service) {
      const st = closestServiceTarget(target);
      if (st) {
        if (now() < ui.suppressUntil) {
          ui.suppressUntil = 0;
          return;
        }
        handleServiceTap(st);
        return;
      }
      if (target.closest('.service-screen')) {
        clearSelection();
      }
    }
  }

  function onPointerDown(e) {
    // 点击任意位置时先确保音频初始化（浏览器要求用户手势）
    audio.ensure();
    if (app.view === 'service') onServicePointerDown(e);
  }

  function onSettingChange(e) {
    const el = e.target.closest ? e.target.closest('[data-setting]') : null;
    if (!el) return;
    const key = el.dataset.setting;
    let value;
    if (el.type === 'checkbox') value = el.checked;
    else if (el.type === 'range') value = Number(el.value);
    else value = el.value;
    app.updateSetting(key, value);
    const out = document.querySelector('[data-setting-output="' + key + '"]');
    if (out && el.type === 'range') out.textContent = Math.round(value * 100) + '%';
  }

  function onKeyDown(e) {
    // 首次按键也解锁音频
    audio.ensure();
    if (ui.hasModal()) {
      if (e.key === 'Escape') {
        e.preventDefault();
        // 暂停、设置、确认等弹窗都允许 Esc 关闭
        closeModal();
        return;
      }
      if (e.key === 'Tab') {
        const modalEl = modalRoot.querySelector('.modal');
        if (!modalEl) return;
        const focusables = focusableIn(modalEl);
        if (!focusables.length) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
      return;
    }
    if (e.key === 'Escape' && app.view === 'service' && app.sim) {
      e.preventDefault();
      ui.openPause(false);
    }
  }

  function onVisibilityChange() {
    if (document.hidden) autoPauseIfNeeded();
  }
  function onWindowBlur() {
    // 失焦时自动暂停。稍作延迟，避免浏览器在点击内部元素时误触发。
    window.setTimeout(() => {
      if (!document.hasFocus()) autoPauseIfNeeded();
    }, 60);
  }
  function onWindowFocus() {
    // 回到页面时不做自动恢复，由玩家点击“继续营业”。
  }

  ui.init = function () {
    screenRoot = byId('screen');
    modalRoot = byId('modal-root');
    fxRoot = byId('fx-root');
    toastRoot = byId('toast-root');
    document.addEventListener('click', onClick);
    document.addEventListener('change', onSettingChange);
    document.addEventListener('input', onSettingChange);
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('pointerdown', onPointerDown, { passive: true });
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('blur', onWindowBlur);
    window.addEventListener('focus', onWindowFocus);
    // 防止营业页上出现浏览器原生拖拽图片/文字选择
    document.addEventListener('dragstart', (e) => {
      if (app.view === 'service' && e.target && e.target.closest && e.target.closest('.service-screen')) e.preventDefault();
    });
    ui.refreshSoundUI();
  };

  window.SZ.ui = ui;
})();
