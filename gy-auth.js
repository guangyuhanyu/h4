/* Guangyu Hanyu · hệ thống mã học viên · New HSK 4 */
(function () {
  const SK = 'gy-h4-session', DK = 'gy-h4-device';
  const ls = {
    get(k) { try { return localStorage.getItem(k) } catch (e) { return null } },
    set(k, v) { try { localStorage.setItem(k, v) } catch (e) { } },
    del(k) { try { localStorage.removeItem(k) } catch (e) { } }
  };
  const dev = () => { let d = ls.get(DK); if (!d) { d = Math.random().toString(36).slice(2) + Date.now().toString(36); ls.set(DK, d) } return d };
  const label = () => { const u = navigator.userAgent; return /iPhone|iPad/.test(u) ? 'iOS' : /Android/.test(u) ? 'Android' : /Mac/.test(u) ? 'Mac' : /Windows/.test(u) ? 'Windows' : 'Khác' };
  const raw = () => { try { return JSON.parse(ls.get(SK) || 'null') } catch (e) { return null } };
  const valid = s => s && s.exp && new Date(s.exp) >= new Date(new Date().toDateString());
  const hex = h => new Uint8Array(h.match(/../g).map(x => parseInt(x, 16)));
  const b64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  async function call(code) {
    const url = (window.GY_SCRIPT_URL || '') + '?code=' + encodeURIComponent(code) + '&dev=' + encodeURIComponent(dev()) + '&label=' + encodeURIComponent(label()) + '&t=' + Date.now();
    const r = await fetch(url, { cache: 'no-store' });
    return r.json();
  }
  async function aes(unit, enc) {
    const s = GY.session(); const k = s && s.keys && s.keys[unit]; if (!k) throw new Error('nokey');
    const key = await crypto.subtle.importKey('raw', hex(k), 'AES-GCM', false, ['decrypt']);
    const d = b64(enc);
    return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: d.slice(0, 12) }, key, d.slice(12)));
  }
  window.GY = {
    ERR: {
      notfound: 'Mã không đúng. Bạn kiểm tra lại 8 chữ số nhé.',
      expired: 'Mã đã hết hạn. Bạn liên hệ Thầy để gia hạn nhé.',
      locked: 'Mã đang bị khóa. Bạn liên hệ Thầy nhé.',
      nodate: 'Mã chưa được kích hoạt. Bạn liên hệ Thầy nhé.',
      missing: 'Bạn nhập mã học viên nhé.',
      network: 'Không kết nối được. Bạn kiểm tra mạng rồi thử lại nhé.'
    },
    rawSession: raw,
    session() { const s = raw(); return valid(s) ? s : null },
    key(u) { const s = GY.session(); return !!(s && s.keys && s.keys[u]) },
    fmtDate(d) { const x = new Date(d); return isNaN(x) ? '' : String(x.getDate()).padStart(2, '0') + '/' + String(x.getMonth() + 1).padStart(2, '0') + '/' + x.getFullYear() },
    async login(code) {
      code = String(code || '').replace(/\D/g, '');
      if (!code) return { ok: false, error: 'missing' };
      let r; try { r = await call(code) } catch (e) { return { ok: false, error: 'network' } }
      if (!r || !r.ok) return { ok: false, error: (r && r.error) || 'notfound' };
      ls.set(SK, JSON.stringify({ code, name: r.name, exp: r.expires, lessons: r.lessons || [], keys: r.keys || {}, ts: Date.now() }));
      return { ok: true };
    },
    async refresh() {
      const s = raw(); if (!s || !s.code) return false;
      let r; try { r = await call(s.code) } catch (e) { return false }
      if (r && r.ok) { ls.set(SK, JSON.stringify({ code: s.code, name: r.name, exp: r.expires, lessons: r.lessons || [], keys: r.keys || {}, ts: Date.now() })); return true }
      if (r && r.error === 'expired') { s.keys = {}; s.exp = r.expires || s.exp; ls.set(SK, JSON.stringify(s)); return false }
      if (r && r.error) ls.del(SK);
      return false;
    },
    logout() { ls.del(SK) },
    async decrypt(unit, enc) { return new TextDecoder().decode(await aes(unit, enc)) },
    async decryptPage(unit, enc) {
      const buf = await aes(unit, enc);
      const ds = new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'));
      return await new Response(ds).text();
    }
  };
})();

