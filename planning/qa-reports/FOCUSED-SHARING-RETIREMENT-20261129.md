# Bỏ trình tạo Hồ sơ công khai

Ngày 2026-11-29. Yêu cầu mới của người dùng sau W2a, baseline a10775e. Quyết định và audit các tính năng liên quan nằm trong planning/jobtrack-ui-redesign/AI-FEATURE-AUDIT-20261129.md.

## Hành vi đã sửa

- Bỏ Hồ sơ công khai khỏi Công cụ, bỏ CTA chia sẻ trong Kho CV. Không còn editor, privacy tabs, tạo token, xem trước hoặc badge Verified Candidate trong trang quản lý này.
- Cài đặt → Dữ liệu → Liên kết chia sẻ cũ giữ quyền xem trạng thái/copy/thu hồi token đã có. Token hết hạn hoặc isPublic=false không được ghi là hoạt động và không có nút copy. Không có token thì không có hành động tạo mới.
- Route #f/dossier vẫn mở trang quản lý; #dossier/token và PublicDossier viewer được giữ cho URL cũ. Không tự xóa/sửa profile/privacy hay thu hồi token.
- Loading/error/retry riêng; lỗi thu hồi giữ nguyên link và báo lỗi; confirm trước thu hồi; ref chặn duplicate và workspace guard chặn navigation khi đang gửi. Clipboard error có phản hồi, phản hồi clipboard đến muộn không ghi đè kết quả thu hồi.
- Dùng CSS token hiện có, URL wrap ở màn hẹp. Không sửa API/DTO/shared contracts/schema/migrations.

## Kiểm chứng

- Unit cuối 196/196, 29 files: F:/Temp/jobtrack-retire-unit.log.
- Build cuối pass: F:/Temp/jobtrack-retire-build-final.log. Warnings từ dependency/chunk không phải lỗi build. Không dùng thời gian build lượt này làm benchmark.
- E2E 42/42: F:/Temp/jobtrack-retire-e2e-final.log (focused navigation, G3 navigation, G35 retirement, G4 routes, G6 honesty). Lượt đầu 41 pass/1 timeout do pointer còn hover sidebar sau khi chọn Kho CV; trace xác nhận aside intercept click Settings link. Sửa helper di chuyển chuột ra khỏi rail, không force click hoặc bỏ assertion.
- Sau delta clipboard cuối: chạy lại G35 10/10: F:/Temp/jobtrack-retire-last-delta.log. 32 test không liên quan delta vẫn dùng kết quả lượt 42/42 trước đó; không mô tả cả 42 chạy lại sau delta.
- G35 gồm 4 viewport 320/390/768/1440; deep link/reload/Escape/back; không gọi generate/update/public preview; active/private/expired/absent; clipboard lỗi; revoke cancel/lỗi/pending/success; portfolio fields giữ nguyên; link public tổng hợp cũ vẫn mở. Fixtures/mock repository/demo, không production token.
- Axe/runtime 8 trạng thái (legacy sharing + Settings/Data × 320/390/768/1440): 0 global overflow, 0 axe violations. File F:/Temp/jobtrack-retire-audit.json và ảnh jobtrack-retire-{f-dossier,settings-data}-{width}.png. Không có layout delta sau audit. Incomplete color-contrast ở .chat-fab-button > span cũ vẫn ghi nhận, không gọi đây là chứng nhận WCAG hoặc contrast hoàn chỉnh.
- git diff --check pass; nguồn khóa trong focused-sharing-retirement-source-20261129.json. retire_sharing_review PASS, không còn finding mở, đối chiếu đủ 11 hash với manifest SHA-256 bc7ecb892f62f321705a8bcb3306cbbdb7c3a6a25b1702ab1c68fbf071a4d3ac. Reviewer kiểm tra log 196 unit, build, 42 E2E trước clipboard delta và 10 G35 sau delta.

## Giới hạn và phần còn lại

Shared public viewer/response, logic scoring và dữ liệu đã có không bị đổi bởi retirement UI. GET /portfolio trong backend cũ có thể tạo cấu hình mặc định khi chưa có; increment không thay hành vi service này. UI không gọi tạo token/update config khi quản lý link.

G7 quality-gates được đổi assertion tương ứng editor đã bị bỏ; bộ G7 tổng thể chưa chạy lại. Các gate F5/W5 chung còn chờ phần plan còn lại; không dùng kết quả G7 lịch sử cho source mới.

Các phát hiện AI audit khác chưa được tuyên bố đã sửa. Lỗi tạo dữ liệu không có căn cứ trong CV/email cần task contracts/API riêng. RTK và hai hướng dẫn ngoài repo được AGENTS trỏ tới vẫn thiếu; không tạo bản thay thế hoặc đổi policy. Không push/deploy, provider trả phí, migration hoặc ghi production. .gitignore và untracked cũ được giữ nguyên.
