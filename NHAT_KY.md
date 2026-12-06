# Nhật ký thay đổi · Cầu vồng

Mỗi lần cập nhật: tăng số phiên bản ở chân trang `index.html` và ghi một dòng ở đây.

## 0.3 · 06/12/2026
- Khung app thật: cài được ra màn hình chính điện thoại, biểu tượng cầu vồng, màn chào tranh cả nhóm.
- Đăng nhập bằng tên đăng nhập (vd CauvongBau) + mật khẩu. Lần đầu: "Kích hoạt tài khoản" bằng tên + mã kích hoạt anh Bầu đưa, rồi tự đặt mật khẩu. Máy chủ chặn tên ngoài nhóm, mã sai, và kích hoạt lần hai (`supabase/003_ma_kich_hoat.sql`).
- Nối dự án Supabase "cau-vong" (tài khoản thứ hai, gói miễn phí).
- Lược đồ dữ liệu `supabase/001_khoi_tao.sql`: lịch trực, buổi hẹn + "Nhà tao", sổ quán + bình chọn (hết giờ tự chốt, hòa bốc thăm), chia tiền + "Đã nhận"; mỗi bạn chỉ sửa được phần của mình.
- Bài kiểm tra quyền `kiem_tra/sql.test.mjs` (chạy `npm test`).

## 0.2 · 06/12/2026
- Bản xem thử bấm được (dự án thiết kế), dữ liệu giả.
