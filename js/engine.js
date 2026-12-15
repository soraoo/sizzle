/* 游戏规则与当日营业模拟。纯逻辑，不碰 DOM。 */
(function () {
  'use strict';
  window.SZ = window.SZ || {};
  const C = window.SZ.CONFIG;

  function clamp(n, min, max) { return Math.max(min, Math.min(max, n)); }
  function round1(n) { return Math.round(n * 10) / 10; }
  function round2(n) { return Math.round(n * 100) / 100; }
  function randInt(min, max) { return Math.floor(Math.random() * (max - min + 1)) + min; }
  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      const t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function sumObj(obj) { return Object.keys(obj).reduce((s, k) => s + obj[k], 0); }
  function getMeal(id) { return C.meals.find((m) => m.id === id); }
  function getUpgrade(id) { return C.upgrades.find((u) => u.id === id); }
  function getLocation(index) { return C.locations[index]; }
  function emptyStats() {
    return { arrived: 0, completed: 0, walkouts: 0, forcedWalkouts: 0, served: 0, perfect: 0, cooked: 0, overdone: 0, burnt: 0, discarded: 0, placed: 0, lowMoves: 0, rawAccepted: 0, rawRejected: 0, rawPenalty: 0, baseRevenue: 0, tips: 0, xp: 0, ratingSum: 0, vipServed: 0, vipSatisfied: 0 };
  }

  function getLevelInfo(xp) {
    const levels = C.levels;
    let idx = 0;
    for (let i = 0; i < levels.length; i += 1) {
      if (xp >= levels[i].xp) idx = i;
    }
    const cur = levels[idx];
    const next = levels[idx + 1] || null;
    return {
      level: cur.level,
      name: cur.name,
      xp,
      floor: cur.xp,
      nextXp: next ? next.xp : null,
      nextLevel: next ? next.level : null,
      progress: next ? clamp((xp - cur.xp) / (next.xp - cur.xp), 0, 1) : 1
    };
  }

  function unlockedMeals(xp) {
    const level = getLevelInfo(xp).level;
    return C.meals.filter((m) => m.unlockLevel <= level).map((m) => m.id);
  }

  function getUnlocksBetween(levelA, levelB) {
    const meals = C.meals.filter((m) => m.unlockLevel > levelA && m.unlockLevel <= levelB).map((m) => m.name);
    const upgrades = C.upgrades.filter((u) => u.level > levelA && u.level <= levelB).map((u) => u.name);
    return { meals, upgrades };
  }

  function hasUpgrade(campaign, id) {
    return !!campaign && Array.isArray(campaign.upgrades) && campaign.upgrades.indexOf(id) !== -1;
  }

  function getSlots(campaign) {
    const counts = Object.assign({}, C.baseSlots);
    if (hasUpgrade(campaign, 'grill1')) counts.low += 1;
    if (hasUpgrade(campaign, 'grill2')) counts.high += 1;
    const out = [];
    C.zoneOrder.forEach((zone) => {
      for (let i = 0; i < counts[zone]; i += 1) {
        out.push({ id: zone + '-' + (i + 1), zone });
      }
    });
    return out;
  }

  function getCustomerCap(campaign) {
    return C.baseCustomerCap + (hasUpgrade(campaign, 'bench') ? 1 : 0);
  }

  function getPatienceFactor(campaign) {
    return 1 + (hasUpgrade(campaign, 'patience') ? 0.15 : 0);
  }

  function getTipRate(satisfaction) {
    if (satisfaction >= C.tip.high.min) return C.tip.high.rate;
    if (satisfaction >= C.tip.mid.min) return C.tip.mid.rate;
    return 0;
  }

  function getQuality(doneness) {
    const d = C.doneness;
    if (doneness < d.rawMax) return { key: 'raw', label: C.qualityInfo.raw.label, short: C.qualityInfo.raw.short, deduction: 0, servable: true };
    if (doneness < d.cookedMax) return { key: 'cooked', label: C.qualityInfo.cooked.label, short: C.qualityInfo.cooked.short, deduction: C.qualityInfo.cooked.deduction, servable: true };
    if (doneness < d.perfectMax) return { key: 'perfect', label: C.qualityInfo.perfect.label, short: C.qualityInfo.perfect.short, deduction: C.qualityInfo.perfect.deduction, servable: true };
    return { key: 'over', label: C.qualityInfo.over.label, short: C.qualityInfo.over.short, deduction: C.qualityInfo.over.deduction, servable: true };
  }

  function getDayInfo(campaign, active) {
    const loc = C.locations[active.locationIndex];
    const eventId = active.events[active.day - 1];
    const ev = C.events[eventId];
    const isFinalDay = active.day === loc.days;
    const isVip = !!ev.vip;
    const negated = !!(ev.negatedBy && hasUpgrade(campaign, ev.negatedBy));
    const trafficMod = negated ? 1 : ev.traffic;
    const eventName = eventId === 'vip' ? loc.vipName : ev.name;
    const vipLabel = eventId === 'vip' ? loc.vipName : C.customerTypes.vip.name;
    const firstVisit = !(campaign.cleared && campaign.cleared[active.locationIndex]);
    const orderCap = firstVisit && Array.isArray(loc.orderCaps) ? (loc.orderCaps[active.day - 1] || 2) : 2;
    const focus = firstVisit && Array.isArray(loc.dayFocus) ? (loc.dayFocus[active.day - 1] || null) : null;
    return {
      loc, eventId, ev, eventName,
      isVip, isFinalDay, negated, trafficMod,
      costMod: ev.costMod || 1,
      typeMods: ev.typeMods || {},
      flavorMods: ev.flavorMods || {},
      vipCount: isVip ? 1 : 0,
      vipLabel,
      isFirstVisit: firstVisit,
      orderCap,
      focus
    };
  }

  function getNormalTypeTable(campaign, active) {
    const loc = C.locations[active.locationIndex];
    const info = getDayInfo(campaign, active);
    let total = 0;
    const weights = {};
    Object.keys(loc.typeWeights).forEach((typeId) => {
      const w = loc.typeWeights[typeId] * (info.typeMods[typeId] || 1);
      weights[typeId] = w;
      total += w;
    });
    const out = [];
    Object.keys(weights).forEach((typeId) => {
      if (weights[typeId] > 0) out.push({ typeId, weight: weights[typeId] / total });
    });
    return out;
  }

  function avgOrderCount(typeDef, cap) {
    const limit = cap || 2;
    return typeDef.orderCounts.reduce((s, o) => s + Math.min(o.count, limit) * o.weight, 0);
  }

  function getFlavorDistribution(loc, info, unlocked, typeDef) {
    const affinity = (typeDef && typeDef.affinity) || {};
    const list = [];
    let total = 0;
    unlocked.forEach((flavorId) => {
      const base = (loc.flavorWeights[flavorId] || 0) * (info.flavorMods[flavorId] || 1) * (affinity[flavorId] || 1);
      if (base > 0) {
        list.push({ id: flavorId, weight: base });
        total += base;
      }
    });
    if (total <= 0) {
      const fallback = unlocked[0] || 'origin';
      return [{ id: fallback, weight: 1 }];
    }
    return list.map((x) => ({ id: x.id, weight: x.weight / total }));
  }

  function weightedPick(list) {
    const total = list.reduce((s, x) => s + x.weight, 0);
    if (total <= 0) return list[0] ? list[0].id : null;
    let r = Math.random() * total;
    for (let i = 0; i < list.length; i += 1) {
      r -= list[i].weight;
      if (r <= 0) return list[i].id;
    }
    return list[list.length - 1].id;
  }

  function buildForecast(campaign, active) {
    const info = getDayInfo(campaign, active);
    const loc = info.loc;
    const unlocked = unlockedMeals(campaign.repXp);
    const typeTable = getNormalTypeTable(campaign, active);
    const normalN = Math.max(1, Math.round(loc.trafficCurve[active.day - 1] * info.trafficMod));
    const minN = normalN;
    const maxN = normalN;
    const avgN = normalN;
    const avgOrder = typeTable.reduce((s, t) => s + t.weight * avgOrderCount(C.customerTypes[t.typeId], info.orderCap), 0);
    const expectedByFlavor = {};
    unlocked.forEach((f) => { expectedByFlavor[f] = 0; });

    typeTable.forEach((t) => {
      const typeDef = C.customerTypes[t.typeId];
      const items = avgN * t.weight * avgOrderCount(typeDef, info.orderCap);
      const dist = getFlavorDistribution(loc, info, unlocked, typeDef);
      dist.forEach((d) => { expectedByFlavor[d.id] = (expectedByFlavor[d.id] || 0) + items * d.weight; });
    });
    if (info.vipCount) {
      const dist = getFlavorDistribution(loc, info, unlocked, C.customerTypes.vip);
      dist.forEach((d) => {
        expectedByFlavor[d.id] = (expectedByFlavor[d.id] || 0) + (info.vipCount * 2) * d.weight;
      });
    }
    const totalExpected = Object.keys(expectedByFlavor).reduce((s, k) => s + expectedByFlavor[k], 0);
    const flavorTable = unlocked.map((id) => ({
      id,
      share: totalExpected > 0 ? expectedByFlavor[id] / totalExpected : 0,
      expected: expectedByFlavor[id] || 0
    })).sort((a, b) => b.expected - a.expected);
    const recommendation = {};
    const recFactor = info.orderCap === 1 ? 1.05 : 1.35;
    C.meals.forEach((m) => {
      if (unlocked.indexOf(m.id) === -1) return;
      const exp = expectedByFlavor[m.id] || 0;
      let rec = 0;
      if (exp > 0.05) rec = Math.ceil(exp * recFactor + 0.5);
      recommendation[m.id] = clamp(rec, 0, C.maxStockPerMeal);
    });

    return {
      info, loc, unlocked, typeTable, minN, maxN, avgN, avgOrder,
      expectedItems: avgN * avgOrder + info.vipCount * 2,
      expectedByFlavor, flavorTable, recommendation,
      vipCount: info.vipCount, vipLabel: info.vipLabel
    };
  }

  function dayForecastPreview(campaign, active) {
    return buildForecast(campaign, active);
  }

  function computeStockCost(campaign, active, stock) {
    const info = getDayInfo(campaign, active);
    let base = 0;
    C.meals.forEach((m) => {
      if (stock[m.id]) base += (Number(stock[m.id]) || 0) * m.cost;
    });
    const total = Math.round(base * info.costMod);
    return { base: Math.round(base * 100) / 100, total, costMod: info.costMod, fee: info.loc.fee, due: total + info.loc.fee };
  }

  function makeDraft(campaign, active) {
    const forecast = buildForecast(campaign, active);
    return { stock: Object.assign({}, forecast.recommendation) };
  }

  function createCampaign() {
    return {
      cash: C.startingCash,
      debt: 0,
      repXp: 0,
      upgrades: [],
      unlockedLocations: 1,
      cleared: C.locations.map(() => false),
      bestStars: C.locations.map(() => 0),
      stats: { daysWorked: 0, served: 0, perfect: 0, cooked: 0, overdone: 0, burnt: 0, walkouts: 0, ordersCompleted: 0, totalRevenue: 0, totalTips: 0, totalRefunds: 0, discarded: 0, vipServed: 0, rawAccepted: 0, rawRejected: 0 },
      flags: { prepTipSeen: false, serviceTipSeen: false, upgradeTipSeen: false, lowHeatTipSeen: false, vipTipSeen: false },
      pendingEnding: false
    };
  }

  function generateCycleEvents(location, isFirstVisit) {
    // 第一次到访使用精心安排的 3 个事件，让主题和难度按天递进；重刷时再从事件池随机。
    let middle;
    if (isFirstVisit && Array.isArray(location.firstEvents) && location.firstEvents.length >= 3) {
      middle = location.firstEvents.slice(0, 3);
    } else {
      const pool = shuffle(location.eventPool.slice());
      middle = pool.slice(0, 3);
    }
    while (middle.length < 3) middle.push('sunny');
    return ['sunny'].concat(middle, ['vip']);
  }

  function createCycle(campaign, locationIndex) {
    const loc = C.locations[locationIndex];
    const isFirstVisit = !(campaign.cleared && campaign.cleared[locationIndex]);
    const active = {
      locationIndex,
      day: 1,
      stage: 'prep',
      events: generateCycleEvents(loc, isFirstVisit),
      cycleRatings: [],
      prepDraft: null,
      opening: null,
      settlement: null,
      report: null
    };
    active.prepDraft = makeDraft(campaign, active);
    return active;
  }

  function startDay(campaign, active) {
    const info = getDayInfo(campaign, active);
    const forecast = buildForecast(campaign, active);
    const stock = {};
    C.meals.forEach((m) => {
      const raw = active.prepDraft && active.prepDraft.stock ? active.prepDraft.stock[m.id] : 0;
      stock[m.id] = clamp(Math.round(Number(raw) || 0), 0, C.maxStockPerMeal);
    });
    const totalStock = sumObj(stock);
    if (totalStock <= 0) return { error: 'empty-stock' };

    const calc = computeStockCost(campaign, active, stock);
    const totalDue = calc.due;
    let credit = 0;
    if (campaign.cash < totalDue) {
      credit = totalDue - campaign.cash;
      campaign.cash += credit;
      campaign.debt += credit;
    }
    campaign.cash -= totalDue;

    const normalCount = forecast.minN;
    const opening = {
      locationIndex: active.locationIndex,
      day: active.day,
      eventId: info.eventId,
      stock,
      stockCost: calc.total,
      fee: calc.fee,
      totalCost: totalDue,
      credit,
      costMod: calc.costMod,
      normalCount,
      orderCap: info.orderCap,
      vipCount: info.vipCount,
      vipLabel: info.vipLabel,
      unlockedMeals: forecast.unlocked.slice(),
      cashAfterOpen: campaign.cash,
      repXpBefore: campaign.repXp
    };
    active.opening = opening;
    active.settlement = null;
    active.stage = 'service';
    return opening;
  }

  function createSim(campaign, active) {
    const opening = active.opening;
    const info = getDayInfo(campaign, active);
    const loc = info.loc;
    const unlocked = opening.unlockedMeals;
    const tutorialDay = campaign.stats.daysWorked === 0 && active.locationIndex === 0 && active.day === 1;
    const tune = C.tutorialTuning;
    const typeTable = getNormalTypeTable(campaign, active);
    const typeDist = {};
    typeTable.forEach((t) => {
      typeDist[t.typeId] = getFlavorDistribution(loc, info, unlocked, C.customerTypes[t.typeId]);
    });
    const vipDist = getFlavorDistribution(loc, info, unlocked, C.customerTypes.vip);
    const slots = getSlots(campaign).map((s) => ({ id: s.id, zone: s.zone, skewer: null }));
    const sim = {
      opening,
      locationIndex: active.locationIndex,
      location: loc,
      eventId: opening.eventId,
      info,
      day: active.day,
      duration: loc.duration,
      elapsed: 0,
      windowEnded: false,
      closeRemaining: C.closeGrace,
      stock: Object.assign({}, opening.stock),
      slots,
      capacity: getCustomerCap(campaign),
      patienceFactor: getPatienceFactor(campaign) * (tutorialDay ? tune.patienceScale : 1),
      orderCap: opening.orderCap || info.orderCap || 2,
      tutorialDay,
      arrivalScale: tutorialDay ? tune.intervalScale : 1,
      customers: [],
      nextCustomerId: 1,
      nextSkewerId: 1,
      normalRemaining: opening.normalCount,
      normalCount: opening.normalCount,
      vipCount: opening.vipCount,
      vipAt: C.vipAt,
      vipTriggered: false,
      vipPending: false,
      vipSpawned: false,
      vipLabel: opening.vipLabel,
      normalCountSoFar: 0,
      arrivalTimer: tutorialDay ? tune.firstArrival : 1.6,
      heldSkewerId: null,
      typeTable,
      typeDist,
      vipDist,
      unlocked,
      upgrades: { thermo: hasUpgrade(campaign, 'thermo'), neon: hasUpgrade(campaign, 'neon') },
      stats: emptyStats(),
      cash: opening.cashAfterOpen,
      ended: false,
      endReason: null
    };
    return sim;
  }

  function activeCount(sim) { return sim.customers.length; }

  function createCustomer(sim, typeDef, vip) {
    let count;
    if (vip) {
      count = typeDef.orderCounts[0].count;
    } else {
      count = Number(weightedPick(typeDef.orderCounts.map((o) => ({ id: String(o.count), weight: o.weight }))));
      count = Math.min(count, sim.orderCap || 2);
    }
    const dist = vip ? sim.vipDist : (sim.typeDist[typeDef.id] || sim.vipDist);
    const rawItems = [];
    for (let i = 0; i < count; i += 1) rawItems.push(weightedPick(dist) || sim.unlocked[0] || 'origin');
    const map = {};
    rawItems.forEach((f) => { map[f] = (map[f] || 0) + 1; });
    const items = C.meals.filter((m) => map[m.id]).map((m) => ({ flavor: m.id, qty: map[m.id], remaining: map[m.id] }));
    const maxPatience = typeDef.patience * sim.patienceFactor;
    const orderTotal = items.reduce((s, it) => s + getMeal(it.flavor).price * it.qty, 0);
    return {
      id: sim.nextCustomerId++,
      typeId: typeDef.id,
      name: vip ? sim.vipLabel : typeDef.name,
      vip: !!vip,
      items,
      patience: maxPatience,
      maxPatience,
      satisfaction: 100,
      orderTotal,
      orderCount: items.reduce((s, it) => s + it.qty, 0),
      arrivedAt: sim.elapsed
    };
  }

  function spawnNormal(sim) {
    let type = weightedPick(sim.typeTable.map((t) => ({ id: t.typeId, weight: t.weight })));
    if (!type) type = sim.typeTable[0].typeId;
    const typeDef = C.customerTypes[type];
    const c = createCustomer(sim, typeDef, false);
    sim.customers.push(c);
    sim.stats.arrived += 1;
    sim.normalCountSoFar += 1;
    return c;
  }

  function spawnVipCustomer(sim) {
    const c = createCustomer(sim, C.customerTypes.vip, true);
    c.name = sim.vipLabel;
    sim.customers.push(c);
    sim.stats.arrived += 1;
    sim.vipSpawned = true;
    return c;
  }

  function removeCustomer(sim, customerId) {
    const idx = sim.customers.findIndex((c) => c.id === customerId);
    if (idx === -1) return null;
    return sim.customers.splice(idx, 1)[0];
  }

  function walkoutCustomer(sim, customer, events, reason) {
    removeCustomer(sim, customer.id);
    sim.stats.walkouts += 1;
    if (reason === 'closed') sim.stats.forcedWalkouts += 1;
    // ratingSum += 0：跑单在日评分里按 0 分计
    if (events) events.push({ type: 'walkout', customerId: customer.id, reason, vip: customer.vip });
  }

  function addSkewer(sim, slotId, flavor) {
    const slot = sim.slots.find((s) => s.id === slotId);
    if (!slot) return { ok: false, reason: 'slot-missing' };
    if (slot.skewer) return { ok: false, reason: 'occupied' };
    if (!sim.stock[flavor] || sim.stock[flavor] <= 0) return { ok: false, reason: 'empty-stock' };
    if (sim.windowEnded) { /* 收尾阶段仍可继续烤制，但不能再补货；这里只是允许用已有库存 */ }
    sim.stock[flavor] -= 1;
    const sk = { id: sim.nextSkewerId++, flavor, doneness: 0, placedAt: sim.elapsed };
    slot.skewer = sk;
    sim.stats.placed += 1;
    return { ok: true, slotId, flavor, skewer: sk };
  }

  function findSlotBySkewer(sim, skewerId) {
    return sim.slots.find((s) => s.skewer && s.skewer.id === skewerId) || null;
  }

  function moveSkewer(sim, fromSlotId, toSlotId) {
    const from = sim.slots.find((s) => s.id === fromSlotId);
    const to = sim.slots.find((s) => s.id === toSlotId);
    if (!from || !to) return { ok: false, reason: 'slot-missing' };
    if (!from.skewer) return { ok: false, reason: 'empty-source' };
    if (from.id === to.id) return { ok: true, same: true };
    if (to.skewer) return { ok: false, reason: 'occupied' };
    to.skewer = from.skewer;
    from.skewer = null;
    if (to.zone === 'low') sim.stats.lowMoves += 1;
    return { ok: true, flavor: to.skewer.flavor };
  }

  function discardSkewer(sim, slotId) {
    const slot = sim.slots.find((s) => s.id === slotId);
    if (!slot) return { ok: false, reason: 'slot-missing' };
    if (!slot.skewer) return { ok: false, reason: 'empty-source' };
    slot.skewer = null;
    sim.stats.discarded += 1;
    return { ok: true };
  }

  function serveSkewer(sim, slotId, customerId) {
    const slot = sim.slots.find((s) => s.id === slotId);
    const customer = sim.customers.find((c) => c.id === customerId);
    if (!slot || !slot.skewer || !customer) return { ok: false, reason: 'gone' };
    const quality = getQuality(slot.skewer.doneness);
    const item = customer.items.find((it) => it.flavor === slot.skewer.flavor && it.remaining > 0);
    if (!item) return { ok: false, reason: 'wrong-flavor', quality };
    const meal = getMeal(slot.skewer.flavor);
    const flavor = slot.skewer.flavor;
    const doneness = slot.skewer.doneness;
    const raw = quality.key === 'raw';
    let price = meal.price;
    let satisfactionLoss = quality.deduction;

    // 生肠也可以上桌：顾客可能勉强收下，也可能当场退回。
    if (raw) {
      const cfg = C.rawServe;
      const chance = cfg.acceptChance[customer.vip ? 'vip' : customer.typeId];
      const acceptChance = chance == null ? cfg.acceptChance.default : chance;
      const accepted = Math.random() < acceptChance;
      if (!accepted) {
        slot.skewer = null;
        // 生肠被退回生肠盒，可以重新烤；顾客不满、耐心下降，并扣口碑。
        sim.stock[flavor] = (sim.stock[flavor] || 0) + 1;
        customer.satisfaction = clamp(customer.satisfaction - cfg.rejected.satisfactionLoss, 0, 100);
        customer.patience = Math.max(0, customer.patience - cfg.rejected.patienceLoss);
        sim.stats.rawRejected += 1;
        sim.stats.rawPenalty += cfg.rejected.reputationLoss;
        return {
          ok: true,
          served: false,
          completed: false,
          completion: null,
          raw: true,
          accepted: false,
          returned: true,
          quality,
          price: 0,
          rawPrice: 0,
          satisfactionLoss: cfg.rejected.satisfactionLoss,
          patienceLoss: cfg.rejected.patienceLoss,
          flavor,
          doneness,
          customerId,
          customerName: customer.name,
          vip: !!customer.vip
        };
      }
      price = Math.max(1, Math.round(meal.price * cfg.accepted.priceRate));
      satisfactionLoss = cfg.accepted.satisfactionLoss;
      sim.stats.rawAccepted += 1;
      sim.stats.rawPenalty += cfg.accepted.reputationLoss;
    }

    slot.skewer = null;
    item.remaining -= 1;
    customer.satisfaction = clamp(customer.satisfaction - satisfactionLoss, 0, 100);
    sim.stats.served += 1;
    if (quality.key === 'perfect') sim.stats.perfect += 1;
    else if (quality.key === 'cooked') sim.stats.cooked += 1;
    else if (quality.key === 'over') sim.stats.overdone += 1;
    sim.stats.baseRevenue += price;
    sim.cash += price;
    const completed = customer.items.every((it) => it.remaining === 0);
    let completion = null;
    if (completed) {
      const sat = clamp(customer.satisfaction, 0, 100);
      sim.stats.completed += 1;
      sim.stats.ratingSum += sat;
      let tipRate = getTipRate(sat);
      if (customer.vip && sat >= C.tip.high.min) tipRate *= 2;
      if (sim.upgrades.neon) tipRate *= 1.5;
      const tip = Math.round(customer.orderTotal * tipRate);
      sim.stats.tips += tip;
      sim.cash += tip;
      let xp = C.repGain.perOrder;
      if (sat >= C.tip.high.min) xp += C.repGain.perfectExtra;
      if (customer.vip && sat >= C.tip.high.min) xp += C.repGain.vipExtra;
      sim.stats.xp += xp;
      if (customer.vip) {
        sim.stats.vipServed += 1;
        if (sat >= C.tip.high.min) sim.stats.vipSatisfied += 1;
      }
      removeCustomer(sim, customer.id);
      completion = { tip, xp, tipRate, satisfaction: sat };
    }
    return {
      ok: true,
      served: true,
      completed,
      completion,
      raw,
      accepted: raw ? true : undefined,
      quality,
      price,
      flavor,
      doneness,
      customerId,
      customerName: customer.name,
      vip: !!customer.vip
    };
  }

  function getSizzleIntensity(sim) {
    let count = 0;
    let hot = 0;
    sim.slots.forEach((s) => {
      if (s.skewer && s.skewer.id !== sim.heldSkewerId) {
        count += 1;
        if (s.zone === 'high') hot += 1;
        else if (s.zone === 'medium') hot += 0.5;
      }
    });
    return clamp(count * 0.11 + hot * 0.06 + (count > 0 ? 0.08 : 0), 0, 0.85);
  }

  function tick(sim, dt) {
    if (sim.ended) return [];
    const events = [];
    const d = C.doneness;
    const thermo = sim.upgrades.thermo;

    sim.elapsed += dt;

    // 1. 烤肠熟度
    sim.slots.forEach((slot) => {
      if (!slot.skewer) return;
      let sk = slot.skewer;
      // 拿在手里/拖拽中的烤肠离开火面：暂停火候，不继续变熟，也不会烤糊。
      if (sk.id === sim.heldSkewerId) return;
      const zone = C.zones[slot.zone];
      let nextD = sk.doneness;
      if (slot.zone === 'low' && thermo && sk.doneness >= d.cookedMax) {
        nextD = sk.doneness;
      } else {
        nextD = sk.doneness + zone.rate * dt;
        if (slot.zone === 'low' && thermo && nextD >= d.cookedMax) nextD = d.cookedMax;
      }
      sk.doneness = nextD;
      if (nextD >= d.burntAt) {
        slot.skewer = null;
        sim.stats.burnt += 1;
        events.push({ type: 'burn', slotId: slot.id, zone: slot.zone, flavor: sk.flavor });
      }
    });

    // 2. 顾客耐心
    for (let i = sim.customers.length - 1; i >= 0; i -= 1) {
      const c = sim.customers[i];
      c.patience -= dt;
      if (c.patience <= 0) {
        walkoutCustomer(sim, c, events, 'patience');
      }
    }

    // 3. 来客计时：只有有空位、且没有压轴客人正在等位时才推进
    const cap = sim.capacity;
    const windowOpen = sim.elapsed < sim.duration;

    if (!sim.windowEnded && windowOpen) {
      // 压轴客人：准时到门口；若普通客人已经全部来齐且场上清空，可以提前登场。
      // 客满时先等位，等位期间不计耐心，普通客人也暂停进场。
      if (sim.vipCount > 0 && !sim.vipSpawned && !sim.vipTriggered) {
        const allNormalArrived = sim.normalRemaining <= 0;
        if (sim.elapsed >= sim.duration * sim.vipAt || (allNormalArrived && sim.customers.length === 0)) {
          sim.vipTriggered = true;
          sim.vipPending = true;
        }
      }
      if (sim.vipPending) {
        if (activeCount(sim) < cap) {
          const c = spawnVipCustomer(sim);
          sim.vipPending = false;
          events.push({ type: 'newCustomer', customerId: c.id, vip: true });
        }
      } else if (sim.normalRemaining > 0 && activeCount(sim) < cap) {
        sim.arrivalTimer -= dt;
        if (sim.arrivalTimer <= 0) {
          const c = spawnNormal(sim);
          sim.normalRemaining -= 1;
          const interval = sim.location.arrival;
          sim.arrivalTimer = (interval[0] + Math.random() * (interval[1] - interval[0])) * (sim.arrivalScale || 1);
          events.push({ type: 'newCustomer', customerId: c.id, vip: false });
        }
      }

      // 所有该来的客人都来齐并清场后，不必干等营业计时走完。
      const vipStillToCome = sim.vipCount > 0 && !sim.vipSpawned;
      if (sim.normalRemaining <= 0 && !vipStillToCome && !sim.vipPending && sim.customers.length === 0) {
        sim.windowEnded = true;
        sim.ended = true;
        sim.endReason = 'done';
        events.push({ type: 'ended' });
        return events;
      }
    } else if (!sim.windowEnded && !windowOpen) {
      // 营业时间到：普通客人停止进场；压轴客人如果还没到，也会在这时进入等位/入座流程
      sim.windowEnded = true;
      sim.closeRemaining = C.closeGrace;
      sim.normalRemaining = 0;
      sim.arrivalTimer = 0;
      if (sim.vipCount > 0 && !sim.vipSpawned) {
        sim.vipTriggered = true;
        sim.vipPending = true;
      }
    }

    // 4. 收尾：时间到后，普通客人最多再给 12 秒；压轴客人不受强制清场影响
    if (sim.windowEnded) {
      if (sim.closeRemaining > 0) sim.closeRemaining = Math.max(0, sim.closeRemaining - dt);
      if (sim.vipPending && activeCount(sim) < cap) {
        const c = spawnVipCustomer(sim);
        sim.vipPending = false;
        events.push({ type: 'newCustomer', customerId: c.id, vip: true });
      }
      if (sim.closeRemaining <= 0) {
        const toRemove = sim.customers.filter((c) => !c.vip).slice();
        toRemove.forEach((c) => walkoutCustomer(sim, c, events, 'closed'));
      }
    }

    // 5. 结束条件：来客阶段结束、场上没人、也没有压轴客人在等位
    if (sim.windowEnded && sim.customers.length === 0 && !sim.vipPending) {
      sim.ended = true;
      sim.endReason = 'done';
      events.push({ type: 'ended' });
    }

    return events;
  }

  function chooseQuip(sim, stats) {
    let pool;
    if (stats.rawRejected > 0) pool = C.quips.rawRejected;
    else if (stats.rawAccepted > 0) pool = C.quips.rawAccepted;
    else if (stats.vipSatisfied > 0) pool = C.quips.vip;
    else if (stats.walkouts > 0) pool = C.quips.walkout;
    else if (stats.burnt > 0) pool = C.quips.burnt;
    else if (stats.served > 0 && stats.perfect / stats.served >= 0.8) pool = C.quips.perfect;
    else pool = C.quips.normal;
    return pick(pool);
  }

  function finishDay(campaign, active, sim) {
    const loc = C.locations[active.locationIndex];
    const opening = active.opening;
    const st = sim.stats;
    const stats = Object.assign({}, st);

    // 未售出生肠回收
    let salvageBase = 0;
    C.meals.forEach((m) => {
      salvageBase += (sim.stock[m.id] || 0) * m.cost;
    });
    const salvageRate = hasUpgrade(campaign, 'fridge') ? 1 : 0.5;
    const refund = Math.round(salvageBase * opening.costMod * salvageRate);

    // 口碑与等级：生肠投诉会扣口碑，但不会掉回上一级
    const xpBefore = campaign.repXp;
    const levelBefore = getLevelInfo(xpBefore);
    const xpNet = stats.xp - (stats.rawPenalty || 0);
    campaign.repXp = Math.max(levelBefore.floor, xpBefore + xpNet);
    const xpApplied = campaign.repXp - xpBefore;
    const levelAfter = getLevelInfo(campaign.repXp);
    const newUnlocks = getUnlocksBetween(levelBefore.level, levelAfter.level);

    // 现金
    campaign.cash = sim.cash + refund;
    const repay = Math.min(campaign.debt, campaign.cash);
    campaign.cash -= repay;
    campaign.debt -= repay;

    const ratingAvg = stats.arrived > 0 ? stats.ratingSum / stats.arrived : 0;
    const stars = round2(ratingAvg / 20);
    const net = stats.baseRevenue + stats.tips + refund - opening.totalCost;

    // 汇总到生涯统计
    const life = campaign.stats;
    life.daysWorked += 1;
    life.served += stats.served;
    life.perfect += stats.perfect;
    life.cooked += stats.cooked;
    life.overdone += stats.overdone;
    life.burnt += stats.burnt;
    life.walkouts += stats.walkouts;
    life.ordersCompleted += stats.completed;
    life.totalRevenue += stats.baseRevenue + stats.tips;
    life.totalTips += stats.tips;
    life.totalRefunds += refund;
    life.discarded += stats.discarded;
    life.vipServed += stats.vipServed;
    life.rawAccepted = (life.rawAccepted || 0) + stats.rawAccepted;
    life.rawRejected = (life.rawRejected || 0) + stats.rawRejected;

    // 每日评分和地点报告
    if (!Array.isArray(active.cycleRatings)) active.cycleRatings = [];
    active.cycleRatings.push(stars);
    active.cycleRatings = active.cycleRatings.slice(-loc.days);
    let report = null;
    if (active.day === loc.days) {
      const cycleRatings = active.cycleRatings.slice();
      const cycleStar = round2(cycleRatings.reduce((s, x) => s + x, 0) / cycleRatings.length);
      const previousBest = campaign.bestStars[active.locationIndex] || 0;
      const wasCleared = !!(campaign.cleared && campaign.cleared[active.locationIndex]);
      const bestStar = Math.max(previousBest, cycleStar);
      campaign.bestStars[active.locationIndex] = bestStar;
      if (!campaign.cleared) campaign.cleared = C.locations.map(() => false);
      campaign.cleared[active.locationIndex] = true;
      campaign.unlockedLocations = Math.max(campaign.unlockedLocations, Math.min(C.locations.length, active.locationIndex + 2));
      const nextIndex = active.locationIndex + 1 < C.locations.length ? active.locationIndex + 1 : null;
      report = {
        locationIndex: active.locationIndex,
        ratings: cycleRatings,
        cycleStar,
        previousBest,
        bestStar,
        newBest: cycleStar > previousBest,
        firstClear: !wasCleared,
        nextIndex,
        unlockedLocations: campaign.unlockedLocations
      };
      if (nextIndex !== null) {
        campaign.unlockedLocations = Math.max(campaign.unlockedLocations, nextIndex + 1);
      }
    }

    const settlement = {
      day: active.day,
      locationIndex: active.locationIndex,
      eventId: opening.eventId,
      eventName: sim.info.eventName,
      vip: opening.vipCount > 0,
      duration: loc.duration,
      arrived: stats.arrived,
      completed: stats.completed,
      walkouts: stats.walkouts,
      forcedWalkouts: stats.forcedWalkouts,
      served: stats.served,
      perfect: stats.perfect,
      cooked: stats.cooked,
      overdone: stats.overdone,
      rawAccepted: stats.rawAccepted,
      rawRejected: stats.rawRejected,
      rawPenalty: stats.rawPenalty,
      burnt: stats.burnt,
      discarded: stats.discarded,
      baseRevenue: stats.baseRevenue,
      tips: stats.tips,
      refund,
      stockCost: opening.stockCost,
      fee: opening.fee,
      totalCost: opening.totalCost,
      net,
      ratingAvg: round1(ratingAvg),
      stars,
      xpGain: xpApplied,
      xpBefore: xpBefore,
      xpAfter: campaign.repXp,
      levelBefore: levelBefore.level,
      levelAfter: levelAfter.level,
      newUnlocks,
      repay,
      cashAfter: campaign.cash,
      debtAfter: campaign.debt,
      quip: chooseQuip(sim, stats)
    };

    return { settlement, report };
  }

  function buyUpgrade(campaign, id) {
    const upgrade = getUpgrade(id);
    if (!upgrade) return { ok: false, reason: 'missing' };
    if (hasUpgrade(campaign, id)) return { ok: false, reason: 'owned' };
    if (getLevelInfo(campaign.repXp).level < upgrade.level) return { ok: false, reason: 'locked' };
    if (campaign.cash < upgrade.cost) return { ok: false, reason: 'poor' };
    campaign.cash -= upgrade.cost;
    campaign.upgrades.push(id);
    return { ok: true, upgrade };
  }

  function getEnding(campaign) {
    const total = campaign.bestStars.reduce((s, x) => s + x, 0);
    return Object.assign({ total: round2(total) }, C.endings.find((e) => total >= e.min) || C.endings[C.endings.length - 1]);
  }

  function getTotalStars(campaign) {
    return round2(campaign.bestStars.reduce((s, x) => s + x, 0));
  }

  window.SZ.engine = {
    clamp, round1, round2,
    getLevelInfo, unlockedMeals, getUnlocksBetween, hasUpgrade,
    getSlots, getCustomerCap, getPatienceFactor, getTipRate, getQuality,
    getDayInfo, getNormalTypeTable, avgOrderCount, getFlavorDistribution,
    buildForecast, dayForecastPreview, computeStockCost, makeDraft,
    createCampaign, generateCycleEvents, createCycle, startDay, createSim,
    addSkewer, moveSkewer, findSlotBySkewer, discardSkewer, serveSkewer,
    getSizzleIntensity, tick, finishDay, buyUpgrade,
    getEnding, getTotalStars,
    activeCount
  };
})();
