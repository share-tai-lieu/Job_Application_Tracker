# Bàn giao JobTrack cho developer

## Phạm vi dữ liệu

Source và extension không chứa cơ sở dữ liệu production, tài khoản đăng nhập, token ghép nối, Google client secret hoặc khóa PayOS. Developer sử dụng PostgreSQL riêng. Các lệnh dưới đây dành cho máy phát triển riêng, không chạy trong container production.

Ảnh sidebar chỉ cho biết có 21 hồ sơ ứng tuyển. Nó không chứa email hoặc nội dung của 21 hồ sơ. Bộ seed tạo **21 hồ sơ tổng hợp và 3 lịch phỏng vấn**, không phải bản sao tài khoản `aiforwork160`.

Muốn dùng đúng hồ sơ thật: chủ tài khoản đăng nhập JobTrack, xuất CSV ứng tuyển, tự kiểm tra/xóa thông tin riêng rồi chuyển CSV cho dev nhập vào tài khoản local bằng tính năng nhập CSV. CSV chỉ phục vụ hồ sơ ứng tuyển; không sao chép tài khoản Google, phiên đăng nhập, quyền thanh toán, CV nhị phân hoặc toàn bộ dữ liệu phụ thuộc. Không gửi nguyên bản xuất tài khoản JSON vì có thể chứa dữ liệu nhạy cảm ngoài phạm vi bàn giao. Không cung cấp file `.env`, cookie hoặc mật khẩu production.

## Cài source và database local

Yêu cầu: Node.js 24, npm, Docker Compose. Ví dụ lệnh dùng PowerShell, chạy ở thư mục gốc source. Cổng 64364, 64366 và 55439 phải đang trống trên máy dev.

```powershell
npm ci
npm --prefix apps/api ci
npm --prefix apps/web ci
$env:JOBTRACK_DEV_DB_PASSWORD = node -p "require('node:crypto').randomBytes(24).toString('hex')"
docker compose -f deploy/dev/compose.yml up -d --wait
Copy-Item deploy/dev/api.env.example apps/api/.env
node -p "require('node:crypto').randomBytes(32).toString('hex')"
```

Trong `apps/api/.env`, thay `REPLACE_WITH_LOCAL_PASSWORD` bằng đúng mật khẩu vừa tạo và thay `JWT_SECRET` bằng chuỗi ngẫu nhiên ở lệnh cuối. Giữ tên DB `jobtrack_dev`, địa chỉ loopback và cổng 55439. Lưu thông tin local này ở nơi riêng, không commit. Volume Compose giữ dữ liệu qua lần khởi động lại; nếu đổi mật khẩu biến môi trường, PostgreSQL đã có volume không tự đổi mật khẩu của DB cũ. Không dùng lệnh xóa volume để xử lý vấn đề này.

```powershell
npm run db:migrate
npm run dev:api
```

Mở terminal thứ hai tại thư mục source:

```powershell
$env:VITE_DATA_MODE = 'api'
npm run dev:web
```

Mở `http://127.0.0.1:64364`, đăng ký tài khoản dev bằng email và mật khẩu riêng. Không cần dịch vụ Google hoặc email bên ngoài để thử luồng đăng ký bằng mật khẩu tại local.

Để tạo dữ liệu tổng hợp cho **tài khoản local còn trống** vừa đăng ký, mở terminal thứ ba:

```powershell
$env:DEV_ACCOUNT_EMAIL = 'email-local-cua-dev@example.com'
node --env-file=apps/api/.env tools/dev/seed.mjs --confirm-local-dev
```

Thay email ví dụ bằng email đăng ký local. Seed chạy trong transaction, chỉ cho phép PostgreSQL loopback tên `jobtrack_dev`, từ chối `NODE_ENV=production`, từ chối URL có query override và tài khoản đã có hồ sơ. Chạy lại không xóa hoặc trộn dữ liệu cũ. Không cần chạy seed nếu muốn nhập CSV hồ sơ thật đã được chủ tài khoản kiểm tra.

## Google đăng nhập của developer

DB đã có schema cho tài khoản Google. API tạo bản ghi user khi Google đăng nhập lần đầu; người dùng không cần có một database riêng cho mỗi tài khoản. Các bản ghi ứng tuyển được phân quyền theo `user_id` trong cùng database của môi trường.

Developer dùng Google OAuth client riêng, thiết lập `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI` trong file local. URI callback của cấu hình local này là `http://127.0.0.1:64364/api/auth/google/callback`. Không dùng client secret production, không tắt xác minh Google ID token. Luồng Google bên ngoài chưa được chứng nhận chỉ bằng kiểm thử nội bộ; cần đăng nhập thật bằng client test của dev sau khi cấu hình.

## Ưu đãi Elite 365 ngày cho tài khoản mới

Gói cao nhất là `elite`. Quyền dùng nằm tại `user_memberships.tier` và `user_memberships.pro_expires_at`, không nằm trong email Google hoặc dữ liệu seed.

`apps/api/src/services/new-user-membership.ts` cấp Elite trong transaction tạo tài khoản. `server.ts` gọi khi đăng ký email, `services/google-oauth.ts` gọi chỉ khi thực sự tạo user mới. Đăng nhập lại, liên kết Google với tài khoản sẵn có hoặc gọi helper lại không cộng thêm hạn dùng. Không backfill tài khoản cũ. Không sửa migration cũ.

Biến môi trường API `NEW_USER_ELITE_YEAR_ENABLED=true` bật ưu đãi; mặc định tắt nếu không có đúng giá trị `true`. File mẫu local đã bật. Để áp dụng cho người mới trên website thật, maintainer phải review, tích hợp commit và phát hành API với biến này trên Render. Sửa source hoặc file mẫu local không tự thay cấu hình production. Muốn ngừng cấp cho tài khoản mới, tắt biến rồi khởi động/phát hành API; quyền Elite đã cấp giữ nguyên đến hết hạn.

Tài khoản Elite còn hạn nhận lỗi `409 elite_membership_active` nếu cố tạo thanh toán Pro thấp hơn, tránh hạ gói đang có. Tài khoản Elite hết hạn vẫn có thể mua Pro như bình thường. Hết 365 ngày không tự trừ tiền hoặc tự gia hạn.

## Gửi kèm extension

Thư mục runtime: `packages/jobtrack-extension`, hoặc giải nén `jobtrack-extension.zip` được bàn giao. Không cần bước build. Trong Chrome/Edge mở trang quản lý extension, bật Developer mode, chọn Load unpacked và chọn thư mục chứa `manifest.json`.

Mở Options của extension và đặt Server URL là `http://127.0.0.1:64364` khi làm việc với DB local. Mặc định extension mới là `https://jobtrack.pro.vn`; cần đổi sang local trước khi dùng để thử dữ liệu. Bản cài cũ có thể còn Server URL cũ trong storage, phải sửa tại Options. Ghép nối/tạo token bằng tài khoản dev theo giao diện kết nối extension của JobTrack. Không sao chép token, Chrome profile hay storage của tài khoản `aiforwork160`.

## Quy trình phát triển

Tạo nhánh riêng cho từng thay đổi. Chạy kiểm tra API với PostgreSQL test riêng và `TEST_DATABASE_URL` khác DB dev; không trỏ bài test vào DB đang dùng. Các lệnh build API, test extension và test Web tương ứng là `npm run build:api`, `npm run test:extension`, `npm run test:web`. Đọc quy tắc đóng góp trong source trước khi sửa. Review thay đổi nhỏ, kiểm thử lại rồi mới nhờ maintainer tích hợp; không deploy thẳng từ máy dev vào website thật.
