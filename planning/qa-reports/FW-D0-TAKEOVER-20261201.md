# JobTrack — tiếp quản F/W và baseline D0

Ngày: 2026-12-01. Baseline Git: 288cf0f86c1dc849781d15e64e65cf48e058e5c5. Đây là bàn giao phạm vi F4/W4, nghiệm thu F5/W5 và D0; không tuyên bố toàn bộ dự án hoặc C2 D1–D7 đã hoàn thành.

## Điều phối và bảo toàn

Dùng ngữ cảnh của cả hai session JobTrack: session đầu chứa quyết định sản phẩm và F/W, session tiếp nối chứa ba commit contract/API/web và quyết định internal design system tại 288cf0f. Session trước không còn thực thi.

Root làm controller/tích hợp duy nhất; UI lead chia audit overlay cho một agent con, QA/design-system lead kiểm inventory và test prerequisites. Các agent chỉ đọc/đề xuất, không có hai writer cùng file. Reviewer đầu FAIL hai ca simulation; controller sửa và reviewer mới PASS trên source hash. Trần người dùng cho phép không được coi là số agent đang chạy; môi trường native có bốn slot.

Doctor xác nhận sandbox probe hoạt động, nhưng isolationReady và liveWorkerRunVerified đều false. Không bật runner tự động, không thay policy hoặc tạo isolation/review receipt giả. Hai tài liệu RTK/Tools được AGENTS dẫn tới còn thiếu; RTK executable hoạt động.

Giữ thay đổi .gitignore và các planning/snapshot/untracked cũ ngoài commit đợt này. Không đổi dependency, lockfile, API/shared contract, migrations, entitlement, provider hoặc cấu trúc navigation.

## Thay đổi đã thực hiện

- Chat: epoch chặn history cũ ghi đè hội thoại mới; serialize send/reset; reset lỗi giữ tin nhắn và hiện lỗi; close/reopen giữ phản hồi đang chờ; textbox có tên truy cập.
- Import CSV/URL: reuse useUnsaved cho Escape/X/Cancel/backdrop; giữ preview khi lưu lỗi; khóa thao tác thay nội dung khi busy. CSV có nút chọn tệp native bằng bàn phím và region bảng có tên/focus.
- Simulation: route guard bảo vệ câu trả lời; khóa đổi/xóa/tạo phiên khi busy; chỉ nhận kết quả đúng phiên còn mounted; bỏ timeout tự đổi report; chọn phiên bằng button riêng với delete sibling; mở lại sau thoát khởi động timer.
- CSV 320px: ảnh nghiệm thu phát hiện stat card bị cắt trong modal dù trang không overflow. Chỉ sửa bốn rule CSV để header/tên file wrap và grid đáp ứng container. Không thay token hoặc layout toàn ứng dụng.
- Sửa sáu kỳ vọng E2E cũ theo UI đã duyệt: tên Bộ lọc tìm việc, Thùng rác qua Settings/Data và shell feature-route của Trash/Pro. Giữ/siết assertion nội dung, routing và Back.
- D0 thêm test giữ đủ 29 semantic foundation tokens; không nới threshold cũ.

## Kiểm chứng mới

| Gate | Kết quả |
|---|---|
| check:all | PASS, exit 0; 764 tests: contract 128, API 393, MCP 5, extension 17, web 218, agent-loop 3; build contract/API/MCP/web và architecture pass |
| Regression rộng G3–G7 và các workspace | 225 pass/6 fail ở lượt đầu; sáu fail là selector/nhãn cũ đã được sửa. Các ca lỗi đã pass ở lượt affected |
| Affected regression cuối | 37 pass, một assertion timer mới cần xử lý hộp xác nhận dirty trong setup; runtime không đổi. Sau sửa setup/assertion theo timer thực tế, overlay cuối 8/8 pass |
| Tổng ca E2E riêng biệt đã pass qua các lượt | 232; đây là hợp các lượt, không phải một lượt toàn bộ xanh duy nhất |
| Transition matrix | 49 cặp trạng thái + hai ca hủy reapply pass trong regression rộng |
| G7 | 68 ảnh/kết quả audit; 0 axe serious/critical và 0 page overflow trong phạm vi; 390/768/1440, reflow 320/640 và form mở rộng pass |
| Contrast | 17 report có axe incomplete contrast; phép đo scoped bổ sung của G7 pass. Không phải chứng nhận WCAG toàn bộ |
| Worktree no-comments | PASS, 563 file kiểm; không xóa comment cũ hàng loạt |
| git diff --check | PASS |

