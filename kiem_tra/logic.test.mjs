import { test } from 'node:test';
import assert from 'node:assert/strict';
import { vuong, ngayStr, soNgay, thuDauThang, keTiep, ngayDu5, chiVuong1, docDanhSach, theoMau, lichTuDanhSach, tinhHen, soNgayLuu, chonDeCu, xepSoQuan, chiaDeu, soDu, cachTra, docSoTien, linkVietQR } from '../logic.js';

test('chia tiền: chia đều không lệch đồng nào, số dư, ít lần chuyển, "Đã nhận" xóa nợ', () => {
  assert.deepEqual(chiaDeu(100, [3, 1, 2, 1]), { 1: 34, 2: 33, 3: 33 });
  const khoan = [
    { nguoi_tra: 1, so_tien: 2450000, chia_cho: [1, 2, 3, 4, 5] },
    { nguoi_tra: 4, so_tien: 320000, chia_cho: [2, 4] },
    { nguoi_tra: 3, so_tien: 180000, chia_cho: [3, 5] },
  ];
  const b = soDu([1, 2, 3, 4, 5], khoan, []);
  assert.deepEqual(b, { 1: 1960000, 2: -650000, 3: -400000, 4: -330000, 5: -580000 });
  assert.equal(Object.values(b).reduce((s, v) => s + v, 0), 0);
  const tra = cachTra(b);
  assert.deepEqual(tra, [{ tu: 2, den: 1, so_tien: 650000 }, { tu: 5, den: 1, so_tien: 580000 }, { tu: 3, den: 1, so_tien: 400000 }, { tu: 4, den: 1, so_tien: 330000 }]);
  const sau = soDu([1, 2, 3, 4, 5], khoan, [{ tu: 2, den: 1, so_tien: 650000 }]);
  assert.equal(sau[2], 0);
  assert.equal(cachTra(sau).length, 3);
  // Lẻ 1 đồng vẫn khớp tổng; trả nhiều bên thì vẫn hòa hết
  const b2 = soDu([1, 2, 3], [{ nguoi_tra: 1, so_tien: 100, chia_cho: [1, 2, 3] }, { nguoi_tra: 2, so_tien: 50, chia_cho: [3] }], []);
  assert.equal(Object.values(b2).reduce((s, v) => s + v, 0), 0);
  for (const t of cachTra(b2)) { b2[t.tu] += t.so_tien; b2[t.den] -= t.so_tien }
  assert.deepEqual(b2, { 1: 0, 2: 0, 3: 0 });
});

test('đọc số tiền và link VietQR', () => {
  assert.equal(docSoTien('2.450.000 đ'), 2450000);
  assert.equal(docSoTien('450k'), 450000);
  assert.equal(docSoTien('abc'), 0);
  assert.equal(linkVietQR('970436', '0123456789', 490000, 'Cầu vồng Pid trả', 'Lê Bầu'),
    'https://img.vietqr.io/image/970436-0123456789-compact2.png?amount=490000&addInfo=Cau%20vong%20Pid%20tra&accountName=LE%20BAU');
});

test('sổ quán: đề cử quán muốn thử lưu lâu nhất, thiếu thì thêm quán ruột; xếp sổ', () => {
  const Q = [
    { id: 1, trang_thai: 'muon_thu', luu_luc: '2026-11-20' }, { id: 2, trang_thai: 'quan_ruot', luu_luc: '2026-01-01' },
    { id: 3, trang_thai: 'muon_thu', luu_luc: '2026-08-01' }, { id: 4, trang_thai: 'khong_quay_lai', luu_luc: '2025-01-01' },
    { id: 5, trang_thai: 'da_di', luu_luc: '2025-06-01' },
  ];
  assert.deepEqual(chonDeCu(Q), [3, 1, 2]);
  assert.deepEqual(chonDeCu(Q.slice(0, 1)), [1]);
  assert.deepEqual(xepSoQuan(Q).map(q => q.id), [3, 1, 4, 5, 2]);
  assert.equal(soNgayLuu('2026-10-01T00:00:00Z', Date.parse('2026-12-01T00:00:00Z')), 61);
});