/* ====== Tự điền tên: học viên đã đăng nhập bằng mã thì không phải nhập lại tên khi làm bài ====== */
(function () {
  if (window.__gyTen) return; window.__gyTen = 1;
  function ten() {
    try { var G = window.GY || {}, s = (G.rawSession && G.rawSession()) || (G.session && G.session()); return s && s.name ? String(s.name).trim() + (/^\d{8}$/.test(String(s.code || '')) ? ' #' + s.code : '') : '';  /* kèm mã 8 số để Thầy ghép bài đúng người */ } catch (e) { return ''; }
  }
  function gyDienTen(N) {
    if (!N) return;
    window.GY_TEN = N;
    try { localStorage.setItem('gy-name', N); } catch (e) { }
    function dien() {
      var l = document.querySelectorAll('#nameIn,#studentName,#nm,#sname');
      for (var k = 0; k < l.length; k++) {
        var i = l[k];
        if (i.getAttribute('data-gy-ten') && i.value === N) continue;
        i.value = N; i.readOnly = true; i.setAttribute('data-gy-ten', '1');
        i.title = 'Tên theo mã học viên đã đăng nhập';
        i.style.background = 'rgba(120,140,150,.08)';
        try { i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new Event('change', { bubbles: true })); } catch (e) { }
      }
    }
    dien();
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', dien);
    try { new MutationObserver(dien).observe(document.documentElement, { childList: true, subtree: true }); } catch (e) { }
  }
  /* trang mở tự do có nạp gy-auth.js */
  gyDienTen(ten());
  /* trang khoá: chèn đoạn tự điền vào bài vừa giải mã trước khi hiện ra */
  var w = document.write;
  document.write = function (h) {
    if (arguments.length === 1 && typeof h === 'string') {
      var N = ten(), p = h.toLowerCase().lastIndexOf('</body>');
      if (N && p > -1) h = h.slice(0, p) + '<script>(' + gyDienTen.toString() + ')(' + JSON.stringify(N).replace(/</g, '\\u003c') + ')<\/script>' + h.slice(p);
    }
    return w.apply(document, arguments.length === 1 ? [h] : arguments);
  };
})();

/* ====== Bấm logo trên banner: trong bài → về danh sách bài của khoá; ở trang danh sách → về trang chủ Guangyu Hanyu ====== */
(function () {
  if (window.__gyLogo) return; window.__gyLogo = 1;
  function gyLogo() {
    var f = (location.pathname.split('/').pop() || '').toLowerCase();
    if (/^bai-giang/.test(f)) return;
    try { if (!document.getElementById('gy-bal')) { var st = document.createElement('style'); st.id = 'gy-bal'; st.textContent = '.brand>div>span{display:block}.brand span,.brand b,.bk,.b1,.b2,.box .sub,.lk .vi,.card .kind{text-wrap:balance}'; (document.head || document.documentElement).appendChild(st); } } catch (e) { }
    var dich = (!f || /^index/.test(f)) ? 'https://guangyuhanyu.github.io/' : 'index.html';
    function gan() {
      var l = document.querySelectorAll('img');
      for (var k = 0; k < l.length; k++) {
        var i = l[k];
        if (i.getAttribute('data-gy-logo')) continue;
        var nhan = (i.getAttribute('alt') || '') + ' ' + (i.className || '');
        if (!/logo|guangyu/i.test(nhan)) continue;
        if (!i.closest('header,.banner,.gy-banner,.brand,.lk,.box,.gate-block,.top,.topbar')) continue;
        if (i.closest('.slide,[class*="slide"],.stage,.deck,.wm,.watermark')) continue;
        var cs = getComputedStyle(i);
        if (cs.pointerEvents === 'none' || parseFloat(cs.opacity) < 0.5) continue;
        i.setAttribute('data-gy-logo', '1');
        if (i.closest('a[href]')) continue;
        i.style.cursor = 'pointer'; i.title = 'Về trang chủ';
        i.setAttribute('role', 'link'); i.setAttribute('tabindex', '0');
        i.addEventListener('click', function (e) { e.preventDefault(); location.href = dich; });
        i.addEventListener('keydown', function (e) { if (e.key === 'Enter') location.href = dich; });
      }
    }
    gan();
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', gan);
    window.addEventListener('load', gan);
  }
  if (typeof document !== 'undefined' && document.currentScript && document.currentScript.id === 'gy-logo-js') { gyLogo(); return; }
  gyLogo();
  var w = document.write;
  document.write = function (h) {
    if (arguments.length === 1 && typeof h === 'string') {
      var p = h.toLowerCase().lastIndexOf('</body>');
      if (p > -1) h = h.slice(0, p) + '<script>(' + gyLogo.toString() + ')()<\/script>' + h.slice(p);
    }
    return w.apply(document, arguments.length === 1 ? [h] : arguments);
  };
})();

