/* 开发用：不打开浏览器也能把营业逻辑跑一遍。node tests/engine-sim.js */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
global.window = global;
for (const file of ['js/config.js', 'js/engine.js']) {
  vm.runInThisContext(fs.readFileSync(path.join(__dirname, '..', file), 'utf8'), { filename: file });
}
const E = global.SZ.engine;
const C = global.SZ.CONFIG;

function autoServe(sim) {
  let changed = true;
  while (changed) {
    changed = false;
    for (const c of sim.customers.slice()) {
      if (!sim.customers.includes(c)) continue;
      for (const item of c.items) {
        while (item.remaining > 0 && (sim.stock[item.flavor] || 0) > 0) {
          const slot = sim.slots.find((s) => !s.skewer);
          if (!slot) break;
          const added = E.addSkewer(sim, slot.id, item.flavor);
          if (!added.ok) break;
          slot.skewer.doneness = 95;
          const result = E.serveSkewer(sim, slot.id, c.id);
          if (!result.ok) break;
          changed = true;
          if (!sim.customers.includes(c)) break;
        }
        if (!sim.customers.includes(c)) break;
      }
    }
  }
}

function playDay(campaign, active, stockMode) {
  const forecast = E.buildForecast(campaign, active);
  if (stockMode === 'draft') active.prepDraft = E.makeDraft(campaign, active);
  if (stockMode === 'max') {
    active.prepDraft = { stock: {} };
    forecast.unlocked.forEach((id) => { active.prepDraft.stock[id] = 30; });
  }
  const opening = E.startDay(campaign, active);
  const sim = E.createSim(campaign, active);
  let guard = 0;
  while (!sim.ended && guard < 6000) {
    E.tick(sim, 0.1);
    autoServe(sim);
    guard += 1;
  }
  const out = E.finishDay(campaign, active, sim);
  return { opening, sim, out, guard, forecast };
}

function pickUpgrades(campaign) {
  let bought = [];
  for (const up of C.upgrades) {
    if (campaign.cash - up.cost < 35) continue;
    const r = E.buyUpgrade(campaign, up.id);
    if (r.ok) bought.push(up.name);
  }
  return bought;
}

function runCampaign(options = {}) {
  const campaign = E.createCampaign();
  const log = [];
  for (const locIndex of [0, 1, 2, 3]) {
    const active = E.createCycle(campaign, locIndex);
    let locationLog = { name: C.locations[locIndex].name, days: [] };
    for (let day = 1; day <= C.locations[locIndex].days; day += 1) {
      const result = playDay(campaign, active, options.stockMode || 'draft');
      const s = result.out.settlement;
      locationLog.days.push(s);
      if (options.verbose) {
        console.log(`L${locIndex + 1}D${day}`, {
          event: s.eventName, arrived: s.arrived, served: s.served, perfect: s.perfect,
          walkouts: s.walkouts, burnt: s.burnt, net: s.net, stars: s.stars,
          xp: s.xpGain, level: s.levelAfter, cash: s.cashAfter, debt: s.debtAfter
        });
      }
      active.settlement = s;
      const bought = options.buy ? pickUpgrades(campaign) : [];
      if (bought.length && options.verbose) console.log('  买升级:', bought.join('、'));
      if (day < C.locations[locIndex].days) {
        active.day += 1;
        active.stage = 'prep';
        active.opening = null;
        active.settlement = null;
        active.report = null;
        active.prepDraft = E.makeDraft(campaign, active);
      } else {
        active.report = result.out.report;
      }
    }
    log.push(locationLog);
  }
  return { campaign, log };
}

if (require.main === module) {
  console.log('=== 自动完美出餐 · 首轮通测 ===');
  const run = runCampaign({ verbose: true, buy: true });
  const { campaign, log } = run;
  console.log('\n=== 结算 ===');
  console.log('现金:', campaign.cash, '欠款:', campaign.debt, '口碑:', campaign.repXp, '等级:', E.getLevelInfo(campaign.repXp).level);
  console.log('升级:', campaign.upgrades);
  console.log('各地点最佳星级:', campaign.bestStars, '总星:', E.getTotalStars(campaign), '结局:', E.getEnding(campaign).title);
  console.log('统计:', campaign.stats);
  console.log('达成标记:', campaign.cleared, '已解锁:', campaign.unlockedLocations);
  for (const l of log) {
    const avg = l.days.reduce((a, b) => a + b.stars, 0) / l.days.length;
    console.log(l.name, '日均星', avg.toFixed(2), '总净利', l.days.reduce((a, b) => a + b.net, 0));
  }
}

module.exports = { autoServe, playDay, pickUpgrades, runCampaign };
