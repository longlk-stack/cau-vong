// Phần tính toán thuần (không đụng giao diện hay máy chủ) để kiểm tra được bằng `npm test`.
// Lịch: L[idThanhVien][ 'YYYY-MM-DD' ] = 'truc' | 'sau_truc'; không có = rảnh.

export const pad = n => String(n).padStart(2, '0');
export const ngayStr = (y, m, d) => `${y}-${pad(m)}-${pad(d)}`;          // m tính từ 1
export const soNgay = (y, m) => new Date(y, m, 0).getDate();
export const thuDauThang = (y, m) => (new Date(y, m - 1, 1).getDay() + 6) % 7; // 0 = thứ Hai
export const homNay = () => { const t = new Date(); return ngayStr(t.getFullYear(), t.getMonth() + 1, t.getDate()) };

// Chạm vào ô: Rảnh → Trực → Sau trực → Rảnh
export const keTiep = tt => (tt === undefined ? 'truc' : tt === 'truc' ? 'sau_truc' : undefined);

// Ngày đủ cả 5 (không ai trực), từ ngày `tu` trở đi; ít người vừa xong ca trực xếp trước
export function ngayDu5(y, m, L, ids, tu = '') {
  const kq = [];
  for (let d = 1; d <= soNgay(y, m); d++) {
    const k = ngayStr(y, m, d);
    if (k < tu || ids.some(i => L[i]?.[k] === 'truc')) continue;
    kq.push({ d, met: ids.filter(i => L[i]?.[k] === 'sau_truc').length });
  }
  return kq.sort((a, b) => a.met - b.met || a.d - b.d);
}

// Ngày chỉ vướng đúng 1 người trực (để gợi ý nhờ đổi ca)
export function chiVuong1(y, m, L, ids, tu = '') {
  const kq = [];
  for (let d = 1; d <= soNgay(y, m); d++) {
    const k = ngayStr(y, m, d);
    const truc = ids.filter(i => L[i]?.[k] === 'truc');
    if (k >= tu && truc.length === 1) kq.push({ d, id: truc[0] });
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

// Danh sách ngày trực → trạng thái cả tháng: ngày trực, ngày kế là sau trực (nếu không trực tiếp)
export function lichTuDanhSach(ds, n) {
  const tt = {};
  for (const d of ds) if (d + 1 <= n && !ds.includes(d + 1)) tt[d + 1] = 'sau_truc';
  for (const d of ds) tt[d] = 'truc';
  return tt;   // { số ngày: trạng thái }, ngày không có = rảnh
}
