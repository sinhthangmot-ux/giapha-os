# Nhật ký thiết lập hạ tầng Gia Phả OS (21/12/2026)

Tài liệu ghi lại các ô đã nhập, giá trị và thứ tự thiết lập trên Cloudflare, Supabase, Google, Facebook.

**Không ghi trong file này:** Supabase secret key, Google Client secret, Facebook App Secret, mật khẩu, token. Chỉ ghi tên khóa và nơi lưu. Muốn lấy lại: xem mục "Nơi lấy lại khóa bí mật" cuối file.

## 0. Tổng quan

| Thành phần | Giá trị |
|---|---|
| Địa chỉ web | `https://giapha-os.quyvd-cloudflare.workers.dev` |
| Worker Cloudflare | `giapha-os` |
| Supabase project | "HoVu. Project", ref `zfybfsjkcpzshivqucax` |
| Supabase URL | `https://zfybfsjkcpzshivqucax.supabase.co` |
| Địa chỉ callback OAuth (dùng cho Google và Facebook) | `https://zfybfsjkcpzshivqucax.supabase.co/auth/v1/callback` |
| Google Cloud project | `hovu` (`hovu-518318`) |
| Google OAuth client | "Gia pha OS", Client ID `785117984689-t7hfh9ojq4iq869b6ltfnff6m0os2t9t.apps.googleusercontent.com` |
| Facebook app | "Gia pha OS", App ID `2058592061474303` |
| Đăng nhập đang bật | Email, Google, Facebook. Apple đã tắt. |

Luồng: người dùng bấm nút trên web, web chuyển sang Google/Facebook, nhà cung cấp trả về callback của Supabase, Supabase đưa về web.

## 1. Cloudflare Workers

Mã nguồn: `~/dev/giapha-os` (ngoài OneDrive). Dùng `@opennextjs/cloudflare` và `wrangler`, Next.js 16.5.3.

### 1.1 Tệp cấu hình

| Tệp | Nội dung chính |
|---|---|
| `wrangler.jsonc` | name `giapha-os`, main `worker.ts`, flags `nodejs_compat` và `global_fetch_strictly_public`, assets `.open-next/assets`, var `APP_URL`, observability bật, cron `0 20 * * *` |
| `worker.ts` | Bọc `.open-next/worker.js`, thêm `scheduled` gọi `/api/health` |
| `open-next.config.ts` | `buildCommand: 'npm run build'` (tránh OpenNext gọi `bun`) |
| `.env.production` (không commit) | 4 biến ở mục 1.2 |

### 1.2 Biến build (`.env.production`, đọc lúc build)

| Biến | Giá trị |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | `https://zfybfsjkcpzshivqucax.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY` | khóa dạng `sb_publishable_…` (khóa công khai, lấy ở Supabase → Project Settings → API Keys) |
| `NEXT_PUBLIC_DISABLE_SSO` | `false` |
| `APP_URL` | `https://giapha-os.quyvd-cloudflare.workers.dev` |

Biến `NEXT_PUBLIC_*` được nhúng vào mã lúc build, nên đổi giá trị thì phải build và deploy lại.

### 1.3 Secret của Worker

| Tên | Cách nhập |
|---|---|
| `SUPABASE_SECRET_KEY` | Người dùng tự chạy `npx wrangler secret put SUPABASE_SECRET_KEY` trong `~/dev/giapha-os`, dán khóa `sb_secret_…` khi được hỏi |

### 1.4 Lệnh build và deploy

```bash
cd ~/dev/giapha-os
export PATH=<thư-mục-chứa-bun>:$PATH   # máy chưa cài bun, đã cài tạm gói npm "bun"
npx opennextjs-cloudflare build
npx opennextjs-cloudflare deploy
```

Kiểm tra sau deploy:

```bash
curl -s https://giapha-os.quyvd-cloudflare.workers.dev/api/health
# {"status":"ok","database":"ok","version":"2.8.0"}
```

### 1.5 Cron giữ Supabase không bị tạm dừng

Cron Trigger `0 20 * * *` (UTC) gọi `/api/health`. Mỗi lần gọi chạy một truy vấn nhỏ vào bảng `persons` (`utils/health.ts`). [Unverified] Em chưa xác nhận trực tiếp với Supabase rằng truy vấn này luôn tính là hoạt động, và chưa thấy một lần chạy cron thật trên Cloudflare. Nên thêm một monitor ngoài gọi `/api/health` mỗi ngày làm dự phòng.

## 2. Supabase

### 2.1 Cài schema

