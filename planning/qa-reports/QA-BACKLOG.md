# QA Backlog — JobTrack

## Bản sửa strict modal wrap đã phát hành Web — 2026-12-02

[Báo cáo phát hành modal](DIALOG-MODAL-WEB-RELEASE-20261202.md): image `47479d4f5a33` đang phục vụ trên container `jobtrack-web`. Canary và live đều đạt 1.354 hash tệp, HTTP/proxy và bốn tổ hợp strict Tab/Shift+Tab Firefox; diễn tập chuyển–khôi phục và review độc lập đạt. API cùng fingerprint dữ liệu/schema giữ nguyên; canary đã dọn, Web trước được giữ dừng/disconnect để rollback. Các ghi chú “chưa phát hành” phía dưới là snapshot trước lần phát hành này. Chưa có môi trường test provider thật; không kết luận toàn dự án 0 lỗi.

## Strict wrap Firefox đã sửa và nghiệm thu source — 2026-12-02

[Báo cáo nghiệm thu mới](DIALOG-STRICT-WRAP-CLOSURE-20261202.md): bản sửa Dialog đạt strict forward/reverse wrap trên cả bốn tổ hợp Firefox ở bundle candidate; suite modal 30/30 ca duy nhất trên ba engine, ba ca cùng ID siết thêm chạy lại đạt, hồi quy hiện hữu 10/10, Web unit 284 và build đạt. Gate SameSite WebKit 2404 chạy lại 12/12, từ chối toolchain 2388 và kiểm tra cleanup khi TLS lỗi. Review độc lập PASS theo sáu hash code cuối. **Bản sửa modal mới chưa phát hành vào container Web**; API/data/schema và runtime không đổi. C2 và tám khoản nợ bảo trì giữ trạng thái hoàn tất theo phạm vi trước; ba provider thật vẫn thiếu môi trường test. Không kết luận toàn dự án 100% hoặc 0 lỗi.

## Snapshot Firefox modal / WebKit SameSite trước bản sửa strict wrap — 2026-12-02

[Báo cáo hiện hành](BROWSER-POLICY-VERIFICATION-20261202.md): WebKit revision 2404 đạt 12/12 ca enforcement HTTP/HTTPS bằng cookie server thực nhận; Chromium đối chứng đạt, WebKit Windows cũ 2388 còn sáu failure cross-site. Firefox đủ bốn tổ hợp đạt isolation, truy cập đủ control và Escape trả focus; **strict forward/reverse wrap vẫn NOT PASS ở cả bốn**, tái hiện cả trên native calibration. Không sửa ứng dụng hoặc cookie để ép PASS. Các trạng thái “chưa xác minh” phía dưới là lịch sử; strict-wrap bắt buộc vẫn là mục mở, không kết luận toàn kế hoạch 100%.

## QA-053/QA-054 đã phát hành Web — 2026-12-02

[Báo cáo phát hành](QA053054-WEB-RELEASE-20261202.md): image candidate đã được chuyển vào Web production, kiểm tra 157 file/154 asset khớp hash và 8 ca regression tương phản live đạt. API và fingerprint dữ liệu/schema giữ nguyên; review độc lập trước/sau PASS. Canary đã dọn, Web cũ giữ dừng/disconnect để rollback. Không chạy lại 84 ca audit trên live; các giới hạn Firefox modal boundary, WebKit SameSite và provider thật vẫn mở. Các trạng thái candidate-only dưới đây là lịch sử trước phát hành.

## Kiểm chứng tích hợp thật bổ sung — 2026-12-02

[Báo cáo hiện hành](REAL-INTEGRATION-20261202.md): luồng Web/API/PostgreSQL thật trên ba engine đã hoàn tất theo phase; ứng viên CSS QA-053/QA-054 đạt 284 unit, build và 84 case audit duy nhất (76 r4 + 8 r5), đủ 12 nhóm QA-052 thường/hover. QA-053/QA-054 chưa phát hành production. Firefox native modal boundary wrapping còn chưa xác minh; Google OAuth/email inbox/PayOS thật thiếu môi trường test; WebKit SameSite enforcement còn giới hạn. Chưa kết luận kế hoạch kiểm chứng 100% hoặc toàn dự án 0 lỗi.

