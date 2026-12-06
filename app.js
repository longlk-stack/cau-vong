import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.119.2/+esm';
import { SUPABASE_URL, SUPABASE_KEY } from './config.js';

const $ = s => document.querySelector(s);
const sb = SUPABASE_URL && SUPABASE_KEY ? createClient(SUPABASE_URL, SUPABASE_KEY) : null;
const bao = (chu, loi = false) => { $('#bao').textContent = chu; $('#bao').classList.toggle('loi', loi) };
// Bỏ dấu và khoảng trắng để "Cauvong Tỵ" gõ trên điện thoại vẫn đúng.
const chuan = s => s.normalize('NFD').replace(/[̀-ͯ\s]/g, '').replace(/đ/gi, 'd').toLowerCase();
// Supabase cần email: tên đăng nhập "CauvongBau" thành cauvongbau@cauvong.app (địa chỉ ẩn, app không gửi thư).
const thanhEmail = ten => chuan(ten) + '@cauvong.app';

async function hien(session) {
  $('#dang-nhap').hidden = !!session;
  $('#trong').hidden = !session;
  if (!session) return;
  const { data: tv, error } = await sb.from('thanh_vien').select('ten').eq('user_id', session.user.id).maybeSingle();
  $('#chao').textContent = error ? 'Chưa tải được dữ liệu, thử mở lại app.' : tv ? `Chào ${tv.ten}!` : 'Tài khoản này không có trong nhóm.';
}

// Gửi form: khóa nút trong lúc chờ, báo lỗi dễ hiểu
const guiForm = (form, lam) => form.onsubmit = async e => {
  e.preventDefault();
  const nut = form.querySelector('button:not([type])');
  nut.disabled = true;
  bao('Đang xử lý…');
  const loi = await lam();
  nut.disabled = false;
  bao(loi || '', !!loi);
};

if (!sb) {
  bao('Chưa nối máy chủ, chưa đăng nhập được.');
} else {
  document.querySelectorAll('#dang-nhap form button:not([type])').forEach(b => b.disabled = false);
  document.querySelectorAll('[data-doi]').forEach(b => b.onclick = () => {
    $('#form-vao').hidden = b.dataset.doi !== 'vao';
    $('#form-kich').hidden = b.dataset.doi !== 'kich';
    bao('');
  });

  guiForm($('#form-vao'), async () => {
    const { error } = await sb.auth.signInWithPassword({ email: thanhEmail($('#ten-dn').value), password: $('#mat-khau').value });
    if (!error) return;
    return /invalid login/i.test(error.message)
      ? 'Sai tên đăng nhập hoặc mật khẩu. Chưa kích hoạt thì bấm "Kích hoạt tài khoản"; quên mật khẩu thì nhắn anh Bầu.'
      : 'Chưa vào được: ' + error.message;
  });

  guiForm($('#form-kich'), async () => {
    if ($('#k-mk').value !== $('#k-mk2').value) return 'Hai lần gõ mật khẩu chưa giống nhau.';
    // Máy chủ chỉ nhận khi tên thuộc nhóm, mã kích hoạt đúng, và tài khoản chưa kích hoạt (xem supabase/003_ma_kich_hoat.sql)
    const { error } = await sb.auth.signUp({
      email: thanhEmail($('#k-ten').value),
      password: $('#k-mk').value,
      options: { data: { ma_kich_hoat: chuan($('#k-ma').value) } },
    });
    if (!error) return;
    if (/already registered|already exists/i.test(error.message)) return 'Tài khoản này kích hoạt rồi. Bấm "Đăng nhập"; quên mật khẩu thì nhắn anh Bầu.';
    if (/database error/i.test(error.message)) return 'Sai tên đăng nhập hoặc mã kích hoạt.';
    if (/password/i.test(error.message)) return 'Mật khẩu cần ít nhất 6 ký tự.';
    return 'Chưa kích hoạt được: ' + error.message;
  });

  $('#nut-thoat').onclick = () => sb.auth.signOut();
  // gọi Supabase ngay trong hàm này có thể treo (theo tài liệu supabase-js), nên đẩy ra ngoài
  sb.auth.onAuthStateChange((_e, session) => setTimeout(() => hien(session)));
}
