// Phần tính toán thuần (không đụng giao diện hay máy chủ) để kiểm tra được bằng `npm test`.
// Lịch: L[idThanhVien][ 'YYYY-MM-DD' ] = { trang_thai: 'truc' | 'sau_truc' | 'ban', tu_gio, den_gio }; không có = rảnh.

export const pad = n => String(n).padStart(2, '0');
export const ngayStr = (y, m, d) => `${y}-${pad(m)}-${pad(d)}`;          // m tính từ 1
export const soNgay = (y, m) => new Date(y, m, 0).getDate();
export const thuDauThang = (y, m) => (new Date(y, m - 1, 1).getDay() + 6) % 7; // 0 = thứ Hai
export const homNay = () => { const t = new Date(); return ngayStr(t.getFullYear(), t.getMonth() + 1, t.getDate()) };

// Lịch theo giờ. Một dòng mỗi ngày: { trang_thai, tu_gio, den_gio }. Không có giờ = cả ngày;
// tu_gio > den_gio = ca qua đêm (vd tua tối 19h → 7h sáng hôm sau). Sau trực vẫn đi được.
export const GIO_SOM = 8, GIO_MUON = 23, CAN = 4;   // gặp nhau: cần ≥ 4 tiếng liền trong 8h–23h

// Các khoảng bận của người i trong ngày k, gồm phần sau nửa đêm của ca qua đêm hôm trước (kTruoc)
export function gioBan(L, i, k, kTruoc) {
  const b = [], r = L[i]?.[k], t = L[i]?.[kTruoc];
  if (r && r.trang_thai !== 'sau_truc') b.push(r.tu_gio == null ? [0, 24] : [r.tu_gio, r.tu_gio < r.den_gio ? r.den_gio : 24]);
  if (t && t.trang_thai !== 'sau_truc' && t.tu_gio > t.den_gio) b.push([0, t.den_gio]);
  return b;
}

// Khung rảnh ≥ CAN tiếng trong GIO_SOM–GIO_MUON, tránh mọi khoảng bận: [[từ, đến], ...]
export function khungRanh(ban) {
  const kq = []; let t = GIO_SOM;
  for (const [a, z] of [...ban].sort((x, y) => x[0] - y[0])) {
    if (Math.min(a, GIO_MUON) - t >= CAN) kq.push([t, Math.min(a, GIO_MUON)]);
    t = Math.max(t, z);
  }
  if (GIO_MUON - t >= CAN) kq.push([t, GIO_MUON]);
  return kq;
}
// shortcut: ca qua đêm của ngày cuối tháng trước chưa tính vào ngày 1 (L chỉ giữ tháng đang xem)
export const homTruoc = (y, m, d) => (d > 1 ? ngayStr(y, m, d - 1) : '');
export const khungNgay = (y, m, d, L, ids) => khungRanh(ids.flatMap(i => gioBan(L, i, ngayStr(y, m, d), homTruoc(y, m, d))));
export const dai = khung => Math.max(0, ...khung.map(([a, z]) => z - a));

// Ngày có khung ≥ 4 tiếng cả nhóm cùng rảnh, từ ngày `tu` trở đi; ít người vừa xong ca trực xếp trước
export function ngayDu5(y, m, L, ids, tu = '') {
  const kq = [];
  for (let d = 1; d <= soNgay(y, m); d++) {
    const k = ngayStr(y, m, d), khung = khungNgay(y, m, d, L, ids);
    if (k < tu || !khung.length) continue;
    kq.push({ d, met: ids.filter(i => L[i]?.[k]?.trang_thai === 'sau_truc').length, khung });
  }
  return kq.sort((a, b) => a.met - b.met || a.d - b.d);
}

// Ngày chưa có khung chung, nhưng bớt 1 người là có: gợi ý nhờ người mở được khung dài nhất
export function chiVuong1(y, m, L, ids, tu = '') {
  const kq = [];
  for (let d = 1; d <= soNgay(y, m); d++) {
    const k = ngayStr(y, m, d);
    if (k < tu || khungNgay(y, m, d, L, ids).length) continue;
    const mo = ids.map(id => ({ id, khung: khungNgay(y, m, d, L, ids.filter(i => i !== id)) })).filter(x => x.khung.length);
    if (!mo.length) continue;
    const x = mo.sort((a, b) => dai(b.khung) - dai(a.khung))[0];
    kq.push({ d, ...x, r: L[x.id]?.[k] ?? L[x.id]?.[homTruoc(y, m, d)] });
  }
  return kq;
}

// "2, 6, 10" (hoặc cách nhau bằng khoảng trắng, chấm phẩy...) → [2, 6, 10]; bỏ số ngoài tháng
export const docDanhSach = (chu, n) =>
  [...new Set((chu.match(/\d+/g) || []).map(Number).filter(d => d >= 1 && d <= n))].sort((a, b) => a - b);

// Mẫu "trực 1 nghỉ N" bắt đầu từ ngày `dau`
export function theoMau(dau, nghi, n) {
  const kq = [];
  for (let d = dau; d >= 1 && d <= n; d += nghi + 1) kq.push(d);
  return kq;
}

