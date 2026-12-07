-- 0.9: trực/bận theo giờ (tua sáng, tua tối, bận một khung giờ); buổi hẹn lưu khung giờ cả nhóm rảnh.
-- Không có giờ = cả ngày. tu_gio > den_gio = ca qua đêm (vd 19h → 7h sáng hôm sau). Mỗi lệnh viết trên một dòng để gõ vào SQL Editor.
alter table public.lich_truc add column tu_gio smallint, add column den_gio smallint, add constraint lich_gio check ((tu_gio is null) = (den_gio is null) and (tu_gio is null or (trang_thai <> 'sau_truc' and tu_gio between 0 and 23 and den_gio between 1 and 24 and tu_gio <> den_gio)));
alter table public.buoi_hen_ngay add column tu_gio smallint, add column den_gio smallint, add constraint hen_gio check ((tu_gio is null) = (den_gio is null) and (tu_gio is null or (tu_gio between 0 and 23 and den_gio between 1 and 24 and tu_gio < den_gio)));
