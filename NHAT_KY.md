# Nhật ký thay đổi · Cầu vồng

Mỗi lần cập nhật: tăng số phiên bản ở chân trang `index.html` và ghi một dòng ở đây.

## 0.9 · 07/12/2026
- Lịch theo giờ: chạm một ngày để chọn Rảnh, Trực 24h, Sau trực, Bận cả ngày, hoặc Trực/Bận từ … giờ đến … giờ (ca qua đêm như 19h → 7h cũng được). Ô ngày tô đúng dải giờ bận.
- Tìm ngày gặp: ngày nào có ít nhất 4 tiếng liền cả 5 cùng rảnh (trong 8h–23h) là ngày đủ 5; danh sách ghi rõ khung giờ, ví dụ "Cả nhóm rảnh 19h–23h".
- Chấm màu: đặc = rảnh cả ngày, rỗng = rảnh được ít nhất 4 tiếng.
- Buổi hẹn lưu khung giờ chung dài nhất của từng ngày (bỏ ô chọn buổi trưa/tối).
- Gợi ý "chỉ vướng 1 người" ghi giờ vướng và khung mở ra nếu người đó gỡ được.
- Nhập nhanh ngày trực 24h giữ nguyên các ngày bận và ngày theo giờ.
- Máy chủ: `supabase/005_theo_gio.sql` thêm cột tu_gio, den_gio (đã chạy).

## 0.8 · 06/12/2026
- Lịch có thêm trạng thái **Bận** (việc riêng, không phải trực): chạm ô ngày Rảnh → Trực → Sau trực → Bận. Ô bận tô sọc.
- Ngày có người Bận không tính là ngày đủ 5; gợi ý "chỉ vướng 1 người" ghi rõ trực hay bận, nút "Nhờ sắp xếp" cho người bận.
- Nhập nhanh ngày trực không xóa các ngày Bận đã chọn.
- Máy chủ: `supabase/004_ban.sql` thêm giá trị 'ban'.

## 0.7 · 06/12/2026
- Thẻ Chia tiền: ghi khoản (nội dung, số tiền gõ "2450000" hay "2450k", ai trả, chia đều cho những ai). Tính bằng đồng chẵn, chia lẻ không lệch đồng nào.
- Bảng dư/thiếu từng người; "Cách trả nhanh nhất" ghép người thiếu nhiều nhất với người dư nhiều nhất.
- Người phải trả thấy mã VietQR (img.vietqr.io) đã điền sẵn số tiền và nội dung, kèm nút chép số tài khoản. Người nhận bấm "Đã nhận" để xóa nợ (bấm nhầm thì "Bỏ").
- Mỗi bạn tự lưu tài khoản nhận tiền (ngân hàng, số tài khoản, tên chủ tài khoản).
- Xóa khoản: người ghi hoặc người trả.

## 0.6 · 06/12/2026
- Thanh chuyển thẻ ở đáy: Hẹn, Quán.
- Sổ quán: tên, link, khu vực, có chỗ cho trẻ, ai giới thiệu, trạng thái (Muốn thử → Đã đi + sao/nhận xét → Quán ruột / Không quay lại). Quán "Muốn thử" lưu ≥ 60 ngày có nhãn vàng và nằm đầu sổ. Ai cũng sửa được trạng thái/sao/nhận xét; người giới thiệu mới xóa được.
- Bình chọn quán cho buổi hẹn mới nhất: app đề cử 3 quán (lưu lâu chưa đi trước, thiếu thì thêm quán ruột), hạn 2/6/24 giờ, mỗi đứa 1 phiếu đổi được trước hạn. Hết giờ máy chủ tự chốt quán nhiều phiếu nhất, hòa thì bốc ngẫu nhiên.
- Nút quay ngẫu nhiên 1 quán (bỏ qua quán "Không quay lại").

## 0.5 · 06/12/2026
- Buổi hẹn: tạo từ tối đa 3 ngày đẹp nhất, chọn buổi (tối/trưa/cả ngày) và hạn chốt (24/48/72 giờ).
- Mỗi bạn bấm "Tao đi" từng ngày; sau đó chọn "Nhà tao" (người nhà đi cùng). Mỗi ngày hiện "x/5 đi, thêm y người nhà: Bầu (+Huta); …".
- Chỉ chốt khi đủ 5/5 (nhiều ngày đủ thì lấy ngày sớm nhất); ngày chốt có viền cam trên lịch. Hết hạn mà chưa đủ thì khóa phiếu, nêu ngày gần đủ nhất và ai còn thiếu.
- Người tạo được hủy buổi hẹn.

## 0.4 · 06/12/2026
- Lịch trực theo tháng: chạm ô ngày để đổi Rảnh → Trực → Sau trực; chấm màu các bạn rảnh; viền xanh ngày đủ 5 người; chuyển tháng trước/sau.
- "Ngày đủ cả 5 người": xếp ngày ít người vừa xong ca trực lên trước; không có ngày nào thì nêu ngày chỉ vướng 1 người kèm nút "Nhờ đổi trực" (chia sẻ sang Zalo).
- Nhập nhanh: gõ danh sách ngày trực hoặc điền theo mẫu "trực 1 nghỉ N"; ngày kế tiếp tự thành Sau trực.
- Nhắc tên bạn chưa nhập lịch tháng; tự cập nhật khi bạn khác sửa lịch.
- Bản chạy thử trên máy với dữ liệu giả: `node kiem_tra/may_chu_thu.mjs`.

## 0.3 · 06/12/2026
- Khung app thật: cài được ra màn hình chính điện thoại, biểu tượng cầu vồng, màn chào tranh cả nhóm.
- Đăng nhập bằng tên đăng nhập (vd CauvongBau) + mật khẩu. Lần đầu: "Kích hoạt tài khoản" bằng tên + mã kích hoạt anh Bầu đưa, rồi tự đặt mật khẩu. Máy chủ chặn tên ngoài nhóm, mã sai, và kích hoạt lần hai (`supabase/003_ma_kich_hoat.sql`).
- Nối dự án Supabase "cau-vong" (tài khoản thứ hai, gói miễn phí).
- Lược đồ dữ liệu `supabase/001_khoi_tao.sql`: lịch trực, buổi hẹn + "Nhà tao", sổ quán + bình chọn (hết giờ tự chốt, hòa bốc thăm), chia tiền + "Đã nhận"; mỗi bạn chỉ sửa được phần của mình.
- Bài kiểm tra quyền `kiem_tra/sql.test.mjs` (chạy `npm test`).

## 0.2 · 06/12/2026
- Bản xem thử bấm được (dự án thiết kế), dữ liệu giả.
