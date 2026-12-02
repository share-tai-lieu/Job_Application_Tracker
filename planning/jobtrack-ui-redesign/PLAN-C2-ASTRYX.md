# KẾ HOẠCH C2 — JobTrack Internal Design System

Ngày cập nhật: 2026-12-02
Trạng thái: **D0, D1–D7 và các mục acceptance closure đã hoàn tất ngày 2026-12-01 trong phạm vi C2; không thêm dependency UI mới**. Trạng thái kiểm chứng hiện hành: [đóng khoảng trống kiểm chứng2026-12-02](../qa-reports/VERIFICATION-CLOSURE-20261202.md); [cập nhật sau closure 2026-12-01](../qa-reports/C2-CLOSURE-FOLLOWUP-20261201.md) giữ làm lịch sử. [Phục hồi lịch sử QA-047](../qa-reports/QA047-HISTORICAL-RECOVERY-20261202.md) đã tìm được nguồn API PostgreSQL và sửa đúng2 bản ghi; kiểm tra lại0 candidate trong snapshot17 liên hệ/14 tương tác. [Chốt phòng tái phát QA-047 đã được triển khai vào API](../qa-reports/QA047-API-RELEASE-20261202.md), health/proxy đạt200 và snapshot17 liên hệ/14 tương tác giữ nguyên,0 candidate. QA-047 được đóng trong phạm vi nguồn/API hiện tại đã kiểm tra, không chứng nhận mọi môi trường. [Container rollback cũ đã được gỡ](../qa-reports/QA047-ROLLBACK-RETIREMENT-20261202.md); image cũ được giữ, metadata service api không còn trùng. [Acceptance closure gốc](../qa-reports/C2-ACCEPTANCE-CLOSURE-20261201.md) tại code `3eef1b1` và gate `check:all` 783 tại code `86013e5` được giữ làm lịch sử. Backlog QA đã có [đối soát hiện hành](../qa-reports/QA-BACKLOG-RECONCILIATION-20261201.md), là snapshot lịch sử. Cả8 khoản nợ bảo trì đã được [đóng và kiểm chứng ngày2026-12-02](../qa-reports/MAINTENANCE-CLOSURE-20261202.md); các giới hạn kiểm chứng vẫn được ghi rõ.
Phát hành bổ sung 2026-12-02: [full Web/API runtime và hai phần cuối đã hoàn tất](../qa-reports/FULL-RUNTIME-RELEASE-20261202.md) trên source HEAD `7eacb000eb178ebca4889cdf5a5274cf6f015950`; build/test mới, review độc lập, triển khai, kiểm chứng dữ liệu và dọn container đã đạt. Câu8 khoản nợ mở ở mục4 đã sửa; các số liệu/gate cũ bên dưới giữ ý nghĩa lịch sử. Không có source ứng dụng thay đổi trong lượt phát hành này.

Kiểm chứng sau phát hành 2026-12-02: [386/386 browser và 396/396 API đã đạt](../qa-reports/VERIFICATION-CLOSURE-20261202.md), 0 skip; Chrome thật, reminder synthetic và dữ liệu/runtime đã đối soát. QA-052 tương phản nút tra cứu dark đã sửa scoped và [phát hành riêng vào Web](../qa-reports/QA052-WEB-RELEASE-20261202.md) từ source `164861e`: 8/8 canary và 8/8 live case production-bundle PASS, 140 asset khớp hash, API/dữ liệu không đổi, review độc lập và dọn container đạt; giữ image rollback. UI probe dùng fixture synthetic, proxy thật được kiểm riêng. Các gate và báo cáo phía dưới giữ ý nghĩa lịch sử.

Baseline tiếp quản: `288cf0f` cùng patch digest trong [báo cáo F/W–D0](../qa-reports/FW-D0-TAKEOVER-20261201.md). Baseline lịch sử trước đổi plan: `9eb6abe`.

File này giữ tên cũ để không làm mất liên kết trong các báo cáo trước. Nội dung hiện tại là kế hoạch dùng design system nội bộ của JobTrack.

## 0. Quyết định và phạm vi

JobTrack tiếp tục dùng React, Tailwind CSS v4 và `apps/web/src/jobtrack.css`. Không cài thêm UI framework, không chạy CLI sinh mã, không thay toàn bộ component cùng lúc.

Design system nội bộ gồm ba lớp:

1. **Semantic tokens** trong `jobtrack.css`: màu, chữ, border, radius, shadow và trạng thái dark/light.
2. **Primitives** trong `apps/web/src/components/ui.tsx`: `Button`, `Field`, `Dialog`, `Empty`, `StatusBadge`, link và các primitive bổ sung khi có use case thật.
3. **Surface patterns** cho shell, workspace, form, table, kanban, loading/error/empty và focus/keyboard behavior.

Mỗi thay đổi phải giữ dữ liệu, route, quyền, API contract và hành vi nghiệp vụ. Không thay database, entitlement, payment, MCP grant hoặc provider trong plan này.

## 1. Baseline hiện tại

- Semantic token layer đã tồn tại trong `apps/web/src/jobtrack.css`, gồm light/dark variables và các alias tương thích cũ.
- Native `<dialog>` đã được dùng trong `Dialog`, có restore focus và busy guard.
- `Button`, `Field`, `Empty`, `StatusBadge` là điểm tập trung để chuẩn hóa giao diện dần.
- Tailwind v4 đã có sẵn; không cần bridge hoặc package component bên ngoài.
- `apps/web/src/plan-guard.test.ts` đã có guard cho token CSS, giới hạn font/radius/shadow/important và màu hex ngoài token block.
- Các increment đã commit gần đây: shell/workspace, public dossier privacy, decision evidence, roadmap empty state và API privacy guards.
- Không coi các báo cáo cũ là bằng chứng cho source HEAD mới; mọi gate cuối phải chạy lại trên digest hiện tại.

Latest verified gates before this plan rewrite: web unit `217/217`, contract `128/128`, mocked service `7/7`, focused G6 E2E `17/17`, build web/API pass. Đây là baseline kiểm chứng, không phải gate hoàn tất D7.

## 2. Nguyên tắc triển khai

1. Một increment có scope rõ, một commit reviewable và rollback được.
2. Không xoá component hoặc CSS chỉ vì tên cũ; phải kiểm tra callsite và test trước.
3. Không đổi layout toàn ứng dụng để giải quyết một màn hình.
4. Primitive mới phải có use case thật, tên truy cập, keyboard behavior và test tối thiểu.
5. Token mới phải có semantic name; không thêm hex hoặc màu riêng vào component nếu token phù hợp đã tồn tại.
6. Màn dài dùng route workspace; dialog chỉ dành cho tác vụ ngắn, confirm hoặc form nhỏ.
7. Empty, loading, error, retry, stale response, dirty draft và permission failure phải là trạng thái riêng.

## 3. Các giai đoạn

### D0 — Baseline và hợp đồng token

- Inventory token đang dùng, alias cũ, primitive và surface chính.
- Đo build, test, bundle và responsive trên source hiện tại.
- Thêm test/script chỉ để phát hiện token semantic bị thiếu hoặc sử dụng màu cứng mới.
- Không đổi pixel, route hoặc behavior trong D0.

**Gate:** build web/API, unit tests hiện có, `git diff --check`, không thêm dependency runtime.

### D1 — Hardening primitives

- Giữ API ổn định của `Button`, `Field`, `Dialog`, `Empty`, `StatusBadge`.
- Bổ sung primitive chỉ khi có consumer cụ thể: `Card`, `Tabs`, `Skeleton`, `Toast`, `DataTable` hoặc `WorkspaceHeader`.
- Chuẩn hóa `aria-label`, `aria-describedby`, `aria-invalid`, focus return, Escape, busy close và target tối thiểu 44px.
- Mỗi primitive mới có unit test hoặc E2E assertion cho hành vi quan trọng.

**Gate:** không làm hỏng các consumer hiện tại; keyboard/focus và mobile viewport pass.

### D2 — Token và CSS cleanup an toàn

- Gom alias semantic trùng lặp theo từng nhóm, không xoá token còn consumer.
- Xoá CSS chết theo bằng chứng grep/import, từng nhóm nhỏ.
- Gộp keyframe/selector chỉ khi snapshot và E2E không đổi.
- Không ép thay toàn bộ class hiện tại sang utility class trong một lượt.

**Gate:** không tăng số màu cứng, không tăng overflow, visual smoke pass ở 320/390/768/1440.

### D3 — Shell và navigation

- Duy trì một registry navigation có typed route, label, group và badge.
- Giữ deep link cũ, Back/Forward, refresh, mobile drawer, focus và `aria-current`.
- Xử lý nhãn dài bằng layout co giãn/wrap thay vì cắt nội dung.
- Chuyển feature dài sang entry rõ ràng; không tự động mở context từ application đầu tiên.

