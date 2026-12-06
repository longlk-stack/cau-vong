import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.119.2/+esm';
import { SUPABASE_URL, SUPABASE_KEY } from './config.js?v=0.5';
import { pad, ngayStr, soNgay, thuDauThang, homNay, keTiep, ngayDu5, chiVuong1, docDanhSach, theoMau, lichTuDanhSach, tinhHen } from './logic.js?v=0.5';

const $ = s => document.querySelector(s);
const sb = SUPABASE_URL && SUPABASE_KEY ? createClient(SUPABASE_URL, SUPABASE_KEY) : null;
const bao = (chu, loi = false) => { $('#bao').textContent = chu; $('#bao').classList.toggle('loi', loi) };
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const toast = t => { const e = $('#toast'); e.textContent = t; e.classList.add('show'); clearTimeout(e._t); e._t = setTimeout(() => e.classList.remove('show'), 2500) };
// Bỏ dấu và khoảng trắng để "Cauvong Tỵ" gõ trên điện thoại vẫn đúng.
const chuan = s => s.normalize('NFD').replace(/[̀-ͯ\s]/g, '').replace(/đ/gi, 'd').toLowerCase();
// Supabase cần email: tên đăng nhập "CauvongBau" thành cauvongbau@cauvong.app (địa chỉ ẩn, app không gửi thư).
const thanhEmail = ten => chuan(ten) + '@cauvong.app';

// ---------- Trạng thái chung ----------
let TV = [], toi = null;                       // 5 thành viên; mình là ai
let L = {};                                    // lịch tháng đang xem: L[id][ngày] = 'truc' | 'sau_truc'
const t0 = new Date(); let thang = { y: t0.getFullYear(), m: t0.getMonth() + 1 };
let NN = [];                                   // người nhà ("Nhà tao") của cả nhóm
let BH = null, HN = [], PH = [];               // buổi hẹn mới nhất, các ngày của nó, phiếu "Tao đi"
let kenh = null;
const hen = {};                                // hẹn giờ tải lại, gom thay đổi dồn dập
const taiSau = (ten, viec) => { clearTimeout(hen[ten]); hen[ten] = setTimeout(viec, 600) };
let hangDoi = Promise.resolve();
const ghi = viec => (hangDoi = hangDoi.then(viec));   // ghi lần lượt để chạm nhanh nhiều lần vẫn đúng thứ tự
const tenTV = id => TV.find(t => t.id === id)?.ten ?? '?';
const TEN_TT = { truc: 'Trực', sau_truc: 'Sau trực' };
const NEN = { truc: 'background:#8a7f7455', sau_truc: 'background:#F2C14E77' };
const THU = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
const thuNgay = (y, m, d) => `${THU[new Date(y, m - 1, d).getDay()]} ${d}/${m}`;
const thuNgayStr = k => thuNgay(...k.split('-').map(Number));
const BUOI = { toi: 'buổi tối', trua: 'buổi trưa', ca_ngay: 'cả ngày' };
const hanStr = iso => {
  const t = new Date(iso), con = Math.round((t - Date.now()) / 3600e3);
  return `${pad(t.getHours())}:${pad(t.getMinutes())} ${thuNgay(t.getFullYear(), t.getMonth() + 1, t.getDate())}` + (con > 0 ? ` (còn ${con} giờ)` : '');
};

async function hien(session) {
  $('#dang-nhap').hidden = !!session;
  $('#trong').hidden = !session;
  if (!session) { if (kenh) sb.removeChannel(kenh); kenh = null; return; }
  const { data, error } = await sb.from('thanh_vien').select('id, ten, mau, user_id').order('id');
  toi = data?.find(t => t.user_id === session.user.id);
  $('#chao').textContent = error ? 'Chưa tải được dữ liệu, thử mở lại app.' : toi ? `Tao là ${toi.ten}` : 'Tài khoản này không có trong nhóm.';
  $('#lich').hidden = !toi;
  if (!toi) return;
  TV = data;
  NN = (await sb.from('nguoi_nha').select('id, thanh_vien_id, ten').order('id')).data || [];
  await taiLich();
  await taiHen();
  // Bạn khác sửa gì thì tải lại phần đó
  const nghe = (k, bang, viec) => k.on('postgres_changes', { event: '*', schema: 'public', table: bang }, () => taiSau(bang, viec));
  if (!kenh) {
    kenh = sb.channel('cau-vong');
    nghe(kenh, 'lich_truc', taiLich);
    for (const b of ['buoi_hen', 'buoi_hen_ngay', 'phieu_ngay']) nghe(kenh, b, taiHen);
    kenh.subscribe();
  }
}

