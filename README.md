# Portal UMUM PHD — Cloudflare Worker

Proyek ini memindahkan lapisan Portal UMUM ke Cloudflare Worker. Backend ADMIN Google Apps Script dan Google Spreadsheet tetap dipakai.

## Struktur
- `public/index.html` — antarmuka Portal UMUM (tampilan dan alur lama dipertahankan; jembatan `google.script.run` diganti menjadi API same-origin).
- `src/index.js` — API Worker yang meneruskan permintaan publik ke backend ADMIN.
- `wrangler.jsonc` — konfigurasi Worker dan static assets.

## Rahasia dan variabel Cloudflare
Setelah proyek dibuat, buka **Workers & Pages → portal-umum-phd → Settings → Variables and Secrets**.

Tambahkan:
- `ADMIN_WEB_APP_URL` sebagai variable: URL Web App backend ADMIN yang berakhiran `/exec`.
- `ADMIN_API_KEY` sebagai secret: nilainya harus sama persis dengan `API_KEY` pada Script Properties proyek ADMIN.

Jangan masukkan API key ke file, HTML, GitHub, atau chat. Jangan mengubah API_KEY di proyek ADMIN untuk keperluan migrasi ini.

## Konfigurasi build Cloudflare
- Build command: kosong.
- Deploy command: `npx wrangler deploy`.
- Preview command: `npx wrangler preview`.

## Endpoint Worker
- `GET /api/health` — pemeriksaan Worker.
- `GET /api/suggestions` — rekomendasi permohonan terbaru.
- `GET /api/search?q=...` — pencarian permohonan.
- `POST /api/submit` — pengiriman permohonan baru.

Semua endpoint backend memanggil action ADMIN yang sudah dipakai Portal UMUM sebelumnya:
`publicAmbilRekomendasi`, `publicCariPermohonan`, dan `publicSimpanPermohonan`.

## QR langsung ke formulir
Gunakan URL situs Cloudflare dengan parameter `?form=1` setelah situs baru lulus pengujian.
