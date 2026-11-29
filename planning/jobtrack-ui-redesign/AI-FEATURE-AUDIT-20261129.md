# Rà soát tính năng AI và quyết định bỏ Hồ sơ công khai

Ngày 2026-11-29. Người dùng đã đồng ý bỏ Hồ sơ công khai và yêu cầu tìm tính năng tương tự. Đây là audit source của ứng dụng hiện hành, không phải kết quả đánh giá mô hình hay kiểm thử production.

## Quyết định đã được duyệt

Bỏ trình tạo Hồ sơ công khai và entry quảng bá trong Công cụ/Kho CV. Không phát triển portfolio, bảng điểm ứng viên hay tạo hệ thống chia sẻ CV thay thế trong increment này. Route cũ #f/dossier giữ một trang quản lý liên kết cũ ở Cài đặt → Dữ liệu, chỉ đọc trạng thái/copy/thu hồi. Không tạo token, không sửa profile/privacy, không mở public viewer để xem trước. Public URL đã chia sẻ được giữ nguyên; không tự thu hồi hoặc xóa dữ liệu.

Quyết định này thay phần phát triển sharing F3 trong PLAN-FOCUSED-WORKFLOW-20261129.md: F3 chuyển thành retirement và quyền kiểm soát liên kết cũ. Phần quyền riêng tư đang tồn tại không bị đổi bằng cách giấu UI. Không coi retirement UI là đã sửa scoring/backend public response.

## Phương pháp và giới hạn

Dùng codebase-memory (fast index F-Project-Job_Application_Tracker, generation 2026-11-29T03:42:42Z), check_index_coverage và đọc source hiện tại. Index không watch checkout này; các file đã đổi được kiểm bằng source. Hai explorer đọc-only audit hai nhóm độc lập; controller đối chiếu các nhánh quan trọng và giữ quyền ghi duy nhất.

Phạm vi: Dossier/public viewer; Offer/Decision; CV Tailor/Optimizer và trợ lý chi tiết; Chat/Simulation; Skills Roadmap; Email/Radar; Follow-up. Theo các callsite đang truy cập được trong web tới repository/service/contract tương ứng. Không audit mọi module, endpoint, prompt hoặc dependency trong repo. Không dùng AI/provider trả phí, không thử gửi email/crawl/checkout, không đọc dữ liệu người dùng.

Dữ liệu demo có nhãn và chỉ xuất hiện trong demoMode không được coi là lỗi của chế độ thật. Kết luận về real mode dựa trên call chain source, chưa phải kiểm thử API runtime. Không kết luận mọi tính năng có chữ AI phải bị xóa.

## Phát hiện và thứ tự xử lý