// ---------- Lịch trực ----------
async function taiLich() {
  const { y, m } = thang;
  const { data, error } = await sb.from('lich_truc').select('thanh_vien_id, ngay, trang_thai')
    .gte('ngay', ngayStr(y, m, 1)).lte('ngay', ngayStr(y, m, soNgay(y, m)));
  if (y !== thang.y || m !== thang.m) return;   // đã chuyển tháng khác trong lúc chờ
  if (error) return toast('Chưa tải được lịch, kiểm tra mạng rồi mở lại app.');
  L = {};
  for (const r of data) (L[r.thanh_vien_id] ??= {})[r.ngay] = r.trang_thai;
  // Ô nhập nhanh hiện sẵn các ngày trực hiện có của mình (trừ lúc đang gõ dở)
  if (document.activeElement !== $('#ds-truc'))
    $('#ds-truc').value = Object.keys(L[toi.id] || {}).filter(k => L[toi.id][k] === 'truc').sort().map(k => +k.slice(8)).join(', ');
  veLich();
}

function veLich() {
  const { y, m } = thang, n = soNgay(y, m), hn = homNay();
  const ngayChot = tinhHen(HN, PH, TV.length).chot?.ngay;
  $('#ten-thang').textContent = `Tháng ${m}/${y}`;
  let h = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map(x => `<b>${x}</b>`).join('') + '<span></span>'.repeat(thuDauThang(y, m));
  for (let d = 1; d <= n; d++) {
    const k = ngayStr(y, m, d), cua = L[toi.id]?.[k];
    const ranh = TV.filter(t => L[t.id]?.[k] !== 'truc');
    const nhan = `${thuNgay(y, m, d)}. Mày: ${TEN_TT[cua] || 'Rảnh'}. Rảnh: ${ranh.map(t => t.ten).join(', ') || 'không ai'}`;
    h += `<button class="day${ranh.length === TV.length ? ' all' : ''}${k === ngayChot ? ' chot' : ''}${k < hn ? ' qua' : ''}${k === hn ? ' nay' : ''}" data-ngay="${k}" style="${NEN[cua] || ''}" aria-label="${esc(nhan)}">`
      + `<span>${d}</span><span class="dots">${ranh.map(t => `<i style="background:${t.mau}"></i>`).join('')}</span></button>`;
  }
  $('#cal').innerHTML = h;
  $('#ban').innerHTML = 'Chấm màu = đứa rảnh hôm đó: ' + TV.map(t => `<span style="--c:${t.mau}">${esc(t.ten)}</span>`).join('');
  const daQua = ngayStr(y, m, n) < hn;
  const chua = TV.filter(t => !Object.keys(L[t.id] || {}).length);
  $('#chua-nhap').hidden = !chua.length || daQua;
  $('#chua-nhap').textContent = `${chua.map(t => t.ten).join(', ')} chưa nhập lịch tháng ${m}, app đang tính là rảnh cả tháng.`;
  veNgayDep();
}

