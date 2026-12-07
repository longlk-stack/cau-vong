// Chạy lược đồ trên Postgres giả lập (PGlite) với auth giả, rồi thử từng quy tắc quyền.
// Chạy: npm test
import { PGlite } from '@electric-sql/pglite';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';

const db = new PGlite();
await db.exec(`
  create schema auth;
  create table auth.users (id uuid primary key default gen_random_uuid(), email text, raw_user_meta_data jsonb);
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  create role anon; create role authenticated;
  grant usage on schema public, auth to anon, authenticated;
`);
for (const f of ['001_khoi_tao.sql', '003_ma_kich_hoat.sql', '004_ban.sql', '005_theo_gio.sql'])
  await db.exec(readFileSync(new URL('../supabase/' + f, import.meta.url), 'utf8'));
await db.exec(`
  insert into thanh_vien (id, ten, mau, email) values
    (1,'Bầu','#2F6FD6','cauvongbau@cauvong.app'),(2,'Pid','#E8609A','cauvongpid@cauvong.app'),(3,'Na','#8B5CD6','cauvongna@cauvong.app'),
    (4,'Ni','#14A3C7','cauvongni@cauvong.app'),(5,'Tỵ','#E2443B','cauvongty@cauvong.app');
  insert into nguoi_nha (thanh_vien_id, ten) values (1,'Nhà Bầu'),(2,'Nhà Pid');
`);
const kichHoat = (ten, ma) => db.query(`insert into auth.users (email, raw_user_meta_data) values ($1, jsonb_build_object('ma_kich_hoat', $2::text)) returning id`, [`${ten}@cauvong.app`, ma]);
const U = {};
for (const [id, ten] of [[1,'CauvongBau'],[2,'CauvongPid'],[3,'CauvongNa'],[4,'CauvongNi'],[5,'CauvongTy']])
  U[id] = (await kichHoat(ten.toLowerCase(), ten)).rows[0].id;
const NHA = Object.fromEntries((await db.query(`select thanh_vien_id, id from nguoi_nha`)).rows.map(r => [r.thanh_vien_id, r.id]));

// who: số thành viên 1..5, 'anon', hoặc một uuid lạ
async function as(who, sql, params) {
  await db.exec('reset role');
  const sub = who === 'anon' ? '' : U[who] ?? who;
  await db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [sub]);
  await db.exec(`set role ${who === 'anon' ? 'anon' : 'authenticated'}`);
  try { return await db.query(sql, params) } finally { await db.exec('reset role') }
}
const sa = (sql, p) => db.query(sql, p); // quyền quản trị, để dựng tình huống

test('kích hoạt: đúng mã thì gắn vào thành viên; sai mã, tên lạ, kích hoạt lần hai đều bị chặn', async () => {
  assert.equal((await sa(`select user_id from thanh_vien where id = 1`)).rows[0].user_id, U[1]);
  await assert.rejects(kichHoat('cauvonglaa', 'cauvonglaa'), /khong co trong nhom/);
  await assert.rejects(kichHoat('cauvongbau', 'sai'), /Sai ten dang nhap hoac ma kich hoat/);
  await assert.rejects(sa(`insert into auth.users (email) values ('cauvongbau@cauvong.app')`), /Sai ten/);
  await assert.rejects(kichHoat('cauvongbau', 'CauvongBau'), /khong co trong nhom/);   // đã kích hoạt rồi
});

test('khách lạ không thấy gì', async () => {
  await assert.rejects(as('anon', `select * from thanh_vien`), /permission denied/);
  assert.equal((await as(randomUUID(), `select * from thanh_vien`)).rows.length, 0);
  assert.equal((await as(3, `select * from thanh_vien`)).rows.length, 5);
});

test('thành viên chỉ sửa số tài khoản của mình, không đổi tên/email', async () => {
  assert.equal((await as(1, `update thanh_vien set so_tai_khoan = '0123456789' where id = 1`)).affectedRows, 1);
  assert.equal((await as(1, `update thanh_vien set so_tai_khoan = '0123456789' where id = 2`)).affectedRows, 0);
  await assert.rejects(as(1, `update thanh_vien set ten = 'X' where id = 1`), /permission denied/);
  await assert.rejects(as(1, `update thanh_vien set user_id = null where id = 1`), /permission denied/);
});

