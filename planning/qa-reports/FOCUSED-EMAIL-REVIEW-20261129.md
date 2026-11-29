# Email tuyển dụng: xác nhận thông tin trước khi cập nhật

Ngày 2026-11-29. Increment P0 trong AI-FEATURE-AUDIT-20261129.md, thuộc hai plan tinh gọn và workspace đã duyệt. Không viết lại G4/G6, không gọi provider, gửi email, tạo tài khoản hoặc ghi production.

## Phạm vi và hành vi

- Contracts ed8fdba: không tạo ngày thay thế, công ty/vị trí mẫu hoặc lấy hồ sơ đầu tiên theo tên công ty. Chỉ ghép một công ty và tên vị trí đầy đủ, duy nhất. Thiếu hoặc mơ hồ trả no_op; API apply validator từ chối. Giữ hậu tố chức danh như Backend Developer I/A.
- API b30ebdb: kiểm tra đề xuất trước khi kết nối transaction; kiểm tra quyền và khóa hồ sơ, đối chiếu lại công ty/vị trí trước mutation. Hồ sơ đổi danh tính trả 409 để phân tích lại. Không đổi quy tắc tiến triển trạng thái hiện có.
- Web: thư bắt đầu trống, mẫu chỉ điền khi chủ động chọn. Bỏ lời hứa AI tự cập nhật và phần trăm độ tin cậy không được hiệu chuẩn. Bước review hiển thị thông tin còn thiếu, lý do và hướng bổ sung thông tin đã kiểm chứng rồi phân tích lại; có điểm mở danh sách ứng tuyển trong tab mới để cập nhật đúng hồ sơ thủ công.
- Nút xác nhận chỉ bật khi validator chấp nhận. Phân tích/no_op không ghi dữ liệu. Ngày giờ hiển thị theo múi giờ đề xuất, không theo múi giờ trình duyệt. Quy tắc nhận diện hiện tại hiểu ngày giờ không có chỉ dấu múi giờ theo Asia/Ho_Chi_Minh; không hỗ trợ mọi định dạng quốc tế, nên có hướng dẫn kiểm tra với nhà tuyển dụng.
- Lỗi phân tích/áp dụng bền vững, giữ nội dung và hỗ trợ thử lại. Kết quả phân tích đến muộn không thay nội dung đã sửa. Guard chặn rời trang khi đang xử lý và xác nhận bỏ nháp khi chưa áp dụng.
- Sau áp dụng thành công, giữ trang với biên nhận và liên kết đúng hồ sơ. Đề xuất đã dùng không thể bấm lại hoặc phân tích lại nguyên thư trong cùng workflow; nút Xử lý email khác mở lượt mới.
- Demo kiểm tra lại danh tính và giữ quy tắc trạng thái như API. Giữ Radar và các control hiện có; tính trung thực của nguồn Radar là increment P1 riêng, chưa sửa trong task này.

## Bằng chứng trên source khóa

Manifest focused-email-source-20261129.json ghi SHA-256 của 11 file source/test, gồm hai contracts, ba API và sáu web. Controller là người ghi patch/commit; planner và reviewer chỉ đọc.

| Kiểm tra | Kết quả thực chạy |
| --- | --- |
| check:contract | 107 pass, 0 fail, 0 skip |
| build:api | Pass |
| email-ingest-honesty.test.ts, service thật với pool giả cô lập | 7 pass, 0 fail, 0 skip |
| test:web, 29 file | 202 pass |
| build:web | Pass |
| E2E email mới + G4 feature routes + G6 honesty | 35 pass, không retry |
| Audit sáu trạng thái × 320/390/768/1440 | 24 trạng thái, 0 overflow toàn trang, 0 axe violations |
| Independent review contracts/API | PASS, gắn manifest từng task |
| Independent review web | PASS trên đúng sáu hash source/test khóa, baseline b30ebdb |

Các ca mới kiểm tra thiếu công ty/vị trí/ngày, nhiều vị trí cùng công ty, hậu tố chức danh, lỗi và retry, response cũ, thay danh tính sau phân tích, cập nhật đúng hồ sơ thứ hai, không ghi trước xác nhận, khóa apply và điều hướng khi bận, success:false, receipt đã dùng, múi giờ trình duyệt khác đề xuất, hủy điều hướng, mẫu opt-in và tab Radar.

Log local: F:/Temp/jobtrack-email-contract-locked.log, jobtrack-email-api-build.log, jobtrack-email-api-honesty.log, jobtrack-email-all-web-unit.log, jobtrack-email-final-build.log, jobtrack-email-final-e2e.log. Audit/script: F:/Temp/jobtrack-email-audit.json và jobtrack-email-audit.cjs. Ảnh sáu trạng thái nằm tại F:/Temp/jobtrack-email-review/; đã xem blocked-390 và review-1440. Nội dung kiểm thử đều là fixture tổng hợp.

## Giới hạn và việc còn lại

- Chưa chạy bộ integration PostgreSQL hoặc check:all cuối chung cho hai plan. Việc sửa fixture API không được tính là đã chạy integration.
- Axe còn mục color-contrast incomplete ở textarea và gradient widget chat chung. Không coi 0 violations là chứng nhận WCAG; việc widget che nội dung ở một số vị trí cuộn thuộc F4/W4 còn lại.
- Chặn lặp ở receipt chỉ có hiệu lực trong workspace đang mở, không phải idempotency của server. Nếu response mất sau khi server đã lưu hoặc demo lỗi giữa hai bước lưu, trạng thái có thể chưa chắc chắn; UI yêu cầu kiểm tra hồ sơ trước thử lại, không hứa exactly-once. Không đổi schema/DTO hoặc thêm cơ chế idempotency ngoài phạm vi.
- Quy tắc trạng thái cũ được giữ: email không làm lùi Offer hoặc hồi sinh Rejected; một lịch được xác nhận vẫn có thể được thêm vào hồ sơ Rejected trong khi trạng thái giữ nguyên. Không tuyên bố task này đã thay quy tắc đó.
- Bộ nhận diện là heuristic, không xác minh nội dung thư hay danh tính người gửi và không đọc mọi định dạng ngày quốc tế. Review thủ công vẫn bắt buộc; không chuyển ngày trong quá khứ thành ngày tương lai.
- Không sửa dữ liệu email/CV đã lưu trước đây. Những mục P1/P2 của audit, W2b, F2/W3, F4/W4 và gate F5/W5 còn lại chưa được coi hoàn tất.
- Chưa push hoặc deploy. Các file preexisting và .gitignore ngoài task được giữ nguyên.
