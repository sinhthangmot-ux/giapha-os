# Deploy lên Cloudflare Workers

Bản này chạy trên Cloudflare Workers qua `@opennextjs/cloudflare`. Dữ liệu và đăng nhập vẫn ở Supabase.

## Lần đầu

```bash
npm install
npx wrangler login
```

1. Tạo file `.env.production` (chỉ ở máy bạn, không commit) cho các biến `NEXT_PUBLIC_*`. Chúng được nhúng vào mã lúc build:
   ```
   NEXT_PUBLIC_SUPABASE_URL=...
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY=...
   NEXT_PUBLIC_DISABLE_SSO=true
   SITE_NAME=Gia phả họ ...
   SHORT_NAME=Gia phả
   APP_URL=https://<tên-worker>.<tài-khoản>.workers.dev
   ```
2. Đặt các khoá bí mật (không nằm trong file):
   ```bash
   npx wrangler secret put SUPABASE_SECRET_KEY
   npx wrangler secret put SUPABASE_DB_URL      # chỉ khi dùng /setup hoặc nâng cấp trong Dashboard
   npx wrangler secret put RESEND_API_KEY       # tuỳ chọn
   ```
3. Deploy:
   ```bash
   npm run deploy
   ```

## Chạy thử local trên workerd

Copy `.dev.vars.example` thành `.dev.vars`, điền giá trị, rồi `npm run preview`.

## Khác với Vercel

- Cron `/api/health` (giữ Supabase Free không bị tạm dừng) chạy bằng Cron Trigger trong `wrangler.jsonc`, xử lý ở `worker.ts`. File `vercel.json` đã bỏ.
- File SQL (`docs/schema.sql`, `docs/migrations/*.sql`) được gói vào `lib/sqlFiles.generated.ts` lúc build (`scripts/gen-sql.mjs`), vì Workers không đọc được file lúc chạy.
- Gói Workers Free giới hạn 3 MiB sau nén; bản hiện tại khoảng 2,4 MiB. Gần chạm giới hạn thì cần gói Paid.
- `SUPABASE_DB_URL` dùng kết nối TCP trực tiếp. [Chưa kiểm chứng] Chưa thử chạy migration từ Worker thật; nếu lỗi, chạy SQL trong Supabase SQL Editor như hướng dẫn ở `/setup`.

## Cài lên điện thoại (không qua cửa hàng ứng dụng)

- iPhone (Safari): nút Chia sẻ, chọn "Thêm vào Màn hình chính".
- Android (Chrome): hiện nút "Cài đặt" trong ứng dụng, hoặc menu ⋮, chọn "Cài đặt ứng dụng".

Ứng dụng vẫn cần kết nối mạng (không có service worker).
