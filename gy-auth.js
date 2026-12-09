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
