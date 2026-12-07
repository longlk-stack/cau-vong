import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.119.2/+esm';
import { SUPABASE_URL, SUPABASE_KEY } from './config.js?v=0.9';
import { pad, ngayStr, soNgay, thuDauThang, homNay, gioBan, khungRanh, khungNgay, homTruoc, dai, GIO_SOM, GIO_MUON, CAN, ngayDu5, chiVuong1, docDanhSach, theoMau, lichTuDanhSach, tinhHen, soNgayLuu, chonDeCu, xepSoQuan, soDu, cachTra, docSoTien, linkVietQR, khongDau } from './logic.js?v=0.9';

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
let L = {};                                    // lịch tháng đang xem: L[id][ngày] = { trang_thai, tu_gio, den_gio }
let chon = null, GAN = [];                     // ngày đang sửa lịch; các ngày "chỉ vướng 1 người" đang hiện
const t0 = new Date(); let thang = { y: t0.getFullYear(), m: t0.getMonth() + 1 };
let NN = [];                                   // người nhà ("Nhà tao") của cả nhóm
let BH = null, HN = [], PH = [];               // buổi hẹn mới nhất, các ngày của nó, phiếu "Tao đi"
let Q = [], PQ = [];                           // sổ quán; phiếu bình chọn quán của buổi hẹn BH
const daGoiChot = new Set();                   // buổi hẹn đã nhờ máy chủ chốt quán (gọi một lần)
let KC = [], DN = [];                          // các khoản chi; các lần "Đã nhận"
let kenh = null;
const hen = {};                                // hẹn giờ tải lại, gom thay đổi dồn dập
const taiSau = (ten, viec) => { clearTimeout(hen[ten]); hen[ten] = setTimeout(viec, 600) };
let hangDoi = Promise.resolve();
const ghi = viec => (hangDoi = hangDoi.then(viec));   // ghi lần lượt để chạm nhanh nhiều lần vẫn đúng thứ tự
const tenTV = id => TV.find(t => t.id === id)?.ten ?? '?';
const TEN_TT = { truc: 'Trực', sau_truc: 'Sau trực', ban: 'Bận' };
const MAU_TT = { truc: '#8a7f7455', sau_truc: '#F2C14E77', ban: 'var(--soc)' };
// Nền ô ngày: tô cả ô, hoặc chỉ dải giờ bận theo chiều dọc (trên = 0h, dưới = 24h)
function nen(r) {
  if (!r) return '';
  if (r.tu_gio == null) return `background:${MAU_TT[r.trang_thai]}`;
  const [a, z] = [r.tu_gio, r.tu_gio < r.den_gio ? r.den_gio : 24].map(h => (h / 24 * 100).toFixed(1) + '%');
  return r.trang_thai === 'ban' ? `background:linear-gradient(var(--card) ${a},transparent ${a} ${z},var(--card) ${z}),var(--soc)`
    : `background:linear-gradient(var(--card) ${a},${MAU_TT.truc} ${a} ${z},var(--card) ${z})`;
}
const gioStr = ([a, z]) => `${a}h–${z}h`;
const caNgay = khung => dai(khung) === GIO_MUON - GIO_SOM;
const khungStr = khung => (caNgay(khung) ? 'cả ngày' : khung.map(gioStr).join(', '));
const moTa = r => !r ? 'Rảnh' : TEN_TT[r.trang_thai] + (r.tu_gio != null ? ` ${gioStr([r.tu_gio, r.den_gio])}` : r.trang_thai === 'truc' ? ' 24h' : r.trang_thai === 'ban' ? ' cả ngày' : '');
const buoiStr = n => (n.tu_gio != null ? gioStr([n.tu_gio, n.den_gio]) : BUOI[n.buoi] || n.buoi);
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
  const { data, error } = await sb.from('thanh_vien').select('id, ten, mau, user_id, ngan_hang, so_tai_khoan, ten_chu_tk').order('id');
  toi = data?.find(t => t.user_id === session.user.id);
  $('#chao').textContent = error ? 'Chưa tải được dữ liệu, thử mở lại app.' : toi ? `Tao là ${toi.ten}` : 'Tài khoản này không có trong nhóm.';
  $('#lich').hidden = !toi;
  if (!toi) return;
  TV = data;
  NN = (await sb.from('nguoi_nha').select('id, thanh_vien_id, ten').order('id')).data || [];
  moTien();
  await taiLich();
  await taiQuan();
  await taiHen();
  await taiTien();
  // Bạn khác sửa gì thì tải lại phần đó
  const nghe = (k, bang, viec) => k.on('postgres_changes', { event: '*', schema: 'public', table: bang }, () => taiSau(bang, viec));
  if (!kenh) {
    kenh = sb.channel('cau-vong');
    nghe(kenh, 'lich_truc', taiLich);
    nghe(kenh, 'quan', taiQuan);
    for (const b of ['khoan_chi', 'thanh_toan']) nghe(kenh, b, taiTien);
    for (const b of ['buoi_hen', 'buoi_hen_ngay', 'phieu_ngay', 'phieu_quan']) nghe(kenh, b, taiHen);
    kenh.subscribe();
  }
}