function veNgayDep() {
  const { y, m } = thang, ids = TV.map(t => t.id), hn = homNay();
  if (ngayStr(y, m, soNgay(y, m)) < hn) { $('#best').innerHTML = `<p class="sub" style="margin:0">Tháng ${m} đã qua.</p>`; return; }
  const dep = ngayDu5(y, m, L, ids, hn);
  if (dep.length) {
    $('#best').innerHTML = dep.slice(0, 5).map(x => `<div class="row"><div><b>${thuNgay(y, m, x.d)}</b><div class="sub">${x.met ? x.met + ' đứa vừa xong ca trực' : 'Cả 5 đều khỏe'}</div></div></div>`).join('')
      + (dep.length > 5 ? `<p class="sub" style="margin:8px 0 0">Còn ${dep.length - 5} ngày nữa cũng đủ 5 người.</p>` : '')
      + `<div class="hang" style="margin-top:10px"><select id="hen-buoi" aria-label="Buổi"><option value="toi">Buổi tối</option><option value="trua">Buổi trưa</option><option value="ca_ngay">Cả ngày</option></select>`
      + `<select id="hen-han" aria-label="Hạn chốt"><option value="24">Chốt sau 24 giờ</option><option value="48" selected>Chốt sau 48 giờ</option><option value="72">Chốt sau 72 giờ</option></select></div>`
      + `<button class="btn main" data-tao-hen style="width:100%;margin-top:8px">Tạo buổi hẹn với ${Math.min(3, dep.length)} ngày đẹp nhất</button>`;
    return;
  }
  const gan = chiVuong1(y, m, L, ids, hn).slice(0, 3);
  $('#best').innerHTML = `<p style="margin:0 0 6px">Tháng ${m} chưa có ngày nào đủ 5 người.</p>`
    + gan.map(x => `<div class="row"><div><b>${thuNgay(y, m, x.d)}</b><div class="sub">Chỉ vướng ${x.id === toi.id ? 'mày' : esc(tenTV(x.id))} (trực)</div></div>`
      + (x.id === toi.id ? '' : `<button class="btn sec nho" data-nho="${x.d}|${x.id}">Nhờ đổi trực</button>`) + '</div>').join('')
    + '<p class="sub" style="margin:8px 0 0">Thương lượng đổi ca, hoặc dời sang tháng sau.</p>';
}

function chamNgay(k) {
  const cu = L[toi.id]?.[k], moi = keTiep(cu);
  if (moi) (L[toi.id] ??= {})[k] = moi; else delete L[toi.id][k];
  veLich();
  toast(`${+k.slice(8)}/${+k.slice(5, 7)}: ${TEN_TT[moi] || 'Rảnh'}`);
  ghi(async () => {
    const { error } = moi
      ? await sb.from('lich_truc').upsert({ thanh_vien_id: toi.id, ngay: k, trang_thai: moi })
      : await sb.from('lich_truc').delete().match({ thanh_vien_id: toi.id, ngay: k });
    if (error) { toast('Chưa lưu được, kiểm tra mạng rồi chạm lại.'); taiLich(); }
  });
}

async function nhoDoiTruc(d, id) {
  const text = `${tenTV(id)} ơi, ngày ${d}/${thang.m} cả nhóm Cầu vồng rảnh hết, chỉ mày trực. Đổi ca được không? ${location.origin + location.pathname}`;
  try { if (navigator.share) return await navigator.share({ text }) } catch (e) { if (e.name === 'AbortError') return }
  try { await navigator.clipboard.writeText(text); toast('Đã chép lời nhắn, dán vào nhóm Zalo nhé') }
  catch { prompt('Chép lời nhắn này gửi vào nhóm:', text) }
}

function luuNhanh(e) {
  e.preventDefault();
  const { y, m } = thang, n = soNgay(y, m);
  const ds = docDanhSach($('#ds-truc').value, n);
  if (!confirm(ds.length ? `Ghi đè lịch tháng ${m}/${y} của mày: trực ${ds.length} ngày (${ds.join(', ')})?` : `Xóa hết lịch tháng ${m}/${y} của mày (thành rảnh cả tháng)?`)) return;
  const tt = lichTuDanhSach(ds, n);
  L[toi.id] = Object.fromEntries(Object.entries(tt).map(([d, v]) => [ngayStr(y, m, +d), v]));
  veLich();
  ghi(async () => {
    let { error } = await sb.from('lich_truc').delete().eq('thanh_vien_id', toi.id).gte('ngay', ngayStr(y, m, 1)).lte('ngay', ngayStr(y, m, n));
    const dong = Object.entries(L[toi.id]).map(([ngay, trang_thai]) => ({ thanh_vien_id: toi.id, ngay, trang_thai }));
    if (!error && dong.length) ({ error } = await sb.from('lich_truc').insert(dong));
    toast(error ? 'Chưa lưu được, kiểm tra mạng rồi lưu lại.' : `Đã lưu lịch tháng ${m}`);
    if (error) taiLich();
  });
}

