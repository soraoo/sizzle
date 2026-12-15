/* 应用状态与流程控制：标题、地图、备货、营业、结算、报告、结局。 */
(function () {
  'use strict';
  window.SZ = window.SZ || {};
  const C = window.SZ.CONFIG;
  const E = window.SZ.engine;

  const app = {
    campaign: null,
    active: null,
    settings: Object.assign({}, C.defaultSettings),
    view: 'title',
    sim: null,
    prepTab: 'stock',
    _finishing: false
  };

  function ui() { return window.SZ.ui; }

  function applySettings() {
    document.documentElement.classList.toggle('reduce-motion', !!app.settings.reduceMotion);
    window.SZ.audio.setSettings(app.settings);
  }

  app.persist = function () {
    if (!app.campaign) return false;
    return window.SZ.save.saveGame(app.campaign, app.active);
  };

  app.persistSettings = function () {
    window.SZ.save.saveSettings(app.settings);
    applySettings();
  };

  app.ensureDraft = function () {
    if (app.active && app.active.stage === 'prep') {
      if (!app.active.prepDraft || !app.active.prepDraft.stock) {
        app.active.prepDraft = E.makeDraft(app.campaign, app.active);
      }
    }
  };

  app.init = function () {
    app.settings = window.SZ.save.loadSettings();
    applySettings();
    const loaded = window.SZ.save.loadGame();
    if (loaded) {
      app.campaign = loaded.campaign;
      app.active = loaded.active;
      // 对残缺的进度做保守处理，避免卡死
      if (app.active) {
        const a = app.active;
        if (a.stage === 'service' && !a.opening) app.active = null;
        else if (a.stage === 'settlement' && !a.settlement) app.active = null;
        else if (a.stage === 'report' && !a.report) app.active = null;
      }
    }
    app.view = 'title';
    app.sim = null;
    app.prepTab = 'stock';
    window.SZ.ui.init();
    window.SZ.ui.render();
  };

  app.newCampaign = function () {
    app.campaign = E.createCampaign();
    app.active = null;
    app.sim = null;
    app.prepTab = 'stock';
    app._finishing = false;
    app.persist();
    app.view = 'map';
    ui().render();
  };

  app.requestNewGame = function () {
    const hasProgress = !!app.campaign;
    if (!hasProgress) {
      app.newCampaign();
      return;
    }
    ui().confirm({
      title: '重新开一摊？',
      message: '当前进度、现金和已解锁的地点都会被清空，确定要从头开始吗？',
      confirmText: '重新开始',
      cancelText: '再想想',
      onConfirm: () => app.newCampaign()
    });
  };

  app.continueGame = function () {
    if (!app.campaign) {
      app.newCampaign();
      return;
    }
    if (app.active) {
      const a = app.active;
      if (a.stage === 'prep') {
        app.ensureDraft();
        app.prepTab = 'stock';
        app.view = 'prep';
      } else if (a.stage === 'service') {
        try {
          app.sim = E.createSim(app.campaign, a);
        } catch (e) {
          app.sim = null;
          a.stage = 'prep';
          app.ensureDraft();
        }
        app.view = app.sim ? 'service' : 'prep';
      } else if (a.stage === 'settlement') {
        app.view = 'settlement';
      } else if (a.stage === 'report') {
        app.view = 'report';
      }
    } else if (app.campaign.pendingEnding) {
      app.view = 'ending';
    } else {
      app.view = 'map';
    }
    ui().render();
  };

  app.backToTitle = function () {
    if (app.view === 'service') return;
    app.ensureDraft();
    app.persist();
    app.sim = null;
    app.view = 'title';
    ui().render();
  };

  app.goMap = function () {
    if (app.active) {
      // 正常流程中不会发生；若发生则先回到当前阶段。
      app.continueGame();
      return;
    }
    app.view = 'map';
    ui().render();
  };

  app.startLocation = function (index) {
    if (app.active) return;
    if (!app.campaign) return;
    if (index < 0 || index >= C.locations.length) return;
    if (index >= app.campaign.unlockedLocations) return;
    app.active = E.createCycle(app.campaign, index);
    app.prepTab = 'stock';
    app.ensureDraft();
    app.persist();
    app.view = 'prep';
    ui().render();
  };

  app.setPrepTab = function (tab) {
    const next = tab === 'upgrade' ? 'upgrade' : 'stock';
    app.prepTab = next;
    if (next === 'upgrade' && app.campaign && app.active && !app.campaign.flags.upgradeTipSeen) {
      const lvl = E.getLevelInfo(app.campaign.repXp).level;
      if (lvl >= 2 && app.campaign.upgrades.length === 0) {
        app.campaign.flags.upgradeTipSeen = true;
        app.persist();
      }
    }
    ui().render();
  };

  app.adjustStock = function (flavorId, delta) {
    if (!app.active || app.active.stage !== 'prep') return;
    app.ensureDraft();
    const draft = app.active.prepDraft.stock;
    const current = Number(draft[flavorId]) || 0;
    const next = Math.max(0, Math.min(C.maxStockPerMeal, current + delta));
    draft[flavorId] = next;
    app.persist();
    ui().render();
  };

  app.refillStock = function () {
    if (!app.active || app.active.stage !== 'prep') return;
    app.active.prepDraft = E.makeDraft(app.campaign, app.active);
    app.persist();
    ui().render();
    ui().toast('已按今日推荐重新填好备货。');
  };

  app.buyUpgrade = function (id) {
    if (!app.active || app.active.stage !== 'prep') return;
    const result = E.buyUpgrade(app.campaign, id);
    if (!result.ok) {
      const message = {
        owned: '这个升级已经买过了。',
        locked: '口碑等级还不够，先多烤几单吧。',
        poor: '现金不够，先留点钱备货。'
      }[result.reason] || '现在买不了这个升级。';
      window.SZ.audio.play('error');
      ui().toast(message, 'warn');
      return;
    }
    window.SZ.audio.play('upgrade');
    app.campaign.flags.upgradeTipSeen = true;
    app.persist();
    ui().render();
    ui().toast('升级成功：' + result.upgrade.name + '。');
  };

  app.startService = function () {
    if (!app.active || app.active.stage !== 'prep') return;
    app.ensureDraft();
    const totalStock = Object.keys(app.active.prepDraft.stock).reduce((s, k) => s + (Number(app.active.prepDraft.stock[k]) || 0), 0);
    if (totalStock <= 0) {
      window.SZ.audio.play('error');
      ui().toast('至少备一根生肠，才能开烤。', 'warn');
      return;
    }
    const opening = E.startDay(app.campaign, app.active);
    if (!opening || opening.error) {
      window.SZ.audio.play('error');
      ui().toast('备货数量不对，检查一下再开烤。', 'warn');
      return;
    }
    app.sim = E.createSim(app.campaign, app.active);
    app._finishing = false;
    app.campaign.flags.prepTipSeen = true;
    app.persist();
    app.view = 'service';
    window.SZ.audio.play('start');
    ui().render();
  };

  app.finishService = function () {
    if (!app.sim || !app.active || app.active.stage !== 'service') return;
    if (app._finishing) return;
    app._finishing = true;
    const result = E.finishDay(app.campaign, app.active, app.sim);
    app.active.stage = 'settlement';
    app.active.settlement = result.settlement;
    app.active.report = result.report || null;
    app.campaign.flags.serviceTipSeen = true;
    app.sim = null;
    app.persist();
    window.SZ.audio.setSizzle(0);
    window.SZ.audio.play(result.settlement.levelAfter > result.settlement.levelBefore ? 'levelup' : 'dayend');
    app.view = 'settlement';
    app._finishing = false;
    ui().render();
  };

  app.settlementContinue = function () {
    if (!app.active || app.active.stage !== 'settlement') return;
    const loc = C.locations[app.active.locationIndex];
    if (app.active.day >= loc.days) {
      app.active.stage = 'report';
      app.persist();
      app.view = 'report';
      ui().render();
      return;
    }
    app.active.day += 1;
    app.active.stage = 'prep';
    app.active.opening = null;
    app.active.settlement = null;
    app.active.report = null;
    app.active.prepDraft = null;
    app.prepTab = 'stock';
    app.ensureDraft();
    app.persist();
    app.view = 'prep';
    ui().render();
  };

  app.reportContinue = function () {
    if (!app.active || app.active.stage !== 'report') return;
    const isLast = app.active.locationIndex === C.locations.length - 1;
    app.active = null;
    if (isLast) {
      app.campaign.pendingEnding = true;
      app.persist();
      app.view = 'ending';
    } else {
      app.persist();
      app.view = 'map';
    }
    ui().render();
  };

  app.showEndingFromMap = function () {
    if (!app.campaign) return;
    app.view = 'ending';
    ui().render();
  };

  app.endingContinue = function () {
    if (app.campaign) {
      app.campaign.pendingEnding = false;
      app.persist();
    }
    app.active = null;
    app.view = 'map';
    ui().render();
  };

  app.toggleSound = function () {
    app.settings.soundOn = !app.settings.soundOn;
    app.persistSettings();
    ui().refreshSoundUI();
  };

  app.updateSetting = function (key, value) {
    if (!(key in app.settings)) return;
    app.settings[key] = value;
    app.persistSettings();
    ui().refreshSoundUI();
  };

  app.debugDump = function () {
    return {
      view: app.view,
      campaign: app.campaign,
      active: app.active,
      sim: app.sim,
      settings: app.settings
    };
  };

  window.SZ.app = app;
})();