| Ưu tiên | Tính năng | Bằng chứng hiện tại | Hướng xử lý |
| --- | --- | --- | --- |
| P0 | May đo CV tự thêm kinh nghiệm/kỹ năng | packages/jobtrack-contract/src/resume.ts:1023–1044 chèn keyword JD vắng trong các nhóm kỹ năng và thêm “trực tiếp áp dụng …” vào bullet kinh nghiệm. Live ResumeService.tailorResume gọi hàm này, không chỉ demo. | Bỏ tự thêm tuyên bố không có căn cứ. Chỉ gợi ý phần thiếu; cần người dùng xác nhận kinh nghiệm trước khi thêm vào CV. Giữ diff/edit/save/export. |
| P0 | CV Optimizer tự chọn keyword thiếu | ResumeOptimizerModal.tsx:206–221 tự chọn rewrite đầu tiên và tối đa 5 keyword thiếu; resume-optimizer.ts:620–628 đưa keyword vào Skills. Live resume-optimizer-service.ts:61–70 cũng mặc định keyword chưa có. | Không tự đưa keyword thành kỹ năng đã có. Sửa cả boundary tạo/lưu, không chỉ bỏ checkbox frontend. |
| P0 | Đọc email tự đặt ngày phỏng vấn | email-ingest.ts:324–327 và 372 dùng now + 2 ngày nếu thiếu ngày; vị trí thiếu có fallback Software Engineer:234; matching chọn công ty đầu tiên:363. Live email-ingest-service.ts:54 và 190–209 áp dụng proposal này. | Bắt buộc xác nhận/bổ sung trường thiếu và chọn đúng đơn khi công ty có nhiều vị trí. Không gắn confidence cao cho giá trị tự điền. Giữ bước review. |
| P0 | Báo đã lưu dù save lỗi | ResumeOptimizerModal.tsx:491–500 catch applyRewrites lỗi rồi báo đã lưu bộ nhớ cục bộ; nhánh live repository không có local write. | Báo lỗi thật, giữ bản nháp và cho thử lại; không đổi API để hợp thức hóa thông báo. |
| P1 | So sánh offer tự tạo đối thủ | OfferEvaluationModal.tsx:163–178 chèn mock-competitive-offer/Benchmark Corp và lương +8% ngoài demoMode; :145–159 tự điền lương/phụ cấp/factor thiếu của offer thật. | Bỏ offer giả; thiếu offer thứ hai phải có empty state. Tách khoản đã xác nhận với giả định người dùng. Giữ phép tính tổng thu nhập. |
| P1 | Điểm offer được trình bày như dữ liệu thị trường | offer-evaluator.ts:71 dùng mốc VND 50 triệu/USD 3500 cố định; UI khởi tạo các factor 8/10 và lương fallback 45 triệu. Live ai-pro-service.ts:702 dùng shared calculator. | Bỏ lời kết luận về thị trường/ngành khi không có nguồn. Dùng self-assessment có nhập liệu, không giả vờ là tư vấn từ benchmark thật. |
| P1 | Decision chọn “tối ưu nhất” từ điểm chưa nhập | decision.ts:205 điền mọi chiều chưa biết bằng 5/10, vẫn xếp hạng/tạo người thắng; DecisionMatrixModal.tsx:330 gọi là LỰA CHỌN TỐI ƯU NHẤT. | Hiện độ đầy đủ dữ liệu, unknown và đồng hạng; giữ bảng trọng số/đánh giá do người dùng nhập. |
| P1 | Radar chưa có nguồn thu thập hoạt động từ UI | subscriptions.ts:422 scan POST rỗng; server.ts:2696 dùng feed rỗng nếu không có feedItems; subscription-crawler.ts:234 chỉ xử lý feed truyền vào. UI vẫn mời “Kích hoạt Rada”. FPT/VNG giả chỉ ở nhánh demo. | Bỏ/ẩn Radar khỏi trải nghiệm chính cho tới khi có nguồn hoạt động được kiểm chứng. Giữ nhập URL/extension. Không tự bật crawler/provider. |
| P1 | Simulation chấm từ khóa thành năng lực | interview-simulation.ts:130–196 đếm STAR/từ khóa/số, không đánh giá sự liên quan với câu hỏi; :259–276 gắn Ready/Strong Contender/High Risk. SimulationService:109 dùng cùng evaluator. UI còn hứa “95+” và chuẩn tuyển senior. | Giữ bài luyện, thời gian và lịch sử câu trả lời; bỏ phán quyết năng lực/đủ khả năng tuyển dụng và cam kết điểm mẫu. |
| P1 | Chat hứa điều khiển nhưng backend trả văn bản | ChatWidget.tsx:98 hứa Full Control/lên lịch/quản lý, :318 gợi ý sửa ghi chú. Live server.ts:1513–1555 chỉ đọc context, gọi responder và trả receipts:[]; chat-responder.ts:194–222 không thực thi action. | Bỏ lời hứa sửa/lên lịch, thu widget nổi về thao tác có ngữ cảnh. Giữ trợ lý đọc/tóm tắt có provenance; không tự nâng quyền. |
| P2 | Roadmap mẫu bị gọi là AI thích nghi | skill-roadmap.ts:344–394 luôn bốn giai đoạn 8/10/10/8 giờ; targetRole chủ yếu đổi nhãn. Fallback resource “[skill] Practical Architecture Guide” dẫn GitHub homepage:353. Nhãn “Bắt buộc” suy từ keyword trong ít nhất hai đơn/notes, không phải yêu cầu nhà tuyển dụng. Live RoadmapService:219 dùng generator này. | Bỏ adaptive/AI và tài liệu dựng tên. Giữ checklist/kế hoạch học người dùng sửa được; dùng tên nguồn/đường dẫn có thật. |
| P2 | ATS/trợ lý chi tiết và thư xin việc vượt quá dữ liệu | AiAssistantPanel.tsx:119 nói CV/JD nhưng ai-pro-service.ts:223 kiểm kỹ năng/bio profile, có điểm nền 25 và cộng tên/email/độ dài bio. Template cover letter:306 khẳng định thành tích/văn hóa công ty không có căn cứ. | Đặt tên đúng là đối chiếu keyword từ profile; hợp nhất entry ATS khi map đủ capability. Bỏ tuyên bố thành tích không có dữ liệu, giữ bản nháp chỉnh được. |
| P2 | Follow-up mẫu gắn nhãn AI/gửi | FollowUpSequencerModal.tsx:335 nói tạo lại với AI; follow-up-service.ts:179 gọi template follow-up.ts:196. “Ghi nhận đã gửi” là đúng: createLog chỉ lưu nhật ký email người dùng đã gửi bên ngoài. | Đổi entry “Gửi Follow-up” thành “Soạn Follow-up”, nút thành điền lại mẫu. Giữ copy và nhật ký thủ công; không quảng bá gửi tự động. |

## Những phần nên giữ

