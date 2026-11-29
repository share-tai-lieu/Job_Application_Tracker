# CV: bảo toàn dữ kiện và xác nhận trước khi lưu

Ngày 2026-11-29. Increment xử lý nhóm P0 CV trong AI-FEATURE-AUDIT-20261129.md. Không thay toàn bộ hai plan thành trạng thái hoàn tất.

## Phạm vi và dependency

- Contracts: a7da8bd. May đo chỉ đổi tên phiên bản/vị trí mục tiêu, giữ nguyên tóm tắt, kinh nghiệm và kỹ năng. Các gợi ý X/Y/Z theo luật giữ nguyên câu gốc; câu hỏi hướng dẫn nằm ngoài nội dung CV. Keyword thiếu không được biến thành kỹ năng. Sửa thay thế chuỗi để giữ nguyên ký tự `$` và không sửa dây chuyền nội dung vừa chèn.
- API: 7fc605f. Hai đường lưu phân tích giữ nguyên CV đầu vào, kể cả khi gợi ý đầu tiên từ LLM chứa tuyên bố không có căn cứ. Chỉ applyRewrites với bản sửa được gửi rõ ràng mới thay nội dung tổng hợp. Không đổi schema, migration hoặc quyền dữ liệu.
- Web: không tự chọn/gán gợi ý; thẻ chỉ đổi nội dung đang xem. Chỉnh sửa và xác nhận áp dụng là thao tác riêng. Keyword chỉ dùng đối chiếu. Xem trước không gọi lưu; lưu lỗi giữ nháp, có thử lại và chặn gửi lặp. Không báo đã lưu local khi thực tế lỗi; demo cũng truyền lỗi ghi storage.
- JD chỉ lấy từ jobDescription đã có hoặc người dùng nhập, không dựng từ notes/URL. Làm mới danh sách không ghi đè form. Liên kết tới đơn thiếu có trạng thái khôi phục thủ công. File/phân tích đến muộn không ghi đè dữ liệu mới; phân tích lại có xác nhận và kiểm phiên bản nháp.
- Dùng guard dirty/busy hiện có, không thay root router. Sửa reflow phần review/preview và tương phản bằng token chung. Nhóm nút cuối có khoảng trống để không bị widget nổi che.

## Kiểm chứng

| Gate | Kết quả và giới hạn |
| --- | --- |
| npm run check:contract | 100/100, 0 skip; log F:/Temp/jobtrack-cv-contract-check.log |
| npm run build:api | PASS; F:/Temp/jobtrack-cv-api-build.log |
| Kiểm thử dịch vụ API không DB | 4/4; actual service với fake pool, gồm LLM/rules chưa được nhận, giữ source, literal edit và ownership; F:/Temp/jobtrack-cv-api-honesty.log |
| npm run test:web trên source cuối | 197/197, 29 file; F:/Temp/jobtrack-cv-unit-locked.log |
| npm run build:web trên source cuối | PASS; F:/Temp/jobtrack-cv-build-locked.log; thời gian build này không phải benchmark gate cuối |
| E2E cuối | 28/28: 12 ca CV mới, 3 ATS, 13 route G4; F:/Temp/jobtrack-cv-web-final.log |
| Audit giao diện | Input/review/lỗi lưu/preview × 320/390/768/1440 = 16 trạng thái; không overflow toàn trang, 0 axe violations; F:/Temp/jobtrack-cv-audit.json |
| Ảnh | F:/Temp/jobtrack-cv-review/{input,studio,save-error,preview}-{width}.png; đã xem ảnh preview và reviewer xem thêm studio/lỗi lưu |
| Review độc lập | cv_contract_review: PASS riêng contracts, API, web; đối chiếu hash đúng nội dung ở mỗi giai đoạn; manifest tổng hợp kèm báo cáo |

E2E phát hiện và đã sửa: locator mơ hồ phải scope theo header/footer; phần review tràn ở 320/390; nút cuối bị widget che; tương phản tab/nhãn thấp. Không dùng force, bỏ assertion hoặc xóa comment để làm xanh. Review phát hiện mất nháp nếu phân tích lại cùng source trong khi sửa review cũ; đã sửa và có test hồi quy.

Audit dùng trình duyệt headless riêng trên demo local, fixture tổng hợp, không gọi provider trả phí hoặc thao tác production. Axe vẫn có kết quả contrast incomplete cho gradient widget/placeholder/textarea/toast; không coi số 0 violations là chứng nhận WCAG đầy đủ.

## Phần chưa hoàn tất

- Chưa chạy lại bộ API có DB hoặc check:all sau increment này. Ca integration hiện có được sửa assertion theo việc không chèn keyword và đã review source, không được ghi là đã chạy.
- Gợi ý LLM vẫn có thể sai; UI yêu cầu người dùng xem/chỉnh/xác nhận, không tuyên bố máy đã xác thực kinh nghiệm. Chưa có đánh giá holdout mô hình.
- Các bản CV đã lưu trước đây không bị tự sửa/xóa. generateResumeDiff có rủi ro cũ khi một người làm nhiều vai trò tại cùng công ty; chưa sửa trong task bảo toàn source này.
- Email tự dựng lịch/ghép nhầm đơn là task tiếp theo. Offer, W2b và các phần F2/W3/F4/W4/F5/W5 vẫn còn; không lấy kiểm thử cũ thay cho gate cuối.
- Không push, deploy, migration, thanh toán, đọc dotenv hay ghi dữ liệu production. .gitignore và mọi file untracked có sẵn được bảo toàn.
