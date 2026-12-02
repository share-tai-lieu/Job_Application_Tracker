# C2 — Cập nhật sau closure, 2026-12-01

> Cập nhật2026-12-02:8 khoản nợ bảo trì của snapshot này đã được xử lý và kiểm chứng trong [MAINTENANCE-CLOSURE-20261202.md](MAINTENANCE-CLOSURE-20261202.md). Các số đếm/trạng thái bên dưới được giữ làm lịch sử ngày2026-12-01.


Trạng thái: source và runtime đã được kiểm chứng trong phạm vi công bố; các giới hạn và nợ bảo trì bên dưới vẫn giữ nguyên.

Baseline `b3d72f4617215833a4e349e55c50e0105543f9ca`. Source digest bản sửa: `7916ad067017855d2576a1435645a6dc5f3eead7750ffeaf286840b62ad17887` (3 file, SHA-256 trong JSON kèm theo). [Dữ liệu và bằng chứng](C2-CLOSURE-FOLLOWUP-20261201.json).

## Backlog và lịch sử

[Đối soát QA hiện hành](QA-BACKLOG-RECONCILIATION-20261201.md) đã phân loại đủ 48 ID: 27 mục được xử lý trong source từ trước; 4 lỗi cũ đã sửa và kiểm chứng; 1 mục xác minh runtime; 8 khoản nợ bảo trì còn mở; 8 mục không phải lỗi theo chính sách. QA-049 là finding mới ngoài 48 ID, đã sửa và kiểm chứng riêng. Số “45 lỗi mở” chỉ thuộc audit lịch sử, không phải tổng lỗi còn tồn tại. Không kết luận toàn dự án có 0 lỗi.

Code đối soát QA `441a8eb`, tài liệu `b3d72f4`. Gate 783 của báo cáo D1–D7 và gate 297 + 6 của acceptance closure gốc vẫn giữ nguyên làm lịch sử.

## Build và demo

Runner đo bundle trước đó đặt `NODE_ENV=test` cho cả build. Build production đúng môi trường trên baseline có main chunk 462,01 kB, dưới mặc định 500 kB; không cần chia chunk, tăng ngưỡng hoặc thay dependency. Bản build sau sửa giữ dưới ngưỡng, không còn cảnh báo chunk lớn. Chỉ tính asset do lượt build hiện tại phát ra/tham chiếu; `emptyOutDir:false` được giữ nguyên nên file cũ còn trong dist không phải bundle hiện hành.

Transform chỉ chạy cho client build và đúng hai module `lucide-react/dist/esm/Icon.mjs` cùng `context.mjs`; thay chỉ thị `use client` bằng khoảng trắng cùng độ dài, giữ vị trí dòng, license, import và mã thực thi. Không lọc diagnostic toàn cục; server/SSR ngoài phạm vi transform. Không còn hai cảnh báo lucide trong build production mới. Hook môi trường của Vite cần được kiểm tra lại khi nâng phiên bản Vite.

Demo `getStatus()` đọc cùng trạng thái Pro cục bộ và quy tắc hết hạn hiện có, không request `/api/pro/status`. API mode tiếp tục dùng transport thật và từ chối 401/403/500, lỗi mạng hoặc JSON sai mà không lấy local Pro làm fallback. Không đổi checkout, payment hoặc quyền phía server.

## Kiểm chứng chạy mới

- Test đỏ: 8 ca demo thất bại trên source cũ; 6 ca API qua. Sau sửa: 14/14 qua.
- Web unit: 260/260 trong 33 file; `final-web-unit-result.json` và `.log`.
- Build production: `final-production-result.json` và `.log`, `NODE_ENV=production`; không có cảnh báo lucide/chunk-size.
- Preview từ dist production: 16 trạng thái thuộc 8 route × 2 viewport (390/1440), gồm lazy Offer/Tailor/Follow-up, CV optimizer và form sửa hồ sơ. Icon SVG hiện, dialog đóng/phục hồi focus; 0 uncaught errors, 0 lỗi tải asset, 0 request Pro status và 0 request ra dịch vụ ngoài. Đây là 2 luồng smoke, không gọi là 16 test case độc lập. Bằng chứng: `production-smoke-result.json`, `production-preview-390.png`, `production-preview-1440.png`. Root đã xem hai ảnh.
- Regression trình duyệt mới: **315/315 PASS**, giữ đủ 315 ca từ đợt QA trước, không missing/skip/flaky/retry. Bằng chứng: `final-browser-result.json` và `final-browser-report.json`. Đây là lượt mới trên digest bản sửa, tách biệt với API dùng lại.