- Quản lý đơn, nguồn tin, CV/phiên bản đã dùng, lịch và việc tiếp theo.
- Nhập URL/extension và email với dữ liệu được review/xác nhận; không tự bịa trường thiếu.
- Kho CV, file parsing, diff, sửa, lưu và xuất thật.
- Phép tính thu nhập từ khoản đã xác nhận; bảng tự so sánh theo ưu tiên người dùng.
- Luyện trả lời và ghi chú phỏng vấn có ngữ cảnh; nhận xét phải mô tả đúng phương pháp.
- Mẫu thư/follow-up có chỉnh sửa và ghi nhận thủ công.
- Kết nối MCP có quản lý quyền: tính năng kỹ thuật này không tự động là slop; không thu hồi grant hoặc xóa token chỉ vì giảm giao diện.

## Ranh giới triển khai tiếp

User đã duyệt bỏ Dossier và audit; danh sách còn lại là kết quả audit để xếp vào các increment đã có, chưa ghi là đã sửa. Một số lỗi P0 nằm trong shared contracts/API, ngoài lane web hiện tại. Phải giao task contracts/API riêng trước khi thay đổi các boundary đó; không né lỗi bằng đổi test/hide UI hoặc sửa shared contract cùng commit web.

W2a đã chốt riêng a10775e (Company/Contacts). W2b vẫn cần hoàn thiện theo plan, có thể sửa vấn đề offer giả ngay trong increment Offer. F2/W3, phần F4/W4 và gate chung F5/W5 vẫn chưa hoàn tất. Không push/deploy/migrate hay ghi production.

## Cập nhật triển khai 2026-11-29

Nhóm P0 CV đã được xử lý qua task contracts a7da8bd, API 7fc605f và web a36d529. Không tự thêm kỹ năng/kinh nghiệm từ JD; phân tích không tự áp dụng gợi ý; UI tách xem trước/lưu và giữ nháp khi lưu lỗi. Báo cáo FOCUSED-CV-FACTS-20261129.md ghi kết quả kiểm thử/review và giới hạn.

Nhóm P0 email đã có contracts ed8fdba, API b30ebdb và increment web được review độc lập PASS: thư thiếu/mơ hồ dừng ở bước xác nhận; không tự đặt ngày hoặc lấy hồ sơ đầu tiên; API/demo đối chiếu lại danh tính trước cập nhật. UI giữ nháp, retry và biên nhận sau xác nhận. Báo cáo FOCUSED-EMAIL-REVIEW-20261129.md cùng manifest source ghi 107 contract test, 7 service test cô lập, 202 unit web, 35 E2E và 24 trạng thái responsive/axe. Không coi đây là idempotency server, full WCAG hoặc đã chạy integration PostgreSQL. Các mục P1/P2, W2b và những giai đoạn còn lại vẫn mở; chưa chạy check:all cuối chung, không tự sửa dữ liệu cũ và chưa push/deploy.

Nhóm Offer P1 đã có contracts 9dc88ad, API e62595b và web được review độc lập PASS trên source khóa: không tự đặt lương thị trường, thưởng, điểm môi trường hoặc đối thủ; dữ liệu thiếu vẫn là chưa xác nhận; so sánh không đủ điều kiện giữ mọi hàng nhưng không chọn bên thắng. Offer chuyển thành workspace đúng hồ sơ với guard nháp/request và bản đàm phán chỉ để sửa/sao chép. Báo cáo FOCUSED-OFFER-REVIEW-20261129.md và manifest 16 file ghi 119 contract test, 16 service test cô lập, 205 unit web, build pass và lượt cuối 62 E2E pass. Audit 42 trạng thái không overflow và không có axe violations riêng Offer; 12 trạng thái tối còn lỗi contrast ở shell chung, đang xử lý trong increment token riêng. Không coi đây là full-page WCAG pass, integration DB hoặc gate cuối hai plan; Tailor/Follow-up và các mục còn lại vẫn mở.

Shell token đã sửa riêng tại 269436f: topbar/bottom navigation dùng surface semantic, chữ trên accent dùng token phù hợp theme; 4 E2E và audit lại 42 trạng thái không còn axe violation toàn trang. Báo cáo FOCUSED-SHELL-COLORS-20261129.md vẫn ghi rõ giới hạn contrast và tổ hợp high contrast còn cần kiểm tra.

Tailor tiếp tục có API caf8d25 yêu cầu CV nguồn thực, bỏ nguồn giả; web được review độc lập PASS trên tám file khóa. Chọn CV và phân tích là thao tác rõ ràng, không lấy notes thay JD, đổi nguồn làm preview cũ hết hiệu lực, lưu tạo CV mới không phải master và giữ biên nhận. Build web, 210 unit và lượt cuối 80 E2E kết hợp pass; 49 trạng thái Tailor không overflow/axe violation nhưng đều còn color-contrast incomplete. Báo cáo FOCUSED-TAILOR-WORKSPACE-20261129.md và manifest 11 file ghi bằng chứng và giới hạn. Follow-up cùng các phần còn lại của hai plan vẫn mở; chưa chạy gate chung hoặc push/deploy.
