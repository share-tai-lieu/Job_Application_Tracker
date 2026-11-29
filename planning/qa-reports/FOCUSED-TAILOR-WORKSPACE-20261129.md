# Tailor workspace có CV nguồn rõ ràng

Increment W2b trên baseline caf8d25, sau task API yêu cầu CV nguồn thực. Controller ghi patch và commit; planner/reviewer chỉ đọc. Source manifest: focused-tailor-source-20261129.json gồm ba file API đã commit và tám file web được khóa cho increment này.

## Hành vi đã sửa

- Tailor mở thành workspace đúng hồ sơ, có URL cho panel và CV nguồn; refresh/back trực tiếp có fallback an toàn. Trở về từ Detail giữ tab, vị trí cuộn và focus nút mở công cụ.
- Người dùng chọn CV rõ ràng; không tự chọn CV đầu tiên. JD chỉ lấy từ trường mô tả công việc, không lấy ghi chú thay thế. Thiếu JD/CV hoặc hồ sơ đã thay đổi/xóa thì dừng thao tác với thông báo rõ ràng.
- Đổi nguồn hoặc retry thư viện không tự phân tích và không ghi đè nháp. Kết quả cũ được đánh dấu hết hiệu lực; phản hồi đến muộn sau thay đổi nguồn không được áp dụng. Có guard nháp, request và thao tác lặp.
- Giữ nguyên summary, experiences và skillGroups của CV nguồn. Keyword thiếu là gợi ý để xem xét, không trở thành kỹ năng hay kinh nghiệm đã có. Điểm thiếu hiển thị chưa đủ dữ liệu; chênh lệch điểm không được trình bày như xác suất tuyển dụng.
- Lưu chỉ khi người dùng chủ động xác nhận bản xem trước còn hiệu lực, tạo CV mới không phải master. Biên nhận gắn với bản xem trước chặn tạo lại trong workspace; không fetch lại danh sách sau lưu. Lỗi đọc thư viện về sau không bị báo thành lỗi lưu. Chưa có idempotency phía server.
- Clipboard được chờ và xử lý lỗi; nháp vẫn có thể sao chép thủ công. Demo giữ nguyên danh sách rỗng đã lưu; dữ liệu thư viện hỏng báo lỗi và không bị tự thay bằng mẫu. ID thiếu không fallback sang CV khác.
- CSS dùng semantic tokens hiện có, phần nội dung cuộn theo trang và co giãn ở màn nhỏ. Không thêm dependency, API/DTO/schema, migration hoặc lưu nháp nhạy cảm mới.

## Kiểm chứng trên source đã khóa

- Build web, bao gồm TypeScript: PASS, log F:/Temp/jobtrack-tailor-web-build.log.
- Unit web: 210/210, 29 file, log F:/Temp/jobtrack-tailor-web-unit.log.
- Tailor E2E mới: 14/14, log F:/Temp/jobtrack-tailor-web-e2e.log.
- Lượt cuối E2E kết hợp: 80/80 trong 2.3 phút, gồm Tailor 14, Offer 14, Company/Contacts 8, shell colors 4, G4 routes 13, G6 honesty 13 và Coach 14. Log F:/Temp/jobtrack-tailor-final-e2e.log. Một suite chạy trên demo cô lập, không ghi production.
- Lượt Tailor đầu có hai assertion đếm request chưa tính React StrictMode. Test được sửa để đo số đọc trước/sau thao tác và vẫn xác minh retry tăng đúng một lần, lưu không fetch lại danh sách. Không dùng retry hoặc bỏ assertion để làm xanh.
- Audit 49 trạng thái: bảy trạng thái input/library error/diff/preview/keywords/receipt/stale, với light 320/390/768/1440, light 1440 CSS zoom 2, dark 390/1440. Không horizontal overflow toàn trang và không axe violation toàn trang. Cả 49 trạng thái có color-contrast incomplete: chưa phải full contrast hay WCAG pass. CSS zoom không thay thế kiểm thử browser zoom thực. Script/log/JSON ở F:/Temp/jobtrack-tailor-audit.cjs, .log và .json.
- Controller đã xem ảnh receipt-390-zoom1-dark.png và preview-1440-zoom1-light.png trong F:/Temp/jobtrack-tailor-review/. Nội dung đọc được và không bị cắt trong hai ảnh này; không tuyên bố đã xem thủ công mọi ảnh.

Review độc lập PASS trên tám hash web trong F:/Temp/jobtrack-tailor-web-frozen.json, cùng các hash được lưu trong manifest của báo cáo. Reviewer kiểm route, danh tính nguồn, giữ facts, draft/request guard, biên nhận, master, clipboard và demo empty/corrupt; đọc log build, 210 unit và 14 E2E. Lượt 80 E2E còn chạy khi reviewer đọc, nên reviewer không dùng nó làm bằng chứng; controller đã xác nhận terminal 80/80 sau đó, không đổi source.

## Giới hạn và phần còn lại

Chưa chạy integration PostgreSQL hoặc check:all cuối hai plan. Không autosave nháp, không hứa khôi phục nháp sau reload, không xác minh gửi dữ liệu ngoài ứng dụng hoặc thanh toán. Chưa chốt toàn bộ W2b: Follow-up còn cần sửa mẫu thư và chuyển workspace. F2/W3, F4/W4, các mục AI audit còn mở và gate F5/W5 vẫn tiếp tục. Không push/deploy/migrate hoặc ghi production.