// Buổi hẹn: gắn phiếu "Tao đi" vào từng ngày; ngày chốt = ngày sớm nhất đủ cả nhóm (chỉ chốt khi đủ 5/5)
export function tinhHen(ngays, phieu, soNguoi) {
  const ds = ngays.map(n => ({ ...n, phieu: phieu.filter(p => p.buoi_hen_ngay_id === n.id) }));
  const chot = ds.filter(n => n.phieu.length === soNguoi).sort((a, b) => (a.ngay < b.ngay ? -1 : 1))[0] ?? null;
  return { ds, chot };
}

// Sổ quán
export const soNgayLuu = (iso, bayGio = Date.now()) => Math.floor((bayGio - new Date(iso)) / 864e5);
// Đề cử bình chọn: quán "Muốn thử" lưu lâu nhất lên trước (≥ 60 ngày tự nằm đầu), thiếu thì thêm quán ruột; tối đa 3
export function chonDeCu(Q) {
  const cu = (a, b) => (a.luu_luc < b.luu_luc ? -1 : 1);
  return [...Q.filter(q => q.trang_thai === 'muon_thu').sort(cu), ...Q.filter(q => q.trang_thai === 'quan_ruot').sort(cu)].slice(0, 3).map(q => q.id);
}
// Sổ quán hiển thị: "Muốn thử" lên đầu, trong mỗi nhóm quán lưu lâu hơn lên trước
export const xepSoQuan = Q => [...Q].sort((a, b) => (b.trang_thai === 'muon_thu') - (a.trang_thai === 'muon_thu') || (a.luu_luc < b.luu_luc ? -1 : 1));

// Chia tiền (đơn vị đồng, số nguyên). Chia đều; đồng lẻ dồn cho người id nhỏ trước để tổng luôn khớp.
export function chiaDeu(soTien, chiaCho) {
  const ds = [...new Set(chiaCho)].sort((a, b) => a - b), phan = Math.floor(soTien / ds.length), le = soTien - phan * ds.length;
  return Object.fromEntries(ds.map((id, i) => [id, phan + (i < le ? 1 : 0)]));
}
// Dư (+ được nhận) / thiếu (− phải trả) của từng người, sau các khoản chi và các lần "Đã nhận"
export function soDu(ids, khoan, daNhan) {
  const b = Object.fromEntries(ids.map(i => [i, 0]));
  for (const k of khoan) {
    b[k.nguoi_tra] += k.so_tien;
    for (const [i, v] of Object.entries(chiaDeu(k.so_tien, k.chia_cho))) b[i] -= v;
  }
  for (const t of daNhan) { b[t.tu] += t.so_tien; b[t.den] -= t.so_tien }
  return b;
}
// Ít lần chuyển: ghép người thiếu nhiều nhất với người dư nhiều nhất (tham lam, như bản xem thử)
export function cachTra(b) {
  const xep = (a, c) => c.v - a.v || a.i - c.i;
  const du = Object.entries(b).filter(([, v]) => v > 0).map(([i, v]) => ({ i: +i, v })).sort(xep);
  const no = Object.entries(b).filter(([, v]) => v < 0).map(([i, v]) => ({ i: +i, v: -v })).sort(xep);
  const kq = [];
  while (du.length && no.length) {
    const a = Math.min(du[0].v, no[0].v);
    kq.push({ tu: no[0].i, den: du[0].i, so_tien: a });
    if (!(du[0].v -= a)) du.shift();
    if (!(no[0].v -= a)) no.shift();
  }
  return kq;
}
// "2.450.000", "2450000 đ" → 2450000; "450k" → 450000
export const docSoTien = s => { const n = +String(s).replace(/\D/g, ''); return /k\s*$/i.test(String(s).trim()) ? n * 1000 : n };
export const khongDau = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D');
// Ảnh mã VietQR (dịch vụ img.vietqr.io): người trả quét bằng app ngân hàng là điền sẵn số tiền, nội dung
export const linkVietQR = (bin, stk, soTien, noiDung, ten) =>
  `https://img.vietqr.io/image/${encodeURIComponent(bin)}-${encodeURIComponent(stk)}-compact2.png?amount=${soTien}&addInfo=${encodeURIComponent(khongDau(noiDung))}&accountName=${encodeURIComponent(khongDau(ten).toUpperCase())}`;

// Danh sách ngày trực 24h → lịch cả tháng: ngày trực, ngày kế là sau trực (nếu không trực tiếp).
// `giu` = { số ngày: dòng } các ngày bận / theo giờ giữ nguyên, trừ ngày nay thành ngày trực.
export function lichTuDanhSach(ds, n, giu = {}) {
  const tt = {}, hang = trang_thai => ({ trang_thai, tu_gio: null, den_gio: null });
  for (const d of ds) if (d + 1 <= n && !ds.includes(d + 1)) tt[d + 1] = hang('sau_truc');
  Object.assign(tt, giu);
  for (const d of ds) tt[d] = hang('truc');
  return tt;   // { số ngày: dòng }, ngày không có = rảnh
}
