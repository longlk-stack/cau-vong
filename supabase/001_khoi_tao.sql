-- Cầu vồng · khởi tạo cơ sở dữ liệu (chạy MỘT LẦN trong SQL Editor của dự án Supabase "cau-vong").
-- Tệp này công khai trên GitHub nên KHÔNG chứa dữ liệu riêng; email và người nhà nằm ở tệp riêng ngoài kho.
-- Nguyên tắc: chỉ 5 email trong bảng thanh_vien tạo được tài khoản; ai đăng nhập cũng chỉ sửa được phần của mình.

-- 1. Thành viên ------------------------------------------------------------
create table public.thanh_vien (
  id smallint primary key check (id between 1 and 5),
  ten text not null unique,
  mau text not null check (mau ~ '^#[0-9A-Fa-f]{6}$'),
  email text not null unique check (email = lower(email)),
  user_id uuid unique references auth.users(id) on delete set null,  -- tự gắn khi đăng nhập lần đầu
  ngan_hang text,                                                      -- mã ngân hàng cho VietQR, vd 970436
  so_tai_khoan text check (so_tai_khoan ~ '^[0-9]{6,19}$'),
  ten_chu_tk text
);

create table public.nguoi_nha (            -- "Nhà tao": người nhà đi cùng, không có tài khoản
  id bigint generated always as identity primary key,
  thanh_vien_id smallint not null references public.thanh_vien(id),
  ten text not null check (length(ten) between 1 and 40)
);

-- Bạn đang đăng nhập là ai (null nếu không phải thành viên)
create function public.toi_la() returns smallint
language sql stable security definer set search_path = '' as $$
  select id from public.thanh_vien where user_id = auth.uid()
$$;

-- Cổng vào: email lạ không tạo được tài khoản; email trong nhóm được gắn với thành viên
create function public.gan_thanh_vien() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.thanh_vien set user_id = new.id
   where email = lower(new.email) and user_id is null;
  if not found then
    raise exception 'Email % không có trong nhóm Cầu vồng', new.email;
  end if;
  return new;
end $$;
create trigger gan_thanh_vien after insert on auth.users
  for each row execute function public.gan_thanh_vien();

-- 2. Lịch trực (không có dòng = rảnh) ------------------------------------------
create type public.trang_thai_ngay as enum ('truc', 'sau_truc');
create table public.lich_truc (
  thanh_vien_id smallint not null default public.toi_la() references public.thanh_vien(id),
  ngay date not null,
  trang_thai public.trang_thai_ngay not null,
  primary key (thanh_vien_id, ngay)
);

-- 3. Buổi hẹn: bấm "Tao đi" từng ngày; ngày nào đủ 5/5 trước hạn là ngày chốt ----------
create table public.buoi_hen (
  id bigint generated always as identity primary key,
  tieu_de text not null default 'Buổi hẹn Cầu vồng' check (length(tieu_de) between 1 and 80),
  nguoi_tao smallint not null default public.toi_la() references public.thanh_vien(id),
  han_chot timestamptz not null,                       -- hạn bấm "Tao đi"
  de_cu_quan bigint[] not null default '{}' check (cardinality(de_cu_quan) <= 3),
  han_quan timestamptz,                                -- hạn bình chọn quán
  quan_chot bigint,                                    -- chỉ hàm chot_quan() được điền
  tao_luc timestamptz not null default now()
);
create table public.buoi_hen_ngay (
  id bigint generated always as identity primary key,
  buoi_hen_id bigint not null references public.buoi_hen(id) on delete cascade,
  ngay date not null,
  buoi text not null default 'toi' check (buoi in ('trua', 'toi', 'ca_ngay')),
  unique (buoi_hen_id, ngay, buoi)
);
create table public.phieu_ngay (
  buoi_hen_ngay_id bigint not null references public.buoi_hen_ngay(id) on delete cascade,
  thanh_vien_id smallint not null default public.toi_la() references public.thanh_vien(id),
  di_cung bigint[] not null default '{}',              -- id người nhà đi cùng; bỏ phiếu là bỏ luôn
  primary key (buoi_hen_ngay_id, thanh_vien_id)
);

