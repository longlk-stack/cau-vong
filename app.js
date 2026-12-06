import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.119.2/+esm';
import { SUPABASE_URL, SUPABASE_KEY } from './config.js?v=0.4';
import { ngayStr, soNgay, thuDauThang, homNay, keTiep, ngayDu5, chiVuong1, docDanhSach, theoMau, lichTuDanhSach } from './logic.js?v=0.4';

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
let kenh = null, henTai = 0;
let hangDoi = Promise.resolve();
const ghi = viec => (hangDoi = hangDoi.then(viec));   // ghi lần lượt để chạm nhanh nhiều lần vẫn đúng thứ tự
const tenTV = id => TV.find(t => t.id === id)?.ten ?? '?';
const TEN_TT = { truc: 'Trực', sau_truc: 'Sau trực' };
const NEN = { truc: 'background:#8a7f7455', sau_truc: 'background:#F2C14E77' };
const THU = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
const thuNgay = (y, m, d) => `${THU[new Date(y, m - 1, d).getDay()]} ${d}/${m}`;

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
  await taiLich();
  // Bạn khác sửa lịch thì tải lại (gom các thay đổi dồn dập thành một lần)
  kenh ??= sb.channel('cau-vong')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'lich_truc' }, () => { clearTimeout(henTai); henTai = setTimeout(taiLich, 600) })
    .subscribe();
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
  $('#ten-thang').textContent = `Tháng ${m}/${y}`;
  let h = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map(x => `<b>${x}</b>`).join('') + '<span></span>'.repeat(thuDauThang(y, m));
  for (let d = 1; d <= n; d++) {
    const k = ngayStr(y, m, d), cua = L[toi.id]?.[k];
    const ranh = TV.filter(t => L[t.id]?.[k] !== 'truc');
    const nhan = `${thuNgay(y, m, d)}. Mày: ${TEN_TT[cua] || 'Rảnh'}. Rảnh: ${ranh.map(t => t.ten).join(', ') || 'không ai'}`;
    h += `<button class="day${ranh.length === TV.length ? ' all' : ''}${k < hn ? ' qua' : ''}${k === hn ? ' nay' : ''}" data-ngay="${k}" style="${NEN[cua] || ''}" aria-label="${esc(nhan)}">`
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
      + (dep.length > 5 ? `<p class="sub" style="margin:8px 0 0">Còn ${dep.length - 5} ngày nữa cũng đủ 5 người.</p>` : '');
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
  });
  // gọi Supabase ngay trong hàm này có thể treo (theo tài liệu supabase-js), nên đẩy ra ngoài
  sb.auth.onAuthStateChange((_e, session) => setTimeout(() => hien(session)));
}