1. Đăng nhập CLI (người dùng tự làm trong Terminal): `npx supabase login`.
2. Trong `~/dev/giapha-os`: `npx supabase init`, rồi `npx supabase link --project-ref zfybfsjkcpzshivqucax`.
3. Gộp `docs/schema.sql` và 16 file trong `docs/migrations/` theo thứ tự thời gian vào một file, chạy: `npx supabase db query --remote --yes -f <file-gộp>.sql`. Cờ `--yes` chỉ dùng sau khi người dùng đồng ý ghi vào database production.
4. Kết quả: 8 bảng (`persons`, `relationships`, `profiles`, `custom_events`, `gallery_items`, `gallery_item_persons`, `person_details_private`, `user_approval_requests`), 14 hàm, 25 policy, 2 bucket riêng tư `avatars` và `gallery`.

### 2.2 Authentication → URL Configuration

| Ô | Giá trị |
|---|---|
| Site URL | `https://giapha-os.quyvd-cloudflare.workers.dev` |
| Redirect URLs | `https://giapha-os.quyvd-cloudflare.workers.dev/**` |

Lỗi đã gặp: ô Site URL bị dán trùng hai lần (`…workers.dev…workers.dev`). Đã sửa, lưu, tải lại để kiểm tra.

### 2.3 Authentication → Sign In / Providers

| Provider | Ô | Giá trị | Trạng thái |
|---|---|---|---|
| Google | Enable Sign in with Google | bật (phải bật trước thì ô Client IDs mới nhập được) | ENABLED |
| Google | Client IDs | Client ID ở mục 0 | |
| Google | Client Secret (for OAuth) | Client secret của Google (không ghi ở đây) | |
| Google | Skip nonce checks, Allow users without an email | để tắt | |
| Facebook | Enable | bật | ENABLED |
| Facebook | Client ID (`EXTERNAL_FACEBOOK_CLIENT_ID`) | `2058592061474303` | |
| Facebook | Secret (`EXTERNAL_FACEBOOK_SECRET`) | App Secret của Facebook (không ghi ở đây) | |
| Apple | | chưa cấu hình | DISABLED |

Ô Callback URL hiện sẵn trong từng provider là `https://zfybfsjkcpzshivqucax.supabase.co/auth/v1/callback`.

### 2.4 Việc chưa kiểm tra

- Có đang bật "Confirm email" hay không (ảnh hưởng đăng ký bằng email).
- Tài khoản đầu tiên đăng ký thành admin theo mô tả của dự án gốc. Chưa thử.

## 3. Google Cloud (project `hovu`)

Mở: `https://console.cloud.google.com/auth/clients/create?project=hovu-518318` (Google Auth Platform → Clients → Create client).

| Ô | Giá trị |
|---|---|
| Application type | Web application |
| Name | `Gia pha OS` |
| Authorized JavaScript origins | để trống |
| Authorized redirect URIs → URIs 1 | `https://zfybfsjkcpzshivqucax.supabase.co/auth/v1/callback` |
| Use this client for an AI-powered agent | không chọn |

Sau khi bấm Create, Google hiện Client ID và Client secret. Hộp thoại nói không xem lại được secret sau khi đóng. Secret đã dán trực tiếp sang Supabase bằng script. Nó từng xuất hiện trong ảnh chụp màn hình của một phiên làm việc, nên nếu cần an toàn hơn thì tạo secret mới và dán lại vào Supabase.

Lưu ý: hộp thoại ghi "OAuth access is restricted to the test users". [Inference] App đang ở chế độ Testing, chỉ email trong danh sách test users đăng nhập được. Muốn mở cho người khác: Google Auth Platform → Audience, thêm test users hoặc chuyển In production. Chưa làm.

## 4. Facebook (Meta for Developers)

### 4.1 Tạo app

Mở `https://developers.facebook.com/apps/creation/`.

| Bước | Ô | Giá trị |
|---|---|---|
| Chi tiết ứng dụng | Tên ứng dụng | `Gia pha OS` |
| Chi tiết ứng dụng | Email liên hệ | email có sẵn của tài khoản (Meta tự điền) |
| Trường hợp sử dụng | Use case | "Xác thực và yêu cầu dữ liệu từ người dùng qua phương thức Đăng nhập bằng Facebook" |
| Doanh nghiệp | | "Tôi chưa muốn kết nối hồ sơ doanh nghiệp" |
| Yêu cầu | | Meta ghi "Xác minh doanh nghiệp" và "Xét duyệt ứng dụng" là bắt buộc cho 1 use case; chưa làm |
| Tổng quan | | bấm "Tạo ứng dụng", Meta đòi nhập lại mật khẩu (người dùng tự nhập) |

Kết quả: App ID `2058592061474303`.

### 4.2 Quyền

Trường hợp sử dụng → Tùy chỉnh → Quyền và tính năng: bấm "Thêm" cho `email`. `public_profile` có sẵn. Cả hai ở trạng thái "Sẵn sàng thử nghiệm".

### 4.3 Cài đặt OAuth

Trường hợp sử dụng → Tùy chỉnh → Cài đặt.

