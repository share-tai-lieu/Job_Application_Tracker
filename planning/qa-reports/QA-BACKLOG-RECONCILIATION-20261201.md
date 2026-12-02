# Đối soát QA backlog JobTrack — 2026-12-01

> Cập nhật2026-12-02:8 khoản nợ bảo trì của snapshot này đã được xử lý và kiểm chứng trong [MAINTENANCE-CLOSURE-20261202.md](MAINTENANCE-CLOSURE-20261202.md). Các số đếm/trạng thái bên dưới được giữ làm lịch sử ngày2026-12-01.


Trạng thái: đã nghiệm thu đợt sửa lỗi; 8 khoản nợ bảo trì vẫn giữ mở.

Baseline: `9c4398f76c945d781645662457d8cf851a97b052`. Nhánh: `fix/qa-backlog-reconcile-20261201`. Phạm vi là 48 ID lịch sử; không suy rộng thành cam kết phần mềm không còn lỗi.

## Phân loại hiện tại

27 mục đã được xử lý trong source trước đợt này; 4 lỗi cũ còn tái hiện đã sửa và qua nghiệm thu; 1 mục sidebar đã xác minh runtime; 8 khoản nợ bảo trì giữ mở (QA-014, QA-015, QA-027, QA-028, QA-031, QA-032, QA-033, QA-034); 8 mục là chính sách hoặc vốn không phải lỗi. Số “45 lỗi mở” ở bản audit cũ không phải tình trạng hiện tại.

## Bản sửa

- QA-002: dùng transition helpers hiện có cho demo save/bulk và form; bulk API từ chối mở lại hồ sơ đóng khi chưa có xác nhận riêng; giữ partial success và metadata.
- QA-041: thay đúng một câu hướng dẫn xác nhận xóa, giữ nguyên validator phân biệt hoa/thường sau trim.
- QA-047: lưu thời điểm liên hệ lớn nhất theo instant, sắp lịch sử demo và dùng ngày mới nhất để tính health ở chi tiết; bổ sung ca contact có ngày rõ ràng trước tương tác lịch sử đầu tiên.
- QA-048: hiện cảnh báo parser trên mọi loại dòng; tái sử dụng cặp màu notice cho chi tiết cảnh báo và giữ cột chữ đọc được trên mobile. Không đổi parser, DTO, số đếm hoặc chính sách import.
- QA-004: fixture21 hồ sơ có heading “Hồ sơ ứng tuyển”, nhãn nav hiện hành “Ứng tuyển”; đã đo nhãn không rỗng, kích thước dương, không cắt chữ ở ghim/hover/bàn phím sau fonts và transition.

## Phát hiện bổ sung trong review ảnh

QA-049 (P2) là mục mới ngoài48 ID ban đầu: nền sáng cố định của thẻ thống kê/dòng trùng/lỗi CSV kết hợp màu chữ dark gây thiếu tương phản. Có ca đỏ thực tế. Bản sửa chỉ ghép các semantic foreground/background có sẵn trong component; đã qua 4 ca kiểm chứng riêng, 28 điểm đo đạt ngưỡng 4,5:1 và review độc lập cả bốn ảnh. Không gộp mục này vào8 khoản nợ bảo trì hoặc8 mục không phải lỗi.

Bằng chứng QA-049 trong thư mục artifact nêu bên dưới: `green-qa049-paired-surfaces-result.json`, `green-qa049-paired-surfaces-report.json`, `qa049-contrast-observations.json`, `qa049-preview-390-light.png`, `qa049-preview-390-dark.png`, `qa049-preview-1440-light.png`, `qa049-preview-1440-dark.png`.

## Kiểm chứng

| Gate | Số ca | Kết quả | Bằng chứng ngoài repo |
| --- | ---: | --- | --- |
| api | 396 | PASS | `final-api-all-result.json` |
| contract | 128 | PASS | `final-contract-result.json` |
| mcp | 5 | PASS | `final-mcp-result.json` |
| extension | 17 | PASS | `final-extension-result.json` |
| web | 246 | PASS | `final-web-unit-qa049-result.json` |
| agentLoop | 3 | PASS | `final-agent-loop-result.json` |