// ---------- Buổi hẹn: "Tao đi" + "Nhà tao" ----------
async function taiHen() {
  const { data: bh, error } = await sb.from('buoi_hen').select('id, nguoi_tao, han_chot').order('tao_luc', { ascending: false }).limit(1).maybeSingle();
  if (error) return toast('Chưa tải được buổi hẹn, kiểm tra mạng rồi mở lại app.');
  let hn = [], ph = [];
  if (bh) {
    hn = (await sb.from('buoi_hen_ngay').select('id, ngay, buoi').eq('buoi_hen_id', bh.id).order('ngay')).data || [];
    if (hn.length) ph = (await sb.from('phieu_ngay').select('buoi_hen_ngay_id, thanh_vien_id, di_cung').in('buoi_hen_ngay_id', hn.map(n => n.id))).data || [];
  }
  [BH, HN, PH] = [bh, hn, ph];
  veHen();
  veLich();   // tô ngày đã chốt trên lịch
}

const nhaCua = p => (p?.di_cung || []).map(id => NN.find(x => x.id === id)?.ten).filter(Boolean);
const diKem = p => esc(tenTV(p.thanh_vien_id)) + (nhaCua(p).length ? ` (+${nhaCua(p).map(esc).join(', ')})` : '');

function veHen() {
  if (!BH) { $('#hen-the').innerHTML = '<p class="sub" style="margin:0">Chưa có buổi hẹn nào. Tạo từ danh sách ngày đủ 5 người ở trên.</p>'; return; }
  const { ds, chot } = tinhHen(HN, PH, TV.length);
  const het = new Date(BH.han_chot) <= new Date(), khoa = het ? ' disabled' : '';
  const nhaToi = NN.filter(x => x.thanh_vien_id === toi.id);
  let h = `<div class="sub">${esc(tenTV(BH.nguoi_tao))} tạo · hạn chốt ${hanStr(BH.han_chot)}${het ? ', đã hết hạn' : ''}</div>`;
  h += ds.map(n => {
    const cua = n.phieu.find(p => p.thanh_vien_id === toi.id), tongNha = n.phieu.reduce((s, p) => s + nhaCua(p).length, 0);
    return `<div class="row" style="flex-wrap:wrap"><div style="flex:1"><b>${thuNgayStr(n.ngay)}, ${BUOI[n.buoi] || n.buoi}</b>`
      + `<div class="sub">${n.phieu.length}/${TV.length} đi${tongNha ? `, thêm ${tongNha} người nhà` : ''}: ${n.phieu.map(diKem).join('; ') || 'chưa ai'}</div>`
      + `<div class="bar"><i style="width:${n.phieu.length / TV.length * 100}%"></i></div></div>`
      + `<button class="btn ${cua ? 'main' : 'sec'}" data-di="${n.id}"${khoa}>${cua ? 'Tao đi ✓' : 'Tao đi'}</button>`
      + (cua && nhaToi.length ? `<div class="fam"><span class="sub">Nhà tao:</span>${nhaToi.map(x => `<button class="chip ${cua.di_cung.includes(x.id) ? 'on' : 'off'}" style="background:${toi.mau}" data-nha="${n.id}|${x.id}" aria-pressed="${cua.di_cung.includes(x.id)}"${khoa}>${esc(x.ten)}</button>`).join('')}</div>` : '')
      + '</div>';
  }).join('');
  if (chot) {
    const nha = chot.phieu.reduce((s, p) => s + nhaCua(p).length, 0);
    h += `<p class="chot-bao"><b>Đã chốt: ${thuNgayStr(chot.ngay)}, ${BUOI[chot.buoi] || chot.buoi}.</b> Cả ${TV.length} đứa đều đi${nha ? `, thêm ${nha} người nhà` : ''}.</p>`;
  } else if (het) {
    const gan = [...ds].sort((a, b) => b.phieu.length - a.phieu.length)[0];
    const thieu = gan ? TV.filter(t => !gan.phieu.some(p => p.thanh_vien_id === t.id)).map(t => esc(t.ten)).join(', ') : '';
    h += `<p style="margin:10px 0 0">Hết hạn mà chưa ngày nào đủ 5/5${gan ? ` (gần nhất ${thuNgayStr(gan.ngay)}, thiếu ${thieu})` : ''}. Thương lượng đổi ca, hoặc tạo buổi hẹn mới cho đợt sau.</p>`;
  } else {
    const chua = TV.filter(t => !PH.some(p => p.thanh_vien_id === t.id));
    h += `<p class="sub" style="margin:10px 0 0">Chỉ chốt khi đủ 5/5.${chua.length ? ` Chưa bấm ngày nào: ${chua.map(t => esc(t.ten)).join(', ')}.` : ''}</p>`;
  }
  if (BH.nguoi_tao === toi.id) h += `<button class="btn sec nho" data-huy-hen style="margin-top:10px">Hủy buổi hẹn này</button>`;
  $('#hen-the').innerHTML = h;
}

