import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ngayStr, soNgay, thuDauThang, keTiep, ngayDu5, chiVuong1, docDanhSach, theoMau, lichTuDanhSach, tinhHen, soNgayLuu, chonDeCu, xepSoQuan } from '../logic.js';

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
  assert.equal(keTiep('sau_truc'), undefined);
});

test('ngày đủ 5: bỏ ngày có người trực, ít người sau trực xếp trước, bỏ ngày đã qua', () => {
  const L = { 1: { '2027-01-03': 'truc', '2027-01-04': 'sau_truc' }, 2: { '2027-01-05': 'sau_truc', '2027-01-04': 'sau_truc' }, 3: {}, 4: {}, 5: {} };
  const kq = ngayDu5(2027, 1, L, [1, 2, 3, 4, 5], '2027-01-02');
  assert.ok(!kq.some(x => x.d === 1 || x.d === 3));        // ngày 1 đã qua, ngày 3 có người trực
  assert.deepEqual(kq.slice(0, 2), [{ d: 2, met: 0 }, { d: 6, met: 0 }]);
  assert.deepEqual(kq.at(-1), { d: 4, met: 2 });
  assert.deepEqual(kq.find(x => x.d === 5), { d: 5, met: 1 });
});

test('chỉ vướng 1 người', () => {
  const L = { 1: { '2027-01-03': 'truc', '2027-01-07': 'truc' }, 2: { '2027-01-07': 'truc' }, 3: { '2027-01-09': 'sau_truc' } };
  assert.deepEqual(chiVuong1(2027, 1, L, [1, 2, 3]), [{ d: 3, id: 1 }]);
});

test('đọc danh sách ngày dán vào', () => {
  assert.deepEqual(docDanhSach('2, 6;10 14 6 32 0 abc', 31), [2, 6, 10, 14]);
  assert.deepEqual(docDanhSach('', 31), []);
});

test('mẫu trực 1 nghỉ N và trạng thái cả tháng', () => {
  assert.deepEqual(theoMau(2, 3, 31), [2, 6, 10, 14, 18, 22, 26, 30]);
  assert.deepEqual(theoMau(31, 1, 31), [31]);
  assert.deepEqual(lichTuDanhSach([2, 3, 31], 31), { 2: 'truc', 3: 'truc', 4: 'sau_truc', 31: 'truc' });
});
