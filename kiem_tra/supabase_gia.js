// Supabase GIẢ, chỉ để bấm thử giao diện trên máy khi không có tài khoản thật (chạy: node kiem_tra/may_chu_thu.mjs).
// Không kiểm quyền RLS (phần đó đã có kiem_tra/sql.test.mjs). Đổi người đăng nhập: thêm ?toi=2 vào địa chỉ.
const TOI = +(new URLSearchParams(location.search).get('toi') || 1);
const pad = n => String(n).padStart(2, '0');
const t0 = new Date(), Y = t0.getFullYear(), M = t0.getMonth() + 1;

const DB = {
  thanh_vien: [['Bầu', '#2F6FD6'], ['Pid', '#E8609A'], ['Na', '#8B5CD6'], ['Ni', '#14A3C7'], ['Tỵ', '#E2443B']]
    .map(([ten, mau], i) => ({ id: i + 1, ten, mau, user_id: 'u' + (i + 1), ngan_hang: null, so_tai_khoan: null, ten_chu_tk: null })),
  nguoi_nha: [[1, 'Huta'], [2, 'Người bí ẩn'], [3, 'Bằng'], [3, 'Xù'], [3, 'Tinh Lam'], [4, 'Người bí ẩn'], [5, 'anh Minh'], [5, 'Rô'], [5, 'Mochi']]
    .map(([thanh_vien_id, ten], i) => ({ id: i + 1, thanh_vien_id, ten })),
  lich_truc: [], buoi_hen: [], buoi_hen_ngay: [], phieu_ngay: [], quan: [], phieu_quan: [], khoan_chi: [], thanh_toan: [],
};
// Lịch mẫu: Pid, Na, Ni, Tỵ trực 1 nghỉ 3 lệch nhau; Bầu chưa nhập
for (const id of [2, 3, 4, 5]) for (let d = 1; d <= 28; d++) {
  const k = (d + id) % 4;
  if (k < 2) DB.lich_truc.push({ thanh_vien_id: id, ngay: `${Y}-${pad(M)}-${pad(d)}`, trang_thai: k ? 'sau_truc' : 'truc' });
}
DB.lich_truc.push({ thanh_vien_id: 3, ngay: `${Y}-${pad(M)}-29`, trang_thai: 'ban' },   // Na bận cả ngày 29
  { thanh_vien_id: 2, ngay: `${Y}-${pad(M)}-30`, trang_thai: 'truc', tu_gio: 7, den_gio: 19 },   // Pid tua sáng ngày 30
  { thanh_vien_id: 4, ngay: `${Y}-${pad(M)}-31`, trang_thai: 'ban', tu_gio: 14, den_gio: 18 });   // Ni bận 14h–18h ngày 31
// Sổ quán mẫu: lưu cách đây 75, 20, 95, 10, 40 ngày
const ngayTruoc = n => new Date(Date.now() - n * 864e5).toISOString();
DB.quan = [['Lẩu nấm Tú Xương', 'Quận 3', true, 2, 75, 'muon_thu'], ['Cơm niêu Sài Gòn', 'Phú Nhuận', true, 4, 20, 'muon_thu'],
  ['Bò tơ Tây Ninh', 'Bình Thạnh', false, 1, 95, 'muon_thu'], ['Pizza lò củi', 'Quận 1', true, 3, 10, 'quan_ruot'], ['Gà nướng Thảo Điền', 'Thủ Đức', true, 5, 40, 'muon_thu']]
  .map(([ten, khu_vuc, co_cho_tre, gioi_thieu_boi, n, trang_thai], i) => ({ id: 50 + i, ten, link: i === 0 ? 'https://maps.google.com/?q=lau+nam' : null, khu_vuc, co_cho_tre, gioi_thieu_boi, trang_thai, so_sao: null, nhan_xet: null, luu_luc: ngayTruoc(n) }));
// Khoản chi mẫu như bản xem thử (chưa ai lưu số tài khoản, nên không tạo ảnh VietQR thật)
DB.khoan_chi = [['Lẩu tối 12/12', 2450000, 1, [1, 2, 3, 4, 5]], ['Kem cho các cháu', 320000, 4, [2, 4]], ['Taxi về', 180000, 3, [3, 5]]]
  .map(([noi_dung, so_tien, nguoi_tra, chia_cho], i) => ({ id: 70 + i, buoi_hen_id: null, noi_dung, so_tien, nguoi_tra, chia_cho, nguoi_ghi: nguoi_tra, tao_luc: ngayTruoc(3 - i) }));
