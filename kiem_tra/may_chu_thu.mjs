// Máy chủ thử trên máy: phục vụ app như GitHub Pages, nhưng thay Supabase thật bằng kiem_tra/supabase_gia.js.
// Chạy: node kiem_tra/may_chu_thu.mjs  rồi mở http://localhost:8788/ (thêm ?toi=2 để vào vai Pid...)
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

const GOC = join(import.meta.dirname, '..');
const LOAI = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.webmanifest': 'application/manifest+json' };
const app = await readFile(join(GOC, 'app.js'), 'utf8');
const cdn = app.match(/from '(https:\/\/cdn\.jsdelivr\.net\/npm\/@supabase[^']+)'/)[1];
const banDo = `<script type="importmap">${JSON.stringify({ imports: { [cdn]: '/kiem_tra/supabase_gia.js' } })}</script>`;

createServer(async (req, res) => {
  const duong = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^([\\/])+/, '') || 'index.html';
  if (duong.startsWith('..')) return res.writeHead(403).end();
  try {
    let noi = await readFile(join(GOC, duong));
    if (duong === 'index.html') noi = noi.toString().replace('<head>', '<head>' + banDo);
    res.writeHead(200, { 'content-type': (LOAI[extname(duong)] || 'application/octet-stream') + '; charset=utf-8', 'cache-control': 'no-store' }).end(noi);
  } catch { res.writeHead(404).end('khong co') }
}).listen(8788, '127.0.0.1', () => console.log('may chu thu: http://localhost:8788/'));
