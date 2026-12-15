/* 开发用规则校验：node tests/engine-invariants.js */
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
global.window = global;
for (const file of ['js/config.js', 'js/engine.js']) {
  vm.runInThisContext(fs.readFileSync(path.join(__dirname, '..', file), 'utf8'), { filename: file });
}
const E = global.SZ.engine;
const C = global.SZ.CONFIG;

function richCampaign(xp) {
  const c = E.createCampaign();
  c.repXp = xp == null ? 500 : xp;
  c.cash = 10000;
  return c;
}
function withUpgrades(c, ids) {
  ids.forEach((id) => {
    c.upgrades.push(id);
  });
  return c;
}
function makeActive(c, locIndex) {
  return E.createCycle(c, locIndex == null ? 0 : locIndex);
}
function fakeCustomer(vip, orderTotal) {
  return {
    id: 9001, typeId: vip ? 'vip' : 'office', name: vip ? '探店博主' : '上班族', vip,
    items: [{ flavor: 'origin', qty: 2, remaining: 2 }],
    patience: 50, maxPatience: 50, satisfaction: 100, orderTotal, orderCount: 2, arrivedAt: 0
  };
}

// 1. 等级与菜单解锁
assert.strictEqual(E.getLevelInfo(0).level, 1);
assert.strictEqual(E.getLevelInfo(30).level, 2);
assert.strictEqual(E.getLevelInfo(50).level, 2);
assert.strictEqual(E.getLevelInfo(400).level, 4);
assert.strictEqual(E.getLevelInfo(520).level, 5);
assert.deepStrictEqual(E.unlockedMeals(0), ['origin']);
assert.ok(E.unlockedMeals(30).includes('spicy'));
assert.ok(!E.unlockedMeals(30).includes('cheese'));
assert.ok(E.unlockedMeals(520).includes('cheeseBomb'));

// 1b. 首次到访的难度曲线与首日练习
{
  const cc = E.createCampaign();
  const a = E.createCycle(cc, 0);
  assert.deepStrictEqual(a.events, ['sunny', 'rain', 'cold', 'communityNight', 'vip']);
  const forecast = E.buildForecast(cc, a);
  assert.strictEqual(forecast.minN, 6);
  assert.strictEqual(forecast.maxN, 6);
  assert.strictEqual(forecast.avgOrder, 1);
  assert.strictEqual(forecast.recommendation.origin, 7);
  a.prepDraft = E.makeDraft(cc, a);
  E.startDay(cc, a);
  const sim = E.createSim(cc, a);
  assert.strictEqual(sim.normalCount, 6);
  assert.strictEqual(sim.orderCap, 1);
  assert.strictEqual(sim.tutorialDay, true);
  assert.ok(Math.abs(sim.patienceFactor - 1.25) < 1e-9);
  assert.ok(sim.arrivalTimer > 2.5);
  assert.strictEqual(E.getDayInfo(cc, a).focus, '把一根肠烤到金黄，完成第一单。');
  cc.cleared[0] = true;
  const replay = E.createCycle(cc, 0);
  assert.strictEqual(replay.events[0], 'sunny');
  assert.strictEqual(replay.events[4], 'vip');
  assert.ok(replay.events.slice(1, 4).every((id) => ['rain', 'cold', 'communityNight'].includes(id)));
  assert.strictEqual(E.getDayInfo(cc, replay).focus, null);
  assert.strictEqual(E.getDayInfo(cc, replay).orderCap, 2);
}

// 2. 升级效果：烤位、容量、耐心
let c = withUpgrades(richCampaign(500), ['grill1']);
assert.strictEqual(E.getSlots(c).length, 6);
c = withUpgrades(richCampaign(500), ['grill1', 'grill2']);
assert.strictEqual(E.getSlots(c).length, 7);
c = withUpgrades(richCampaign(500), ['bench', 'patience']);
assert.strictEqual(E.getCustomerCap(c), 5);
assert.ok(Math.abs(E.getPatienceFactor(c) - 1.15) < 1e-9);