| Ô | Giá trị |
|---|---|
| Đăng nhập OAuth ứng dụng | Có (mặc định) |
| Đăng nhập OAuth trên web | Có (mặc định) |
| Thực thi HTTPS | Có (mặc định) |
| Chế độ sử dụng nghiêm ngặt cho URI chuyển hướng | Có (mặc định) |
| URI chuyển hướng OAuth hợp lệ | `https://zfybfsjkcpzshivqucax.supabase.co/auth/v1/callback` |

Lỗi đã gặp: lần nhập đầu bằng cách gõ từng ký tự bị cắt thành `https://zfybfsjkcpzshivqucax.supab/`. Đã xóa và nhập lại đủ bằng cách điền một lần, bấm Enter, rồi "Lưu thay đổi", tải lại trang để xác nhận.

### 4.4 Lấy App Secret

Cài đặt ứng dụng → Thông tin cơ bản → "Khóa bí mật của ứng dụng" → Hiển thị. Meta đòi nhập lại mật khẩu, người dùng tự nhập, sau đó secret được dán thẳng sang Supabase.

### 4.5 Chế độ app

App chưa đăng ("Chưa đăng"), đang ở chế độ phát triển. [Inference] Chỉ tài khoản có vai trò trong app (quản trị viên, nhà phát triển, người dùng thử nghiệm) đăng nhập được. Muốn mở cho cả dòng họ: điền Privacy Policy URL và chuyển app sang Live. Chưa làm vì chưa có URL chính sách quyền riêng tư. Em chưa kiểm tra yêu cầu hiện tại của Meta cho bước này.

## 5. Thay đổi trong mã

| Việc | Nơi |
|---|---|
| Nút đăng nhập Google và Facebook | `components/auth/SsoButtons.tsx`, `app/login/page.tsx` |
| Cờ bật SSO | `NEXT_PUBLIC_DISABLE_SSO=false` |
| Đã gỡ nút Apple | cùng hai tệp trên, `lib/i18n/messages.ts`, `docs/vi/tai-khoan.md` |

## 6. Kiểm tra đã làm

- `/api/health` trả `{"status":"ok","database":"ok"}`.
- `/login` trả 200, `/dashboard` chuyển về `/login` khi chưa đăng nhập.
- Bấm nút Facebook trên web thật chuyển sang `facebook.com/privacy/consent` với `app_id=2058592061474303`.
- Supabase hiện Google và Facebook ENABLED, Apple DISABLED.

Chưa kiểm tra: đăng nhập Google và Facebook thật, đăng ký tài khoản đầu tiên, tải ảnh lên, cron trên Cloudflare, giao diện trên điện thoại thật.

## 7. Việc còn lại

1. Thử đăng nhập Google và Facebook bằng tài khoản của chủ app.
2. Google: thêm test users hoặc chuyển In production.
3. Facebook: điền Privacy Policy URL, chuyển app sang Live.
4. Đăng ký tài khoản đầu tiên để thành admin; tắt "Confirm email" nếu đăng ký báo lỗi xác nhận email.
5. Thêm monitor ngoài gọi `/api/health` mỗi ngày.
6. Admin chưa có màn hình gán tài khoản với người trong cây cho người khác. Hàm `set_profile_link` đã cho phép admin gọi với tài khoản khác, nhưng giao diện chưa có.

## 8. Liên kết tài khoản với người trong cây (21/12/2026)

- Migration `docs/migrations/20261221120000_profile_person_link.sql`, đã chạy trên Supabase production: thêm `profiles.display_name`, `profiles.person_id` (trỏ `persons`, xóa người thì về NULL), chỉ mục duy nhất để một người chỉ gắn với một tài khoản, hàm `set_profile_link(target_user_id, new_display_name, new_person_id)`.
- Người dùng đã duyệt tự sửa hồ sơ của mình; admin gọi được cho tài khoản khác. `profiles` vẫn không có policy UPDATE, mọi thay đổi đi qua hàm này.
- Giao diện: trang `/dashboard/profile` ("Hồ sơ của tôi", có trong menu tài khoản), ô "Tên hiển thị" và ô chọn người trong cây (có ô lọc theo tên, tối đa 50 kết quả hiện cùng lúc). Menu tài khoản hiện tên hiển thị thay cho email khi có.
- Chưa kiểm tra bằng tài khoản thật. Chưa có test tự động riêng cho form này.

## Nơi lấy lại khóa bí mật

| Khóa | Nơi lấy |
|---|---|
| Supabase secret key | Supabase → Project Settings → API Keys |
| Google Client secret | Google Cloud → Google Auth Platform → Clients → "Gia pha OS" |
| Facebook App Secret | Meta for Developers → Gia pha OS → Cài đặt ứng dụng → Thông tin cơ bản |