// ---------- Lịch trực ----------
async function taiLich() {
  const { y, m } = thang;
  const { data, error } = await sb.from('lich_truc').select('thanh_vien_id, ngay, trang_thai, tu_gio, den_gio')
    .gte('ngay', ngayStr(y, m, 1)).lte('ngay', ngayStr(y, m, soNgay(y, m)));
  if (y !== thang.y || m !== thang.m) return;   // đã chuyển tháng khác trong lúc chờ
  if (error) return toast('Chưa tải được lịch, kiểm tra mạng rồi mở lại app.');
  L = {};
  for (const r of data) (L[r.thanh_vien_id] ??= {})[r.ngay] = r;
  // Ô nhập nhanh hiện sẵn các ngày trực hiện có của mình (trừ lúc đang gõ dở)
  if (document.activeElement !== $('#ds-truc'))
    $('#ds-truc').value = Object.keys(L[toi.id] || {}).filter(k => L[toi.id][k].trang_thai === 'truc' && L[toi.id][k].tu_gio == null).sort().map(k => +k.slice(8)).join(', ');
  veLich();
}

function veLich() {
  const { y, m } = thang, n = soNgay(y, m), hn = homNay(), ids = TV.map(t => t.id);
  const ngayChot = tinhHen(HN, PH, TV.length).chot?.ngay;
  $('#ten-thang').textContent = `Tháng ${m}/${y}`;
  let h = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map(x => `<b>${x}</b>`).join('') + '<span></span>'.repeat(thuDauThang(y, m));
  for (let d = 1; d <= n; d++) {
    const k = ngayStr(y, m, d), cua = L[toi.id]?.[k];
    const ranh = TV.map(t => ({ t, kh: khungRanh(gioBan(L, t.id, k, homTruoc(y, m, d))) })).filter(x => x.kh.length);
    const nhan = `${thuNgay(y, m, d)}. Mày: ${moTa(cua)}. Rảnh: ${ranh.map(x => x.t.ten + (caNgay(x.kh) ? '' : ` (${khungStr(x.kh)})`)).join(', ') || 'không ai'}`;
    h += `<button class="day${khungNgay(y, m, d, L, ids).length ? ' all' : ''}${k === ngayChot ? ' chot' : ''}${k === chon ? ' chon' : ''}${k < hn ? ' qua' : ''}${k === hn ? ' nay' : ''}" data-ngay="${k}" style="${nen(cua)}" aria-label="${esc(nhan)}" aria-pressed="${k === chon}">`
      + `<span>${d}</span><span class="dots">${ranh.map(x => `<i class="${caNgay(x.kh) ? '' : 'mot'}" style="--c:${x.t.mau}"></i>`).join('')}</span></button>`;
  }
  $('#cal').innerHTML = h;
  $('#ban').innerHTML = 'Chấm đặc = rảnh cả ngày, chấm rỗng = rảnh được 4 tiếng: ' + TV.map(t => `<span style="--c:${t.mau}">${esc(t.ten)}</span>`).join('');
  const daQua = ngayStr(y, m, n) < hn;
  const chua = TV.filter(t => !Object.keys(L[t.id] || {}).length);
  $('#chua-nhap').hidden = !chua.length || daQua;
  $('#chua-nhap').textContent = `${chua.map(t => t.ten).join(', ')} chưa nhập lịch tháng ${m}, app đang tính là rảnh cả tháng.`;
  veNgaySua();
  veNgayDep();
}

// Bảng chọn lịch cho ngày đang chạm: cả ngày, tua, hoặc một khung giờ
function veNgaySua() {
  const e = $('#ngay-sua');
  e.hidden = !chon || !chon.startsWith(ngayStr(thang.y, thang.m, 1).slice(0, 8));
  if (e.hidden || e.contains(document.activeElement) && document.activeElement.tagName === 'SELECT') return;   // đang chọn giờ thì không vẽ lại
  const r = L[toi.id]?.[chon], [y, m, d] = chon.split('-').map(Number);
  const dang = r ? `${r.trang_thai}|${r.tu_gio ?? ''}|${r.den_gio ?? ''}` : '||';
  const nut = (chu, tt = '', tu = '', den = '') => `<button type="button" class="btn ${dang === `${tt}|${tu}|${den}` ? 'main' : 'sec'} nho" data-dat="${tt}|${tu}|${den}">${chu}</button>`;
  const gio = (id, ten, ht, tu) => `<select id="${id}" aria-label="${ten}">${Array.from({ length: 24 }, (_, i) => i + tu).map(g => `<option value="${g}"${g === ht ? ' selected' : ''}>${g}h</option>`).join('')}</select>`;
  e.innerHTML = `<b>${thuNgay(y, m, d)}, mày: ${moTa(r)}</b>`
    + `<div class="hang">${nut('Rảnh')}${nut('Trực 24h', 'truc')}${nut('Sau trực', 'sau_truc')}${nut('Bận cả ngày', 'ban')}</div>`
    + `<div class="sub">Trực tua hay bận vài tiếng thì chọn giờ (qua đêm: giờ kết thúc nhỏ hơn, vd 19h → 7h)</div>`
    + `<div class="hang sub"><select id="gio-loai" aria-label="Loại"><option value="ban">Bận</option><option value="truc"${r?.trang_thai === 'truc' ? ' selected' : ''}>Trực</option></select>`
    + `từ ${gio('gio-tu', 'Từ giờ', r?.tu_gio ?? 14, 0)} đến ${gio('gio-den', 'Đến giờ', r?.den_gio ?? 18, 1)}<button type="button" class="btn main nho" data-dat-gio>Lưu</button></div>`;
}