// 3. 防雨棚：同样的雨天，客流预估更高
{
  const noAwning = makeActive(richCampaign(500), 0);
  noAwning.events[0] = 'rain';
  const withAwningCampaign = withUpgrades(richCampaign(500), ['awning']);
  const withAwning = makeActive(withAwningCampaign, 0);
  withAwning.events[0] = 'rain';
  const f1 = E.buildForecast(richCampaign(500), noAwning);
  const f2 = E.buildForecast(withAwningCampaign, withAwning);
  assert.ok(f2.minN > f1.minN || f2.maxN > f1.maxN, 'awning should raise rainy-day traffic');
  assert.ok(f1.info.negated === false && f2.info.negated === true);
}

// 4. 恒温烤盘：小火位到达金黄后不再上升，也不会烤糊
{
  const cc = withUpgrades(richCampaign(500), ['thermo']);
  const a = makeActive(cc, 0);
  a.prepDraft = { stock: { origin: 3 } };
  E.startDay(cc, a);
  const sim = E.createSim(cc, a);
  const r = E.addSkewer(sim, 'low-1', 'origin');
  assert.ok(r.ok);
  for (let i = 0; i < 400; i += 1) E.tick(sim, 0.1);
  assert.ok(Math.abs(sim.slots.find((s) => s.id === 'low-1').skewer.doneness - 90) < 0.001);
  assert.strictEqual(sim.stats.burnt, 0);
}

// 4b. 拿起的烤肠暂停火候：变熟与烤糊都不再推进，放下后继续
{
  const cc = richCampaign(500);
  cc.stats.daysWorked = 1;
  const a = makeActive(cc, 0);
  a.prepDraft = { stock: { origin: 3 } };
  E.startDay(cc, a);
  const sim = E.createSim(cc, a);
  assert.ok(E.addSkewer(sim, 'high-1', 'origin').ok);
  const sk = sim.slots.find((s) => s.id === 'high-1').skewer;
  for (let i = 0; i < 60; i += 1) E.tick(sim, 0.1);
  const heldAt = sk.doneness;
  assert.ok(heldAt > 60);
  const sizzleBefore = E.getSizzleIntensity(sim);
  sim.heldSkewerId = sk.id;
  for (let i = 0; i < 200; i += 1) E.tick(sim, 0.1);
  assert.ok(Math.abs(sk.doneness - heldAt) < 1e-9, 'held skewer must not cook');
  assert.strictEqual(sim.stats.burnt, 0, 'held skewer must not burn');
  assert.strictEqual(E.getSizzleIntensity(sim), 0, 'held skewer makes no sizzle');
  assert.ok(sizzleBefore > 0);
  sim.heldSkewerId = null;
  E.tick(sim, 1);
  assert.ok(sk.doneness > heldAt, 'released skewer resumes cooking');
}

// 5. 烤糊：大火放任不管会自动丢弃
{
  const cc = richCampaign(500);
  const a = makeActive(cc, 0);
  a.prepDraft = { stock: { origin: 3 } };
  E.startDay(cc, a);
  const sim = E.createSim(cc, a);
  assert.ok(E.addSkewer(sim, 'high-1', 'origin').ok);
  for (let i = 0; i < 200; i += 1) E.tick(sim, 0.1);
  assert.strictEqual(sim.slots.find((s) => s.id === 'high-1').skewer, null);
  assert.ok(sim.stats.burnt >= 1);
}

// 6. 小费：普通完美单 20%，霓虹招牌 ×1.5，博主满意再翻倍
function serveFake(vip, upgradeIds) {
  const cc = withUpgrades(richCampaign(500), upgradeIds || []);
  const a = makeActive(cc, 0);
  a.prepDraft = { stock: { origin: 3 } };
  E.startDay(cc, a);
  const sim = E.createSim(cc, a);
  sim.upgrades.neon = (upgradeIds || []).includes('neon');
  sim.customers.push(fakeCustomer(vip, 10));
  const cust = sim.customers[sim.customers.length - 1];
  for (let i = 0; i < 2; i += 1) {
    const r = E.addSkewer(sim, i === 0 ? 'high-1' : 'high-2', 'origin');
    assert.ok(r.ok);
    const slot = sim.slots.find((s) => s.id === (i === 0 ? 'high-1' : 'high-2'));
    slot.skewer.doneness = 95;
    const res = E.serveSkewer(sim, slot.id, cust.id);
    assert.ok(res.ok);
  }
  return { sim, cc, a };
}
{
  const { sim } = serveFake(false, []);
  assert.strictEqual(sim.stats.tips, 2);
  assert.strictEqual(sim.stats.completed, 1);
  assert.strictEqual(sim.stats.ratingSum, 100);
  assert.strictEqual(sim.stats.xp, 3);
}
{
  const { sim } = serveFake(false, ['neon']);
  assert.strictEqual(sim.stats.tips, 3);
}
{
  const { sim } = serveFake(true, []);
  assert.strictEqual(sim.stats.tips, 4);
  assert.strictEqual(sim.stats.xp, 6);
  assert.strictEqual(sim.stats.vipSatisfied, 1);
}
{
  const { sim } = serveFake(true, ['neon']);
  assert.strictEqual(sim.stats.tips, 6);
}