Tổng component: **795 ca qua**. Build API, MCP, web và architecture đã qua. Gate trình duyệt cuối `final-browser-qa049-resumed` đã PASS **315/315 ca**: đủ 303 ca C2 lịch sử và 12 ca QA mới, không thiếu ca trước đó, không skip/flaky/retry. Tổng số kiểm thử qua là **1.110** (795 component + 315 browser). Không tính run bị dừng hoặc lỗi harness là PASS.

Lượt `final-browser-qa049` bị gián đoạn, không có JSON kết quả và không còn runner/listener trước khi khởi động lượt mới. Hai lượt trước đó dừng để sửa finding cũng không được tính PASS. Browser gate dùng dữ liệu demo/request mocks; API được kiểm thử riêng, không coi đây là kiểm thử tích hợp toàn hệ thống vận hành.

API/MCP dùng lệnh Node tương đương script chuẩn, bỏ cờ env-file, với environment đã lọc và PostgreSQL16 tạm do đợt này tạo. Không tải .env. Container đã được dừng đúng ID/chủ sở hữu và xác minh không còn. Không dùng database vận hành.

Nguồn artifact: `F:/Temp/jobtrack-qa-backlog-20261201/`. Source digest hiện hành: `5b758fe7f82bca12cea7319b7c36071c115257e190cbc2e11e9a87743e86e74a` (13 file; danh sách và SHA256 trong JSON kèm theo).

Commit code/test: `441a8ebc40b409d60b00e2cd73aaff486cf482d6`. Commit chứa báo cáo này nằm tiếp sau trong Git history. Source của bản sửa giữ nguyên 13 hash đã review.

Bằng chứng nghiệm thu: `final-browser-qa049-resumed-result.json`, `final-browser-qa049-resumed-report.json`, `final-gate-validation.json`, `final-independent-acceptance.json`, `source-commit.json`.

## Review và giới hạn

Ba reviewer plan đã PASS bản kế hoạch gốc sau khi bổ sung first-backfill/health và geometry sidebar. QA-049 được bổ sung sau đó theo finding thực tế và có review độc lập riêng. Reviewer dữ liệu đã PASS8 file. Reviewer UI tìm thấy P2 tương phản cảnh báo trên dòng trùng/lỗi; đã có ca đỏ thực tế, bản sửa và12 phép đo dòng × viewport × theme qua. Review độc lập source, bằng chứng và ảnh đã PASS trên đúng digest hiện hành; review nghiệm thu cuối đã PASS sau khi đối chiếu đủ 315 ca và các hash source.

Managed doctor báo sandbox probe qua nhưng isolationReady/liveWorkerRunVerified chưa đủ điều kiện; các lead/subagents chỉ đọc, root áp patch và chạy gate theo luồng maintainer thủ công, không tuyên bố có managed receipt. Commit được tạo cục bộ theo đường dẫn rõ ràng, dùng hook bình thường; không push hoặc deploy.

Các ca ban đầu vướng cold-start Vite và một URL fixture sai đã được phân biệt với lỗi sản phẩm. Build cũng bắt trường warnings tùy chọn và đã sửa an toàn. Bộ đo tương phản được mở rộng, không hạ ngưỡng.

Không tuyên bố chạy lại chính xác từng bước lịch sử cho27 mục đã đóng bằng source; bảng bên dưới chỉ ra chứng cứ source/test tương ứng. Không xóa hàng loạt CSS/token hoặc thay chính sách số liệu/ngày giờ vì đếm tĩnh.

## Giới hạn dữ liệu cũ của QA-047