API integration dùng PostgreSQL 16 container riêng của đợt này, dữ liệu tmpfs, cổng loopback cấp động. Chỉ migrate database tổng hợp đó. Test env đặt rõ TEST_DATABASE_URL, LLM_PROVIDER=none, MAIL_TRANSPORT=console, PAYMENT_MODE=test và credential provider/mail/payment trống. MCP dùng cùng database tạm qua DATABASE_URL riêng biệt về chuỗi kết nối. Lượt full đầu vấp cấu hình DATABASE_URL trỏ tên DB không tồn tại trong test stdio; đã sửa môi trường test, không sửa application/test để qua gate.

Raw logs và ảnh ở F:/Temp/jobtrack-takeover-20261201: check-all.log, regression-initial.log, affected-e2e-initial.log, overlay-final.log, screenshots/, csv-*.png. Artefact chỉ là dữ liệu mẫu. Cảnh báo proxy API 64366 vắng trong demo không bị coi là bằng chứng API pass; API có gate database riêng.

## D0 inventory và performance

Phạm vi inventory: 90 file production TS/TSX/CSS dưới apps/web/src, loại test. Có 309 custom properties khai báo, 212 được dùng literal, không có reference chưa khai báo; 97 chưa thấy consumer literal không phải bằng chứng để xóa. Trong đó 29 semantic foundations, 13 compatibility aliases, 267 palette/legacy. Tám primitives hiện có: Button, Logo, Monogram, StatusBadge, Empty, Field, Dialog, TextLink.

CSS scale giữ nguyên 42 font sizes / 27 radii / 59 shadows / 69 important, dưới guard 44/28/63/71. Không cleanup chỉ vì token chưa thấy dùng.

Build D0 dùng output mới riêng, vì vite hiện emptyOutDir=false nên cộng toàn bộ dist/assets sẽ đếm asset cũ. Bundle hiện tại: JS 1,291,474 B (gzip 385,491), CSS 279,870 B (gzip 49,071), fonts 231,916 B. Đối chiếu source trước F1 tại 163c46d bằng archive chỉ source/config công khai, không dotenv/private context, cùng dependency/toolchain cài sẵn: bundle JS+CSS ratio 0.9396 (gate <=1.30), median build ratio 1.1546 (gate <=1.50). Ba mẫu trước 2140/1590/1656 ms; sau 1912/1891/2131 ms. Đây là phép build lại cùng toolchain hiện tại, không phải tái sử dụng thời gian lịch sử G0. Các file performance-comparison.json và inventory.json ở thư mục bằng chứng ghi phương pháp.

## Trạng thái và phần còn lại

F4/W4: các finding xác nhận của đợt tiếp quản đã sửa, kiểm thử và review độc lập. F5/W5: các gate liệt kê trên đã pass sau xử lý test cũ; giữ rõ bằng chứng nhiều lượt. D0: inventory, token guard, build/test/bundle/responsive baseline hoàn tất. C2 D1–D7 vẫn là các increment sau D0, chưa được gọi done.

Backlog 2026-11-26 không còn là tổng số lỗi hiện hành. QA-001/002/003/005/006/009/019/036 có implementation và regression liên quan; QA-015/033 dùng số đo mới; QA-042 bị thay thế bởi policy không thêm comment. QA-008 giữ semantics đang được unit test chốt, không tự đổi mẫu số. QA-029 (roadmap reload theo apps.length) và QA-048 (CSV warning presentation) còn cần ca tái hiện/đánh giá riêng; không đóng mù hoặc tự đổi nghiệp vụ.

Không push/deploy, không thao tác database thật. Chỉ báo cáo các phép kiểm đã thực sự chạy.

## Digest kiểm chứng

SHA256 của danh sách path/hash 12 file source/test (JSON.stringify theo thứ tự manifest): 3c3413ad113f5d888c8cd0f41ed9c4aab767fbad144e3320f48313bdc35f3b66. File JSON đi kèm ghi từng hash và counts. Runtime/token changes đã được reviewer độc lập PASS; mọi sửa tiếp phải kiểm lại gate liên quan và dùng review phù hợp.