// 7. 熟度与满意度：偏焦扣 35 分，跑单不计小费
{
  const cc = richCampaign(500);
  const a = makeActive(cc, 0);
  a.prepDraft = { stock: { origin: 3 } };
  E.startDay(cc, a);
  const sim = E.createSim(cc, a);
  sim.customers.push(fakeCustomer(false, 10));
  const cust = sim.customers[0];
  const r = E.addSkewer(sim, 'high-1', 'origin');
  sim.slots.find((s) => s.id === 'high-1').skewer.doneness = 115;
  const res = E.serveSkewer(sim, 'high-1', cust.id);
  assert.ok(res.ok);
  assert.strictEqual(res.quality.key, 'over');
  assert.strictEqual(cust.satisfaction, 65);
}

// 7b. 生肠上桌：可能被退回，也可能被收下；两种都会伤满意度/口碑，收下只付四折
{
  function rawSim() {
    const cc = richCampaign(500);
    cc.stats.daysWorked = 1;
    const a = makeActive(cc, 0);
    a.prepDraft = { stock: { origin: 3 } };
    E.startDay(cc, a);
    const sim = E.createSim(cc, a);
    sim.customers.push(fakeCustomer(false, 10));
    const cust = sim.customers[0];
    assert.ok(E.addSkewer(sim, 'high-1', 'origin').ok);
    sim.slots.find((s) => s.id === 'high-1').skewer.doneness = 20;
    return { sim, cust };
  }
  const oldRandom = Math.random;

  // 退回
  {
    const { sim, cust } = rawSim();
    const cash = sim.cash; const stock = sim.stock.origin;
    Math.random = () => 0.99;
    const res = E.serveSkewer(sim, 'high-1', cust.id);
    Math.random = oldRandom;
    assert.ok(res.ok && res.raw && res.accepted === false && res.served === false);
    assert.strictEqual(res.returned, true);
    assert.strictEqual(cust.items[0].remaining, 2);
    assert.strictEqual(sim.stock.origin, stock + 1);
    assert.strictEqual(sim.slots.find((s) => s.id === 'high-1').skewer, null);
    assert.strictEqual(cust.satisfaction, 80);
    assert.strictEqual(cust.patience, 46);
    assert.strictEqual(sim.cash, cash);
    assert.strictEqual(sim.stats.served, 0);
    assert.strictEqual(sim.stats.rawRejected, 1);
    assert.strictEqual(sim.stats.rawPenalty, 1);
  }

  // 收下：低价、扣满意度、不给完美/普通出餐数
  {
    const { sim, cust } = rawSim();
    const cash = sim.cash;
    Math.random = () => 0;
    const res = E.serveSkewer(sim, 'high-1', cust.id);
    Math.random = oldRandom;
    assert.ok(res.ok && res.raw && res.accepted === true && res.served === true);
    assert.strictEqual(res.price, 2);
    assert.strictEqual(cust.items[0].remaining, 1);
    assert.strictEqual(cust.satisfaction, 55);
    assert.strictEqual(sim.cash, cash + 2);
    assert.strictEqual(sim.stats.served, 1);
    assert.strictEqual(sim.stats.perfect, 0);
    assert.strictEqual(sim.stats.cooked, 0);
    assert.strictEqual(sim.stats.overdone, 0);
    assert.strictEqual(sim.stats.rawAccepted, 1);
    assert.strictEqual(sim.stats.rawPenalty, 3);
    assert.strictEqual(sim.stats.baseRevenue, 2);
  }

  // 整单都收下生肠：完成订单但拿不到小费，订单口碑仍只有 2 点
  {
    const { sim, cust } = rawSim();
    Math.random = () => 0;
    E.serveSkewer(sim, 'high-1', cust.id);
    assert.ok(E.addSkewer(sim, 'high-2', 'origin').ok);
    sim.slots.find((s) => s.id === 'high-2').skewer.doneness = 20;
    const res = E.serveSkewer(sim, 'high-2', cust.id);
    Math.random = oldRandom;
    assert.ok(res.completed);
    assert.strictEqual(res.completion.tip, 0);
    assert.strictEqual(sim.stats.tips, 0);
    assert.strictEqual(sim.stats.xp, 2);
    assert.strictEqual(sim.stats.ratingSum, 10);
    assert.strictEqual(sim.stats.rawAccepted, 2);
    assert.strictEqual(sim.stats.rawPenalty, 6);
  }

  // 压轴客人一定退回，哪怕随机数落在“接受区间”
  {
    const cc = richCampaign(500);
    cc.stats.daysWorked = 1;
    const a = makeActive(cc, 0);
    a.prepDraft = { stock: { origin: 3 } };
    E.startDay(cc, a);
    const sim = E.createSim(cc, a);
    sim.customers.push(fakeCustomer(true, 10));
    const vip = sim.customers[0];
    assert.ok(E.addSkewer(sim, 'high-1', 'origin').ok);
    sim.slots.find((s) => s.id === 'high-1').skewer.doneness = 20;
    Math.random = () => 0;
    const res = E.serveSkewer(sim, 'high-1', vip.id);
    Math.random = oldRandom;
    assert.ok(res.raw && res.accepted === false);
    assert.strictEqual(sim.stats.rawRejected, 1);
    assert.strictEqual(sim.stats.rawPenalty, 1);
  }
}

