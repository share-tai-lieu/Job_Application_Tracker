# C2 — Acceptance closure, 2026-12-01

> **Cập nhật trạng thái — 2026-12-01:** Đây là báo cáo lịch sử của lượt acceptance closure tại code `3eef1b1`. Các số 297 + 6, web 237, việc không chạy lại API/database và cảnh báo build/demo bên dưới mô tả đúng lượt gốc. Xem [cập nhật sau closure](C2-CLOSURE-FOLLOWUP-20261201.md) để lấy trạng thái hiện hành và phân biệt bằng chứng chạy mới với bằng chứng tái sử dụng trên source không đổi. [Đợt đối soát QA](QA-BACKLOG-RECONCILIATION-20261201.md) sau đó đã kiểm chứng API 396 trên PostgreSQL 16 tạm và đối soát đủ 48 ID; không ghi lại lịch sử gate này.

Trạng thái: **PASS_SCOPED**. Đã khép các mục nghiệm thu còn thiếu sau D1–D7 trong phạm vi C2. Code commit: `3eef1b1503e98df84f1ed550b8b0caeb712f7bb1` trên `feat/fw-hardening-d0-20261201`; baseline `b2bd10cfbd586c4011b1ea0620cfda9358088d65`.

Báo cáo này bổ sung và thay thế các giới hạn tương ứng về D4, Roadmap initial-read, contrast, zoom và axe portability trong [báo cáo D1–D7](C2-D1-D7-20261201.md). Báo cáo lịch sử được giữ nguyên. Số liệu và manifest đầy đủ: [JSON](C2-ACCEPTANCE-CLOSURE-20261201.json).

## Gate mới nhất

| Gate | Kết quả | Bằng chứng local |
|---|---|---|
| Main E2E, 29 suites | 297/297; 0 failed/skipped/flaky; một lượt 9,4 phút | `final-e2e-report.json` |
| Bio/CV textarea bổ sung | 6/6; 0 failed/skipped/flaky; một lượt riêng | `textarea-ready-final-report.json` |
| Web unit | 237/237 trong 32 files | `web-final.log` |
| Build web | PASS | `build-final.log` |
| Staged no-comments | PASS, 0 violations | `staged-code-checks.json` và commit hook |
| Staged/worktree diff whitespace | PASS sau chuẩn hóa đúng hai trailing spaces trong notice upstream | `staged-code-checks.json` |

Tổng 303 ca E2E phân biệt thuộc hai lượt 297 + 6, không gọi là một lượt 303. Giữ timeout 30 giây, một worker và 0 retries. Root artifact: `F:/Temp/jobtrack-c2-closure-20261201`. Toàn bộ JSON/PNG, trace của các lần thất bại và lịch sử 21 lượt được giữ tại đây; không lấy tổng mọi lần chạy làm số ca phân biệt.

Gate `check:all` 783 tests và main E2E260 trong báo cáo trước là **lịch sử trên code `86013e5`**, không phải lượt mới của closure. Không chạy lại API/database integration: lần này chỉ đổi một rule CSS và E2E/fixture. Không dùng database thật hoặc provider trả phí.

## D4 — Ma trận nghiệm thu

30 ca trong `workspace-acceptance.spec.ts` được đưa vào repository; không còn phụ thuộc bộ supplemental chỉ nằm trong Temp. Ma trận 9 entry có source anchors đầy đủ trong JSON.

| Entry | Route/history/focus | Error/retry và missing/permission |
|---|---|---|
| Coach | `coach-workspace.spec.ts:57`; `coach-workspace.spec.ts:34,169` | `coach-workspace.spec.ts:112,190; workspace-acceptance.spec.ts:201`; Synthetic HTTP401 uses real web transport; draft preserved. UI fixture is not backend authorization certification. |
| Company | `detail-context-workspaces.spec.ts:13,31`; `workspace-acceptance.spec.ts:25` | `workspace-acceptance.spec.ts:79`; Original company retained on explicit read retry. |
| Contacts | `detail-context-workspaces.spec.ts:13,44`; `workspace-acceptance.spec.ts:25` | `workspace-acceptance.spec.ts:201`; Missing application makes zero directory reads; scoped/standalone directory semantics retained. |
| Tailor | `tailor-workspace.spec.ts:51`; `workspace-acceptance.spec.ts:25` | `tailor-workspace.spec.ts:88,170; workspace-acceptance.spec.ts:201`; Explicit CV and JD/draft remain; read retry never analyzes automatically. |
| Follow-up | `follow-up-workspace.spec.ts:48,69`; `workspace-acceptance.spec.ts:25` | `follow-up-workspace.spec.ts:194; workspace-acceptance.spec.ts:201`; History panel owns retry; composing panel retains exact subject/body. |
| Offer | `offer-workspace.spec.ts:47,72`; `workspace-acceptance.spec.ts:25` | `offer-workspace.spec.ts:111; workspace-acceptance.spec.ts:261`; No initial Offer read exists: forbidden evaluation is the applicable explicit action, with exact-input retry. |
| Settings | `g5-workspaces.spec.ts:35,45`; `workspace-acceptance.spec.ts:52` | `workspace-acceptance.spec.ts:292`; Permission-sensitive account export denies without a download, then explicit successful retry. |
| Legacy Dossier | `g35-dossier-honesty.spec.ts:46; workspace-acceptance.spec.ts:52`; `workspace-acceptance.spec.ts:52` | `workspace-acceptance.spec.ts:201; g35-dossier-honesty.spec.ts:94`; Retired editor is not restored; no unintended generate/update/revoke writes. |
| Public Dossier | `workspace-acceptance.spec.ts:149`; `workspace-acceptance.spec.ts:149,167` | `workspace-acceptance.spec.ts:167,319`; Reload is the actual retry for the same capability. No invented in-page retry or public entry-focus effect. |

