/* 启动入口与营业帧循环。 */
(function () {
  'use strict';
  const app = window.SZ.app;
  const ui = window.SZ.ui;
  const audio = window.SZ.audio;
  const E = window.SZ.engine;
  let last = null;

  function handleSimEvents(events) {
    if (!events || !events.length) return;
    events.forEach((ev) => {
      if (ev.type === 'newCustomer') {
        audio.play(ev.vip ? 'vip' : 'bell');
      } else if (ev.type === 'walkout') {
        audio.play('walkout');
        if (ev.reason === 'closed') ui.toast('收尾时间到，没等到的客人先走了。', 'warn');
        else ui.toast('有位客人等不及，走了…', 'warn');
      } else if (ev.type === 'burn') {
        audio.play('burn');
        ui.toast('一根烤肠烤糊了，火太旺啦。', 'warn');
      }
    });
  }

  function loop(ts) {
    const now = typeof ts === 'number' ? ts : performance.now();
    if (last == null) last = now;
    let dt = (now - last) / 1000;
    last = now;
    if (!Number.isFinite(dt) || dt < 0) dt = 0;
    if (dt > 0.1) dt = 0.1;

    if (app.view === 'service' && app.sim) {
      if (ui.hasModal()) {
        audio.setSizzle(0);
      } else {
        const events = E.tick(app.sim, dt);
        handleSimEvents(events);
        ui.syncService(app.sim);
        audio.setSizzle(E.getSizzleIntensity(app.sim));
        if (app.sim.ended) app.finishService();
      }
    } else {
      audio.setSizzle(0);
    }
    window.requestAnimationFrame(loop);
  }

  function boot() {
    app.init();
    last = null;
    window.requestAnimationFrame(loop);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