## Đóng các khoảng trống kiểm chứng —2026-12-02

[Báo cáo kiểm chứng mới](VERIFICATION-CLOSURE-20261202.md): full browser **386/386 PASS**,39 file,0 skip/0 flaky/0 retry; API **396/396 PASS**,0 skip; Web unit284, build API/Web production, Chrome thật và4 hành vi reminder synthetic đạt. G7 giữ đủ raw incomplete và69 rendered closure PASS; salary companion8 ca/102 lượt đo đạt. Snapshot43 bảng/18 migration/430 cột và hai container vận hành không đổi.

**QA-052 (P2): đã sửa và [triển khai vào container Web](QA052-WEB-RELEASE-20261202.md)** từ source `164861e`; image `1abeb19be2aa` đã qua 8/8 ca canary và 8/8 ca live production-bundle, dark 6.09/7.81 ở thường/hover. 140 asset khớp hash, giữ 126 compatibility asset; proxy thật 200/200/401, API và snapshot 43 bảng/18 migration/430 cột không đổi. Review trước/sau PASS; đã dọn đúng canary và container Web cũ, giữ image rollback. UI dùng auth/company/SSE fixture synthetic, không gọi là authenticated backend roundtrip thật. Baseline selector Kanban đã sửa và test sidebar fixme đã bật, giữ nguyên assertion. Không kết luận toàn dự án0 lỗi hoặc accessibility toàn diện. Các mục dưới đây là lịch sử theo từng mốc.

## Full Web/API runtime đã phát hành — 2026-12-02

[Hai phần cuối đã hoàn tất](FULL-RUNTIME-RELEASE-20261202.md): Web/API được build đầy đủ từ HEAD `7eacb000eb178ebca4889cdf5a5274cf6f015950` và triển khai thành công sau review độc lập; câu plan còn ghi8 khoản nợ mở đã sửa. API395 pass/0 fail/1 skip (Chrome vắng mặt), Web unit284 pass;20 test rollback/settings và7 test endpoint đạt.126 asset khớp hash; dữ liệu/schema43 bảng,18 migration,430 cột không đổi,stale contacts0. Hai container cũ đã gỡ, hai image rollback còn ghim;9 container test và mạng test riêng đã dọn. Lượt triển khai đầu có sự cố guard endpoint và đã khôi phục, được ghi đầy đủ trong báo cáo; lượt thứ hai và kiểm tra cuối đạt. Không kết luận toàn dự án0 lỗi hoặc accessibility toàn diện. Các mục bên dưới giữ lịch sử theo từng mốc.

## QA-047 — đã phục hồi và phát hành chốt phòng tái phát,2026-12-02

[Bản sửa API đã triển khai và kiểm chứng](QA047-API-RELEASE-20261202.md): container đang chạy dùng GREATEST để tương tác cũ không ghi lùi ngày. Health/readiness trực tiếp và qua web proxy đạt200;17 liên hệ/14 tương tác giữ nguyên,0 candidate trong snapshot đã audit; schema/lịch sử migration/environment giữ nguyên. Phần phục hồi2 ngày lịch sử đã hoàn tất trước phát hành. QA-047 được đóng trong phạm vi nguồn và API đang hoạt động đã kiểm tra, không phải mọi môi trường hoặc toàn dự án0 lỗi.

[Container rollback cũ đã được gỡ an toàn](QA047-ROLLBACK-RETIREMENT-20261202.md); service Compose api còn đúng một container đang chạy. API/data/schema giữ nguyên; image cũ vẫn được ghim để tái tạo trong một quy trình rollback được kiểm soát khi cần.

## Phục hồi QA-047 trước phát hành —2026-12-02 (snapshot lịch sử)

Đã tìm được nguồn PostgreSQL mà API đang kết nối, audit17 liên hệ/14 tương tác thuộc2 owner scopes và phục hồi đúng2 ngày liên hệ bị cũ. Kết nối mới kiểm tra lại:0 candidate/0 quarantine; các trường khác và toàn bộ tương tác giữ nguyên. Xem [báo cáo phục hồi lịch sử](QA047-HISTORICAL-RECOVERY-20261202.md).