Giới hạn áp dụng: Settings khởi tạo bằng dữ liệu static/local, không có selected-application read để giả lập deleted-resource; export403 và retry là action có quyền thật. Offer kiểm tra explicit evaluation thay vì dựng initial read không tồn tại. Legacy Dossier kiểm tra cấu hình absent/expired/private/revoked, không khôi phục editor cũ. Public Dossier dùng capability read; reload là retry thực, không phát minh nút retry hoặc public entry-focus effect. Unauthorized fixture xác minh UI/transport, không chứng nhận backend authorization.

## Roadmap

13 ca lifecycle đạt. Ca mới giữ initial read ở trạng thái lỗi, thực hiện retry tường minh, xác nhận loading đang chờ rồi khôi phục 4 milestone và coverage100%. Các assertion về không tự generate/update status được giữ. Không thay CareerRoadmapView trong closure.

## Contrast và Kanban

- G7 ghi 68 trạng thái tại 390/768/1440px: 0 axe violations được ghi nhận và 0 global overflow. Có thêm kiểm tra reflow320/640 và native zoom riêng.
- Inventory cố định 69 mục trên 17 trạng thái được đo đầy đủ: 69 pass, 0 unresolved, 0 accepted N/A; 97 mẫu và 168300 pixel nền/hit-test. Inventory không bị giảm khi CSS sửa được 12 trạng thái status Kanban.
- Raw axe vẫn còn 57 color-contrast incomplete nodes trong 16 report G7. Raw kết quả được giữ. Hai Bio và bốn CV-preview report khác vẫn ghi incomplete; sáu control thực đã có bằng chứng đo bổ sung.
- Sáu control bổ sung đạt 26 mẫu: Bio light6.132:1, dark7.764:1; CV preview13.982:1 ở cả320/390/768/1440. Tổng phạm vi: 75 occurrences, 23 trạng thái, 123 mẫu. Không gọi đây là axe automatic zero-incomplete.
- Ngưỡng4.5:1 cho chữ thường và3:1 cho chữ lớn. G7 ratio nhỏ nhất tương ứng6 chữ số là4.665347 và4.514164, đều đạt ngưỡng của chính mẫu.

Helper xác định dải hình học chữ bằng Canvas font metrics, đối chiếu kích thước DOM và đệm sai số, trước khi đọc màu. Toàn bộ pixel trong dải độc lập được lấy mẫu; không chọn pixel theo màu hoặc hiệu ảnh trước/sau masking. Có xử lý alpha chữ/placeholder, clipping/scroll và owner-fragment hit testing. Generated content, group opacity/filter/blend, shaping/transform không hỗ trợ hoặc target mơ hồ trả unresolved. Parity font chỉ là kiểm chứng thực nghiệm trên tập Chromium/font này.

Ngoại lệ lượng tử hóa hit-test bị giới hạn ở biên fragment tối đa1 CSS px, chỉ qua ancestor trong suốt trung tính và không có generated/background/shadow/filter/blend/opacity. Kết quả G7 có78 hit pixel dùng nhánh này, khoảng cách được ghi0.71875 CSS px; không loại pixel nền khỏi phép đo. Bốn calibration cases giữ cả positive/negative controls, including low contrast, alpha/group compositing, clipped scrolling và các overlay thường/direct-child/pointer-events-none/pseudo.

Lỗi sản phẩm được tìm thấy: legacy grid trên mobile ép header/tools của Kanban vào cột38px, làm title/status chồng nhau. Sửa duy nhất `.applications-workspace .pipeline-card{grid-template-columns:minmax(0,1fr)}` trong media max-width700px của `Applications.css`. G7 xác nhận bounds cả hai chiều, 36 text ranges của12 cards và link click-trial. Ảnh Kanban390 và profile dark zoom đã được xem trực tiếp.