test('lịch trực: chỉ tô ngày của mình', async () => {
  await as(1, `insert into lich_truc (ngay, trang_thai) values ('2027-01-05','truc')`);
  await as(1, `insert into lich_truc (ngay, trang_thai) values ('2027-01-05','sau_truc')
               on conflict (thanh_vien_id, ngay) do update set trang_thai = excluded.trang_thai`);
  assert.equal((await sa(`select trang_thai from lich_truc where thanh_vien_id = 1`)).rows[0].trang_thai, 'sau_truc');
  await as(1, `update lich_truc set trang_thai = 'ban' where ngay = '2027-01-05'`);
  assert.equal((await sa(`select trang_thai from lich_truc where thanh_vien_id = 1`)).rows[0].trang_thai, 'ban');
  // theo giờ: tua tối qua đêm được; sau trực không có giờ; giờ phải hợp lệ
  await as(1, `update lich_truc set trang_thai = 'truc', tu_gio = 19, den_gio = 7 where ngay = '2027-01-05'`);
  await assert.rejects(as(1, `update lich_truc set trang_thai = 'sau_truc' where ngay = '2027-01-05'`), /lich_gio/);
  await assert.rejects(as(1, `insert into lich_truc (ngay, trang_thai, tu_gio, den_gio) values ('2027-01-06','ban',14,14)`), /lich_gio/);
  await assert.rejects(as(1, `insert into lich_truc (ngay, trang_thai, tu_gio) values ('2027-01-06','ban',14)`), /lich_gio/);
  await assert.rejects(as(1, `insert into lich_truc (thanh_vien_id, ngay, trang_thai) values (2,'2027-01-05','truc')`), /row-level security/);
  assert.equal((await as(2, `delete from lich_truc where thanh_vien_id = 1`)).affectedRows, 0);
});

test('buổi hẹn: "Tao đi" của mình, người nhà của mình, khóa sau hạn', async () => {
  const bh = (await as(1, `insert into buoi_hen (han_chot) values (now() + interval '2 days') returning id`)).rows[0].id;
  const ng = (await as(1, `insert into buoi_hen_ngay (buoi_hen_id, ngay, tu_gio, den_gio) values ($1,'2027-01-09',18,23) returning id`, [bh])).rows[0].id;
  await assert.rejects(as(1, `insert into buoi_hen_ngay (buoi_hen_id, ngay, tu_gio, den_gio) values ($1,'2027-01-11',20,8)`, [bh]), /hen_gio/);
  await assert.rejects(as(2, `insert into buoi_hen_ngay (buoi_hen_id, ngay) values ($1,'2027-01-10')`, [bh]), /row-level security/);
  await as(2, `insert into phieu_ngay (buoi_hen_ngay_id, di_cung) values ($1, array[$2]::bigint[])`, [ng, NHA[2]]);
  assert.equal((await as(2, `update phieu_ngay set di_cung = '{}' where buoi_hen_ngay_id = $1 and thanh_vien_id = 2`, [ng])).affectedRows, 1);
  await assert.rejects(as(2, `update phieu_ngay set di_cung = array[$2]::bigint[] where buoi_hen_ngay_id = $1 and thanh_vien_id = 2`, [ng, NHA[1]]), /row-level security/);
  await assert.rejects(as(3, `insert into phieu_ngay (buoi_hen_ngay_id, di_cung) values ($1, array[$2]::bigint[])`, [ng, NHA[1]]), /row-level security/);
  await assert.rejects(as(3, `insert into phieu_ngay (buoi_hen_ngay_id, thanh_vien_id) values ($1, 1)`, [ng]), /row-level security/);
  await assert.rejects(as(1, `update buoi_hen set quan_chot = null where id = $1`, [bh]), /permission denied/);
  await sa(`update buoi_hen set han_chot = now() - interval '1 minute' where id = $1`, [bh]);
  await assert.rejects(as(4, `insert into phieu_ngay (buoi_hen_ngay_id) values ($1)`, [ng]), /row-level security/);
  assert.equal((await as(2, `delete from phieu_ngay where buoi_hen_ngay_id = $1`, [ng])).affectedRows, 0);
});

