# Kiểm chứng tích hợp thật và tương phản — 2026-12-02

Cập nhật tiếp theo: [Firefox modal và WebKit SameSite](BROWSER-POLICY-VERIFICATION-20261202.md) đã được đo bổ sung. SameSite đạt trên WebKit 2404; Firefox isolation đạt đủ bốn tổ hợp, nhưng strict-wrap trực tiếp vẫn NOT PASS. Các mô tả chưa xác minh bên dưới giữ mốc lịch sử; không coi bản cập nhật là toàn bộ kế hoạch PASS.

Cập nhật sau kiểm chứng: QA-053/QA-054 đã [phát hành vào Web production](QA053054-WEB-RELEASE-20261202.md). Các mô tả candidate-only bên dưới ghi nhận trạng thái tại thời điểm audit; mục chờ phát hành đã được xử lý. Các khoảng trống Firefox, WebKit SameSite và dịch vụ bên ngoài vẫn mở.

Trạng thái: đã hoàn tất các phép quét tự động và luồng tích hợp trong phạm vi dưới đây. Chưa kết luận kế hoạch kiểm chứng hoàn tất 100%.

## Source và phạm vi sửa

Baseline `8c81e57952f4ccb5bd406c35ddeceaf34b7f8742`. Hai file CSS sửa cục bộ các cặp chữ/nền của màn xác thực và Applications; giữ bố cục, handler, contract, migration và dependency. Hai finding tương phản được ghi nhận là QA-053 (auth) và QA-054 (Applications).

- `apps/web/src/jobtrack.css`: SHA256 `627b565ba723d4b02ac6c2875413893b52e511c2179f04deb7df2c8e14354dbe`.
- `apps/web/src/views/Applications.css`: SHA256 `4fe6aa7495f7c02ce2b7357e7fb329c7721cd0168e1a10ed43b3eb1b686ccb64`.
- Image ứng viên `sha256:3dd9d8e461c7f4aee752e45e26c58f4598554356eb72cc507b4982f8a8f0c364`; source digest `9ccbddf64088c807bfb0048a7eb666a8a2e8c31777574fa0b2f353ad8b5a8f6c`.

Image chỉ được chạy trong môi trường kiểm thử riêng tại loopback 64604. Chưa triển khai hai bản sửa này vào Web production. Chưa commit/push trong đợt này.

## Kết quả thực thi

- Web unit mới: 284/284, 34 file, exit 0. Build production image mới đạt.
- Luồng Web → API → PostgreSQL thật hoàn tất trên Chromium, Firefox và WebKit: auth/session; tạo/sửa/thùng rác/khôi phục hồ sơ; ownership negative; đóng góp lương và duplicate rejection; liên hệ/tương tác cũ không ghi lùi ngày; profile lưu và tải lại. Dùng fixture tổng hợp, không fulfillment/mock API. Đây là bằng chứng ghép theo các phase r1–r4, không phải một full run duy nhất thành công; các lần gián đoạn và lỗi harness được giữ nguyên.
- Accessibility ứng viên: 76 case đạt ở r4 cộng 8 case Firefox đạt ở r5 = 84 case duy nhất, ba engine × hai chiều rộng 390/1440 × light/dark × bảy trạng thái. Không gọi r4 là full run PASS: r4 còn bốn lỗi assertion biên Tab.
- Axe 4.10.3 bật các tag đến WCAG 2.2 AA và target-size. Ba engine đã qua calibration dương/âm. Các raw incomplete được giữ; 22 closure tương phản được đo bổ sung và đều đạt. Không có incomplete ngoài contrast trong các case được chấp nhận.
- QA-052: đủ 12 nhóm engine/width/theme, mỗi nhóm đo thường và hover, đều đạt trên dữ liệu backend thật.
- r5 chỉ thực thi Firefox/profile và company-salary. Raw intent r5 còn metadata boilerplate ba engine/bảy trạng thái; không dùng metadata đó để cộng số case.

## Khoảng trống còn lại

1. **Firefox native modal boundary wrapping chưa xác minh** ở bốn tổ hợp width/theme. Kiểm tra thứ tự field, focus hiển thị và chặn focus nền đã đạt; forward/reverse wrap qua biên native chưa đạt tiêu chí của harness. Giữ lỗi r4, không sửa Dialog khi chưa chứng minh lỗi sản phẩm và không nhận kết quả này là PASS.
2. Người dùng xác nhận chưa có môi trường test bên ngoài: Google OAuth đầu cuối, email đến inbox thật và PayOS settlement còn BLOCKED. Guard cấu hình Google chưa bật, mail console không nhận là delivery thật, checkout test pending/không kích hoạt membership đã kiểm tra riêng. Không gọi webhook hoặc thanh toán thật.
3. WebKit báo SameSite khác qua API cookie của browser; raw Set-Cookie đã xác nhận Lax/HttpOnly/Path, nhưng hiệu lực enforcement SameSite chưa được chứng nhận.
4. QA-053/QA-054 đã sửa và kiểm chứng trong source/image ứng viên; production còn chờ một lượt phát hành riêng.

Không tuyên bố toàn dự án 0 lỗi hoặc chứng nhận accessibility toàn diện. Các gate API/browser cũ trong báo cáo trước vẫn là lịch sử.

## Bằng chứng

Thư mục artifact: `F:/Temp/jobtrack-real-integration-20261202/`.

- `roundtrip-r2-result.json`, `roundtrip-r4-result.json`, các phase/interrupted-state liên quan.
- `provider-guards-result.json`, `profile-real-*.json`.
- `wcag22-r2-result.json`, `wcag22-r3-result.json`: baseline và failures được bảo toàn.
- `wcag22-r4-result.json`, `wcag22-r5-result.json`, raw JSON/PNG từng case và calibration.
- `candidate-source-manifest.json`, `candidate-build-result.json`, `candidate-web-unit-result.json`, `environment-candidate-result.json`.
- Review độc lập: `verification_resume_setup_recovery` cho CSS/build/switch; `verification_roundtrip_harness_review` cho harness và composite 84 case.
- Review chốt báo cáo: `final_report_evidence_review` đối chiếu trực tiếp các artifact và phần đầu QA-BACKLOG, kết luận PASS, không có finding chặn chốt báo cáo. PASS này xác nhận tính chính xác của báo cáo; các khoảng trống ở trên vẫn mở.

## Dọn môi trường và bảo toàn production

`cleanup-owned-result.json` ghi nhận thực thi thành công lúc `2026-12-02T14:11:08.688Z`: đã gỡ đúng bốn container và hai network thuộc môi trường kiểm thử. Không dùng force, không xóa image hoặc volume; các image rollback được giữ lại. Origin kiểm thử loopback 64604 đã đóng.

`operational-after.json` và kết quả cleanup xác nhận production được bảo toàn. Đối soát chỉ đọc sau dọn vẫn có 43 bảng, 18 migration, 430 cột, stale = 0; fingerprint dữ liệu/schema giữ nguyên `f681db827459807f51b4798511d1c531d919ec9db1f51f0a82e5bee9d19964ae`. Đây là kết quả sau thực thi, không chỉ là approval cho script.