Artifact chạy mới: `F:/Temp/jobtrack-closure-followup-20261201/`. Cổng preview định trước đã bận nên không khởi động trên cổng đó, không dừng tiến trình có sẵn; lượt thành công dùng cổng loopback do hệ điều hành cấp và strictPort. Đây là setup được xử lý, không phải lỗi sản phẩm hoặc lượt smoke PASS.

## API/database: bằng chứng tái sử dụng có đối chiếu

API 396 là lượt chạy thực ngày 2026-12-01 của đợt QA sau closure C2, không phải gate 783 lịch sử và không phải lượt API chạy thêm trong cập nhật này. Lượt đó dùng môi trường đã lọc, không tải .env và PostgreSQL 16 tạm do đợt QA sở hữu; container đã được dừng và xác minh không còn. Không dùng database vận hành.

Đã đối chiếu API tree `0fd88bc90cda1c1dfc886cfdbd99e8458029311c`, contract tree `6fe47a062d537aed547c95c101f4a868226eb248`, root lock blob `3e7a5d292b73cebd1881ac44bb6916e2d09ffdee` và không có diff working tree trong API/contract/package input liên quan. Kết quả API được dùng lại đúng phạm vi source không đổi; thay đổi web có gate mới riêng. Hash result/log API lưu trong JSON. Artifact: `F:/Temp/jobtrack-qa-backlog-20261201/final-api-all-result.json`, `final-api-all.log`, `database-runtime.json`, `final-independent-acceptance.json`.

## Accessibility và giới hạn còn lại

Phạm vi contrast C2 lịch sử là 75 occurrences trên 23 trạng thái với 123 mẫu bổ sung đã đạt. Raw axe incomplete được giữ; công cụ chưa tự kết luận các mục đó. Đo bổ sung có phạm vi không biến thành automatic zero-incomplete hoặc chứng nhận WCAG toàn diện. Regression mới đã chạy lại G7, calibration/contrast, textarea và native zoom. Evidence mới có 69 occurrences G7 (97 mẫu) và 6 textarea (26 mẫu), tất cả phép đo trong phạm vi đều đạt; raw G7 vẫn ghi 57 incomplete nodes. Không biến phép đo bổ sung thành kết luận tự động của axe. Không suy rộng sang mọi browser, font hoặc trạng thái chưa kiểm tra.

8 khoản nợ bảo trì vẫn mở: QA-014, QA-015, QA-027, QA-028, QA-031, QA-032, QA-033, QA-034. QA-047 ngăn ghi lùi ngày khi thêm tương tác; không phục hồi dữ liệu lịch sử từng lưu không nhất quán. Browser demo/request mocks và production smoke không phải chứng nhận tích hợp toàn hệ thống vận hành, provider hoặc thanh toán.

## Review và bàn giao

Lead build, demo/API và tài liệu đề xuất theo phạm vi chỉ đọc; root duy nhất áp patch/chạy gate/commit. Reviewer source độc lập đã PASS trên đúng digest. Nghiệm thu cuối yêu cầu reviewer độc lập đối chiếu source, kết quả và tài liệu trước commit; biên bản gắn hash được giữ tại `final-acceptance.json`. Không tuyên bố managed receipt khi isolation prerequisite chưa đủ. Bản sửa và báo cáo nằm trong cùng commit cục bộ, dùng hook bình thường, không push/deploy.

Bài học: đo production bằng môi trường production; giữ báo cáo lịch sử và liên kết rõ bằng chứng hiện hành. Không sửa AGENTS, policy, package scripts, lockfiles hoặc migrations.