-- 4. Sổ quán và bình chọn quán ------------------------------------------------
create type public.trang_thai_quan as enum ('muon_thu', 'da_di', 'quan_ruot', 'khong_quay_lai');
create table public.quan (
  id bigint generated always as identity primary key,
  ten text not null check (length(ten) between 1 and 120),
  link text check (link ~* '^https?://'),             -- chặn link "javascript:"
  khu_vuc text check (length(khu_vuc) <= 60),
  co_cho_tre boolean not null default false,
  gioi_thieu_boi smallint not null default public.toi_la() references public.thanh_vien(id),
  trang_thai public.trang_thai_quan not null default 'muon_thu',
  so_sao smallint check (so_sao between 1 and 5),
  nhan_xet text check (length(nhan_xet) <= 500),
  luu_luc timestamptz not null default now()
);
alter table public.buoi_hen add foreign key (quan_chot) references public.quan(id) on delete set null;
create table public.phieu_quan (           -- mỗi bạn 1 phiếu mỗi buổi
  buoi_hen_id bigint not null references public.buoi_hen(id) on delete cascade,
  thanh_vien_id smallint not null default public.toi_la() references public.thanh_vien(id),
  quan_id bigint not null references public.quan(id) on delete cascade,
  primary key (buoi_hen_id, thanh_vien_id)
);

-- Hết hạn bình chọn: chốt quán nhiều phiếu nhất, hòa thì bốc ngẫu nhiên. Chốt một lần, ai mở app trước thì gọi.
create function public.chot_quan(p_buoi_hen bigint) returns bigint
language sql volatile security definer set search_path = '' as $$
  update public.buoi_hen b set quan_chot = (
      select q from unnest(b.de_cu_quan) q
       order by (select count(*) from public.phieu_quan p where p.buoi_hen_id = b.id and p.quan_id = q) desc,
                random()
       limit 1)
   where b.id = p_buoi_hen and b.quan_chot is null and b.han_quan <= now()
     and cardinality(b.de_cu_quan) > 0 and public.toi_la() is not null;
  select quan_chot from public.buoi_hen where id = p_buoi_hen and public.toi_la() is not null;
$$;

-- 5. Chi phí và chia tiền -------------------------------------------------------
create table public.khoan_chi (
  id bigint generated always as identity primary key,
  buoi_hen_id bigint references public.buoi_hen(id) on delete set null,
  noi_dung text not null check (length(noi_dung) between 1 and 120),
  so_tien bigint not null check (so_tien > 0 and so_tien < 1000000000),   -- đồng
  nguoi_tra smallint not null references public.thanh_vien(id),
  chia_cho smallint[] not null check (cardinality(chia_cho) between 1 and 5
                                      and chia_cho <@ array[1,2,3,4,5]::smallint[]),  -- chia đều
  nguoi_ghi smallint not null default public.toi_la() references public.thanh_vien(id),
  tao_luc timestamptz not null default now()
);
create table public.thanh_toan (           -- người NHẬN bấm "Đã nhận" thì mới có dòng
  id bigint generated always as identity primary key,
  tu smallint not null references public.thanh_vien(id),
  den smallint not null default public.toi_la() references public.thanh_vien(id),
  so_tien bigint not null check (so_tien > 0),
  tao_luc timestamptz not null default now(),
  check (tu <> den)
);

-- 6. Quyền: khách lạ không thấy gì; thành viên đọc hết, chỉ ghi phần của mình ------------
revoke all on all tables in schema public from anon, authenticated;
grant select, insert, delete on all tables in schema public to authenticated;
grant update on public.nguoi_nha, public.lich_truc, public.phieu_ngay, public.phieu_quan to authenticated;
grant update (ngan_hang, so_tai_khoan, ten_chu_tk) on public.thanh_vien to authenticated;
grant update (tieu_de, han_chot, de_cu_quan, han_quan) on public.buoi_hen to authenticated;
grant update (ten, link, khu_vuc, co_cho_tre, trang_thai, so_sao, nhan_xet) on public.quan to authenticated;
revoke execute on function public.chot_quan(bigint) from public, anon;
grant execute on function public.chot_quan(bigint) to authenticated;