Phần dữ liệu lịch sử đã hoàn thành trong snapshot đã audit. Container API hiện tại vẫn chứa mã ghi đè cũ; bản sửa phòng tái phát đã có trong repository nhưng chưa được phát hành vào container đó. Không đánh dấu QA-047 đóng ở mọi môi trường, không kết luận toàn dự án0 lỗi.

## Kiểm chứng code trước phục hồi —2026-12-02 (snapshot lịch sử)

Đợt kiểm chứng bổ sung hiện hành: [FOLLOWTHROUGH-VALIDATION-20261202.md](FOLLOWTHROUGH-VALIDATION-20261202.md). Guard CSS đã củng cố; API396 chạy mới, web unit284, build API/web và architecture đạt.343 ca browser duy nhất được đối soát bằng342 ca thành công của lượt đầy đủ +5 focused calibration, trừ4 ca trùng; không gọi lượt đầy đủ ban đầu là PASS. Hai finding mới QA-050 (hai nhóm điều khiển có tên thiếu role) và QA-051 (bảng benchmark rỗng) đã sửa và kiểm chứng.

QA-047 đã có công cụ audit/copy/DB recovery được kiểm thử synthetic; **chưa phục hồi dữ liệu lịch sử thật vì chưa xác định nguồn**. Không kết luận toàn dự án có0 lỗi hoặc chứng nhận accessibility toàn diện.

### Mốc bảo trì trước đợt kiểm chứng bổ sung

Đã đóng đủ8 khoản nợ bảo trì còn mở: QA-014, QA-015, QA-027, QA-028, QA-031, QA-032, QA-033, QA-034. Xem [báo cáo đóng bảo trì](MAINTENANCE-CLOSURE-20261202.md) và [dữ liệu kiểm chứng](MAINTENANCE-CLOSURE-20261202.json). Web unit269/269, regression cũ315/315 và23/23 ca bảo trì; build production đạt. Các giới hạn API, accessibility và dữ liệu lịch sử được nêu rõ trong báo cáo. Không kết luận toàn dự án có0 lỗi.


## Đối soát trước —2026-12-01 (lịch sử)

Đã đối soát đủ 48 ID trên baseline `9c4398f`: 27 mục đã được xử lý trong source từ trước; 4 lỗi cũ còn tái hiện đã sửa và kiểm chứng; 1 mục đã xác minh runtime; 8 khoản nợ bảo trì giữ mở; 8 mục không phải lỗi theo chính sách. Review độc lập phát hiện thêm QA-049 (P2 tương phản CSV dark), đã sửa và kiểm chứng riêng ngoài 48 ID ban đầu. Tổng cộng 5 lỗi được sửa trong đợt này.

Đã qua 795 kiểm thử component và 315 kiểm thử trình duyệt, build API/MCP/web, architecture và review độc lập. Không dùng run bị gián đoạn làm bằng chứng PASS. Code commit cục bộ: `441a8ebc40b409d60b00e2cd73aaff486cf482d6`. Không push/deploy.

Nợ bảo trì còn mở: QA-014, QA-015, QA-027, QA-028, QA-031, QA-032, QA-033, QA-034. QA-047 ngăn ghi lùi ngày từ tương tác mới; chưa phục hồi dữ liệu lịch sử đã không nhất quán. Không tuyên bố toàn bộ phần mềm không còn lỗi.

Bảng 48 mục, finding QA-049, source hashes và bằng chứng nằm tại [QA-BACKLOG-RECONCILIATION-20261201.md](QA-BACKLOG-RECONCILIATION-20261201.md) và [QA-BACKLOG-RECONCILIATION-20261201.json](QA-BACKLOG-RECONCILIATION-20261201.json).

## Bản ghi lịch sử — không dùng làm trạng thái mở hiện tại

Các số45/mức độ, dòng “chưa sửa gì” và trạng thái “Mở” bên dưới thuộc audit cũ, được giữ để truy nguyên; trạng thái hiện hành ở báo cáo đối soát phía trên.