test('buổi hẹn: chỉ chốt khi đủ cả nhóm, nhiều ngày đủ thì lấy ngày sớm nhất', () => {
  const ngays = [{ id: 1, ngay: '2027-01-09' }, { id: 2, ngay: '2027-01-03' }, { id: 3, ngay: '2027-01-05' }];
  const p = (n, ...ai) => ai.map(t => ({ buoi_hen_ngay_id: n, thanh_vien_id: t, di_cung: [] }));
  assert.equal(tinhHen(ngays, [...p(1, 1, 2, 3, 4), ...p(2, 1, 2)], 5).chot, null);
  const kq = tinhHen(ngays, [...p(1, 1, 2, 3, 4, 5), ...p(3, 1, 2, 3, 4, 5), ...p(2, 1)], 5);
  assert.equal(kq.chot.id, 3);
  assert.deepEqual(kq.ds.map(n => n.phieu.length), [5, 1, 5]);
});

test('ngày tháng', () => {
  assert.equal(ngayStr(2027, 1, 5), '2027-01-05');
  assert.equal(soNgay(2027, 2), 28);
  assert.equal(soNgay(2028, 2), 29);
  assert.equal(thuDauThang(2027, 1), 4);     // 1/1/2027 là thứ Sáu
  assert.equal(thuDauThang(2026, 6), 0);     // 1/6/2026 là thứ Hai
});

test('chạm đổi trạng thái theo vòng', () => {
  assert.equal(keTiep(undefined), 'truc');
  assert.equal(keTiep('truc'), 'sau_truc');
  assert.equal(keTiep('sau_truc'), 'ban');
  assert.equal(keTiep('ban'), undefined);
  assert.ok(vuong('truc') && vuong('ban') && !vuong('sau_truc') && !vuong(undefined));
});

test('ngày đủ 5: bỏ ngày có người trực, ít người sau trực xếp trước, bỏ ngày đã qua', () => {
  const L = { 1: { '2027-01-03': 'truc', '2027-01-04': 'sau_truc' }, 2: { '2027-01-05': 'sau_truc', '2027-01-04': 'sau_truc' }, 3: {}, 4: {}, 5: {} };
  const kq = ngayDu5(2027, 1, L, [1, 2, 3, 4, 5], '2027-01-02');
  assert.ok(!kq.some(x => x.d === 1 || x.d === 3));        // ngày 1 đã qua, ngày 3 có người trực
  assert.deepEqual(kq.slice(0, 2), [{ d: 2, met: 0 }, { d: 6, met: 0 }]);
  assert.deepEqual(kq.at(-1), { d: 4, met: 2 });
  assert.deepEqual(kq.find(x => x.d === 5), { d: 5, met: 1 });
  L[3]['2027-01-06'] = 'ban';                                // bận việc riêng cũng như trực
  assert.ok(!ngayDu5(2027, 1, L, [1, 2, 3, 4, 5]).some(x => x.d === 6));
});

test('chỉ vướng 1 người', () => {
  const L = { 1: { '2027-01-03': 'truc', '2027-01-07': 'truc' }, 2: { '2027-01-07': 'truc' }, 3: { '2027-01-09': 'sau_truc' } };
  assert.deepEqual(chiVuong1(2027, 1, L, [1, 2, 3]), [{ d: 3, id: 1, tt: 'truc' }]);
  L[3]['2027-01-11'] = 'ban';
  assert.deepEqual(chiVuong1(2027, 1, L, [1, 2, 3]).at(-1), { d: 11, id: 3, tt: 'ban' });
});

test('đọc danh sách ngày dán vào', () => {
  assert.deepEqual(docDanhSach('2, 6;10 14 6 32 0 abc', 31), [2, 6, 10, 14]);
  assert.deepEqual(docDanhSach('', 31), []);
});

test('mẫu trực 1 nghỉ N và trạng thái cả tháng', () => {
  assert.deepEqual(theoMau(2, 3, 31), [2, 6, 10, 14, 18, 22, 26, 30]);
  assert.deepEqual(theoMau(31, 1, 31), [31]);
  assert.deepEqual(lichTuDanhSach([2, 3, 31], 31), { 2: 'truc', 3: 'truc', 4: 'sau_truc', 31: 'truc' });
  // nhập lại ngày trực: ngày Bận giữ nguyên, trừ ngày nay thành ngày trực; Bận đè Sau trực
  assert.deepEqual(lichTuDanhSach([2, 10], 31, [3, 10, 20]), { 2: 'truc', 3: 'ban', 10: 'truc', 11: 'sau_truc', 20: 'ban' });
});