Bản sửa ngăn tương tác mới ghi lùi ngày liên hệ và giữ ngày explicit mới hơn; không chạy phục hồi hàng loạt dữ liệu đã bị ghi đè từ trước. Nếu bản ghi cũ đã không nhất quán (stored date cũ hơn lịch sử có sẵn), danh sách vẫn dùng stored date trong khi chi tiết chọn ngày mới nhất. Không tuyên bố mọi dữ liệu lịch sử đã được sửa hoặc mọi list/detail cũ đã đồng bộ. Việc sửa dữ liệu vận hành cần đợt đối soát riêng.

## Toàn bộ48 mục

| ID | Phân loại | Kết luận hiện hành | Chứng cứ source/test |
| --- | --- | --- | --- |
| QA-001 | Đã xử lý trong source hiện hành | Không tự sinh roadmap khi không có kỹ năng/hồ sơ; trạng thái trống yêu cầu thao tác rõ ràng. | `packages/jobtrack-contract/src/skill-roadmap.ts:322`<br>`apps/api/src/services/roadmap-service.ts`<br>`apps/web/e2e/g6-feature-honesty.spec.ts` |
| QA-002 | Đã sửa và kiểm chứng | Chặn chuyển trạng thái trái luật trong demo save/form/bulk; bulk API từ chối mở lại hồ sơ đóng khi chưa xác nhận. | `apps/web/src/repositories/applications.ts`<br>`apps/web/src/components/forms.tsx`<br>`apps/api/src/services/jobtrack-service.ts`<br>`apps/web/src/bulk-timeline.test.ts`<br>`apps/api/src/qa-backlog-regression.test.ts`<br>`apps/web/e2e/qa-backlog-lifecycle.spec.ts` |
| QA-003 | Đã xử lý trong source hiện hành | Thả lại cùng lane là no-op, không đổi Withdrawn thành Rejected. | `apps/web/src/views/Applications.tsx:210`<br>`apps/web/e2e/g7-transition-matrix.spec.ts` |
| QA-004 | Đã xác minh runtime | Fixture 21 hồ sơ, heading Hồ sơ ứng tuyển; nhãn nav hiện tại Ứng tuyển không bị cắt khi ghim, hover hoặc mở bằng bàn phím. | `apps/web/src/components/Sidebar.tsx`<br>`apps/web/src/navigation.ts`<br>`apps/web/e2e/qa-backlog-layout.spec.ts` |
| QA-005 | Đã xử lý trong source hiện hành | Analytics rỗng có thông điệp trung tính, không khen kết quả giả. | `apps/web/src/views/AnalyticsView.tsx:120`<br>`apps/web/src/views/AnalyticsView.tsx:434` |
| QA-006 | Đã xử lý trong source hiện hành | Analytics hiển thị lỗi đọc dữ liệu và thao tác thử lại. | `apps/web/src/views/AnalyticsView.tsx:48`<br>`apps/web/src/views/AnalyticsView.tsx:121` |
| QA-007 | Đã xử lý trong source hiện hành | Lane phỏng vấn gồm Screening/Interview; thao tác drop ánh xạ trạng thái rõ ràng và no-op cùng lane. | `apps/web/src/views/Applications.tsx:93`<br>`apps/web/src/views/Applications.tsx:219` |
| QA-008 | Không phải lỗi theo chính sách | Công thức phản hồi hiện hành đúng DATA-MODEL: loại Withdrawn khỏi mẫu số; không tự đổi chính sách số liệu. | `docs/system-design/DATA-MODEL.md:81`<br>`apps/web/src/domain.ts:345`<br>`apps/api/src/services/jobtrack-service.ts` |
| QA-009 | Đã xử lý trong source hiện hành | Feature route có section/H1/surface thật. | `apps/web/src/views/FeaturePage.tsx:44`<br>`apps/web/e2e/g4-feature-routes.spec.ts` |
| QA-010 | Đã xử lý trong source hiện hành | Một nhóm điều hướng chính, công cụ/tài khoản tách rõ mục đích. | `apps/web/src/components/Sidebar.tsx:37`<br>`apps/web/e2e/focused-navigation.spec.ts` |
| QA-011 | Đã xử lý trong source hiện hành | Điều hướng chính hiện là 4 mục desktop/5 mục mobile. | `apps/web/src/navigation.ts:30`<br>`apps/web/e2e/focused-navigation.spec.ts` |
| QA-012 | Đã xử lý trong source hiện hành | Sidebar/drawer/shell dùng registry điều hướng chung. | `apps/web/src/navigation.ts`<br>`apps/web/src/components/MobileDrawer.tsx`<br>`apps/web/e2e/focused-navigation.spec.ts` |
| QA-013 | Đã xử lý trong source hiện hành | Luồng cài đặt mở bảo mật và thao tác xóa tài khoản thực sự có thể truy cập. | `apps/web/src/views/SettingsView.tsx:303`<br>`apps/web/src/components/PasswordSecurityModal.tsx`<br>`apps/api/src/account-data.test.ts` |
| QA-014 | Nợ bảo trì giữ mở | Selector CSS cũ còn tồn tại; số393 lịch sử không phải số lỗi runtime hiện tại. Không xóa hàng loạt. | `apps/web/src/jobtrack.css`<br>`apps/web/src/plan-guard.test.ts` |
| QA-015 | Nợ bảo trì giữ mở | Độ đa dạng typography/radius/shadow cần bảo trì; không có bằng chứng mọi khác biệt là lỗi. Guard hiện hành được giữ. | `apps/web/src/jobtrack.css`<br>`apps/web/src/plan-guard.test.ts` |
| QA-016 | Đã xử lý trong source hiện hành | Nhóm Hôm nay/Sắp tới dùng nhánh loại trừ nhau. | `apps/web/src/views/InterviewsView.tsx:123` |
| QA-017 | Không phải lỗi theo chính sách | Ngày date-only được tạo/định dạng cùng múi giờ địa phương tại trưa; chưa có counterexample cho sai lệch nêu ban đầu. Không tự thêm Z. | `apps/web/src/domain.ts:385`<br>`packages/jobtrack-core/src/domain.ts:33` |
| QA-018 | Đã xử lý trong source hiện hành | Chưa có mẫu phản hồi trả null và dashboard hiển thị dấu gạch. | `apps/web/src/domain.ts:348`<br>`apps/web/src/views/Dashboard.tsx:145`<br>`apps/web/src/domain.test.ts` |
| QA-019 | Đã xử lý trong source hiện hành | Workspace công ty chỉ nhận context được chọn, không ngầm dùng apps[0]. | `apps/web/src/views/FeaturePage.tsx:38`<br>`apps/web/src/components/CompanyIntelligenceModal.tsx`<br>`apps/web/e2e/detail-context-workspaces.spec.ts` |
| QA-020 | Đã xử lý trong source hiện hành | Nút luyện phỏng vấn chỉ điều hướng workspace, không tạo lịch giả. | `apps/web/src/views/InterviewsView.tsx:212`<br>`apps/web/e2e/g6-feature-honesty.spec.ts` |
| QA-021 | Đã xử lý trong source hiện hành | Card Kanban gọn, hành động phụ nằm trong details. | `apps/web/src/views/Applications.tsx:731`<br>`apps/web/e2e/g5-workspaces.spec.ts` |
| QA-022 | Đã xử lý trong source hiện hành | Một nhóm thao tác phụ và một nút thêm chính, không nhân đôi xuất CSV. | `apps/web/src/views/Applications.tsx:409`<br>`apps/web/e2e/g5-workspaces.spec.ts` |
| QA-023 | Đã xử lý trong source hiện hành | Một bộ lọc lịch phỏng vấn; nhóm thống kê trùng đã bỏ. | `apps/web/src/views/InterviewsView.tsx:235`<br>`apps/web/e2e/g5-workspaces.spec.ts` |
| QA-024 | Đã xử lý trong source hiện hành | Một nút mở chi tiết trên card, thân thẻ không lặp handler mở. | `apps/web/src/views/Applications.tsx:735`<br>`apps/web/e2e/g5-workspaces.spec.ts` |
| QA-025 | Không phải lỗi theo chính sách | Tab Nâng cao cũ đã bỏ; thẻ hướng dẫn vị trí nút ghim không phải control hỏng, nút sidebar thật có lưu trạng thái. | `apps/web/src/views/SettingsView.tsx:13`<br>`apps/web/src/components/Sidebar.tsx:26`<br>`apps/web/src/JobTrack.tsx:123` |
| QA-026 | Đã xử lý trong source hiện hành | Khối copy trang trí sidebar đã bỏ; dashboard dùng heading/hành động liên quan. | `apps/web/src/components/Sidebar.tsx`<br>`apps/web/src/views/Dashboard.tsx:109` |
| QA-027 | Nợ bảo trì giữ mở | Inline style trong checkout là nợ nhất quán giao diện; chưa chứng minh lỗi hành vi. Không thay luồng thanh toán. | `apps/web/src/components/ProUpgradeModal.tsx` |
| QA-028 | Nợ bảo trì giữ mở | Attribute data-rail dư là việc vệ sinh, collapse dùng class hoạt động. | `apps/web/src/components/Sidebar.tsx:23`<br>`apps/web/src/jobtrack.css` |
| QA-029 | Đã xử lý trong source hiện hành | Roadmap nghe nội dung apps và chặn request cũ ghi đè request mới. | `apps/web/src/views/CareerRoadmapView.tsx:64`<br>`apps/web/src/views/CareerRoadmapView.tsx:82` |
| QA-030 | Đã xử lý trong source hiện hành | views/Datasets.tsx cũ không còn; repository datasets hiện hành khác vẫn đang được dùng và được giữ. | `apps/web/src/JobTrack.tsx`<br>`apps/web/src/repositories/datasets.ts`<br>`apps/web/e2e/g3-navigation.spec.ts` |
| QA-031 | Nợ bảo trì giữ mở | Keyframe xoay trùng là nợ vệ sinh, không đủ căn cứ xóa trong sửa lỗi QA. | `apps/web/src/jobtrack.css` |
| QA-032 | Nợ bảo trì giữ mở | Biến custom còn được dùng; đếm biến không đồng nghĩa lỗi. Không bulk-delete. | `apps/web/src/jobtrack.css` |
| QA-033 | Nợ bảo trì giữ mở | Important còn trong các override/reduced-motion có chủ đích; guard hiện tại vẫn áp dụng. | `apps/web/src/jobtrack.css`<br>`apps/web/src/plan-guard.test.ts` |
| QA-034 | Nợ bảo trì giữ mở | Gradient còn dùng cho surface; số33 lịch sử đã thay đổi, không phải lỗi runtime đã tái hiện. | `apps/web/src/jobtrack.css`<br>`apps/web/src/plan-guard.test.ts` |
| QA-035 | Đã xử lý trong source hiện hành | Tên class điều hướng hiện là sidebar-link, không dùng lại sidebar-trash-btn. | `apps/web/src/components/Sidebar.tsx:45` |
| QA-036 | Đã xử lý trong source hiện hành | Link điều hướng có aria-current; nút mở công cụ là hành động mở dialog. | `apps/web/src/components/Sidebar.tsx:48` |
| QA-037 | Đã xử lý trong source hiện hành | Control công cụ mobile hiện có min-height52px thay selector35px cũ; không tuyên bố đo mọi control. | `apps/web/src/components/MobileDrawer.tsx:54`<br>`apps/web/src/jobtrack.css:2416` |
| QA-038 | Không phải lỗi theo chính sách | Nút ghim sử dụng aria-pressed và lưu trạng thái; không có căn cứ buộc đổi sang aria-expanded. | `apps/web/src/components/Sidebar.tsx:26`<br>`apps/web/src/JobTrack.tsx:123` |
| QA-039 | Đã xử lý trong source hiện hành | Roadmap đặt tên Kế hoạch kỹ năng và mô tả keyword/template trung thực. | `apps/web/src/views/CareerRoadmapView.tsx:218`<br>`apps/web/src/views/AnalyticsWorkspace.tsx`<br>`apps/web/e2e/g5-workspaces.spec.ts` |
| QA-040 | Đã xử lý trong source hiện hành | ATS có provenance và cảnh báo giới hạn; rules fallback không tự nhận là đánh giá ATS thực. | `packages/jobtrack-contract/src/resume-optimizer.ts`<br>`apps/api/src/services/resume-analysis-service.ts`<br>`apps/web/src/components/ResumeOptimizerModal.tsx`<br>`apps/web/e2e/g35-ats-honesty.spec.ts` |
| QA-041 | Đã sửa và kiểm chứng | Sửa đúng một câu hướng dẫn: có phân biệt hoa/thường, bỏ khoảng trắng hai đầu; validator giữ nguyên. | `apps/web/src/components/PasswordSecurityModal.tsx`<br>`apps/api/src/account-data.test.ts` |
| QA-042 | Không phải lỗi theo chính sách | SQL revoke đúng; thiếu comment không phải lỗi. Không thêm comment trái quy tắc repo. | `apps/api/src/server.ts:879` |
| QA-043 | Không phải lỗi theo chính sách | Giờ thiết bị và múi giờ hẹn gốc cùng được hiển thị; thứ tự hiển thị là chính sách sản phẩm. | `apps/web/src/views/Detail.tsx:248`<br>`apps/web/src/hardening.test.ts` |
| QA-044 | Không phải lỗi theo chính sách | Nguồn số liệu Analytics đi từ dữ liệu tài khoản; ghi nhận ban đầu vốn không phải lỗi. | `apps/web/src/views/AnalyticsView.tsx:48`<br>`apps/web/src/repositories/analytics.ts`<br>`apps/api/src/services/analytics-service.ts` |
| QA-045 | Không phải lỗi theo chính sách | Dashboard dùng danh sách hồ sơ đã tải; ghi nhận ban đầu vốn không phải lỗi nguồn. | `apps/web/src/views/Dashboard.tsx:98`<br>`apps/web/src/JobTrack.tsx:242` |
| QA-046 | Đã xử lý trong source hiện hành | Task được sắp deadline trước khi chọn mục đầu, tie-break ổn định. | `apps/web/src/domain.ts:380`<br>`apps/web/src/views/Dashboard.tsx:101`<br>`apps/web/src/hardening.test.ts` |
| QA-047 | Đã sửa và kiểm chứng | API/dữ liệu demo giữ MAX thời điểm liên hệ, sắp lịch sử theo instant; health detail chọn ngày mới nhất so với stored, bảo toàn sửa ghi chú. | `apps/api/src/services/contact-service.ts`<br>`apps/web/src/repositories/contacts.ts`<br>`apps/web/src/contact.test.ts`<br>`apps/api/src/qa-backlog-regression.test.ts` |
| QA-048 | Đã sửa và kiểm chứng | Hiển thị mọi cảnh báo CSV, kể cả cùng lỗi/trùng; giữ importability/fallback. Bổ sung tương phản và cột chữ mobile theo finding độc lập. | `apps/web/src/components/ImportCsvModal.tsx`<br>`apps/web/e2e/qa-backlog-import.spec.ts` |

## Bài học áp dụng

- Check every warning state against its actual row background in both themes, not only the clean warning row.
- Verify active route syntax and request readiness before attributing a harness failure to product code.
- Preserve newer explicit contact timestamps when deriving detail health, even with the first historical interaction.

Không đề xuất thay AGENTS.md, control policy, package scripts hoặc prompt/skill.