> Cập nhật 2026-12-01: xem FW-D0-TAKEOVER-20261201.md để lấy trạng thái/bằng chứng hiện tại trên baseline 288cf0f cùng patch digest cuối. Các ngày, baseline và số mục bên dưới là bản lịch sử, không phải tổng số lỗi còn mở đã được xác minh. F4/W4 findings của đợt tiếp quản đã sửa; check:all và regression liên quan đã kiểm chứng; D0 đã lập baseline.


> Nguồn: audit read-only ngày 2026-11-26. Mọi mục có `file:dòng` thật.
> Trạng thái: **chưa sửa gì**. Đây là backlog, không phải báo cáo hoàn công.
> Báo cáo con: [ai-ats.md](ai-ats.md) · [account-security.md](account-security.md) · [interviews-followup.md](interviews-followup.md) · [applications-core.md](applications-core.md) · [crm-analytics.md](crm-analytics.md) · [ui-navigation.md](ui-navigation.md)

---

## Tổng hợp theo mức

| Mức | Số lượng | Nghĩa |
| --- | --- | --- |
| **P0** | 4 | Làm người dùng mất/sai dữ liệu, hoặc sản phẩm nói dối |
| **P1** | 12 | Hỏng luồng chính, không mất dữ liệu nhưng chặn việc |
| **P2** | 18 | Hiển thị sai, trùng lặp, khó hiểu |
| **P3** | 11 | Vệ sinh code, không ảnh hưởng người dùng |
| **Tổng lỗi** | **45** | |
| Ghi nhận (không phải lỗi) | 2 | QA-044, QA-045 — xác minh nguồn số liệu |
| **Chưa xác minh** | 3 | QA-041, QA-046, QA-047 — cần đọc thêm trước khi kết luận |

---

## P0 — Phải sửa trước khi demo

| ID | Mức | Tiêu đề | file:dòng | Trạng thái |
| --- | --- | --- | --- | --- |
| QA-001 | P0 | Lộ trình AI bịa 4 kỹ năng + 36 giờ học khi user 0 hồ sơ | `packages/jobtrack-contract/src/skill-roadmap.ts:326-330` | Mở |
| QA-002 | P0 | Không ràng buộc chuyển trạng thái: Offer→Đã lưu, Từ chối→Đã nộp | `apps/web/src/views/Detail.tsx:87-88`; `apps/web/src/components/BulkActionBar.tsx:47-53`; `apps/api/src/services/jobtrack-service.ts:571-580` | Mở |
| QA-003 | P0 | Kanban lane "Đã đóng" luôn ghi `Rejected`, đè `Withdrawn` | `apps/web/src/views/Applications.tsx:217-219` | Mở |
| QA-004 | P0 | Nhãn menu đang mở bị cắt "Hồ sơ ứng …" | `apps/web/src/jobtrack.css:2509-2510`; `apps/web/src/JobTrack.tsx:323` | Mở |

---

## P1