**Gate:** navigation E2E, route compatibility, keyboard-only và mobile reflow pass.

### D4 — Workspace surfaces

- Tiếp tục các workspace đã có cho Coach, Offer, Tailor, Follow-up, Company, Contacts, Settings và Dossier.
- Dialog còn lại chỉ xử lý tác vụ ngắn; page mode không giữ semantics dialog hoặc khóa scroll sai.
- Giữ dirty guard, request cancellation/stale response, retry và return context.
- Bảng dài có vùng cuộn được gắn nhãn; toàn trang không overflow ngang.

**Gate:** từng entry có direct URL, reload, Back/Forward, error/retry, deleted/unauthorized state và focus return.

### D5 — Honesty và privacy regression

- Không khôi phục heuristic score, AI attribution, verified claim hoặc dữ liệu public ngoài projection đã phê duyệt.
- Decision Matrix chỉ xếp hạng khi đủ điểm cá nhân; category winner phải ghi rõ coverage.
- Roadmap không tạo milestone khi không có kỹ năng nguồn; nhập thủ công phải được xác nhận.
- Public dossier giữ private defaults, token expiry/revoke và projection tối thiểu.

**Gate:** contract, mocked service, web unit và focused E2E pass trên source mới nhất.

### D6 — Accessibility và visual quality

- Kiểm tra heading/focus/keyboard, reduced motion, contrast có phạm vi, axe serious/critical và target size.
- Chụp trạng thái thay đổi ở 390/768/1440; kiểm tra 320 và reflow 200% khi surface dài.
- Ghi rõ giới hạn của axe/incomplete contrast; không gọi đó là chứng nhận WCAG đầy đủ.

### D7 — Final gate và handoff

- Chạy test/build/regression theo thứ tự, không chạy hai Playwright server trên cùng port.
- Chạy `check:all` chỉ trong môi trường test database được xác định; nếu không có thì ghi rõ phần integration chưa chạy.
- Đối chiếu source digest với review, kiểm tra staged no-comments đúng file và `git diff --check`.
- Báo commit/hash, test counts, viewport, known limitations và files còn untracked.
- Push/deploy là bước riêng, không thuộc plan này.

## 4. Thứ tự tiếp theo

1. D0 đã hoàn tất: inventory, semantic-token guard và baseline trên source đợt tiếp quản; xem báo cáo F/W–D0.
2. D1–D7 đã hoàn tất qua sáu increment. Các mục D4/Roadmap initial-read/contrast/zoom/axe portability còn thiếu đã được khép trong [báo cáo acceptance closure](../qa-reports/C2-ACCEPTANCE-CLOSURE-20261201.md); source digest, review độc lập và gate297 +6 được ghi riêng với gate lịch sử. Trạng thái sau đợt đối soát QA và bằng chứng hiện hành nằm trong [cập nhật sau closure](../qa-reports/C2-CLOSURE-FOLLOWUP-20261201.md).
3. Giữ log/trace/ảnh nghiệm thu local; các prerequisite và giới hạn accessibility/coverage được ghi rõ trong báo cáo, không coi đó là chứng nhận mọi trạng thái.
4. Backlog QA cũ đã được [đối soát đủ 48 ID](../qa-reports/QA-BACKLOG-RECONCILIATION-20261201.md); [8 khoản nợ bảo trì đã đóng](../qa-reports/MAINTENANCE-CLOSURE-20261202.md); tính năng mới cần scope/plan riêng. Push/deploy là bước riêng theo yêu cầu.

## 5. Rollback và giới hạn

- Mỗi increment có commit riêng; rollback bằng revert đúng commit.
- Không dùng reset/clean/stash để xoá thay đổi người dùng.
- Không cài Astryx, StyleX hoặc component package mới trong plan này.
- Không coi preview HTML, QA backlog cũ hoặc test của commit lịch sử là bằng chứng cho HEAD hiện tại.

## 6. Tiêu chí hoàn thành

Design system được coi là đạt khi các surface đã chuyển dùng token/primitives nội bộ theo scope, không còn dependency beta bên ngoài, route và dữ liệu không đổi ngoài yêu cầu đã duyệt, focused tests và regression pass, accessibility findings có bằng chứng, và báo cáo cuối nêu rõ phần integration/database chưa chạy nếu có.
