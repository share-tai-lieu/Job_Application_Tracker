# JobTrack — Đóng 8 khoản nợ bảo trì, 2026-12-02

Trạng thái: **đã triển khai và kiểm chứng đủ8 mục trong phạm vi bảo trì**. Baseline `8d59b8fb829ad7d261b8334269a84664a21a627d`, nhánh `fix/qa-backlog-reconcile-20261201`. Không mở rộng thành kết luận toàn dự án có0 lỗi. Dữ liệu máy đọc: [MAINTENANCE-CLOSURE-20261202.json](MAINTENANCE-CLOSURE-20261202.json).

## Phạm vi và kết quả

| ID | Thay đổi đã kiểm chứng |
| --- | --- |
| QA-014 | Removed417 audited obsolete classes through549 whole rules and13 mixed selector lists:571 selectors. Kept data-driven and dynamic classes conservatively. |
| QA-015 | Added10 typography,3 radius and6 shadow exact-value aliases; reused5 existing radius tokens.78 exception groups preserve236 intentional component declarations. |
| QA-027 | Moved14 static checkout style objects into14 scoped classes with12 fixed checkout color tokens; handler/effect prefix unchanged. |
| QA-028 | Removed the unconsumed Sidebar data-rail attribute only; collapse/pin/focus/hover/ARIA behavior unchanged. |
| QA-031 | Removed3 unconsumed spin aliases with identical bodies; shared spinner and other animations retained. |
| QA-032 | Removed63 unused --custom-* leaf definitions;123 definitions become60 referenced definitions. |
| QA-033 | Removed5 flags with dead rules and5 proven redundant active important flags.59 remaining flags retain explicit cascade reasons and a regression registry. |
| QA-034 | Removed10 obsolete gradient declarations and moved all14 surviving gradients into named exact-value tokens with guarded consumers. |

Các giá trị còn lại không bị ép vào thang mới:78 nhóm ngoại lệ tương ứng236 declaration giữ hình học/typography/elevation hiện hành;59 `!important` có lý do cascade và guard. Đây là cleanup có phạm vi, không phải thiết kế lại giao diện.

CSS giảm từ265.595 xuống226.262 byte, tiết kiệm39.333 byte (14,81%). Parser đếm font-size distinct41→36, radius26→21, shadow58→46; các số này gồm alias và khác với bộ đếm regex lịch sử. Không dùng số lịch sử làm đích giả. `plan-guard.test.ts` giữ nguyên byte.

## Kiểm chứng

| Gate | Kết quả | Artifact |
| --- | --- | --- |
| Web unit |269/269,34 file | `delivery-web-unit-result.json`, `.log` |
| Build production | PASS, main461,99kB;0 cảnh báo lucide/chunk-size | `delivery-web-build-result.json`, `.log` |
| Regression cũ |315/315;0 skip/flaky/retry | `final-browser-result.json`, `final-browser-report.json` |
| Bổ sung bảo trì |23/23; light/dark, breakpoint, QR/URL/no-link, copy, mô phỏng, polling/back | `delivery-maintenance-result.json`, `delivery-maintenance-report.json` |
| Diff/guard | PASS; không sửa manifest, lock hoặc guard cũ | `delivery-source-snapshot.json` |

Sau315 ca, một dòng whitespace trong opening tag JSX được dọn. AST canonical không đổi và cả25 asset build giữ nguyên byte (`whitespace-equivalence.json`, `bundle-whitespace-identity.json`); unit, build và23 ca ảnh hưởng đã chạy lại trên source cuối. Không nhận gate cũ như lượt chạy lại mới.

Digest source cuối (đã chuẩn hóa LF theo Git): `93338d3ecc631fbe7299ae3d66cc171f589ab5a401691991c6fa495be73f0330`. SHA từng file và SHA working tree Windows nằm trong JSON. Trước commit phải có source review và nghiệm thu bằng chứng độc lập gắn digest này; biên bản thực tế: `final-acceptance.json`. Không tạo hoặc nhận là có managed controller receipt.

## So sánh hình ảnh và số đo

-56/56 ảnh bảo trì khớp từng pixel; mọi thuộc tính CSS đo được khớp.44/56 JSON khớp nguyên trạng;12 JSON khác riêng bounding rectangle của spinner SVG đang quay. Giữ nguyên raw report, không bỏ/ghi đè số đo.
- G7:62/68 ảnh khớp tuyệt đối;68/68 JSON reflow/axe/contrast khớp.5 ảnh có dữ liệu động: ngày fixture01/12/2026 so với02/12/2026 hoặc hậu tố `demo-tok-Date.now`. Ngoài vùng chữ động có51 pixel chênh1 mức kênh màu, không có mismatch ở ngưỡng pixelmatch0,1;10 pixel thuộc ảnh simulation thứ6. Không gọi cả68 ảnh là pixel-identical.
- Root đã xem ảnh checkout QR dark mobile và các crop khác biệt G7. Bằng chứng: `delivery-maintenance-parity.json`, `delivery-parity-analysis.json`, `g7-parity.json`, `g7-pixel-region-analysis.json`. Các probe CSS offscreen được xác minh bằng số đo; PNG của chúng không được gọi là bằng chứng nhìn thấy probe.

## Điều phối và giới hạn

Lead CSS và checkout/sidebar trả proposal chỉ đọc; root áp patch, chạy gate và giữ quyền Git. Reviewer cuối độc lập với người triển khai. Không thay API, contract, payment logic, dependency, migration, policy hoặc cổng vận hành. Không push/deploy.

API396 là lượt chạy ngày2026-12-01 được tái sử dụng sau khi đối chiếu API/contract/lock không đổi; **không chạy lại API/database trong task này**. Gate783 là lịch sử. Raw axe incomplete vẫn giữ; contrast trong phạm vi đo không phải chứng nhận accessibility toàn diện. QA-047 không phục hồi dữ liệu lịch sử từng lưu sai.

Artifact: `F:/Temp/jobtrack-maintenance-20261202/`. Lượt baseline đầu thiếu bộ nhớ dừng trước test và không được tính PASS; lượt phục hồi đã đạt. Cổng test64367 tách khỏi runtime vận hành; chỉ kiểm tra fixture tổng hợp.

Bài học: giữ raw evidence khi fixture dùng ngày/timestamp hoặc animation; token checkout cần giữ màu cố định vì alias theme toàn cục đổi trong dark. Không đề xuất sửa AGENTS/policy/skill cho increment này.
