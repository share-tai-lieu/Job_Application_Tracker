# Phát hành bản sửa modal vào Web — 2026-12-02

**Đã triển khai và kiểm chứng trên container Web.** Bản sửa strict Tab/Shift+Tab wrap đã được đưa vào Web đang phục vụ. Canary và live đều đạt bốn tổ hợp Firefox 390/1440 × light/dark. API, cấu hình nginx và dấu vân tay dữ liệu/schema giữ nguyên.

## Nhận diện bản phát hành

- Git HEAD giữ nguyên `8c81e57952f4ccb5bd406c35ddeceaf34b7f8742`; không tạo commit hoặc push.
- Source `apps/web/src/components/ui.tsx` SHA256 `1fae2ca0f2ad4905c7641f31877182aec18d2c0825d28a56cbdadc7d89ca2455`.
- Source digest đã nghiệm thu `52e60e623f596ac8889f6bea51bbedef25a9488277b10623c3a42a10ba00cd17`.
- Image `jobtrack-web:modal-1fae2ca0-20261202`, ID `sha256:47479d4f5a33d2cc99c209e723fb44a33e6f072621658a530cb7a0d7cbfac033`.
- Container Web hiện hành `27cdb46032c41e9aed1e9de7f95fa06de9cc51cb98836f051b9f48055365c64a`, tên `jobtrack-web`, origin `http://127.0.0.1:64364`.
- Giữ IP `172.18.0.4`, network `jobtrack-internal`, aliases `jobtrack-web`/`web`, port, environment và HostConfig hiện hữu.

Image mới dùng đúng image Web trước đó làm base, overlay bundle đã khóa hash và đã kiểm chứng. Không chạy lại hoặc thay đổi source ứng dụng trong đợt triển khai này. Asset tương thích của bản cũ được giữ; `.gitignore` trong dist không được chép vào lớp mới. Các patch CSS QA-053/QA-054 hiện hữu được giữ nguyên.

## Gate phát hành và kết quả

- Build image exit 0. Bundle HTML SHA256 `65cc8399100fd0e21dc11bdac18c724f92daf82b48e964795e45ba056b78bb30`.
- Canary và live: **1.354 tệp / 1.351 asset** khớp SHA256, MIME/cache/security headers đạt; routing SPA, asset thiếu trả 404, `/api/health` và `/api/ready` trả 200, `/api/auth/me` chưa đăng nhập trả 401, migration version 18.
- Canary và live: **4/4 trường hợp Firefox strict modal wrap**, kiểm tra last + Tab → first, first + Shift+Tab → last, truy cập đủ control, chặn focus nền, Escape trả focus và không page error. Browser dùng API fixture tổng hợp chặn request ngoài phạm vi, không ghi backend production. HTTP gate riêng kiểm tra proxy backend thật bằng GET.
- Diễn tập chuyển và khôi phục thực trên canary đạt, có mô phỏng mất phản hồi sau network-connect thành công. Không dùng production cho diễn tập.
- Reviewer độc lập `modal_release_review` PASS preflight trên 206 bindings, digest `998b8e0ae861ae4fd25c78707d1cdbc34cf4dee3744b8f7b91c0496069643dc6`, và năm hash bổ sung. Receipt thực tế khóa **211 bindings** trước chuyển; sau triển khai đối chiếu vẫn khớp.
- Gate staging ban đầu chặn do image tự kế thừa nhãn `jobtrack.modal.source` ngoài danh sách nhãn dự kiến. Đối chiếu xác nhận đúng một nhãn chênh lệch và giá trị bằng source digest. Đã sửa bản ghi nhận diện của chính container đang dừng, kiểm tra toàn bộ settings rồi disconnect; không tạo lại container hoặc chuyển Web chính khi gate chưa đạt. Lưu đầy đủ intent/identity/correction.
- Nginx, cấu hình/environment/API identity, image, thời điểm khởi động và số restart không đổi. Dữ liệu/schema readonly: **43 bảng, 18 migrations, 430 cột, stale 0**; fingerprint trước/sau `f681db827459807f51b4798511d1c531d919ec9db1f51f0a82e5bee9d19964ae`.
- Web mới restart 0; giữ bản Web trước để rollback. Canary của đúng đợt này đã dừng và xóa theo ID/owner/image, không xóa volume. Container rollback cũ hơn và tài nguyên ngoài phạm vi không bị dọn.
- Reviewer độc lập sau triển khai **PASS, không có finding chặn mới**; trực tiếp đối chiếu Docker, kết quả live, API/data, rollback, cleanup và toàn bộ 211 bindings. Digest bindings sau triển khai `924effabc20593078d8338b1779016b314844b84b60b11c26b23c6f6d5b00cb0`.

## Rollback và bằng chứng

Bản Web ngay trước phát hành được giữ dừng/disconnect: container `f17e4aa639f2453f8056f90cfc6f280e8883ce1cec2653c0d8f1fb0d02c98327`, tên `jobtrack-web-modal-rollback-20261202`; image `sha256:3dd9d8e461c7f4aee752e45e26c58f4598554356eb72cc507b4982f8a8f0c364`, pin `jobtrack-web:rollback-pre-modal-20261202`.

Artifact gốc: `F:/Temp/jobtrack-modal-web-release-20261202/`. Các tệp chính: `source-manifest.json`, `build-result.json`, `image-files.json`, `canary-checks.json`, `rehearsal-v2-result.json`, `staging-label-correction.json`, `predeploy-review.json`, `rollout-journal.jsonl`, `rollout-result.json`, `live-result.json`, `live-cleanup.json`, `canary-cleanup-intent.json`, `final-verification.json`. Ảnh Firefox canary/live được lưu cùng thư mục và hash trong kết quả browser. Khóa cleanup xác minh canary đã biến mất nằm trong `final-verification.json`.

Receipt predeploy và kết quả finalize đã được tạo từ review độc lập cùng các lệnh kiểm chứng thật. Trường console kế thừa `contrastCases` trong deploy script đếm bốn hàng kiểm tra modal; **không phải một suite contrast mới**. Kết quả authoritative là `strictWrapPassed` và `nativeIsolationPassed` trong `live-result.json`.

## Giới hạn

[Nghiệm thu source trước phát hành](DIALOG-STRICT-WRAP-CLOSURE-20261202.md) vẫn là bằng chứng cho 30 ca modal ba engine, ba ca cùng ID được siết thêm, 10 hồi quy hiện hữu, 284 unit và build; không cộng lại thành các test mới trong đợt này. Gate SameSite WebKit 2404 đạt 12/12 đã ghi nhận trước và không bị thay bởi gate WebKit cũ 2388.

Hoàn thành yêu cầu triển khai bản sửa modal. Không suy ra chứng nhận accessibility toàn diện hoặc toàn dự án không còn lỗi. Google OAuth, gửi email và PayOS thật vẫn chưa có môi trường test bên ngoài theo xác nhận của người dùng.
