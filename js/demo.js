/* demo.js — board demo only. One phone, several made-up people: pick one, the app opens as that person, already signed in.
   Nothing here exists in the real app. Data and names are fictional. */
(function () {
  'use strict';
  const D = window.WASL_DEMO;
  if (!D || !D.personas || !D.personas.length) return;
  const KEY = 'waslDemoPerson';
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const personOf = (id) => D.personas.find((p) => p.id === id);
  const stored = () => { try { return localStorage.getItem(KEY); } catch (e) { return null; } };

  // the person's phone data (as it was when the demo was built) goes into the phone's own storage
  function putPhone(p) {
    return new Promise((res, rej) => {
      const r = indexedDB.open('alasala-offline', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('kv');
      r.onerror = () => rej(r.error);
      r.onsuccess = () => {
        const db = r.result, t = db.transaction('kv', 'readwrite'), s = t.objectStore('kv');
        s.put(p.kv.meta, 'meta'); s.put(p.kv.vault, 'vault');
        t.oncomplete = () => { db.close(); res(); };
        t.onerror = () => rej(t.error);
      };
    });
  }

  const css = document.createElement('style');
  css.textContent = `
    #offTabWarn,#offForgot,#offForgotNote{display:none!important}
    #dmPick{position:fixed;inset:0;z-index:2147483000;background:linear-gradient(160deg,#10231b,#1e382b 55%,#0f172a);display:flex;align-items:center;justify-content:center;padding:18px;overflow:auto;font-family:Tajawal,sans-serif;color:#fff;direction:rtl}
    #dmPick .box{width:100%;max-width:420px;margin:auto}
    #dmPick h1{font-size:22px;font-weight:900;margin:0 0 6px;text-align:center}
    #dmPick p.s{font-size:13px;color:#fde68a;text-align:center;margin:0 0 18px;line-height:1.8}
    #dmPick button.c{display:flex;width:100%;align-items:center;justify-content:space-between;gap:10px;background:rgba(255,255,255,.1);border:1.5px solid rgba(253,230,138,.45);border-radius:18px;padding:14px 16px;margin:0 0 10px;color:#fff;font-family:inherit;cursor:pointer;direction:ltr}
    #dmPick button.c:active{background:rgba(253,230,138,.25)}
    #dmPick .n{font-size:18px;font-weight:900}
    #dmPick .t{font-size:14px;font-weight:700;color:#fde68a;letter-spacing:.04em}
    #dmPick .x{display:block;margin:14px auto 0;background:none;border:0;color:#cbd5e1;font:700 13px Tajawal,sans-serif;text-decoration:underline;cursor:pointer}
    #dmBar{position:fixed;left:8px;bottom:8px;opacity:.9;z-index:2147482000;display:flex;align-items:center;gap:6px;background:rgba(15,23,42,.88);color:#fff;border-radius:999px;padding:4px 10px;font:700 11px Tajawal,sans-serif;direction:ltr;box-shadow:0 4px 14px rgba(0,0,0,.4);cursor:pointer;border:1px solid rgba(253,230,138,.6)}
    #dmBar b{color:#fde68a}
    #dmCover{position:fixed;inset:0;z-index:2147481000;background:linear-gradient(160deg,#10231b,#1e382b 55%,#0f172a);display:flex;align-items:center;justify-content:center;color:#fde68a;font:700 15px Tajawal,sans-serif;direction:rtl}
    #dmBar .sw{font-size:15px;line-height:1}
  `;
  document.head.appendChild(css);

  function picker(canClose) {
    const cur = stored();
    const el = document.createElement('div'); el.id = 'dmPick';
    el.innerHTML = '<div class="box"><h1>وصل — نسخة تجريبية</h1><p class="s">أسماء وبيانات وهمية للعرض فقط.<br>اختر شخصاً لتفتح التطبيق بصلاحياته.</p>' +
      D.personas.map((p) => '<button class="c" data-id="' + esc(p.id) + '"><span class="n">' + esc(p.name) + '</span><span class="t">' + esc(p.title) + '</span></button>').join('') +
      (canClose && cur ? '<button class="x" id="dmX">رجوع</button>' : '') + '</div>';
    document.body.appendChild(el);
    el.querySelectorAll('button.c').forEach((b) => {
      b.onclick = async () => {
        const p = personOf(b.getAttribute('data-id'));
        b.disabled = true;
        try { await putPhone(p); localStorage.setItem(KEY, p.id); sessionStorage.setItem('waslDemoLoaded:' + p.id, '1'); } catch (e) { /* shown below */ }
        location.reload();
      };
    });
    const x = el.querySelector('#dmX'); if (x) x.onclick = () => el.remove();
  }

  function bar(p) {
    const b = document.createElement('div'); b.id = 'dmBar';
    b.innerHTML = '<b>' + esc(p.name) + '</b><span class="sw">⇄</span>';
    b.onclick = () => { if (!document.getElementById('dmPick')) picker(true); };
    document.body.appendChild(b);
  }

  // the sign-in screen is never shown: a plain cover stays up until the person is in
  function cover(on) {
    let c = document.getElementById('dmCover');
    if (on && !c) { c = document.createElement('div'); c.id = 'dmCover'; c.textContent = 'جارٍ الفتح…'; document.body.appendChild(c); }
    else if (!on && c) c.remove();
  }
  const signedIn = () => typeof AppState !== 'undefined' && !!AppState.currentUser;

  // signed in at once: the person's code is typed by this page, nobody sees it
  function autoLogin() {
    let busy = false, waited = 0;
    cover(true);
    setInterval(() => {
      if (document.getElementById('dmPick')) { cover(false); return; }
      if (signedIn()) { waited = 0; cover(false); return; }
      if (++waited < 50) cover(true); else cover(false);   // never a cover for ever
      if (busy) return;
      const scr = document.getElementById('loginScreen'), pin = document.getElementById('loginPinInput'), em = document.getElementById('loginEmailInput');
      if (!scr || !pin || !em || !em.value || scr.classList.contains('hidden') || scr.offsetParent === null) return;
      if (typeof window.submitEmailPinLogin !== 'function') return;
      busy = true; pin.value = D.pin;
      try { window.submitEmailPinLogin(); } catch (e) { /* retried below */ }
      setTimeout(() => { busy = false; }, 5000);
    }, 600);
  }

  // ---------------------------------------------------------------- simulated phone-to-phone exchange
  // The sync button opens these screens instead of the real ones: same look, nothing is really sent or received
  // (no other phone, no station, no network). A fake file can be saved («أو تنزيل الملف» only). Every screen says it is a
  // simulation. v1.47.2: from afar, the screens of the Android app (croc inside the app), nothing downloaded.
  const SIM = (function () {
    let layer = null, qr = null, timers = [], pending = 3;
    const $ = (s) => (layer ? layer.querySelector(s) : null);
    const other = () => { const i = D.personas.findIndex((p) => p.id === stored()); return D.personas[(i + 1) % D.personas.length].name; };
    const NOTE = '<div style="background:#fef3c7;color:#92400e;border-radius:12px;padding:8px 10px;font-size:12px;font-weight:700;margin:8px 0;line-height:1.7">محاكاة للعرض: لا يوجد هاتف آخر ولا اتصال حقيقي.</div>';
    const ICQR = '<svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM20 14v.01M14 20h3M20 17v4"/></svg>';
    const ICNET = '<svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/></svg>';
    const WORDS = 'river-moon-apple';
    const stamp = () => { const d = new Date(), p = (n) => String(n).padStart(2, '0'); return d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + '-' + p(d.getHours()) + p(d.getMinutes()); };
    const fname = (k) => 'wasl-' + k + '-' + stamp() + '.txt';
    function fakeText() { let t = 'WU1.demo.'; const a = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'; for (let i = 0; i < 1500; i++) t += a[Math.floor(Math.random() * a.length)]; return t; }
    function stopAll() { timers.forEach(clearTimeout); timers.forEach(clearInterval); timers = []; if (qr) { try { qr.stop(); } catch (e) { /* stopped */ } qr = null; } }
    function paint(html) {
      stopAll();
      if (!layer) { layer = document.createElement('div'); layer.id = 'offLayer'; document.body.appendChild(layer); }
      layer.innerHTML = '<div class="oc">' + html + '</div>'; layer.scrollTop = 0;
      const x = $('#smX'); if (x) x.onclick = close;
    }
    function close() { stopAll(); if (layer) { layer.remove(); layer = null; } }
    const X = '<button class="x" id="smX">×</button>';
    const step = (n, on, body) => '<div style="display:flex;gap:10px;align-items:flex-start;margin:10px 0"><span style="flex:0 0 26px;height:26px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:13px;' + (on ? 'background:#047857;color:#fff' : 'background:#e2e8f0;color:#475569') + '">' + n + '</span><div style="flex:1">' + body + '</div></div>';
    function saveFake(kind) {
      const name = fname(kind);
      const url = URL.createObjectURL(new Blob(['WASL — ملف تجريبي للعرض فقط. لا يحتوي أي بيانات.\n' + fakeText() + '\n'], { type: 'text/plain' }));
      const a = document.createElement('a'); a.href = url; a.download = name; a.style.display = 'none'; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
      const m = $('#smFileMsg'); if (m) { m.style.display = 'block'; m.textContent = 'حُفظ الملف في مجلد التنزيلات باسم ' + name + '. أرسله من مدير الملفات أو من أي تطبيق.'; }
    }
    function home() {
      paint(X + '<h2>المزامنة</h2>' + NOTE + '<p>تحيينات لم تُرسل بعد: <b>' + pending + '</b></p><button class="ob" id="smSend">📤 إرسال</button><button class="ob" id="smRead">📥 استلام</button>');
      $('#smSend').onclick = send; $('#smRead').onclick = read;
    }
    function done(title, text) {
      paint(X + '<h2>' + title + ' ✓</h2>' + NOTE + '<p>' + text + '</p><button class="ob" id="smOk">إغلاق</button><button class="ob l" id="smBack">رجوع إلى المزامنة</button>');
      $('#smOk').onclick = close; $('#smBack').onclick = home;
    }
    // ---- send
    function send() {
      paint(X + '<h2>إرسال تحييناتك</h2>' + NOTE + '<p>اختر طريقة الإرسال:</p><div class="ways"><button type="button" class="way" id="smWayQR">' + ICQR + '<span>الإرسال عن قرب QR Code</span><small>وجهاً لوجه</small></button><button type="button" class="way" id="smWayNet">' + ICNET + '<span>الإرسال عن بعد</span><small>بين مكانين بعيدين</small></button></div>' +
        '<div id="smQRBox" style="display:none"><p style="margin:10px 0 4px">اترك الهاتف ثابتاً حتى يكتمل. الشاشة بأعلى إضاءة، ويقرّب الهاتف الآخر قليلاً.</p><div id="smQR"></div><button class="ob g" id="smQRdone">الهاتف الآخر قرأ الرمز (محاكاة)</button></div>' +
        '<button type="button" class="lnk" id="smSave">أو تنزيل الملف</button><div id="smFileMsg" class="note" style="display:none"></div><button class="ob l" id="smToRead">التالي: استلام</button>');
      let started = false;
      $('#smWayQR').onclick = () => {
        const box = $('#smQRBox'), on = box.style.display === 'none'; box.style.display = on ? 'block' : 'none'; $('#smWayQR').classList.toggle('on', on);
        if (on && !started && window.QRUI) { started = true; qr = window.QRUI.player($('#smQR'), fakeText(), { chunk: 240, fps: 4, sizes: false }); }
      };
      $('#smQRdone').onclick = () => { pending = 0; done('تمّ الإرسال', 'وصلت تحييناتك إلى <b>' + other() + '</b>.'); };
      $('#smWayNet').onclick = sendFar;
      $('#smSave').onclick = () => saveFake('send');
      $('#smToRead').onclick = read;
    }
    // v1.47.2: from afar, the screens of the Android app (croc inside the app): the words, «أرسلتُ الكلمات», then
    // «لا تخرج من هذه الشاشة حتى يصل الملف». Nothing is downloaded, nothing leaves this page.
    const COPY_ICON = '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2.5"/><path d="M5 15H4.5A1.5 1.5 0 0 1 3 13.5v-9A1.5 1.5 0 0 1 4.5 3h9A1.5 1.5 0 0 1 15 4.5V5"/></svg>';
    const COPIED_ICON = '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
    const later = (ms, f) => timers.push(setTimeout(f, ms));
    function sendFar() {
      paint(X + '<h2>إرسال عن بعد</h2>' + NOTE +
        '<p style="margin:10px 0 0;font-weight:800">أرسل هذه الكلمات إلى الشخص:</p>' +
        '<div class="code" id="smCode" style="font-size:24px;letter-spacing:1px" dir="ltr">' + WORDS.replace(/-/g, ' - ') + '</div>' +
        '<button class="ob l" id="smCopy" style="margin:0;display:flex;align-items:center;justify-content:center;gap:7px">' + COPY_ICON + '<span>نسخ الكلمات</span></button>' +
        '<p style="font-size:12.5px;color:#475569;margin:10px 0 0">برسالة أو مكالمة، ثم ارجع إلى هنا.</p>' +
        '<button class="ob" id="smSent">أرسلتُ الكلمات</button>');
      $('#smCopy').onclick = async () => { try { await navigator.clipboard.writeText(WORDS); } catch (e) { /* the words stay on screen */ } $('#smCopy').innerHTML = COPIED_ICON + '<span>نُسخت</span>'; };
      $('#smSent').onclick = sendGo;
    }
    function sendGo() {
      paint(X + '<h2>إرسال عن بعد</h2>' + NOTE +
        '<div class="stay" id="smStay">لا تخرج من هذه الشاشة حتى يصل الملف.</div>' +
        '<div id="smState" class="note">جارٍ الاتصال…</div>' +
        '<p id="smWordsLine" style="font-size:12.5px;color:#475569;margin:8px 0 0">الكلمات: <b dir="ltr">' + WORDS.replace(/-/g, ' ') + '</b></p>' +
        '<button class="ob" id="smDone" style="display:none">تمّ</button>');
      const state = (t, ok) => { const e = $('#smState'); if (e) { e.textContent = t; e.style.background = ok ? '#f0fdf4' : ''; e.style.color = ok ? '#166534' : ''; } };
      later(1200, () => state('في انتظار أن يكتب الكلمات عنده…'));
      later(3800, () => state('جارٍ الإرسال…'));
      [20, 45, 70, 90, 100].forEach((v, i) => later(4300 + i * 450, () => state('جارٍ الإرسال… ' + v + '٪')));
      later(6800, () => {
        ['#smStay', '#smWordsLine'].forEach((i) => { const e = $(i); if (e) e.style.display = 'none'; });
        state('✓ وصل الملف إلى الطرف الآخر.', true); pending = 0;
        const d = $('#smDone'); if (d) { d.style.display = 'block'; d.onclick = close; }
      });
    }
    // ---- receive
    function read() {
      paint(X + '<h2>استلام</h2>' + NOTE + '<p>اختر طريقة الاستلام:</p><div class="ways"><button type="button" class="way" id="smScan">' + ICQR + '<span>قراءة رمز QR Code</span><small>وجهاً لوجه</small></button><button type="button" class="way" id="smFar">' + ICNET + '<span>الاستلام عن بعد</span><small>بين مكانين بعيدين</small></button></div><button type="button" class="lnk" id="smPick">أو اختيار ملف</button>');
      $('#smScan').onclick = scan; $('#smFar').onclick = readFar; $('#smPick').onclick = pickFile;
    }
    function scan() {
      paint(X + '<h2>قراءة الرمز</h2>' + NOTE + '<p>وجّه الكاميرا إلى شاشة الهاتف الآخر.</p>' +
        '<div style="position:relative;width:240px;height:240px;margin:12px auto;border:3px dashed #1e382b;border-radius:18px;overflow:hidden;background:#0f172a"><div id="smLine" style="position:absolute;left:0;right:0;height:3px;background:#34d399;top:0"></div></div>' +
        '<div id="smFrames" style="text-align:center;font-weight:800;color:#334155">الإطار 0 من 6</div>');
      let n = 0, y = 0, dir = 1;
      timers.push(setInterval(() => { y += dir * 12; if (y > 235 || y < 0) dir = -dir; const l = $('#smLine'); if (l) l.style.top = y + 'px'; }, 40));
      timers.push(setInterval(() => { n++; const f = $('#smFrames'); if (f) f.textContent = 'الإطار ' + Math.min(n, 6) + ' من 6'; if (n >= 6) { stopAll(); done('تمّ الاستلام', 'وصلت تحيينات جديدة (3) من <b>' + other() + '</b>.'); } }, 700));
    }
    function readFar() {
      paint(X + '<h2>استلام عن بعد</h2>' + NOTE +
        '<p>اكتب الكلمات الثلاث التي وصلتك، كما هي:</p>' +
        '<input id="smWords" dir="ltr" placeholder="river moon apple" autocomplete="off" autocapitalize="off" spellcheck="false" style="width:100%;box-sizing:border-box;padding:12px;border-radius:14px;border:1px solid #cbd5e1;font-size:17px;text-align:center">' +
        '<div class="row" style="margin-top:8px"><button class="ob" id="smGo">استلام</button><button class="ob l" id="smPaste">لصق</button></div>' +
        '<div class="stay" id="smStay" style="display:none">لا تخرج من هذه الشاشة حتى يصل الملف.</div>' +
        '<div id="smState" class="note" style="display:none"></div><div id="smErr" class="err" style="display:none"></div>');
      const inp = $('#smWords');
      const state = (t) => { const e = $('#smState'); if (e) { e.textContent = t; e.style.display = t ? 'block' : 'none'; } const w = $('#smStay'); if (w) w.style.display = t ? 'block' : 'none'; };
      $('#smPaste').onclick = () => { inp.value = WORDS.replace(/-/g, ' '); };
      $('#smGo').onclick = () => {
        const code = String(inp.value || '').toLowerCase().trim().split(/[^a-z]+/).filter(Boolean).join('-');
        const err = $('#smErr'); err.style.display = 'none';
        if (!/^[a-z]+(-[a-z]+){2,3}$/.test(code)) { err.textContent = 'اكتب الكلمات الثلاث كما وصلتك، بالحروف اللاتينية.'; err.style.display = 'block'; return; }
        $('#smGo').disabled = true; inp.disabled = true;
        state('جارٍ الاتصال…');
        later(1200, () => state('في انتظار المرسل…'));
        [15, 40, 65, 85, 100].forEach((v, i) => later(3000 + i * 450, () => state('جارٍ الاستلام… ' + v + '٪')));
        later(5600, () => done('تمّ الاستلام', 'وصلت تحيينات جديدة (3) من <b>' + other() + '</b>.'));
      };
    }
    function pickFile() {
      const name = fname('reply');
      paint(X + '<h2>اختيار الملف</h2>' + NOTE + '<p>ملفات في التنزيلات:</p>' +
        '<button class="ob l" id="smF1" dir="ltr" style="text-align:left">📄 ' + name + '</button><button class="ob l" id="smF2" dir="ltr" style="text-align:left;opacity:.6">📄 photo-2026.jpg</button>');
      $('#smF1').onclick = () => done('تمّ الاستلام', 'وصلت تحيينات جديدة (3) من <b>' + other() + '</b>.');
      $('#smF2').onclick = () => { const f = $('#smF2'); f.textContent = 'هذا ليس ملفاً من وصل'; };
    }
    return { open: home };
  })();
  document.addEventListener('click', (e) => {
    const b = e.target && e.target.closest ? e.target.closest('#offSyncBtn') : null;
    if (!b) return;
    e.stopImmediatePropagation(); e.preventDefault();
    SIM.open();
  }, true);

  // offline.js waits for this before it reads the phone's storage
  window.WaslDemoReady = (async () => {
    await new Promise((r) => { if (document.body) r(); else document.addEventListener('DOMContentLoaded', r); });
    const p = personOf(stored());
    if (!p) { picker(false); return new Promise(() => {}); }
    if (!sessionStorage.getItem('waslDemoLoaded:' + p.id)) { await putPhone(p); sessionStorage.setItem('waslDemoLoaded:' + p.id, '1'); }
    bar(p); autoLogin();
  })();
})();