async function taoHen() {
  const { y, m } = thang, dep = ngayDu5(y, m, L, TV.map(t => t.id), homNay()).slice(0, 3);
  if (BH && new Date(BH.han_chot) > new Date() && !confirm('Đang có buổi hẹn chưa hết hạn. Tạo buổi mới thay cho buổi đó?')) return;
  const buoi = $('#hen-buoi').value, gio = +$('#hen-han').value;
  const { data, error } = await sb.from('buoi_hen').insert({ nguoi_tao: toi.id, han_chot: new Date(Date.now() + gio * 3600e3).toISOString() }).select('id').single();
  const loi = error || (await sb.from('buoi_hen_ngay').insert(dep.map(x => ({ buoi_hen_id: data.id, ngay: ngayStr(y, m, x.d), buoi })))).error;
  if (loi) {
    if (data) await sb.from('buoi_hen').delete().eq('id', data.id);   // không để lại buổi hẹn rỗng
    return toast('Chưa tạo được buổi hẹn, kiểm tra mạng rồi thử lại.');
  }
  toast(`Đã tạo buổi hẹn, hạn chốt ${gio} giờ. Nhắn cả nhóm vào bấm "Tao đi" nhé`);
  await taiHen();
  $('#hen').scrollIntoView({ behavior: 'smooth' });
}

function chonDi(nid) {
  const cua = PH.find(p => p.buoi_hen_ngay_id === nid && p.thanh_vien_id === toi.id);
  PH = cua ? PH.filter(p => p !== cua) : [...PH, { buoi_hen_ngay_id: nid, thanh_vien_id: toi.id, di_cung: [] }];
  veHen(); veLich();
  ghi(async () => {
    const { error } = cua
      ? await sb.from('phieu_ngay').delete().match({ buoi_hen_ngay_id: nid, thanh_vien_id: toi.id })
      : await sb.from('phieu_ngay').insert({ buoi_hen_ngay_id: nid, thanh_vien_id: toi.id });
    if (error) { toast('Chưa lưu được (có thể đã hết hạn chốt).'); taiHen(); }
  });
}

function chonNha(nid, nnid) {
  const cua = PH.find(p => p.buoi_hen_ngay_id === nid && p.thanh_vien_id === toi.id);
  if (!cua) return;
  cua.di_cung = cua.di_cung.includes(nnid) ? cua.di_cung.filter(x => x !== nnid) : [...cua.di_cung, nnid];
  const moi = [...cua.di_cung];
  veHen();
  ghi(async () => {
    const { error } = await sb.from('phieu_ngay').update({ di_cung: moi }).match({ buoi_hen_ngay_id: nid, thanh_vien_id: toi.id });
    if (error) { toast('Chưa lưu được, kiểm tra mạng rồi chọn lại.'); taiHen(); }
  });
}