| ID | Mức | Tiêu đề | file:dòng | Trạng thái |
| --- | --- | --- | --- | --- |
| QA-005 | P1 | Analytics khen "Tuyệt vời!" khi 0 hồ sơ | `apps/web/src/views/AnalyticsView.tsx:429-432` | Mở |
| QA-006 | P1 | Analytics trắng trang khi API lỗi, không nút thử lại | `apps/web/src/views/AnalyticsView.tsx:469` | Mở |
| QA-007 | P1 | Kanban "Phỏng vấn" gộp Screening nhưng ghi Interview | `apps/web/src/views/Applications.tsx:80-85,216` | Mở |
| QA-008 | P1 | `metrics()` loại Withdrawn khỏi mẫu → tỷ lệ phản hồi thổi phồng | `apps/web/src/domain.ts` (`metrics`) | Mở |
| QA-009 | P1 | 8 feature render bằng modal giả trang (`isOpen` cố định) | `apps/web/src/views/FeaturePage.tsx:56-72` | Mở |
| QA-010 | P1 | 2 hệ nav khác nhịp trong cùng `<nav>` | `apps/web/src/jobtrack.css:277,458` | Mở |
| QA-011 | P1 | 17 điểm đến phẳng, vượt 7±2 | `apps/web/src/features.ts:30-51`; `apps/web/src/JobTrack.tsx:323-324` | Mở |
| QA-012 | P1 | 3 nguồn định nghĩa nav, đã lệch (mobile 3/6 mục) | `JobTrack.tsx:323-324`; `features.ts`; `MobileDrawer.tsx:5-9` | Mở |
| QA-013 | P1 | Nút "Xoá tài khoản" gọi nhầm handler mật khẩu | `apps/web/src/views/SettingsView.tsx:349` | Mở |
| QA-014 | P1 | 393 class CSS chết (20,8%), gồm 19 `*-sidebar-btn` | `apps/web/src/jobtrack.css:2380-2501` | Mở |
| QA-015 | P1 | 44 cỡ chữ / 28 bo góc / 63 đổ bóng / 337 hex cứng | `apps/web/src/jobtrack.css` toàn file | Mở |
| QA-039 | P1 | Nhãn "AI" không đúng với code (roadmap là regex 14 từ khóa) | `CareerRoadmapView.tsx:124,126,357-359`; `skill-roadmap.ts:74-201` | Mở |

---

## P2

| ID | Mức | Tiêu đề | file:dòng | Trạng thái |
| --- | --- | --- | --- | --- |
| QA-016 | P2 | "Hôm nay" đếm trùng "Sắp tới" | `apps/web/src/views/InterviewsView.tsx:133-136` | Mở |
| QA-017 | P2 | `formatDate` ghép `T12:00:00` không timezone | `apps/web/src/domain.ts` (`formatDate`) | Mở |
| QA-018 | P2 | Response rate hiện `0%` thay vì `—` | `apps/web/src/domain.ts` (`metrics`); `Dashboard.tsx:144` | Mở |
| QA-019 | P2 | "Hồ sơ công ty" mặc định lấy `apps[0]` | `apps/web/src/views/FeaturePage.tsx:52,60` | Mở |
| QA-020 | P2 | "Luyện phỏng vấn AI" tự sinh buổi PV giả `mock-sample` | `apps/web/src/views/InterviewsView.tsx:217-234` | Mở |
| QA-021 | P2 | Kanban card nhồi 12+ thông tin/nút | `apps/web/src/views/Applications.tsx:732-904` | Mở |
| QA-022 | P2 | Render kép 2 khối action trong header Applications | `apps/web/src/views/Applications.tsx:385-446` | Mở |
| QA-023 | P2 | 4 thẻ thống kê + 5 chip lọc trùng chức năng | `apps/web/src/views/InterviewsView.tsx:256-333` | Mở |
| QA-024 | P2 | Nút "Xem chi tiết" trùng click thân thẻ | `apps/web/src/views/Applications.tsx:896-902` | Mở |
| QA-025 | P2 | Tab "Nâng cao" và thẻ "Thanh điều hướng" không có action | `apps/web/src/views/SettingsView.tsx:308-314,355-367` | Mở |
| QA-026 | P2 | Copy trang trí chiếm 80px sidebar | `Sidebar.tsx:73-77`; `Dashboard.tsx:111,126,148` | Mở |
| QA-027 | P2 | Inline style hex trong ProUpgradeModal | `apps/web/src/components/ProUpgradeModal.tsx:275,289` | Mở |
| QA-028 | P2 | `data-rail` set trong JSX nhưng 0 selector CSS dùng | `Sidebar.tsx:25`; `jobtrack.css` | Mở |
| QA-029 | P2 | Roadmap `useEffect` chỉ nghe `apps.length` | `apps/web/src/views/CareerRoadmapView.tsx:65` | Mở |
| QA-040 | P2 | ATS score không có `provenance` khi LLM fallback về rules | `apps/web/src/components/ResumeOptimizerModal.tsx`; so `packages/jobtrack-contract/src/chat.ts:4` | Mở |
| QA-041 | P2 | Chưa xác minh: xác nhận xoá tài khoản phân biệt hoa/thường | `apps/web/src/components/PasswordSecurityModal.tsx` | **Chưa xác minh** |
| QA-046 | P2 | "Việc cần xử lý" lấy `tasks[0]`, có thể không phải gấp nhất | `apps/web/src/views/Dashboard.tsx:100-101` | **Chưa xác minh** |
| QA-047 | P2 | Ngày "lần cuối liên hệ" — MAX hay ghi đè? | `apps/web/src/views/Applications.tsx:700` + backend | **Chưa xác minh** |

