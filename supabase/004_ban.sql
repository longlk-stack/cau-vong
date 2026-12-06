-- 0.8: thêm trạng thái "Bận" (việc riêng, không phải trực) cho lịch. Chạy một lần trong SQL Editor.
alter type public.trang_thai_ngay add value if not exists 'ban';