async function huyHen() {
  if (!confirm('Hủy buổi hẹn này? Phiếu "Tao đi" của cả nhóm sẽ mất.')) return;
  const { error } = await sb.from('buoi_hen').delete().eq('id', BH.id);
  toast(error ? 'Chưa hủy được, thử lại nhé.' : 'Đã hủy buổi hẹn');
  taiHen();
}

// ---------- Đăng nhập / kích hoạt ----------
// Gửi form: khóa nút trong lúc chờ, báo lỗi dễ hiểu
const guiForm = (form, lam) => form.onsubmit = async e => {
  e.preventDefault();
  const nut = form.querySelector('button:not([type])');
  nut.disabled = true;
  bao('Đang xử lý…');
  const loi = await lam();
  nut.disabled = false;
  bao(loi || '', !!loi);
};

if (!sb) {
  bao('Chưa nối máy chủ, chưa đăng nhập được.');
} else {
  document.querySelectorAll('#dang-nhap form button:not([type])').forEach(b => b.disabled = false);
  document.querySelectorAll('[data-doi]').forEach(b => b.onclick = () => {
    $('#form-vao').hidden = b.dataset.doi !== 'vao';
    $('#form-kich').hidden = b.dataset.doi !== 'kich';
    bao('');
  });

  guiForm($('#form-vao'), async () => {
    const { error } = await sb.auth.signInWithPassword({ email: thanhEmail($('#ten-dn').value), password: $('#mat-khau').value });
    if (!error) return;
    return /invalid login/i.test(error.message)
      ? 'Sai tên đăng nhập hoặc mật khẩu. Chưa kích hoạt thì bấm "Kích hoạt tài khoản"; quên mật khẩu thì nhắn anh Bầu.'
      : 'Chưa vào được: ' + error.message;
  });

  guiForm($('#form-kich'), async () => {
    if ($('#k-mk').value !== $('#k-mk2').value) return 'Hai lần gõ mật khẩu chưa giống nhau.';
    // Máy chủ chỉ nhận khi tên thuộc nhóm, mã kích hoạt đúng, và tài khoản chưa kích hoạt (xem supabase/003_ma_kich_hoat.sql)
    const { error } = await sb.auth.signUp({
      email: thanhEmail($('#k-ten').value),
      password: $('#k-mk').value,
      options: { data: { ma_kich_hoat: chuan($('#k-ma').value) } },
    });
    if (!error) return;
    if (/already registered|already exists/i.test(error.message)) return 'Tài khoản này kích hoạt rồi. Bấm "Đăng nhập"; quên mật khẩu thì nhắn anh Bầu.';
    if (/database error/i.test(error.message)) return 'Sai tên đăng nhập hoặc mã kích hoạt.';
    if (/password/i.test(error.message)) return 'Mật khẩu cần ít nhất 6 ký tự.';
    return 'Chưa kích hoạt được: ' + error.message;
  });

  $('#nut-thoat').onclick = () => sb.auth.signOut();
  $('#form-nhanh').onsubmit = luuNhanh;
  $('#nut-mau').onclick = () => {
    const { y, m } = thang;
    $('#ds-truc').value = theoMau(+$('#mau-dau').value, +$('#mau-nghi').value, soNgay(y, m)).join(', ');
  };
  $('#trong').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.ngay) chamNgay(b.dataset.ngay);
    else if (b.dataset.thang) {
      const t = new Date(thang.y, thang.m - 1 + +b.dataset.thang, 1);
      thang = { y: t.getFullYear(), m: t.getMonth() + 1 };
      taiLich();
    } else if (b.dataset.nho) nhoDoiTruc(...b.dataset.nho.split('|').map(Number));
    else if (b.hasAttribute('data-tao-hen')) taoHen();
    else if (b.dataset.di) chonDi(+b.dataset.di);
    else if (b.dataset.nha) chonNha(...b.dataset.nha.split('|').map(Number));
    else if (b.hasAttribute('data-huy-hen')) huyHen();
  });
  // gọi Supabase ngay trong hàm này có thể treo (theo tài liệu supabase-js), nên đẩy ra ngoài
  sb.auth.onAuthStateChange((_e, session) => setTimeout(() => hien(session)));
}