// Hàm chốt quán giống supabase/001_khoi_tao.sql
window.__RPC = {
  chot_quan(DB, { p_buoi_hen }) {
    const b = DB.buoi_hen.find(x => x.id === p_buoi_hen);
    if (b && !b.quan_chot && b.han_quan && new Date(b.han_quan) <= new Date() && b.de_cu_quan.length) {
      const dem = q => DB.phieu_quan.filter(p => p.buoi_hen_id === b.id && p.quan_id === q).length;
      const max = Math.max(...b.de_cu_quan.map(dem)), hoa = b.de_cu_quan.filter(q => dem(q) === max);
      b.quan_chot = hoa[Math.floor(Math.random() * hoa.length)];
    }
    return { data: b?.quan_chot ?? null, error: null };
  },
};
const KHOA = { lich_truc: ['thanh_vien_id', 'ngay'], phieu_ngay: ['buoi_hen_ngay_id', 'thanh_vien_id'], phieu_quan: ['buoi_hen_id', 'thanh_vien_id'] };
const MAC_DINH = { lich_truc: { thanh_vien_id: TOI, tu_gio: null, den_gio: null }, buoi_hen: { nguoi_tao: TOI, de_cu_quan: [], han_quan: null, quan_chot: null, tieu_de: 'Buổi hẹn Cầu vồng' },
  buoi_hen_ngay: { buoi: 'toi', tu_gio: null, den_gio: null }, phieu_ngay: { thanh_vien_id: TOI, di_cung: [] }, quan: { gioi_thieu_boi: TOI, trang_thai: 'muon_thu', co_cho_tre: false },
  phieu_quan: { thanh_vien_id: TOI }, khoan_chi: { nguoi_ghi: TOI }, thanh_toan: { den: TOI } };
let soId = 100;
const nghe = [];
const baoDoi = () => setTimeout(() => nghe.forEach(f => f()), 50);
window.__DB = DB;   // để xem dữ liệu giả trong bảng điều khiển trình duyệt

class Hoi {
  constructor(bang) { Object.assign(this, { bang, loc: [], viec: 'select' }) }
  select() { this.traVe = true; return this }
  eq(c, v) { this.loc.push(r => r[c] === v); return this }
  neq(c, v) { this.loc.push(r => r[c] !== v); return this }
  gte(c, v) { this.loc.push(r => r[c] >= v); return this }
  lte(c, v) { this.loc.push(r => r[c] <= v); return this }
  in(c, ds) { this.loc.push(r => ds.includes(r[c])); return this }
  match(o) { Object.entries(o).forEach(([c, v]) => this.eq(c, v)); return this }
  order(c, { ascending = true } = {}) { this.xep = [c, ascending]; return this }
  limit() { return this }
  single() { this.mot = true; return this }
  maybeSingle() { this.mot = true; return this }
  insert(d) { Object.assign(this, { viec: 'insert', dong: [].concat(d) }); return this }
  upsert(d) { Object.assign(this, { viec: 'upsert', dong: [].concat(d) }); return this }
  update(v) { Object.assign(this, { viec: 'update', moi: v }); return this }
  delete() { this.viec = 'delete'; return this }
  then(ok, hong) { return new Promise(r => setTimeout(r, 80)).then(() => this.chay()).then(ok, hong) }
  chay() {
    const T = DB[this.bang], hop = r => this.loc.every(f => f(r));
    let kq = [];
    if (this.viec === 'select') kq = T.filter(hop).map(r => ({ ...r }));
    if (this.viec === 'insert' || this.viec === 'upsert') for (const d of this.dong) {
      const r = { ...MAC_DINH[this.bang], ...d };
      if (!KHOA[this.bang]) { r.id ??= ++soId; r.tao_luc ??= new Date().toISOString(); r.luu_luc ??= r.tao_luc }
      const k = KHOA[this.bang], cu = k && T.find(x => k.every(c => x[c] === r[c]));
      if (cu && this.viec === 'insert') return { data: null, error: { message: 'duplicate key' } };
      if (cu) Object.assign(cu, r); else T.push(r);
      kq.push({ ...r });
    }
    if (this.viec === 'update') kq = T.filter(hop).map(r => ({ ...Object.assign(r, this.moi) }));
    if (this.viec === 'delete') { kq = T.filter(hop); DB[this.bang] = T.filter(r => !hop(r)) }
    if (this.viec !== 'select') baoDoi();
    if (this.xep) { const [c, tang] = this.xep; kq.sort((a, b) => (a[c] > b[c] ? 1 : a[c] < b[c] ? -1 : 0) * (tang ? 1 : -1)) }
    return { data: this.viec === 'select' || this.traVe ? (this.mot ? kq[0] ?? null : kq) : null, error: null };
  }
}

const phien = { user: { id: 'u' + TOI }, access_token: 'gia' };
let dangNhap = true;
const ngheDN = [];
export const createClient = () => ({
  from: bang => new Hoi(bang),
  rpc: async (ten, thamSo) => (window.__RPC?.[ten] ? window.__RPC[ten](DB, thamSo) : { data: null, error: { message: 'rpc giả chưa có: ' + ten } }),
  channel: () => { const k = { on: (_l, _b, f) => (nghe.push(f), k), subscribe: () => k }; return k },
  removeChannel: () => {},
  auth: {
    getSession: async () => ({ data: { session: dangNhap ? phien : null } }),
    onAuthStateChange: f => { ngheDN.push(f); setTimeout(() => f('INITIAL_SESSION', dangNhap ? phien : null)); return { data: { subscription: { unsubscribe() {} } } } },
    signOut: async () => { dangNhap = false; ngheDN.forEach(f => f('SIGNED_OUT', null)); return { error: null } },
    signInWithPassword: async () => { dangNhap = true; ngheDN.forEach(f => f('SIGNED_IN', phien)); return { error: null } },
    signUp: async () => ({ error: { message: 'Database error saving new user' } }),
  },
});