function veNgayDep() {
  const { y, m } = thang, ids = TV.map(t => t.id), hn = homNay();
  if (ngayStr(y, m, soNgay(y, m)) < hn) { $('#best').innerHTML = `<p class="sub" style="margin:0">Tháng ${m} đã qua.</p>`; return; }
  const dep = ngayDu5(y, m, L, ids, hn);
  if (dep.length) {
    $('#best').innerHTML = dep.slice(0, 5).map(x => `<div class="row"><div><b>${thuNgay(y, m, x.d)}</b><div class="sub">Cả nhóm rảnh ${khungStr(x.khung)}${x.met ? ` · ${x.met} đứa vừa xong ca trực` : ''}</div></div></div>`).join('')
      + (dep.length > 5 ? `<p class="sub" style="margin:8px 0 0">Còn ${dep.length - 5} ngày nữa cũng đủ 5 người.</p>` : '')
      + `<div class="hang" style="margin-top:10px"><select id="hen-han" aria-label="Hạn chốt"><option value="24">Chốt sau 24 giờ</option><option value="48" selected>Chốt sau 48 giờ</option><option value="72">Chốt sau 72 giờ</option></select></div>`
      + `<button class="btn main" data-tao-hen style="width:100%;margin-top:8px">Tạo buổi hẹn với ${Math.min(3, dep.length)} ngày đẹp nhất</button>`;
    return;
  }
  GAN = chiVuong1(y, m, L, ids, hn).slice(0, 3);
  $('#best').innerHTML = `<p style="margin:0 0 6px">Tháng ${m} chưa có ngày nào cả 5 cùng rảnh ${CAN} tiếng liền.</p>`
    + GAN.map((x, i) => `<div class="row"><div><b>${thuNgay(y, m, x.d)}</b><div class="sub">Chỉ vướng ${x.id === toi.id ? 'mày' : esc(tenTV(x.id))} (${moTa(x.r).toLowerCase()}); gỡ được thì cả nhóm rảnh ${khungStr(x.khung)}</div></div>`
      + (x.id === toi.id ? '' : `<button class="btn sec nho" data-nho="${i}">${x.r?.trang_thai === 'ban' ? 'Nhờ sắp xếp' : 'Nhờ đổi trực'}</button>`) + '</div>').join('')
    + '<p class="sub" style="margin:8px 0 0">Thương lượng đổi ca hay sắp xếp việc riêng, hoặc dời sang tháng sau.</p>';
}

function datNgay(k, tt, tu, den) {
  const r = tt ? { trang_thai: tt, tu_gio: tu === '' ? null : +tu, den_gio: den === '' ? null : +den } : null;
  if (r && r.tu_gio != null && r.tu_gio === r.den_gio) return toast('Giờ bắt đầu và giờ kết thúc phải khác nhau');
  if (r) (L[toi.id] ??= {})[k] = r; else delete L[toi.id]?.[k];
  veLich();
  toast(`${+k.slice(8)}/${+k.slice(5, 7)}: ${moTa(r)}`);
  ghi(async () => {
    const { error } = r
      ? await sb.from('lich_truc').upsert({ thanh_vien_id: toi.id, ngay: k, ...r })
      : await sb.from('lich_truc').delete().match({ thanh_vien_id: toi.id, ngay: k });
    if (error) { toast('Chưa lưu được, kiểm tra mạng rồi chọn lại.'); taiLich(); }
  });
}

async function nhoDoiTruc(i) {
  const x = GAN[i], ban = x.r?.trang_thai === 'ban';
  const text = `${tenTV(x.id)} ơi, ngày ${x.d}/${thang.m} cả nhóm Cầu vồng rảnh ${khungStr(x.khung)}, chỉ mày ${moTa(x.r).toLowerCase()}. ${ban ? 'Sắp xếp được không?' : 'Đổi ca được không?'} ${location.origin + location.pathname}`;
  try { if (navigator.share) return await navigator.share({ text }) } catch (e) { if (e.name === 'AbortError') return }
  try { await navigator.clipboard.writeText(text); toast('Đã chép lời nhắn, dán vào nhóm Zalo nhé') }
  catch { prompt('Chép lời nhắn này gửi vào nhóm:', text) }
}

function luuNhanh(e) {
  e.preventDefault();
  const { y, m } = thang, n = soNgay(y, m);
  const ds = docDanhSach($('#ds-truc').value, n);
  // ngày bận và ngày trực/bận theo giờ chọn trên lịch thì giữ nguyên
  const giu = Object.fromEntries(Object.entries(L[toi.id] || {}).filter(([, r]) => r.trang_thai === 'ban' || r.tu_gio != null).map(([k, r]) => [+k.slice(8), r]));
  const soGiu = Object.keys(giu).length, giuStr = soGiu ? ` (giữ ${soGiu} ngày bận/theo giờ)` : '';
  if (!confirm(ds.length ? `Ghi đè lịch trực tháng ${m}/${y} của mày: trực 24h ${ds.length} ngày (${ds.join(', ')})${giuStr}?` : `Xóa hết ngày trực 24h tháng ${m}/${y} của mày${giuStr || ' (thành rảnh cả tháng)'}?`)) return;
  const tt = lichTuDanhSach(ds, n, giu);
  L[toi.id] = Object.fromEntries(Object.entries(tt).map(([d, r]) => [ngayStr(y, m, +d), r]));
  veLich();
  ghi(async () => {
    let { error } = await sb.from('lich_truc').delete().eq('thanh_vien_id', toi.id).gte('ngay', ngayStr(y, m, 1)).lte('ngay', ngayStr(y, m, n));
    const dong = Object.entries(L[toi.id]).map(([ngay, r]) => ({ thanh_vien_id: toi.id, ngay, trang_thai: r.trang_thai, tu_gio: r.tu_gio, den_gio: r.den_gio }));
    if (!error && dong.length) ({ error } = await sb.from('lich_truc').insert(dong));
    toast(error ? 'Chưa lưu được, kiểm tra mạng rồi lưu lại.' : `Đã lưu lịch tháng ${m}`);
    if (error) taiLich();
  });
}

