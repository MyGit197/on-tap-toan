(function () {
  'use strict';
  var app = document.getElementById('app'), nen = document.getElementById('nen'), bao = document.getElementById('bao');
  var LA = ['I', 'II', 'III', 'IV', 'V'];
  var CH = ['Phương trình và hệ hai ẩn', 'Phương trình, bất phương trình', 'Căn bậc hai, căn bậc ba', 'Hệ thức lượng', 'Đường tròn'];
  var DANG = { mc: 'Chọn một đáp án', tf: 'Đúng hay sai?', fill: 'Điền vào chỗ trống', tile: 'Chạm thẻ để điền vào ô', match: 'Chạm một ô bên trái rồi một ô bên phải để nối', order: 'Chạm lần lượt theo đúng thứ tự', ds: 'Chọn đúng hoặc sai cho từng ý' };
  var KHOA = 'ltt9.bai', LS = 'ltt9.lichsu';
  var B = null, dongHo = 0, henLuu = 0, dangGui = false, chonTrai = null, vaoCau = 0;

  /* ===== Tiện ích ===== */
  function doc(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }
  function ghi(k, v) { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } }
  function E(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  // Chữ thường + $công thức$ + **đậm**; thay() xử lý ô trống trong phần chữ
  function M(s, thay) {
    s = String(s == null ? '' : s).replace(/([(“]?)(\$[^$]+\$)([).,;:?”]*)/g, '\u0001$1$2$3\u0002');   // dấu câu dính liền công thức
    return s.split('$').map(function (p, i) {
      if (i % 2) return window.katex.renderToString(p.replace(/\\frac/g, '\\dfrac'), { throwOnError: false });
      p = E(p).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
      p = p.replace(/\n/g, '<br>');
      return thay ? thay(p) : p;
    }).join('').replace(/\u0001/g, '<span class="lien">').replace(/\u0002/g, '</span>');
  }
  function $(s, g) { return (g || document).querySelector(s); }
  function $$(s, g) { return [].slice.call((g || document).querySelectorAll(s)); }
  function tb(s) { bao.textContent = s; bao.className = 'hien'; clearTimeout(tb.h); tb.h = setTimeout(function () { bao.className = ''; }, 2600); }
  function uuid() { var a = crypto.getRandomValues(new Uint8Array(16)); return [].map.call(a, function (x, i) { return ([4, 6, 8, 10].indexOf(i) >= 0 ? '-' : '') + ('0' + x.toString(16)).slice(-2); }).join(''); }
  function cho(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  // Gửi text/plain để trình duyệt không cần hỏi trước (Apps Script không trả lời OPTIONS)
  function goi(body, lan) {
    lan = lan === undefined ? 4 : lan;
    var ac = new AbortController(), h = setTimeout(function () { ac.abort(); }, 40000);
    return fetch(window.API_URL, body ? { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body), signal: ac.signal } : { signal: ac.signal })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (r) { if (r.ban && lan > 0) throw new Error('ban'); return r; })
      .catch(function (e) { if (lan <= 0) throw e; return cho(900 * (5 - lan) + Math.random() * 1500).then(function () { return goi(body, lan - 1); }); })
      .finally(function () { clearTimeout(h); });
  }
  var MANG = 'Chưa kết nối được máy chủ. Em kiểm tra mạng rồi thử lại.';

  /* ===== Trang chủ ===== */
  function trangChu() {
    B = null; clearInterval(dongHo);
    var ls = doc(LS) || [];
    app.innerHTML = '<div class="chu"><h1>Ôn tập toán</h1>' +
      '<div><form class="the" id="vao"><label>Họ và tên<input id="ten" autocomplete="name" maxlength="60" required></label><label>Lớp<select id="lop" required><option value="">Đang tải danh sách lớp…</option></select></label><label>Mã bài thầy cô cho<input id="ma" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="10" required></label><p class="loi" id="loi" role="alert" hidden></p><button class="nut chinh" id="bd">Bắt đầu làm bài</button><p class="phu">Đồng hồ chạy ngay khi vào bài.</p></form>' +
      '<button class="link" id="xemkq">Xem kết quả bài đã nộp</button>' + '</div></div>';
    if (ls[0]) $('#ten').value = ls[0].ten;
    $('#xemkq').onclick = function () { traCuu(); };
    function taiLop() {
      goi(null, 2).then(function (r) { var s = $('#lop'); if (!s) return; s.innerHTML = '<option value="">Chọn lớp</option>' + r.lop.map(function (l) { return '<option>' + E(l) + '</option>'; }).join(''); if (ls[0]) s.value = ls[0].lop; if (s.selectedIndex < 0) s.selectedIndex = 0; })
        .catch(function () { if ($('#lop')) { $('#lop').innerHTML = '<option value="">Chưa tải được danh sách lớp</option>'; loi(MANG); setTimeout(function () { if ($('#lop')) taiLop(); }, 6000); } });
    }
    function loi(s) { var p = $('#loi'); if (p) { p.hidden = !s; p.textContent = s || ''; } }
    taiLop();
    var khoa = uuid();   // giữ nguyên khi thử lại để không tạo hai bài
    $('#vao').onsubmit = function (e) {
      e.preventDefault(); loi('');
      var n = $('#bd'); n.disabled = true; n.textContent = 'Đang lấy đề…';
      goi({ a: 'batDau', khoa: khoa, ten: $('#ten').value, lop: $('#lop').value, ma: $('#ma').value }).then(function (r) {
        if (r.loi) { loi(r.loi); n.disabled = false; n.textContent = 'Bắt đầu làm bài'; return; }
        B = { khoa: khoa, ten: r.ten, lop: r.lop, ma: r.ma, bai: r.bai, tc: r.tc, han: Date.now() + r.con, phan: r.phan, cau: r.cau, bl: {}, i: 0, qua: [] };
        luuMay(); vaoBai();
      }).catch(function () { loi(MANG); n.disabled = false; n.textContent = 'Bắt đầu làm bài'; });
    };
  }

  /* ===== Làm bài ===== */
  // Đề cố định chia theo phần và đánh số lại từ 1 trong mỗi phần; bài lý thuyết chia theo chương
  function soCau(ds, i) { var n = 0; for (var j = 0; j <= i; j++) if (ds[j].ch === ds[i].ch) n++; return n; }
  function tenPhan(c) { return B.phan ? 'Phần ' + LA[c - 1] + '. ' + B.phan[c - 1] : 'Chặng ' + LA[c - 1] + '. ' + CH[c - 1]; }
  function soHien(i) { return B.phan ? soCau(B.cau, i) : i + 1; }
  function o(id) { return B.bl[id] || (B.bl[id] = {}); }
  // 0 chưa làm, 1 làm dở, 2 xong
  function tt(c) {
    var v = (B.bl[c.id] || {}).v;
    if (v === undefined || v === null || v === '') return 0;
    if (c.dang === 'fill') return v.trim() ? 2 : 0;
    var n, k;
    if (c.dang === 'tile') { n = v.filter(Boolean).length; k = c.q.split('[]').length - 1; }
    else if (c.dang === 'ds') { n = v.filter(function (x) { return x === true || x === false; }).length; k = c.menh.length; }
    else if (c.dang === 'match') { n = Object.keys(v).length; k = c.trai.length; }
    else if (c.dang === 'order') { n = v.length; k = c.buoc.length; }
    else return 2;
    return n === 0 ? 0 : n < k ? 1 : 2;
  }
  function luuMay() { ghi(KHOA, B); }
  function doi() {   // có thay đổi bài làm
    luuMay(); veTienDo(); henGui(9000);
  }
  function henGui(ms) { if (henLuu) return; henLuu = setTimeout(function () { henLuu = 0; if (!B || B.nop || dangGui) return; dangGui = true; goi({ a: 'luu', khoa: B.khoa, bl: B.bl }, 0).then(function (r) { if (r.huy) return biHuy(r.loi); if (r.nop) nopXong(r); }).catch(function () { if (B) henGui(15000); }).finally(function () { dangGui = false; }); }, ms + Math.random() * 4000); }
  function biHuy(s) { ghi(KHOA, null); trangChu(); $('#loi').hidden = false; $('#loi').textContent = s; }

  function vaoBai() {
    var chs = B.cau.map(function (c) { return c.ch; }).filter(function (x, i, a) { return a.indexOf(x) === i; });
    app.innerHTML = '<header class="dau"><div><span class="gio" id="gio" role="timer" aria-label="Thời gian còn lại"></span><nav class="ban" aria-label="Các chặng">' +
      chs.map(function (c, i) { return (i ? '<i></i>' : '') + '<button data-ch="' + c + '" title="' + E(tenPhan(c)) + '">' + LA[c - 1] + '</button>'; }).join('') + '<i></i></nav><span id="dem"></span></div></header>' +
      '<div class="lam"><section class="the cau" id="cau"></section><aside class="the luoi" id="luoi" aria-label="Bảng câu hỏi"><h2>Bảng câu hỏi</h2>' +
      chs.map(function (c) { return '<h3>' + E(tenPhan(c)) + '</h3><div class="os">' + B.cau.map(function (q, i) { return q.ch === c ? '<button data-i="' + i + '">' + soHien(i) + '</button>' : ''; }).join('') + '</div>'; }).join('') +
      '<div class="chu-thich"><span>Tô cam: đã làm</span><span>Nửa cam: làm dở</span><span>Dấu ?: chưa chắc</span></div><button class="nut chinh" id="nop">Nộp bài</button></aside></div>' +
      '<footer class="chan"><div><button class="nut" id="truoc">Trước</button><button class="nut" id="dau"></button><button class="nut" id="mobang">Bảng câu</button><button class="nut chinh" id="sau">Tiếp</button></div></footer>';
    $$('[data-ch]').forEach(function (b) { b.onclick = function () { den(B.cau.findIndex(function (c) { return c.ch == b.dataset.ch; })); }; });
    $$('[data-i]').forEach(function (b) { b.onclick = function () { dongLuoi(); den(+b.dataset.i); }; });
    $('#truoc').onclick = function () { den(B.i - 1); };
    $('#sau').onclick = function () { if (B.i < B.cau.length - 1) den(B.i + 1); else hoiNop(); };
    $('#dau').onclick = function () { var x = o(B.cau[B.i].id); x.f = x.f ? 0 : 1; doi(); };
    $('#mobang').onclick = function () { $('#luoi').classList.add('mo'); nen.hidden = false; };
    nen.onclick = dongLuoi; $('#nop').onclick = hoiNop;
    clearInterval(dongHo); dongHo = setInterval(nhip, 500); vaoCau = Date.now(); den(B.i); nhip();
  }
  function dongLuoi() { var l = $('#luoi'); if (l) l.classList.remove('mo'); if (!$('.hop')) nen.hidden = true; }
  function nhip() {
    if (!B || B.nop) return;
    var s = Math.max(0, Math.ceil((B.han - Date.now()) / 1000)), g = $('#gio');
    if (g) { g.textContent = Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2); g.classList.toggle('gap', s <= 60); }
    if (s === 60 && !B.nhac) { B.nhac = 1; tb('Còn 1 phút. Em xem lại các câu đánh dấu nhé.'); }
    if (s <= 0) nop(true);
  }
  function ghiGio() { if (!B) return; var c = B.cau[B.i], n = Date.now(); o(c.id).t = (o(c.id).t || 0) + (n - vaoCau) / 1000; vaoCau = n; }
  function den(i) { ghiGio(); B.i = Math.max(0, Math.min(B.cau.length - 1, i)); chonTrai = null; luuMay(); veCau(); veTienDo(); scrollTo(0, 0); var d = $('.de'); if (d) d.focus({ preventScroll: true }); }

  function veTienDo() {
    if (!$('#dem')) return;
    var xong = 0;
    B.cau.forEach(function (c, i) {
      var t = tt(c), b = $('[data-i="' + i + '"]'), f = (B.bl[c.id] || {}).f; if (t === 2) xong++;
      b.className = (t === 2 ? 'xong' : t === 1 ? 'dang' : '') + (f ? ' cho' : '');
      b.setAttribute('aria-current', i === B.i);
      b.setAttribute('aria-label', (B.phan ? 'Phần ' + LA[c.ch - 1] + ', câu ' : 'Câu ') + soHien(i) + (t === 2 ? ', đã làm' : t === 1 ? ', làm dở' : ', chưa làm') + (f ? ', chưa chắc' : ''));
    });
    $('#dem').textContent = xong + '/' + B.cau.length;
    $$('[data-ch]').forEach(function (b) {
      var a = B.cau.filter(function (c) { return c.ch == b.dataset.ch; }), n = a.filter(function (c) { return tt(c) === 2; }).length;
      b.classList.toggle('day', n === a.length); b.setAttribute('aria-current', B.cau[B.i].ch == b.dataset.ch);
      b.setAttribute('aria-label', (B.phan ? 'Phần ' : 'Chặng ') + b.textContent + ', đã làm ' + n + ' trên ' + a.length + ' câu');
      b.nextElementSibling.style.setProperty('--p', n / a.length * 100 + '%');
      if (n === a.length && B.qua.indexOf(+b.dataset.ch) < 0) { B.qua.push(+b.dataset.ch); luuMay(); phao(); tb((B.phan ? 'Em đã làm xong Phần ' : 'Em đã đi hết chặng ') + b.textContent + '!'); }
    });
    var f = o(B.cau[B.i].id).f; $('#dau').textContent = f ? 'Bỏ đánh dấu' : 'Chưa chắc'; $('#dau').classList.toggle('co', !!f); $('#dau').setAttribute('aria-pressed', !!f);
    $('#truoc').disabled = B.i === 0; $('#sau').textContent = B.i === B.cau.length - 1 ? 'Nộp bài' : 'Tiếp';
  }
  function phao() {
    if (matchMedia('(prefers-reduced-motion:reduce)').matches) return;
    for (var i = 0; i < 36; i++) { var e = document.createElement('i'); e.className = 'giay'; e.style.cssText = 'left:' + Math.random() * 100 + 'vw;background:' + ['#D9610B', '#F7B267', '#23579A', '#2C7A4B'][i % 4] + ';animation-delay:' + Math.random() * .5 + 's;--x:' + (Math.random() * 120 - 60) + 'px'; document.body.appendChild(e); setTimeout(e.remove.bind(e), 2600); }
  }

  function veCau() {
    var c = B.cau[B.i], x = o(c.id), k = 0, h = '', de;
    if (c.dang === 'fill') de = M(c.q, function (p) { return p.replace('___', '<input class="odien" id="dien" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="60" aria-label="Ô cần điền">'); });
    else if (c.dang === 'tile') de = M(c.q, function (p) { return p.replace(/\[\]/g, function () { var v = (x.v || [])[k]; return '<button class="lo' + (v ? ' co' : '') + '" data-lo="' + k++ + '" aria-label="Ô ' + k + (v ? ', chạm để bỏ thẻ' : ', đang trống') + '">' + (v ? M(v) : '') + '</button>'; }); });
    else de = M(c.q);
    if (c.dang === 'mc') h = '<div class="pa">' + c.pa.map(function (p, i) { return '<button data-v="' + i + '" aria-pressed="' + (x.v === p) + '"><b>' + 'ABCD'[i] + '</b><span>' + M(p) + '</span></button>'; }).join('') + '</div>';
    if (c.dang === 'tf') h = '<div class="pa hai"><button data-tf="1" aria-pressed="' + (x.v === true) + '">Đúng</button><button data-tf="0" aria-pressed="' + (x.v === false) + '">Sai</button></div>';
    if (c.dang === 'ds') h = '<div class="menh">' + c.menh.map(function (m, i) { var v = (x.v || [])[i]; return '<div role="group" aria-label="Ý ' + 'abcd'[i] + '"><p><strong>' + 'abcd'[i] + ')</strong> ' + M(m) + '</p><div class="pa hai"><button data-ds="' + i + '-1" aria-pressed="' + (v === true) + '">Đúng</button><button data-ds="' + i + '-0" aria-pressed="' + (v === false) + '">Sai</button></div></div>'; }).join('') + '</div>';
    if (c.dang === 'tile') h = '<div class="khay">' + c.the.map(function (t, i) { return '<button data-the="' + i + '"' + ((x.v || []).indexOf(t) >= 0 ? ' disabled' : '') + '>' + M(t) + '</button>'; }).join('') + '</div>';
    if (c.dang === 'match') {
      var v = x.v || {}, so = function (t) { return v[t] === undefined ? '' : c.trai.indexOf(t) + 1; }, nguoc = {}; Object.keys(v).forEach(function (t) { nguoc[v[t]] = t; });
      h = '<div class="noicap"><div class="nua">' + c.trai.map(function (t, i) { return '<button data-tr="' + i + '" class="' + (so(t) ? 'noi' : '') + '" aria-pressed="' + (chonTrai === t) + '"><b>' + so(t) + '</b><span>' + M(t) + '</span></button>'; }).join('') + '</div><div class="nua">' + c.phai.map(function (p, i) { var t = nguoc[p]; return '<button data-ph="' + i + '" class="' + (t ? 'noi' : '') + '"><b>' + (t ? so(t) : '') + '</b><span>' + M(p) + '</span></button>'; }).join('') + '</div></div>';
    }
    if (c.dang === 'order') h = '<div class="pa">' + c.buoc.map(function (p, i) { var n = (x.v || []).indexOf(p); return '<button data-bu="' + i + '" aria-pressed="' + (n >= 0) + '"><b>' + (n >= 0 ? n + 1 : '') + '</b><span>' + M(p) + '</span></button>'; }).join('') + '</div>';
    if (c.goiy) h += '<div class="goi">' + (x.h ? '<p>' + M(c.goiy) + '</p>' : '<button class="nut" id="goiy">Gợi ý cho em</button>') + '</div>';
    $('#cau').innerHTML = '<div class="tren"><strong>' + (B.phan ? 'Phần ' + LA[c.ch - 1] + ' · ' : '') + 'Câu ' + soHien(B.i) + '</strong><span>' + (B.phan && c.dang === 'fill' ? 'Ghi đáp số, không cần đơn vị' : DANG[c.dang]) + '</span>' + (c.giay ? '<span>khoảng ' + c.giay + ' giây</span>' : '') + '</div>' + veHinh(c.hinh) + '<div class="de" tabindex="-1">' + de + '</div>' + h;

    function dat(v) { x.v = v; veCau(); doi(); }
    // vẽ lại rồi trả tiêu điểm về đúng nút vừa bấm, cho người dùng bàn phím
    function nut(ten, f) { $$('[data-' + ten + ']', $('#cau')).forEach(function (b) { b.onclick = function () { f(b.dataset[ten]); var m = $('#cau [data-' + ten + '="' + b.dataset[ten] + '"]'); if (m && !m.disabled) m.focus({ preventScroll: true }); }; }); }
    nut('v', function (i) { dat(c.pa[i]); });
    nut('tf', function (i) { dat(i === '1'); });
    nut('ds', function (k) { var v = (x.v || []).slice(); while (v.length < c.menh.length) v.push(null); v[+k[0]] = k[2] === '1'; dat(v); });
    nut('the', function (i) { var n = c.q.split('[]').length - 1, v = (x.v || []).slice(); while (v.length < n) v.push(null); var j = v.indexOf(null); if (j < 0) return tb('Chạm vào ô để bỏ thẻ cũ trước.'); v[j] = c.the[i]; dat(v); });
    nut('lo', function (i) { if (!x.v || !x.v[i]) return; var v = x.v.slice(); v[i] = null; dat(v.some(Boolean) ? v : undefined); });
    nut('tr', function (i) { var t = c.trai[i], v = Object.assign({}, x.v); if (v[t] !== undefined) { delete v[t]; chonTrai = t; dat(Object.keys(v).length ? v : undefined); } else { chonTrai = chonTrai === t ? null : t; veCau(); } });
    nut('ph', function (i) { if (chonTrai === null) return tb('Chạm một ô bên trái trước.'); var p = c.phai[i], v = Object.assign({}, x.v); Object.keys(v).forEach(function (t) { if (v[t] === p) delete v[t]; }); v[chonTrai] = p; chonTrai = null; dat(v); });
    nut('bu', function (i) { var p = c.buoc[i], v = (x.v || []).slice(), n = v.indexOf(p); if (n >= 0) v.splice(n, 1); else v.push(p); dat(v.length ? v : undefined); });
    var d = $('#dien'); if (d) { d.value = x.v || ''; d.oninput = function () { x.v = d.value; doi(); }; d.onkeydown = function (e) { if (e.key === 'Enter') $('#sau').click(); }; }
    var g = $('#goiy'); if (g) g.onclick = function () { x.h = 1; veCau(); doi(); };
  }

  /* ===== Nộp bài ===== */
  function hop(html) { dongLuoi(); dongHop(); var d = document.createElement('div'); d.className = 'the hop'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.innerHTML = html; document.body.appendChild(d); nen.hidden = false; var b = $('button', d); if (b) b.focus(); return d; }
  function dongHop() { var h = $('.hop'); if (h) h.remove(); nen.hidden = true; }
  function hoiNop() {
    var tr = [], f = []; B.cau.forEach(function (c, i) { if (tt(c) < 2) tr.push(i); if ((B.bl[c.id] || {}).f) f.push(i); });
    function ke(a) { return a.slice(0, 12).map(function (i) { return B.phan ? LA[B.cau[i].ch - 1] + '.' + soHien(i) : i + 1; }).join(', ') + (a.length > 12 ? '…' : ''); }
    var d = hop('<h2>Nộp bài?</h2>' + (tr.length ? '<p><strong>' + tr.length + ' câu chưa làm xong:</strong> ' + ke(tr) + '</p>' : '<p>Em đã làm đủ ' + B.cau.length + ' câu.</p>') + (f.length ? '<p><strong>' + f.length + ' câu chưa chắc:</strong> ' + ke(f) + '</p>' : '') + '<p class="phu">Nộp rồi thì không sửa được nữa.</p><div class="hang"><button class="nut" id="lai">Xem lại</button><button class="nut chinh" id="chac">Nộp bài</button></div>');
    $('#lai', d).onclick = function () { dongHop(); var i = tr.concat(f)[0]; if (i !== undefined) den(i); };
    $('#chac', d).onclick = function () { nop(false); };
  }
  function nop(het) {
    if (B.nop) return; ghiGio(); B.nop = 1; luuMay(); clearInterval(dongHo); gui(het);
  }
  function gui(het) {
    hop('<h2>' + (het ? 'Hết giờ' : 'Đang nộp bài') + '</h2><p>Đang gửi bài làm, em đừng đóng trang nhé…</p>');
    goi({ a: 'luu', khoa: B.khoa, bl: B.bl, nop: 1 }).then(function (r) { if (r.loi) return r.huy ? (dongHop(), biHuy(r.loi)) : loiGui(r.loi); nopXong(r); }).catch(function () { loiGui(MANG); });
  }
  function loiGui(s) { var d = hop('<h2>Chưa nộp được</h2><p>' + E(s) + '</p><p>Bài làm vẫn được giữ trên máy này.</p><button class="nut chinh">Gửi lại</button>'); $('button', d).onclick = function () { gui(false); }; }
  function nopXong(r) {
    clearInterval(dongHo); dongHop();
    var ls = (doc(LS) || []).filter(function (x) { return x.tc !== B.tc; }); ls.unshift({ tc: B.tc, ten: B.ten, lop: B.lop, bai: B.bai, ngay: new Date().toLocaleDateString('vi-VN') }); ghi(LS, ls.slice(0, 10)); ghi(KHOA, null);
    var tc = B.tc; B = null; phao();
    app.innerHTML = '<div class="kq"><h1>Em đã về đích!</h1><p>Bài đã nộp. Thầy cô trả điểm xong thì em xem được kết quả.</p>' + (r.tre ? '<p class="loi">Bài gửi tới sau khi hết giờ nên chỉ tính phần đã lưu trước đó.</p>' : '') + '<div class="the on"><p>Mã tra cứu của em</p><p class="tracuu">' + E(tc) + '</p><p class="phu">Chụp màn hình hoặc ghi lại mã này. Máy này cũng tự nhớ giúp em.</p></div><div class="hang"><button class="nut" id="ve">Về trang chủ</button><button class="nut chinh" id="xem">Xem kết quả</button></div></div>';
    $('#ve').onclick = trangChu; $('#xem').onclick = function () { traCuu(tc); };
  }

  /* ===== Xem kết quả ===== */
  function traCuu(ma) {
    var ls = doc(LS) || [];
    app.innerHTML = '<div class="kq"><h1>Xem kết quả</h1><form class="the" id="f"><label>Mã tra cứu (8 chữ cái)<input id="tc" autocomplete="off" spellcheck="false" maxlength="8" required></label><p class="loi" id="loi" role="alert" hidden></p><button class="nut chinh">Xem kết quả</button></form>' +
      (ls.length ? '<h2>Bài đã nộp trên máy này</h2>' + ls.map(function (x) { return '<button class="nut" data-tc="' + E(x.tc) + '">' + E(x.bai) + ' · ' + E(x.ten) + ' · ' + E(x.ngay) + '</button>'; }).join('') : '') + '<button class="link" id="ve">Về trang chủ</button></div>';
    $('#ve').onclick = trangChu;
    $$('[data-tc]').forEach(function (b) { b.onclick = function () { $('#tc').value = b.dataset.tc; xem(); }; });
    function xem() {
      var p = $('#loi'), n = $('#f button'); p.hidden = true; n.disabled = true; n.textContent = 'Đang tải…';
      goi({ a: 'ketQua', tc: $('#tc').value }).then(function (r) { if (r.ok) return veKetQua(r); p.hidden = false; p.textContent = r.loi || r.tb; }).catch(function () { p.hidden = false; p.textContent = MANG; }).finally(function () { n.disabled = false; n.textContent = 'Xem kết quả'; });
    }
    $('#f').onsubmit = function (e) { e.preventDefault(); xem(); };
    if (ma) { $('#tc').value = ma; xem(); }
  }
  function hienDA(c, v) {
    if (v === undefined || v === null || v === '') return '<em>bỏ trống</em>';
    if (v === true) return 'Đúng'; if (v === false) return 'Sai';
    if (c.dang === 'ds') return v.map(function (x, i) { return 'abcd'[i] + ') ' + (x === true ? 'Đúng' : x === false ? 'Sai' : '…'); }).join('; ');
    if (c.dang === 'match') return (Array.isArray(v) ? v : Object.keys(v).map(function (k) { return [k, v[k]]; })).map(function (p) { return M(p[0]) + ' → ' + M(p[1]); }).join('; ');
    if (c.dang === 'order') return v.map(function (s, i) { return (i + 1) + '. ' + M(s); }).join('<br>');
    if (Array.isArray(v)) return v.map(function (s) { return s ? M(s) : '…'; }).join('; ');
    return c.dang === 'fill' ? E(v) : M(v);
  }
  function veKetQua(r) {
    app.innerHTML = '<div class="kq"><h1>' + E(r.bai) + '</h1><div class="the diem"><b>' + String(r.diem).replace('.', ',') + '<small>/10</small></b><div><strong>' + E(r.ten) + '</strong> · ' + E(r.lop) + '<br>Đúng trọn vẹn ' + r.dung + '/' + r.tong + ' câu</div></div>' +
      (r.on.length ? '<h2>Phần cần ôn lại</h2>' + r.on.map(function (x) { return '<div class="the on"><p><strong>' + (x.bai ? 'Bài ' + x.bai + '. ' : '') + E(x.ten) + '</strong></p>' + (x.bai ? '<p class="phu">SGK trang ' + E(x.trang.join(', ')) + '</p>' : '') + '<p>' + x.y.map(E).join(' · ') + '</p></div>'; }).join('') : '<p>Em trả lời đúng tất cả các câu!</p>') +
      '<h2>Xem lại từng câu</h2>' + r.cau.map(function (c, i) {
        var k = c.d === 1 ? 'd' : c.d > 0 ? 'p' : 's', de = M(c.q, function (p) { return p.replace(/\[\]/g, '▢').replace('___', '……'); });
        return '<div class="the xem ' + k + '"><p><span class="nhan">' + (r.phan ? 'Phần ' + LA[c.ch - 1] + ' · Câu ' + soCau(r.cau, i) : 'Câu ' + (i + 1)) + ': ' + (k === 'd' ? 'Đúng' : k === 'p' ? 'Đúng một phần' : 'Chưa đúng') + '</span>' + (c.h ? ' · có dùng gợi ý' : '') + (c.f ? ' · chưa chắc' : '') + '</p>' + veHinh(c.hinh) + '<p>' + de + '</p>' + (c.menh || []).map(function (m, j) { return '<p>' + 'abcd'[j] + ') ' + M(m) + '</p>'; }).join('') + '<p>Em trả lời: ' + hienDA(c, c.v) + '</p>' + (k === 'd' ? '' : '<p><strong>Đáp án:</strong> ' + hienDA(c, c.da) + '</p>') + '<p class="phu">' + M(c.gt) + (c.trang ? ' (SGK tr. ' + E(c.trang) + ')' : '') + '</p>' + veHinh(c.hinhGiai) + '</div>';
      }).join('') + '<button class="nut" id="ve">Về trang chủ</button></div>';
    $('#ve').onclick = trangChu; scrollTo(0, 0);
  }

  /* ===== Hình vẽ ===== */
  // Hình có sẵn theo tên, hoặc SVG gửi kèm đề (đặt trong <img> để không chạy được mã)
  function veHinh(h) {
    if (!h) return '';
    if (h.slice(0, 4) !== '<svg') return HINH[h] || '';
    var w = parseFloat((/ width="([\d.]+)/.exec(h) || [])[1]) || 180, a = (/aria-label="([^"]*)"/.exec(h) || [])[1] || 'Hình vẽ';
    return '<img class="hinh de-hinh" style="width:' + Math.round(w * 1.75) + 'px" alt="' + a + '" src="data:image/svg+xml,' + encodeURIComponent(h) + '">';
  }
  function tg(them) { return '<svg class="hinh" viewBox="0 0 250 160" role="img" aria-label="Tam giác ABC vuông tại A"><path d="M30 130H210V20Z" fill="#FFF1E3" stroke="#33241A" stroke-width="2"/><path d="M196 130v-14h14" fill="none" stroke="#33241A"/><path d="M62 130a32 32 0 0 0-5-17" fill="none" stroke="#D9610B" stroke-width="2.5"/><g font-size="17" font-style="italic" fill="#33241A"><text x="13" y="136">B</text><text x="215" y="140">A</text><text x="215" y="22">C</text></g>' + them + '</svg>'; }
  var HINH = {
    tri: tg(''),
    abc: tg('<g font-size="17" font-style="italic" fill="#23579A"><text x="217" y="82">b</text><text x="118" y="150">c</text><text x="104" y="68">a</text></g>'),
    tt: '<svg class="hinh" viewBox="0 0 270 180" role="img" aria-label="Hai tiếp tuyến MA, MB của đường tròn tâm O"><circle cx="85" cy="90" r="65" fill="#FFF1E3" stroke="#23579A" stroke-width="2"/><path d="M85 90H240M85 90L112 31M85 90L112 149" stroke="#33241A" stroke-width="1.5" fill="none"/><path d="M112 31L240 90L112 149" stroke="#B3372B" stroke-width="2" fill="none"/><g font-size="17" font-style="italic" fill="#33241A"><text x="66" y="96">O</text><text x="246" y="96">M</text><text x="110" y="24">A</text><text x="110" y="168">B</text></g></svg>'
  };

  /* ===== Khởi động ===== */
  addEventListener('beforeunload', function () { if (B && !B.nop) { ghiGio(); luuMay(); } });
  addEventListener('online', function () { if (B && !B.nop) henGui(500); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { dongLuoi(); if ($('#lai')) $('#lai').click(); } });
  if (!window.API_URL) { app.innerHTML = '<div class="kq"><h1>Trang chưa sẵn sàng</h1><p>Chưa gắn địa chỉ máy chủ trong config.js.</p></div>'; return; }
  B = doc(KHOA);
  if (B && B.cau && B.nop) { app.innerHTML = ''; gui(false); }
  else if (B && B.cau) { vaoBai(); }
  else trangChu();
})();