## Zoom thực và axe offline

Hai ca light/dark dùng MV3 `chrome.tabs.setZoom(2)` và `getZoom()`: viewport CSS1262×804/DPR1 thành631×402/DPR2; visualViewport.scale và CSS root/body zoom vẫn1. Mỗi theme có6 route (dashboard/settings/skills/decision/email/legacy dossier), label/keyboard/focus-return của profile, Save hit trial và không horizontal overflow. Có16 PNG1262×804; CDP chỉ dùng capture viewport, không dùng page-scale để giả zoom.

Axe4.10.3 nằm trong repository dạng gzip, loader xác minh raw SHA256 `880970c081707360e64f34cea25ff91892f5bc95675b0776925b9709dd8a68bb` trước injection. Gzip chứa nguyên upstream JS/header553446 bytes; đầy đủ MPL và third-party notices. Chỉ hai trailing spaces trong notice text được chuẩn hóa để diff check đạt; provenance ghi rõ. Không thêm dependency runtime hoặc yêu cầu cache npm/global/Temp/network để lấy axe.

## Review và liên kết source

Root là người duy nhất áp patch/chạy gate/commit. Các lead/reviewer native chỉ đọc: `workspace_review_fresh` PASS (D4/Roadmap), `final_measurement_review` PASS (helper/calibration/G7/CSS/zoom), `textarea_final_review` PASS (source cuối và cả6 cặp JSON/PNG). Không tạo managed-runner receipt giả; managed runner chưa có isolation prerequisite phù hợp trong lượt tiếp quản này.

- Main297, 15-file raw worktree digest: `0b898ca99c18f9415df9580cdf05b7ec64255094dac19b5a16b8436b63bde32a`.
- Sau thêm supplemental, 16-file digest lúc đo: `474ffb3c550e74200c9c3ef37a39c252a0537b1b62b1fb8aa3d2af8d7d5df1f0`.
- Delivery16-file digest: `4f6ec107b6b80fd5070a4c6120b8c3c6e6947b6455b04130e1521192766caa06`.
- Sau gate chỉ đổi hai file không thực thi: third-party notice bỏ hai dấu cách cuối dòng và Markdown provenance ghi việc chuẩn hóa. Tất cả executable/test/CSS bytes không đổi; không cần chạy lại297 vì nội dung pháp lý/Markdown.
- Commit blob kiểm chứng bằng hash; riêng Applications.css được Git chuẩn hóa CRLF→LF. JSON lưu cả raw-worktree SHA và committed-blob SHA để tránh đánh đồng hai byte scope.

Tám file sản phẩm từ đợt D1–D7 được đối chiếu hash và giữ nguyên, bao gồm shell, primitives, navigation, features, jobtrack.css, Analytics và CareerRoadmap. Không đổi package scripts, lockfiles, API/contracts/schema hay migrations. `.gitignore` và các file planning/snapshot/untracked có sẵn không được đưa vào commit này.

## Các lần thất bại và giới hạn

Lịch sử không bị ghi lại thành pass: Follow-up locator, inherited deviceScaleFactor của zoom, screenshot crop và các trường hợp geometry/overlay được sửa có bằng chứng rồi mới chạy gate297 cuối. Hai lần supplemental dừng ở yêu cầu document đầu tiên, chưa tới DOM/JS/measurement; diagnostic đúng cwd trả HTTP200 trong115ms, app-ready1205ms. Supplemental dùng successful2xx readiness và DOMContentLoaded, vẫn giữ mọi UI/font/contrast assertion và timeout/retry ban đầu. Lượt6 cuối đạt; chưa khẳng định một root cause hệ điều hành/network.

Diagnostic đầu đặt config ngoài repo nhưng thiếu webServer.cwd, dẫn tới404 và timeout trước test; npx chọn Vite8.4.0 ngoài repo. Diagnostic sau đặt cwd của app và dùng Vite8.3.4 đã cài. Không sửa dependency/lockfile dự án. Lần staged whitespace đầu phát hiện hai trailing spaces của notice upstream; giữ nguyên điều khoản và sửa đúng whitespace trước check cuối.

Build có cảnh báo lucide use-client/chunk và demo có thể log proxy /api/pro/status unavailable; đây không phải gate failure. Không so thời gian npm/TypeScript build lần này với mẫu Vite-only cũ.

Không còn mục nghiệm thu tồn trong **phạm vi C2 đã duyệt**. Đây là kiểm chứng hữu hạn trên Chromium/demo và kiểu chữ hỗ trợ, không phải chứng nhận WCAG toàn diện hay bảo đảm mọi browser/font/trạng thái. Backlog QA cũ, tính năng mới, push và deploy nằm ngoài scope.