/* ====== (10.6) Chữ mờ tên học viên trên trang bài + ghi nhận thiết bị mở bài (cảnh báo mã dùng chung) ====== */
(function () {
  if (window.__gyThem) return; window.__gyThem = 1;
  var SB = 'https://tifzrefqfygavobfjysi.supabase.co', K = 'sb_publishable_PS5aOpMFzG8tC25KC5yFMg_XZFV1uli';
  function phien() { try { var G = window.GY || {}, s = (G.rawSession && G.rawSession()) || (G.session && G.session()); return s && /^\d{8}$/.test(String(s.code || '')) ? s : null; } catch (e) { return null; } }
  function laThay() { try { return localStorage.getItem('gy-teacher') === '1' || /[?&]gv=1/.test(location.search); } catch (e) { return false; } }
  var trangChu = /\/(index\.html)?$/.test(location.pathname);
  /* chữ mờ: tên + mã lặp chéo khắp trang, không chặn bấm, in ra cũng có */
  function chuMo(s) {
    if (trangChu || laThay() || document.getElementById('gyChuMo')) return;
    var t = (String(s.name || '').trim() + ' · ' + s.code).replace(/[<&"]/g, '');
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="340" height="190"><text x="20" y="120" transform="rotate(-22 170 95)" font-family="Be Vietnam Pro,Helvetica,Arial,sans-serif" font-size="15" fill="#2a5d76" fill-opacity=".09">' + t + '</text></svg>';
    var d = document.createElement('div'); d.id = 'gyChuMo'; d.setAttribute('aria-hidden', 'true');
    d.style.cssText = 'position:fixed;inset:0;z-index:2147480000;pointer-events:none;background-repeat:repeat;-webkit-print-color-adjust:exact;print-color-adjust:exact;background-image:url("data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg) + '")';
    document.body.appendChild(d);
  }
  /* thiết bị: 1 lần/ngày/quyển/mã */
  function ghiThietBi(s) {
    try {
      var repo = (location.pathname.split('/')[1] || '').toLowerCase(), hom = new Date().toISOString().slice(0, 10), k = 'gy-tb-' + repo + '-' + s.code;
      if (localStorage.getItem(k) === hom) return;
      var d = localStorage.getItem('gy-thiet-bi'); if (!d) { d = Math.random().toString(36).slice(2, 12) + Date.now().toString(36); localStorage.setItem('gy-thiet-bi', d); }
      var ua = navigator.userAgent, may = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) || (/Mac/.test(ua) && navigator.maxTouchPoints > 1) ? 'iPad' : /Android/.test(ua) ? 'Android' : /Mac/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Windows' : 'Máy khác';
      var tr = /Edg\//.test(ua) ? 'Edge' : /CriOS|Chrome\//.test(ua) ? 'Chrome' : /FxiOS|Firefox/.test(ua) ? 'Firefox' : /Zalo/i.test(ua) ? 'Zalo' : /Safari/.test(ua) ? 'Safari' : '';
      fetch(SB + '/rest/v1/rpc/ghi_thiet_bi', { method: 'POST', keepalive: true, headers: { apikey: K, Authorization: 'Bearer ' + K, 'Content-Type': 'application/json' },
        body: JSON.stringify({ p_ma: String(s.code), p_tb: d, p_nhan: may + (tr ? ' · ' + tr : ''), p_sach: repo }) })
        .then(function (r) { if (r.ok) localStorage.setItem(k, hom); }).catch(function () { });
    } catch (e) { }
  }
  /* trang bài khoá được viết lại cả trang sau khi giải mã → kiểm tra định kỳ, mất chữ mờ thì gắn lại */
  var daGhi = false;
  setInterval(function () {
    var s = phien(); if (!s || !document.body) return;
    if (!document.getElementById('gyChuMo')) chuMo(s);
    if (!daGhi && !laThay()) { daGhi = true; ghiThietBi(s); }
  }, 1200);
})();

/* ====== (10.7) Nút "Aa" chữ to cho học viên + nút "❓ Chưa hiểu" gửi Thầy ====== */
(function () {
  if (window.__gyThem2) return; window.__gyThem2 = 1;
  var SB = 'https://tifzrefqfygavobfjysi.supabase.co', K = 'sb_publishable_PS5aOpMFzG8tC25KC5yFMg_XZFV1uli';
  var MUC = [1, 1.15, 1.3], NHAN = ['Aa', 'Aa+', 'Aa++'];
  function phien() { try { var G = window.GY || {}, s = (G.rawSession && G.rawSession()) || (G.session && G.session()); return s && /^\d{8}$/.test(String(s.code || '')) ? s : null; } catch (e) { return null; } }
  function laThay() { try { return localStorage.getItem('gy-teacher') === '1' || /[?&]gv=1/.test(location.search); } catch (e) { return false; } }
  function lsG(k, d) { try { var v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } }
  function lsS(k, v) { try { localStorage.setItem(k, v); } catch (e) { } }
  var trangChu = /\/(index\.html)?$/.test(location.pathname);
  var CSS = '#gyNutHv{position:fixed;left:6px;top:50%;transform:translateY(-50%);z-index:2147480500;display:flex;flex-direction:column;gap:6px;opacity:.85;font:600 14px/1 "Be Vietnam Pro",system-ui,sans-serif}' +
    '#gyNutHv button{height:36px;min-width:36px;padding:0 6px;border-radius:999px;border:1px solid rgba(42,93,118,.35);background:rgba(251,248,242,.94);color:#2a5d76;box-shadow:0 2px 10px rgba(20,40,50,.12);cursor:pointer;font:inherit}' +
    '#gyNutHv button:hover{background:#fff}#gyNutHv .on{background:#2a5d76;color:#fbf6ec}' +
    '#gyCH{position:fixed;inset:0;z-index:2147480600;background:rgba(20,35,45,.4);display:flex;align-items:center;justify-content:center;padding:14px}' +
    '#gyCH .h{width:min(460px,100%);max-height:88vh;overflow:auto;background:#FBF8F2;border-radius:18px;padding:18px 18px 14px;box-shadow:0 12px 40px rgba(0,0,0,.25);font:15px/1.5 "Be Vietnam Pro",system-ui,sans-serif;color:#24383f}' +
    '#gyCH h3{margin:0 0 4px;font:700 18px "Lora",Georgia,serif;color:#2a5d76}#gyCH .m{color:#6b7b80;font-size:13px;margin:0 0 10px}' +
    '#gyCH label{display:flex;gap:8px;align-items:flex-start;padding:6px 4px;border-bottom:1px dashed #d8d2c4;cursor:pointer}#gyCH input[type=checkbox]{margin-top:4px}' +
    '#gyCH textarea{width:100%;box-sizing:border-box;margin-top:10px;min-height:70px;border:1px solid #cfc8b8;border-radius:10px;padding:8px;font:inherit}' +
    '#gyCH .n{display:flex;gap:8px;justify-content:flex-end;margin-top:12px}#gyCH .n button{border:0;border-radius:999px;padding:9px 16px;font:600 14px inherit;cursor:pointer;background:#e9e3d6;color:#2c3a40}#gyCH .n .c{background:#2a5d76;color:#fff}';
  function coChu() { var i = +lsG('gy-co-chu', '0') || 0; document.body && (document.body.style.zoom = MUC[i] === 1 ? '' : MUC[i]); return i; }
  function mucTrang() {
    var ra = [], da = {}, them = function (t) { t = String(t || '').replace(/\s+/g, ' ').trim(); if (t && t.length <= 90 && !da[t]) { da[t] = 1; ra.push(t); } };
    /* bài giảng trình chiếu: slide đang xem + các mục ở thanh dưới (词 · 语法 · 课文…) */
    var sl = document.querySelector('.slide.active'), so = document.querySelector('#count,.count,[class*=counter]');
    if (sl) them('Slide đang xem' + (so && /\d/.test(so.textContent) ? ' (' + so.textContent.trim() + ')' : '') + ': ' + (sl.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 50));
    [].forEach.call(document.querySelectorAll('#toc [data-go]'), function (b) { var tx = (b.textContent || '').trim(); them(b.title && tx.indexOf(b.title) < 0 ? tx + ' · ' + b.title : tx.replace(/([\u4e00-\u9fff]+)(?=[^\u4e00-\u9fff])/, '$1 · ')); });
    [].forEach.call(document.querySelectorAll('h1,h2,h3,.sec-title,.gy-tieu-de h1'), function (e) {
      if (e.closest('#gyCH,#gyBar,#gyNutHv,.slide:not(.active)')) return;
      them(e.innerText || e.textContent);
    });
    return ra.slice(0, 30);
  }
  function moCH(s) {
    if (document.getElementById('gyCH')) return;
    var ds = mucTrang(), d = document.createElement('div'); d.id = 'gyCH';
    d.innerHTML = '<div class="h"><h3>❓ Chỗ nào chưa hiểu?</h3><p class="m">Tick phần anh/chị/bạn chưa hiểu, hoặc ghi câu hỏi bên dưới. Thầy sẽ xem trước buổi học và giải đáp.</p>' +
      ds.map(function (t, i) { return '<label><input type="checkbox" value="' + i + '"><span>' + t.replace(/[<&]/g, '') + '</span></label>'; }).join('') +
      '<textarea placeholder="Ghi cụ thể (không bắt buộc): từ / câu / điểm ngữ pháp nào…"></textarea><div class="n"><button data-x>Đóng</button><button class="c" data-g>Gửi Thầy</button></div></div>';
    document.body.appendChild(d);
    d.addEventListener('click', function (e) {
      if (e.target === d || e.target.hasAttribute('data-x')) return d.remove();
      if (!e.target.hasAttribute('data-g')) return;
      var muc = [].map.call(d.querySelectorAll('input:checked'), function (x) { return ds[+x.value]; }), gc = d.querySelector('textarea').value.trim();
      if (!muc.length && !gc) { d.querySelector('.m').textContent = 'Anh/chị/bạn tick ít nhất 1 phần hoặc ghi câu hỏi nhé.'; return; }
      e.target.disabled = true; e.target.textContent = 'Đang gửi…';
      var t = (document.title || '').replace(/\s*[·|–-]\s*Guangyu.*$/i, '');
      fetch(SB + '/rest/v1/rpc/gui_chua_hieu', { method: 'POST', headers: { apikey: K, Authorization: 'Bearer ' + K, 'Content-Type': 'application/json' },
        body: JSON.stringify({ p_ma: String(s.code), p_sach: (location.pathname.split('/')[1] || '').toLowerCase(), p_trang: location.pathname.split('/').pop(), p_tieu_de: t, p_muc: muc, p_ghi_chu: gc }) })
        .then(function (r) { return r.ok ? r.json() : false; })
        .then(function (ok) { d.querySelector('.h').innerHTML = ok ? '<h3>✓ Đã gửi Thầy</h3><p class="m">Thầy sẽ giải đáp trong buổi học tới. Cảm ơn anh/chị/bạn đã hỏi nhé!</p><div class="n"><button class="c" data-x>Đóng</button></div>' : '<h3>Chưa gửi được</h3><p class="m">Anh/chị/bạn thử lại sau ít phút hoặc nhắn Thầy qua Zalo nhé.</p><div class="n"><button data-x>Đóng</button></div>'; })
        .catch(function () { e.target.disabled = false; e.target.textContent = 'Gửi lại'; });
    });
  }
  function gan() {
    var s = phien(); if (!document.body || laThay()) return;
    if (!document.getElementById('gyNutHvCss')) { var st = document.createElement('style'); st.id = 'gyNutHvCss'; st.textContent = CSS; document.head.appendChild(st); }
    var i = coChu();
    if (document.getElementById('gyNutHv')) return;
    var w = document.createElement('div'); w.id = 'gyNutHv';
    w.innerHTML = '<button data-aa title="Chữ to / nhỏ (bấm lần lượt)">' + NHAN[i] + '</button>' + (s && !trangChu ? '<button data-ch title="Đánh dấu phần chưa hiểu, gửi Thầy">❓</button>' : '');
    w.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.hasAttribute('data-aa')) { var k = ((+lsG('gy-co-chu', '0') || 0) + 1) % MUC.length; lsS('gy-co-chu', String(k)); coChu(); b.textContent = NHAN[k]; b.classList.toggle('on', k > 0); }
      if (b.hasAttribute('data-ch')) { var s2 = phien(); if (s2) moCH(s2); }
    });
    if (i > 0) w.querySelector('[data-aa]').classList.add('on');
    document.body.appendChild(w);
  }
  setInterval(gan, 1500);   /* trang bài khoá viết lại cả trang sau khi giải mã → gắn lại */
})();