// ---------- Buổi hẹn: "Tao đi" + "Nhà tao" ----------
async function taiHen() {
  const { data: bh, error } = await sb.from('buoi_hen').select('id, nguoi_tao, han_chot, de_cu_quan, han_quan, quan_chot').order('tao_luc', { ascending: false }).limit(1).maybeSingle();
  if (error) return toast('Chưa tải được buổi hẹn, kiểm tra mạng rồi mở lại app.');
  let hn = [], ph = [], pq = [];
  if (bh) {
    hn = (await sb.from('buoi_hen_ngay').select('id, ngay, buoi, tu_gio, den_gio').eq('buoi_hen_id', bh.id).order('ngay')).data || [];
    if (hn.length) ph = (await sb.from('phieu_ngay').select('buoi_hen_ngay_id, thanh_vien_id, di_cung').in('buoi_hen_ngay_id', hn.map(n => n.id))).data || [];
    pq = (await sb.from('phieu_quan').select('thanh_vien_id, quan_id').eq('buoi_hen_id', bh.id)).data || [];
  }
  [BH, HN, PH, PQ] = [bh, hn, ph, pq];
  veHen();
  veLich();   // tô ngày đã chốt trên lịch
  veBinhQuan();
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
    return `<div class="row" style="flex-wrap:wrap"><div style="flex:1"><b>${thuNgayStr(n.ngay)}, ${buoiStr(n)}</b>`
      + `<div class="sub">${n.phieu.length}/${TV.length} đi${tongNha ? `, thêm ${tongNha} người nhà` : ''}: ${n.phieu.map(diKem).join('; ') || 'chưa ai'}</div>`
      + `<div class="bar"><i style="width:${n.phieu.length / TV.length * 100}%"></i></div></div>`
      + `<button class="btn ${cua ? 'main' : 'sec'}" data-di="${n.id}"${khoa}>${cua ? 'Tao đi ✓' : 'Tao đi'}</button>`
      + (cua && nhaToi.length ? `<div class="fam"><span class="sub">Nhà tao:</span>${nhaToi.map(x => `<button class="chip ${cua.di_cung.includes(x.id) ? 'on' : 'off'}" style="background:${toi.mau}" data-nha="${n.id}|${x.id}" aria-pressed="${cua.di_cung.includes(x.id)}"${khoa}>${esc(x.ten)}</button>`).join('')}</div>` : '')
      + '</div>';
  }).join('');
  if (chot) {
    const nha = chot.phieu.reduce((s, p) => s + nhaCua(p).length, 0);
    h += `<p class="chot-bao"><b>Đã chốt: ${thuNgayStr(chot.ngay)}, ${buoiStr(chot)}.</b> Cả ${TV.length} đứa đều đi${nha ? `, thêm ${nha} người nhà` : ''}.</p>`;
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
  const gio = +$('#hen-han').value;
  const { data, error } = await sb.from('buoi_hen').insert({ nguoi_tao: toi.id, han_chot: new Date(Date.now() + gio * 3600e3).toISOString() }).select('id').single();
  const loi = error || (await sb.from('buoi_hen_ngay').insert(dep.map(x => {
    const [tu_gio, den_gio] = [...x.khung].sort((a, b) => b[1] - b[0] - (a[1] - a[0]))[0];   // khung rảnh chung dài nhất
    return { buoi_hen_id: data.id, ngay: ngayStr(y, m, x.d), tu_gio, den_gio };
  }))).error;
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

// ---------- Sổ quán + bình chọn quán ----------
const TT_QUAN = { muon_thu: 'Muốn thử', da_di: 'Đã đi', quan_ruot: 'Quán ruột', khong_quay_lai: 'Không quay lại' };
const SAO = n => (n ? '★'.repeat(n) + '☆'.repeat(5 - n) : '');
const chuanLink = s => { s = (s || '').trim(); return !s ? null : /^https?:\/\//i.test(s) ? s : 'https://' + s };
const timQuan = id => Q.find(q => q.id === id);
const linkQuan = q => (q?.link ? ` · <a href="${esc(q.link)}" target="_blank" rel="noopener">Mở link ↗</a>` : '');

async function taiQuan() {
  const { data, error } = await sb.from('quan').select('id, ten, link, khu_vuc, co_cho_tre, gioi_thieu_boi, trang_thai, so_sao, nhan_xet, luu_luc').order('luu_luc');
  if (error) return toast('Chưa tải được sổ quán, kiểm tra mạng rồi mở lại app.');
  Q = data;
  veQuan();
  veBinhQuan();
}

function veQuan() {
  // Đang gõ dở trong sổ quán thì chờ, vẽ lại sẽ làm mất chữ đang gõ
  if ($('#ds-quan').contains(document.activeElement)) return taiSau('veQuan', veQuan);
  const mo = new Set([...document.querySelectorAll('details.quan[open]')].map(d => d.dataset.id));
  $('#so-quan').textContent = Q.length;
  $('#ds-quan').innerHTML = Q.length ? xepSoQuan(Q).map(q => {
    const ngay = soNgayLuu(q.luu_luc), lau = q.trang_thai === 'muon_thu' && ngay >= 60;
    return `<details class="quan" data-id="${q.id}"${mo.has(String(q.id)) ? ' open' : ''}><summary><b>${esc(q.ten)}</b><div>`
      + (q.khu_vuc ? `<span class="tag">${esc(q.khu_vuc)}</span>` : '') + (q.co_cho_tre ? '<span class="tag">Có chỗ trẻ</span>' : '')
      + `<span class="tag">${TT_QUAN[q.trang_thai]}</span>` + (lau ? `<span class="tag warn">Lưu ${ngay} ngày chưa đi</span>` : '')
      + `</div><div class="sub">${esc(tenTV(q.gioi_thieu_boi))} giới thiệu${q.so_sao ? ' · ' + SAO(q.so_sao) : ''}${q.nhan_xet ? ' · “' + esc(q.nhan_xet) + '”' : ''}${linkQuan(q)}</div></summary>`
      + `<form class="form" data-sua-quan="${q.id}">`
      + `<label class="sub">Trạng thái <select name="trang_thai">${Object.entries(TT_QUAN).map(([k, v]) => `<option value="${k}"${k === q.trang_thai ? ' selected' : ''}>${v}</option>`).join('')}</select></label>`
      + `<label class="sub">Chấm sao <select name="so_sao"><option value="">Chưa chấm</option>${[5, 4, 3, 2, 1].map(n => `<option value="${n}"${n === q.so_sao ? ' selected' : ''}>${SAO(n)}</option>`).join('')}</select></label>`
      + `<label class="sub">Nhận xét <input name="nhan_xet" maxlength="500" value="${esc(q.nhan_xet || '')}"></label>`
      + `<label class="sub">Link <input name="link" inputmode="url" autocapitalize="none" value="${esc(q.link || '')}"></label>`
      + `<div class="hang"><button class="btn main nho">Lưu</button>${q.gioi_thieu_boi === toi.id ? `<button type="button" class="btn sec nho" data-xoa-quan="${q.id}">Xóa khỏi sổ</button>` : ''}</div></form></details>`;
  }).join('') : '<p class="sub" style="margin:0">Sổ còn trống. Lưu quán đầu tiên ở dưới nhé.</p>';
}

function veBinhQuan() {
  const e = $('#quan-binh');
  if (!BH) { e.innerHTML = '<p class="sub" style="margin:0">Chưa có buổi hẹn. Tạo buổi hẹn ở thẻ Hẹn trước, rồi bình chọn quán cho buổi đó.</p>'; return; }
  const { chot } = tinhHen(HN, PH, TV.length);
  const dau = `<div class="sub">Cho buổi hẹn ${chot ? `${thuNgayStr(chot.ngay)}, ${buoiStr(chot)}` : 'đang bình chọn ngày'}</div>`;
  if (BH.quan_chot) {
    const q = timQuan(BH.quan_chot);
    e.innerHTML = dau + `<p class="chot-bao"><b>Đã chốt quán: ${q ? esc(q.ten) : '(quán đã xóa khỏi sổ)'}</b>${q?.khu_vuc ? ' · ' + esc(q.khu_vuc) : ''}${linkQuan(q)}</p>`;
    return;
  }
  const deCu = (BH.de_cu_quan || []).map(timQuan).filter(Boolean);
  if (!deCu.length) {
    const se = chonDeCu(Q).map(timQuan);
    e.innerHTML = dau + (se.length
      ? `<p style="margin:6px 0">Chưa bình chọn quán. App sẽ đề cử: ${se.map(q => esc(q.ten)).join(', ')} (quán lưu lâu chưa đi được ưu tiên).</p>`
        + `<div class="hang"><select id="quan-han" aria-label="Hạn bình chọn"><option value="2">Chốt sau 2 giờ</option><option value="6" selected>Chốt sau 6 giờ</option><option value="24">Chốt sau 24 giờ</option></select>`
        + `<button class="btn main" data-lap-binh>Lập bình chọn ${se.length} quán</button></div>`
      : '<p class="sub" style="margin:6px 0 0">Sổ chưa có quán "Muốn thử" hay "Quán ruột" nào. Lưu quán ở dưới trước nhé.</p>');
    return;
  }
  const het = new Date(BH.han_quan) <= new Date();
  // Hết giờ: nhờ máy chủ chốt (nhiều phiếu nhất, hòa bốc ngẫu nhiên; chốt một lần cho cả nhóm)
  if (het && !daGoiChot.has(BH.id)) {
    daGoiChot.add(BH.id);
    sb.rpc('chot_quan', { p_buoi_hen: BH.id }).then(({ error }) => (error ? toast('Chưa chốt được quán, mở lại app nhé.') : taiHen()));
  }
  const cua = PQ.find(p => p.thanh_vien_id === toi.id)?.quan_id;
  e.innerHTML = dau + `<div class="sub">Hạn bình chọn ${hanStr(BH.han_quan)}${het ? ', đang chốt…' : ''}</div>`
    + deCu.map(q => {
      const ai = PQ.filter(p => p.quan_id === q.id);
      return `<div class="row"><div style="flex:1"><b>${esc(q.ten)}</b>${q.khu_vuc ? ` <span class="sub">· ${esc(q.khu_vuc)}</span>` : ''}`
        + `<div class="bar"><i style="width:${ai.length / TV.length * 100}%"></i></div><div class="sub">${ai.length} phiếu${ai.length ? ': ' + ai.map(p => esc(tenTV(p.thanh_vien_id))).join(', ') : ''}</div></div>`
        + `<button class="btn ${cua === q.id ? 'main' : 'sec'}" data-bau="${q.id}"${het ? ' disabled' : ''}>${cua === q.id ? 'Chọn ✓' : 'Chọn'}</button></div>`;
    }).join('')
    + '<p class="sub" style="margin:8px 0 0">Mỗi đứa 1 phiếu, đổi được trước hạn. Hết giờ app tự chốt quán nhiều phiếu nhất; hòa thì bốc ngẫu nhiên.</p>';
}

async function lapBinh() {
  const ids = chonDeCu(Q), gio = +$('#quan-han').value;
  const { error } = await sb.from('buoi_hen').update({ de_cu_quan: ids, han_quan: new Date(Date.now() + gio * 3600e3).toISOString() }).eq('id', BH.id);
  toast(error ? 'Chưa lập được bình chọn, thử lại nhé.' : `Đã lập bình chọn, hạn ${gio} giờ. Nhắn cả nhóm vào chọn nhé`);
  taiHen();
}

function bauQuan(qid) {
  PQ = [...PQ.filter(p => p.thanh_vien_id !== toi.id), { thanh_vien_id: toi.id, quan_id: qid }];
  veBinhQuan();
  ghi(async () => {
    const { error } = await sb.from('phieu_quan').upsert({ buoi_hen_id: BH.id, thanh_vien_id: toi.id, quan_id: qid });
    if (error) { toast('Chưa lưu được phiếu (có thể đã hết giờ).'); taiHen(); }
  });
}

async function luuQuan(e) {
  e.preventDefault();
  const { error } = await sb.from('quan').insert({
    ten: $('#q-ten').value.trim(), link: chuanLink($('#q-link').value), khu_vuc: $('#q-khu').value.trim() || null,
    co_cho_tre: $('#q-tre').checked, gioi_thieu_boi: toi.id,
  });
  if (error) return toast(/link/.test(error.message) ? 'Link phải bắt đầu bằng http:// hoặc https://' : 'Chưa lưu được quán, thử lại nhé.');
  e.target.reset();
  toast('Đã lưu vào sổ quán');
  taiQuan();
}

async function suaQuan(form) {
  const f = new FormData(form);
  const { error } = await sb.from('quan').update({
    trang_thai: f.get('trang_thai'), so_sao: +f.get('so_sao') || null, nhan_xet: f.get('nhan_xet').trim() || null, link: chuanLink(f.get('link')),
  }).eq('id', +form.dataset.suaQuan);
  document.activeElement?.blur();
  toast(error ? (/link/.test(error.message) ? 'Link phải bắt đầu bằng http:// hoặc https://' : 'Chưa lưu được, thử lại nhé.') : 'Đã lưu');
  taiQuan();
}

async function xoaQuan(id) {
  if (!confirm(`Xóa "${timQuan(id)?.ten}" khỏi sổ quán?`)) return;
  const { error } = await sb.from('quan').delete().eq('id', id);
  toast(error ? 'Chưa xóa được, thử lại nhé.' : 'Đã xóa khỏi sổ');
  taiQuan();
}

function quayQuan() {
  const c = Q.filter(q => q.trang_thai !== 'khong_quay_lai');
  const q = c[Math.floor(Math.random() * c.length)];
  $('#quay-ra').innerHTML = q ? `Quay trúng: <b>${esc(q.ten)}</b>${q.khu_vuc ? ` <span class="sub">(${esc(q.khu_vuc)})</span>` : ''}${linkQuan(q)}` : 'Sổ quán còn trống.';
}

function doiThe(v) {
  document.querySelectorAll('nav.the button').forEach(b => b.classList.toggle('on', b.dataset.v === v));
  for (const x of ['hen', 'quan', 'tien']) $('#v-' + x).hidden = x !== v;
  scrollTo(0, 0);
}

// ---------- Chia tiền + VietQR + "Đã nhận" ----------
const NGAN_HANG = [['970436', 'Vietcombank'], ['970415', 'VietinBank'], ['970418', 'BIDV'], ['970405', 'Agribank'], ['970407', 'Techcombank'],
  ['970422', 'MB Bank'], ['970416', 'ACB'], ['970432', 'VPBank'], ['970423', 'TPBank'], ['970403', 'Sacombank'], ['970437', 'HDBank'],
  ['970441', 'VIB'], ['970443', 'SHB'], ['970426', 'MSB'], ['970448', 'OCB'], ['970440', 'SeABank'], ['970431', 'Eximbank'], ['970449', 'LPBank']];
const tenNH = bin => NGAN_HANG.find(([b]) => b === bin)?.[1] ?? bin;
const vnd = n => Math.round(n).toLocaleString('vi-VN') + ' đ';
const ngayNgan = iso => { const t = new Date(iso); return `${t.getDate()}/${t.getMonth() + 1}` };
const cham = t => `<i class="dot" style="background:${t.mau}"></i>`;

// Điền sẵn các ô chọn của phần chia tiền (gọi khi vào app)
function moTien() {
  $('#c-tra').innerHTML = TV.map(t => `<option value="${t.id}"${t.id === toi.id ? ' selected' : ''}>${esc(t.ten)} trả</option>`).join('');
  $('#c-cho').innerHTML = TV.map(t => `<button type="button" class="chip on" style="background:${t.mau}" data-cho="${t.id}" aria-pressed="true">${esc(t.ten)}</button>`).join('');
  $('#tk-nh').innerHTML = '<option value="">Chọn ngân hàng</option>' + NGAN_HANG.map(([b, ten]) => `<option value="${b}"${b === toi.ngan_hang ? ' selected' : ''}>${ten}</option>`).join('');
  $('#tk-so').value = toi.so_tai_khoan || '';
  $('#tk-ten').value = toi.ten_chu_tk || '';
}

async function taiTien() {
  const [k, d] = await Promise.all([
    sb.from('khoan_chi').select('id, noi_dung, so_tien, nguoi_tra, chia_cho, nguoi_ghi, tao_luc').order('tao_luc', { ascending: false }),
    sb.from('thanh_toan').select('id, tu, den, so_tien, tao_luc').order('tao_luc', { ascending: false }),
  ]);
  if (k.error || d.error) return toast('Chưa tải được phần chia tiền, kiểm tra mạng rồi mở lại app.');
  [KC, DN] = [k.data, d.data];
  veTien();
}

function veTien() {
  const b = soDu(TV.map(t => t.id), KC, DN);
  $('#bang-du').innerHTML = TV.map(t => `<div class="row"><span>${cham(t)}${esc(t.ten)}</span><span class="amt ${b[t.id] > 0 ? 'pos' : b[t.id] < 0 ? 'neg' : ''}">`
    + (b[t.id] > 0 ? `được nhận ${vnd(b[t.id])}` : b[t.id] < 0 ? `phải trả ${vnd(-b[t.id])}` : 'hòa') + '</span></div>').join('');

  const tra = cachTra(b);
  $('#cach-tra').innerHTML = (tra.length ? tra.map(x => {
    const den = TV.find(t => t.id === x.den), tu = TV.find(t => t.id === x.tu);
    const noiDung = `Cau vong ${tu.ten} tra ${den.ten}`;
    const qr = den.ngan_hang && den.so_tai_khoan
      ? `<img class="qr" loading="lazy" alt="Mã VietQR chuyển ${vnd(x.so_tien)} cho ${esc(den.ten)}" src="${esc(linkVietQR(den.ngan_hang, den.so_tai_khoan, x.so_tien, noiDung, den.ten_chu_tk || den.ten))}">`
        + `<div class="sub">${esc(tenNH(den.ngan_hang))} · ${esc(den.so_tai_khoan)} · ${esc(den.ten_chu_tk || '')} <button type="button" class="btn sec nho" data-chep="${esc(den.so_tai_khoan)}">Chép số TK</button></div>`
      : `<div class="sub">${esc(den.ten)} chưa lưu số tài khoản (mục cuối trang Chia tiền).</div>`;
    return `<div class="row" style="flex-wrap:wrap"><div style="flex:1"><b>${cham(tu)}${esc(tu.ten)} → ${cham(den)}${esc(den.ten)}</b><div class="amt">${vnd(x.so_tien)}</div>`
      + (x.tu === toi.id ? `<div class="sub">Mày chuyển: mở app ngân hàng, quét mã (hoặc chụp màn hình rồi chọn ảnh).</div>${qr}` : '') + '</div>'
      + (x.den === toi.id ? `<button class="btn main" data-nhan="${x.tu}|${x.so_tien}">Đã nhận</button>` : '') + '</div>';
  }).join('') + `<p class="sub" style="margin:8px 0 0">${tra.length} lần chuyển là xong. Người nhận bấm "Đã nhận" khi tiền vào.</p>`
    : '<p style="margin:0">Cả nhóm đã hòa, không ai nợ ai.</p>')
    + (DN.length ? '<div class="sub" style="margin-top:10px"><b>Đã nhận gần đây</b></div>' + DN.slice(0, 5).map(x => `<div class="row"><span class="sub">${ngayNgan(x.tao_luc)}: ${esc(tenTV(x.den))} nhận ${vnd(x.so_tien)} từ ${esc(tenTV(x.tu))}</span>`
      + (x.den === toi.id ? `<button class="btn sec nho" data-bo-nhan="${x.id}">Bỏ</button>` : '') + '</div>').join('') : '');

  $('#ds-chi').innerHTML = KC.length ? KC.map(k => `<div class="row"><div><b>${esc(k.noi_dung)}</b><div class="sub">${ngayNgan(k.tao_luc)} · ${esc(tenTV(k.nguoi_tra))} trả, chia ${[...new Set(k.chia_cho)].length} người: ${k.chia_cho.map(i => esc(tenTV(i))).join(', ')}</div></div>`
    + `<div style="text-align:right"><div class="amt">${vnd(k.so_tien)}</div>${[k.nguoi_ghi, k.nguoi_tra].includes(toi.id) ? `<button class="btn sec nho" data-xoa-chi="${k.id}" style="margin-top:4px">Xóa</button>` : ''}</div></div>`).join('')
    : '<p class="sub" style="margin:0">Chưa có khoản nào.</p>';
}

async function ghiChi(e) {
  e.preventDefault();
  const so = docSoTien($('#c-tien').value), cho = [...document.querySelectorAll('#c-cho .chip.on')].map(b => +b.dataset.cho);
  if (!so || so >= 1e9) return toast('Số tiền chưa đúng.');
  if (!cho.length) return toast('Chọn ít nhất 1 người để chia.');
  const { error } = await sb.from('khoan_chi').insert({ noi_dung: $('#c-noi').value.trim(), so_tien: so, nguoi_tra: +$('#c-tra').value, chia_cho: cho, nguoi_ghi: toi.id });
  if (error) return toast('Chưa ghi được, kiểm tra mạng rồi thử lại.');
  $('#c-noi').value = $('#c-tien').value = $('#c-xem').textContent = '';
  toast(`Đã ghi ${vnd(so)}, chia ${cho.length} người`);
  taiTien();
}

async function xoaChi(id) {
  const k = KC.find(x => x.id === id);
  if (!confirm(`Xóa khoản "${k?.noi_dung}" (${vnd(k?.so_tien || 0)})?`)) return;
  const { error } = await sb.from('khoan_chi').delete().eq('id', id);
  toast(error ? 'Chưa xóa được, thử lại nhé.' : 'Đã xóa khoản');
  taiTien();
}

async function daNhan(tu, soTien) {
  if (!confirm(`Xác nhận đã nhận ${vnd(soTien)} từ ${tenTV(tu)}?`)) return;
  const { error } = await sb.from('thanh_toan').insert({ tu, den: toi.id, so_tien: soTien });
  toast(error ? 'Chưa lưu được, thử lại nhé.' : `Đã ghi nhận ${vnd(soTien)} từ ${tenTV(tu)}`);
  taiTien();
}

async function boNhan(id) {
  if (!confirm('Bỏ lần "Đã nhận" này (khoản nợ sẽ hiện lại)?')) return;
  const { error } = await sb.from('thanh_toan').delete().eq('id', id);
  toast(error ? 'Chưa bỏ được, thử lại nhé.' : 'Đã bỏ');
  taiTien();
}

async function luuTK(e) {
  e.preventDefault();
  const moi = { ngan_hang: $('#tk-nh').value, so_tai_khoan: $('#tk-so').value.replace(/\D/g, ''), ten_chu_tk: khongDau($('#tk-ten').value.trim()).toUpperCase() };
  const { error } = await sb.from('thanh_vien').update(moi).eq('id', toi.id);
  if (error) return toast(/so_tai_khoan/.test(error.message) ? 'Số tài khoản cần 6 đến 19 chữ số.' : 'Chưa lưu được, thử lại nhé.');
  Object.assign(toi, moi);
  $('#tk-ten').value = moi.ten_chu_tk;
  toast('Đã lưu tài khoản nhận tiền');
  veTien();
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
  $('#form-quan').onsubmit = luuQuan;
  $('#ds-quan').addEventListener('submit', e => { e.preventDefault(); suaQuan(e.target) });
  $('#form-chi').onsubmit = ghiChi;
  $('#form-tk').onsubmit = luuTK;
  $('#c-tien').oninput = () => { const n = docSoTien($('#c-tien').value); $('#c-xem').textContent = n ? '= ' + vnd(n) : '' };
  $('#nut-mau').onclick = () => {
    const { y, m } = thang;
    $('#ds-truc').value = theoMau(+$('#mau-dau').value, +$('#mau-nghi').value, soNgay(y, m)).join(', ');
  };
  $('#trong').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.ngay) { chon = chon === b.dataset.ngay ? null : b.dataset.ngay; veLich(); if (chon) $('#ngay-sua').scrollIntoView({ block: 'nearest', behavior: 'smooth' }) }
    else if (b.dataset.dat) datNgay(chon, ...b.dataset.dat.split('|'));
    else if (b.hasAttribute('data-dat-gio')) datNgay(chon, $('#gio-loai').value, $('#gio-tu').value, $('#gio-den').value);
    else if (b.dataset.thang) {
      const t = new Date(thang.y, thang.m - 1 + +b.dataset.thang, 1);
      thang = { y: t.getFullYear(), m: t.getMonth() + 1 };
      taiLich();
    } else if (b.dataset.nho) nhoDoiTruc(+b.dataset.nho);
    else if (b.hasAttribute('data-tao-hen')) taoHen();
    else if (b.dataset.di) chonDi(+b.dataset.di);
    else if (b.dataset.nha) chonNha(...b.dataset.nha.split('|').map(Number));
    else if (b.hasAttribute('data-huy-hen')) huyHen();
    else if (b.dataset.v) doiThe(b.dataset.v);
    else if (b.hasAttribute('data-lap-binh')) lapBinh();
    else if (b.dataset.bau) bauQuan(+b.dataset.bau);
    else if (b.dataset.xoaQuan) xoaQuan(+b.dataset.xoaQuan);
    else if (b.id === 'nut-quay') quayQuan();
    else if (b.dataset.cho) { b.classList.toggle('on'); b.classList.toggle('off'); b.setAttribute('aria-pressed', b.classList.contains('on')) }
    else if (b.dataset.xoaChi) xoaChi(+b.dataset.xoaChi);
    else if (b.dataset.nhan) daNhan(...b.dataset.nhan.split('|').map(Number));
    else if (b.dataset.boNhan) boNhan(+b.dataset.boNhan);
    else if (b.dataset.chep) navigator.clipboard.writeText(b.dataset.chep).then(() => toast('Đã chép số tài khoản'), () => prompt('Chép số tài khoản:', b.dataset.chep));
  });
  // gọi Supabase ngay trong hàm này có thể treo (theo tài liệu supabase-js), nên đẩy ra ngoài
  sb.auth.onAuthStateChange((_e, session) => setTimeout(() => hien(session)));
}