// 7c. 生肠投诉扣口碑，但不会掉回上一级
{
  const cc = richCampaign(30); // Lv.2 的最低门槛
  cc.stats.daysWorked = 1;
  const a = makeActive(cc, 0);
  a.prepDraft = { stock: { origin: 1 } };
  E.startDay(cc, a);
  const sim = E.createSim(cc, a);
  sim.stats.rawPenalty = 5;
  sim.stats.xp = 0;
  const out = E.finishDay(cc, a, sim);
  assert.strictEqual(cc.repXp, 30);
  assert.strictEqual(out.settlement.xpGain, 0);
  assert.strictEqual(E.getLevelInfo(cc.repXp).level, 2);
  assert.strictEqual(out.settlement.rawPenalty, 5);
}
{
  const cc = richCampaign(60); // Lv.2 中段，可以扣掉本级进度
  cc.stats.daysWorked = 1;
  const a = makeActive(cc, 0);
  a.prepDraft = { stock: { origin: 1 } };
  E.startDay(cc, a);
  const sim = E.createSim(cc, a);
  sim.stats.rawPenalty = 5;
  sim.stats.xp = 2;
  const out = E.finishDay(cc, a, sim);
  assert.strictEqual(cc.repXp, 57);
  assert.strictEqual(out.settlement.xpGain, -3);
}

// 8. 街坊赊货：现金不足时自动补足，不留负现金
{
  const cc = E.createCampaign();
  cc.cash = 0;
  const a = makeActive(cc, 0);
  a.prepDraft = { stock: { origin: 2 } };
  E.startDay(cc, a);
  assert.strictEqual(cc.cash, 0);
  assert.ok(cc.debt > 0);
  assert.strictEqual(a.opening.credit, cc.debt);
  assert.strictEqual(cc.debt, a.opening.totalCost);
}

// 9. 生成的事件表：固定晴天 + 3 个不重复事件 + 压轴日
for (let li = 0; li < C.locations.length; li += 1) {
  const a = makeActive(richCampaign(500), li);
  assert.strictEqual(a.events[0], 'sunny');
  assert.strictEqual(a.events[a.events.length - 1], 'vip');
  assert.strictEqual(new Set(a.events.slice(1, 4)).size, 3);
}

console.log('engine invariants: all checks passed');