/* ====== Bài giảng khoá: nạp gy-bosung.js (màu đáp án nghe, nút nghe, ảnh nhân vật) vào bài vừa giải mã ====== */
(function () {
  if (window.__gyNapBS) return; window.__gyNapBS = 1;
  if (!/^bai-giang/i.test(location.pathname.split('/').pop() || '')) return;
  var w = document.write;
  document.write = function (h) {
    if (arguments.length === 1 && typeof h === 'string' && h.indexOf('gy-bosung.js') < 0) {
      var p = h.toLowerCase().lastIndexOf('</body>');
      if (p > -1) { window.__gyBoSung = 0; h = h.slice(0, p) + '<script src="gy-bosung.js?v=1"><\/script>' + h.slice(p); }
    }
    return w.apply(document, arguments.length === 1 ? [h] : arguments);
  };
})();

/* tiến độ xem bài (Guangyu Hanyu): học viên mở được bài thì ghi lại để Thầy theo dõi */
(function () {
  var SBU = 'https://tifzrefqfygavobfjysi.supabase.co', SBK = 'sb_publishable_PS5aOpMFzG8tC25KC5yFMg_XZFV1uli';
  var p = location.pathname.split('/'), repo = (p[1] || '').toLowerCase(), trang = decodeURIComponent(p[p.length - 1] || '');
  if (!/^[hq][0-9]$/.test(repo) || !/\.html$/i.test(trang) || trang === 'index.html') return;
  function ma() {
    var tam = null;
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i), v = localStorage.getItem(k);
        if (!v || v.charAt(0) !== '{') continue;
        try {
          var o = JSON.parse(v), c = o && String(o.code || '');
          if (/^\d{8}$/.test(c)) { if (k.indexOf(repo) >= 0 || k.indexOf(repo.replace(/^h/, 'hy')) >= 0) return c; tam = tam || c; }
        } catch (e) { }
      }
    } catch (e) { }
    return tam;
  }
  var daGui = false;
  function gui() {
    if (daGui) return; var m = ma(); if (!m) return; daGui = true;
    try { fetch(SBU + '/rest/v1/rpc/ghi_xem_bai', { method: 'POST', keepalive: true, headers: { apikey: SBK, Authorization: 'Bearer ' + SBK, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_ma: m, p_khoa: repo, p_trang: trang }) }).catch(function () { }); } catch (e) { }
  }
  var w0 = document.write;
  document.write = function (h) { try { if (typeof h === 'string' && h.length > 3000 && /<html|<body/i.test(h)) gui(); } catch (e) { } return w0.apply(document, arguments); };
})();