---

## P3

| ID | Mức | Tiêu đề | file:dòng | Trạng thái |
| --- | --- | --- | --- | --- |
| QA-030 | P3 | `views/Datasets.tsx` 33 KB không ai import | `apps/web/src/views/Datasets.tsx` | Mở |
| QA-031 | P3 | 4 `@keyframes` xoay giống nhau | `jobtrack.css:283` + 3 chỗ | Mở |
| QA-032 | P3 | 123 biến `--custom-*`, 53 không dùng | `jobtrack.css:6-274` | Mở |
| QA-033 | P3 | `!important` 71 lần | `jobtrack.css` toàn file | Mở |
| QA-034 | P3 | 33 `linear-gradient` ngoài hệ thống | `jobtrack.css` toàn file | Mở |
| QA-035 | P3 | Tên class `sidebar-trash-btn` dùng cho 8 feature | `Sidebar.tsx:47` | Mở |
| QA-036 | P3 | Feature button thiếu `aria-current` | `Sidebar.tsx:47` | Mở |
| QA-037 | P3 | Đích chạm feature button ~35px (< 44px) | `jobtrack.css:458,2678` | Mở |
| QA-038 | P3 | `sidebar-toggle` thiếu `aria-expanded` trên container | `Sidebar.tsx:25-36` | Mở |
| QA-042 | P3 | Session revoke SQL đúng nhưng không có comment | `apps/api/src/server.ts:880-881,897-898` | Mở |
| QA-043 | P3 | Detail hiển thị giờ máy là chính, giờ hẹn gốc là phụ | `apps/web/src/views/Detail.tsx:244,253` | Mở |
| QA-048 | P2 | CSV import: cảnh báo trạng thái lạ không hiển thị, dòng hiện "Hợp lệ" | `apps/web/src/components/ImportCsvModal.tsx:221`; parser sinh `warnings` ở `csv-parser.ts:590-614` | Mở |

---

## Đã kiểm tra và KHÔNG có lỗi (để công bằng)

| ID | Hạng mục | Kết quả |
| --- | --- | --- |
| QA-044 | Nguồn số liệu Analytics | Từ DB thật: `analytics-service.ts:7-11` → `calculateAnalyticsSummary`. Không bịa |
| QA-045 | Nguồn số liệu Dashboard | Tính từ `apps[]` là dữ liệu API thật. Công thức có lỗi QA-008/QA-018, nguồn thì đúng |
| — | 10/10 mục sidebar có endpoint API thật | `/api/contacts`, `/api/ingest/email/parse`, `/api/decision-matrix`, `/api/companies/:name`, `/api/resumes`, `/api/resume/diagnose`, `/api/simulation/sessions`, `/api/portfolio`, `/api/applications/trash`, `/api/pro/plans` — tất cả tồn tại trong `apps/api/src/server.ts` |
| Chia 0 trong analytics | Chặn đúng: `total > 0 ? ... : 0`, `Math.max(1, targetOffers)` |
| Chia 0 trong roadmap | Chặn đúng: `totalDemandSkills > 0`, `milestones.length === 0` |
| Bulk selection reconcile | `Applications.tsx:265-275` prune `selectedIds` khi `visible` đổi ✓ |
| Dialog | `<dialog>` native, restore focus đúng (`ui.tsx:35-55`) |
| Field | `aria-describedby` + `aria-invalid` đúng (`ui.tsx:26-33`) |
| MobileDrawer | `<dialog>` + `showModal()` đúng chuẩn |
| Skip link | Có (`JobTrack.tsx:329`) |
| `prefers-reduced-motion` | Có |
| Duplicate component name | 0 (đã quét 54 file) |