test('bình chọn quán: chỉ quán đề cử, hết giờ chốt nhiều phiếu nhất, hòa thì bốc trong số hòa', async () => {
  await assert.rejects(as(1, `insert into quan (ten, link) values ('X', 'javascript:alert(1)')`), /check constraint/);
  const q = [];
  for (const [ai, ten] of [[1,'A'],[2,'B'],[3,'C'],[4,'D']])
    q.push((await as(ai, `insert into quan (ten) values ($1) returning id`, [ten])).rows[0].id);
  await assert.rejects(as(1, `insert into quan (ten, gioi_thieu_boi) values ('X', 2)`), /row-level security/);
  assert.equal((await as(3, `update quan set trang_thai = 'da_di', so_sao = 4, nhan_xet = 'ngon' where id = $1`, [q[0]])).affectedRows, 1);
  await assert.rejects(as(3, `update quan set gioi_thieu_boi = 3 where id = $1`, [q[0]]), /permission denied/);
  assert.equal((await as(3, `delete from quan where id = $1`, [q[0]])).affectedRows, 0);
  await sa(`update quan set trang_thai = 'muon_thu' where id = $1`, [q[0]]);
  const bh = (await as(2, `insert into buoi_hen (han_chot) values (now() + interval '1 day') returning id`)).rows[0].id;
  await as(5, `update buoi_hen set de_cu_quan = $2::bigint[], han_quan = now() + interval '1 hour' where id = $1`, [bh, q.slice(0, 3)]);
  for (const [ai, qi] of [[1,0],[2,0],[3,1]])
    await as(ai, `insert into phieu_quan (buoi_hen_id, quan_id) values ($1,$2)`, [bh, q[qi]]);
  await assert.rejects(as(4, `insert into phieu_quan (buoi_hen_id, quan_id) values ($1,$2)`, [bh, q[3]]), /row-level security/);
  assert.equal((await as(1, `select chot_quan($1) c`, [bh])).rows[0].c, null);       // chưa hết giờ
  await sa(`update buoi_hen set han_quan = now() - interval '1 minute' where id = $1`, [bh]);
  assert.equal((await as(4, `select chot_quan($1) c`, [bh])).rows[0].c, q[0]);
  await sa(`delete from phieu_quan where buoi_hen_id = $1`, [bh]);
  assert.equal((await as(4, `select chot_quan($1) c`, [bh])).rows[0].c, q[0]);       // đã chốt thì giữ nguyên
  await assert.rejects(as('anon', `select chot_quan($1)`, [bh]), /permission denied/);

  const hoa = new Set();
  for (let k = 0; k < 20; k++) {
    const b = (await sa(`insert into buoi_hen (nguoi_tao, han_chot, de_cu_quan, han_quan)
      values (1, now(), $1::bigint[], now() + interval '1 hour') returning id`, [q.slice(0, 3)])).rows[0].id;
    await as(1, `insert into phieu_quan (buoi_hen_id, quan_id) values ($1,$2)`, [b, q[1]]);
    await as(2, `insert into phieu_quan (buoi_hen_id, quan_id) values ($1,$2)`, [b, q[2]]);
    await sa(`update buoi_hen set han_quan = now() where id = $1`, [b]);
    hoa.add((await as(3, `select chot_quan($1) c`, [b])).rows[0].c);
  }
  assert.ok([...hoa].every(x => x === q[1] || x === q[2]) && hoa.size === 2, `bốc ngẫu nhiên trong 2 quán hòa: ${[...hoa]}`);
});

test('chia tiền: ghi khoản của mình; người nhận mới bấm "Đã nhận"', async () => {
  const k = (await as(1, `insert into khoan_chi (noi_dung, so_tien, nguoi_tra, chia_cho) values ('Lẩu', 2450000, 1, '{1,2,3,4,5}') returning id`)).rows[0].id;
  await assert.rejects(as(1, `insert into khoan_chi (noi_dung, so_tien, nguoi_tra, chia_cho, nguoi_ghi) values ('X', 1, 1, '{1}', 2)`), /row-level security/);
  await assert.rejects(as(1, `insert into khoan_chi (noi_dung, so_tien, nguoi_tra, chia_cho) values ('X', 1, 1, '{6}')`), /check constraint/);
  assert.equal((await as(3, `delete from khoan_chi where id = $1`, [k])).affectedRows, 0);
  await as(2, `insert into thanh_toan (tu, so_tien) values (1, 490000)`);
  await assert.rejects(as(2, `insert into thanh_toan (tu, den, so_tien) values (1, 3, 1)`), /row-level security/);
  assert.equal((await as(1, `delete from khoan_chi where id = $1`, [k])).affectedRows, 1);
});