/* Mở bài khi mạng yếu (sw.js ở trang gốc) */
(function(){try{if(!('serviceWorker' in navigator))return;if(location.protocol!=='https:'&&location.hostname!=='localhost')return;var dk=function(){navigator.serviceWorker.register('/sw.js',{scope:'/'}).catch(function(){});try{navigator.storage&&navigator.storage.persist&&navigator.storage.persist()}catch(e){}};if(document.readyState==='complete')dk();else addEventListener('load',dk)}catch(e){}})();

/* ====== Thầy tự sửa trang bài (✏️ sửa chữ · 📝 Thầy dặn · 📣 thông báo) – mã chung ở /tai-nguyen/js/gy-thay.js ====== */
(function () {
  if (window.__gyThayNap) return; window.__gyThayNap = 1;
  var SRC = '/tai-nguyen/js/gy-thay.js?v=1';
  var w = document.write;
  document.write = function (h) {
    if (arguments.length === 1 && typeof h === 'string' && h.length > 3000 && /<\/body>/i.test(h)) {
      var p = h.toLowerCase().lastIndexOf('</body>'); h = h.slice(0, p) + '<script src="' + SRC + '"><\/script>' + h.slice(p);
    }
    return w.apply(document, arguments.length === 1 ? [h] : arguments);
  };
  function nap() { if (document.getElementById('gy-thay-goc') || document.querySelector('script[src^="/tai-nguyen/js/gy-thay.js"]')) return; var s = document.createElement('script'); s.src = SRC; document.body.appendChild(s); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', nap); else nap();
})();