do $$
declare t text;
begin
  foreach t in array array['thanh_vien','nguoi_nha','lich_truc','buoi_hen','buoi_hen_ngay','phieu_ngay',
                           'quan','phieu_quan','khoan_chi','thanh_toan'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "thanh vien doc" on public.%I for select to authenticated
                    using ((select public.toi_la()) is not null)', t);
  end loop;
end $$;

create policy "sua tai khoan cua minh" on public.thanh_vien for update to authenticated
  using (id = (select public.toi_la())) with check (id = (select public.toi_la()));

create policy "nguoi nha cua minh" on public.nguoi_nha for all to authenticated
  using (thanh_vien_id = (select public.toi_la())) with check (thanh_vien_id = (select public.toi_la()));

create policy "lich cua minh" on public.lich_truc for all to authenticated
  using (thanh_vien_id = (select public.toi_la())) with check (thanh_vien_id = (select public.toi_la()));

create policy "tao buoi hen" on public.buoi_hen for insert to authenticated
  with check (nguoi_tao = (select public.toi_la()));
create policy "sua buoi hen" on public.buoi_hen for update to authenticated
  using ((select public.toi_la()) is not null) with check ((select public.toi_la()) is not null);
create policy "xoa buoi hen cua minh" on public.buoi_hen for delete to authenticated
  using (nguoi_tao = (select public.toi_la()));

create policy "ngay cua buoi minh tao" on public.buoi_hen_ngay for all to authenticated
  using (exists (select 1 from public.buoi_hen b where b.id = buoi_hen_id and b.nguoi_tao = (select public.toi_la())))
  with check (exists (select 1 from public.buoi_hen b where b.id = buoi_hen_id and b.nguoi_tao = (select public.toi_la())));

-- "Tao đi": chỉ phiếu của mình, trước hạn, người nhà phải là nhà mình
create policy "tao di" on public.phieu_ngay for all to authenticated
  using (thanh_vien_id = (select public.toi_la())
         and exists (select 1 from public.buoi_hen_ngay n join public.buoi_hen b on b.id = n.buoi_hen_id
                      where n.id = buoi_hen_ngay_id and b.han_chot > now()))
  with check (thanh_vien_id = (select public.toi_la())
         and exists (select 1 from public.buoi_hen_ngay n join public.buoi_hen b on b.id = n.buoi_hen_id
                      where n.id = buoi_hen_ngay_id and b.han_chot > now())
         and di_cung <@ array(select id from public.nguoi_nha where thanh_vien_id = (select public.toi_la())));

create policy "luu quan" on public.quan for insert to authenticated
  with check (gioi_thieu_boi = (select public.toi_la()));
create policy "sua quan" on public.quan for update to authenticated
  using ((select public.toi_la()) is not null) with check ((select public.toi_la()) is not null);
create policy "xoa quan minh luu" on public.quan for delete to authenticated
  using (gioi_thieu_boi = (select public.toi_la()));

create policy "phieu quan" on public.phieu_quan for all to authenticated
  using (thanh_vien_id = (select public.toi_la())
         and exists (select 1 from public.buoi_hen b where b.id = buoi_hen_id and b.han_quan > now()))
  with check (thanh_vien_id = (select public.toi_la())
         and exists (select 1 from public.buoi_hen b where b.id = buoi_hen_id and b.han_quan > now()
                      and quan_id = any(b.de_cu_quan)));

create policy "ghi khoan chi" on public.khoan_chi for insert to authenticated
  with check (nguoi_ghi = (select public.toi_la()));
create policy "xoa khoan minh ghi hoac minh tra" on public.khoan_chi for delete to authenticated
  using ((select public.toi_la()) in (nguoi_ghi, nguoi_tra));

create policy "da nhan" on public.thanh_toan for insert to authenticated
  with check (den = (select public.toi_la()));
create policy "bo da nhan" on public.thanh_toan for delete to authenticated
  using (den = (select public.toi_la()));

-- 7. Cập nhật tức thì (Realtime) cho các bảng hay thay đổi --------------------------
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.lich_truc, public.buoi_hen, public.buoi_hen_ngay,
      public.phieu_ngay, public.quan, public.phieu_quan, public.khoan_chi, public.thanh_toan;
  end if;
end $$;
