# Offer: dữ liệu xác nhận và workspace theo hồ sơ

Ngày 2026-11-29. Increment W2b và P1 của AI-FEATURE-AUDIT-20261129.md. Controller giữ quyền ghi duy nhất; planner và reviewer chỉ đọc. Không gọi provider, gửi email, tạo tài khoản, thanh toán hoặc ghi production.

## Phạm vi và hành vi

- Contracts 9dc88ad: bỏ mức lương thị trường, thưởng, điểm môi trường và offer đối thủ điền sẵn. Khoản chưa biết được giữ trong unconfirmedFields, không được nâng thành số liệu đã xác nhận khi serialize rồi tính lại. Điểm tổng hợp chỉ có khi người dùng cung cấp đủ sáu đánh giá cá nhân; uy tín doanh nghiệp không được tự suy ra hoặc dùng để cộng điểm.
- API e62595b: ba thao tác tính, so sánh và soạn mẫu đi qua validator chung; giữ nguyên trường người dùng xác nhận. Không thay DB, quyền gói, thanh toán hoặc provider. Bộ kiểm thử service cô lập chặn truy cập pool ngoài dự kiến.
- Web: Offer là workspace riêng tại #f/offer?appId=...&panel=breakdown|factors|compare|negotiate, khác Decision Matrix. Mở từ đúng hồ sơ, giữ return tab/scroll/focus qua reload và Back. URL thiếu hoặc hồ sơ không ở trạng thái Offer không lấy hồ sơ đầu tiên làm thay thế.
- Tiền tệ, năm khoản tiền, bảy lựa chọn tự đánh giá và lương mong muốn bắt đầu trống. Lương chuỗi trong hồ sơ chỉ hiện như nguồn để xác nhận lại, không tự chuyển thành lương tháng gross. Chỉ tính, so sánh hoặc tạo mẫu khi bấm nút tương ứng.
- Kết quả thiếu khoản ghi rõ tạm tính. So sánh giữ mọi hàng kể cả khác tiền tệ hoặc chưa đủ dữ liệu và không tự xếp hạng/chọn bên thắng. Điểm là đánh giá cá nhân với hồ sơ trọng số được nêu rõ, không phải điểm AI hoặc bằng chứng về doanh nghiệp.
- Đàm phán là mẫu có thể sửa và sao chép, không gửi email. Chỉ đề cập offer khác khi có hồ sơ thật, kết quả so sánh hiện tại, số liệu đầy đủ, cùng tiền tệ và xác nhận riêng của người dùng. Không tự điền kinh nghiệm, thành tích hoặc cam kết nhận việc.
- Giữ nháp khi lỗi và xác nhận trước khi thay phần thư đã sửa. Kết quả đến muộn sau thay đổi đầu vào/danh tính/trạng thái bị loại; request mới và rời trang bị chặn trong lúc xử lý. Hồ sơ đổi hoặc bị xóa vẫn giữ nháp để xem, nhưng không cho tạo yêu cầu mới. Lỗi clipboard không báo đã sao chép.
- CSS Offer chỉ dùng token hiện có. Sửa nền và chữ của control cho chế độ tối; bảng so sánh cuộn ngang trong region có nhãn, không làm tràn toàn trang.

## Bằng chứng

Manifest focused-offer-source-20261129.json khóa SHA-256 của 16 file contracts/API/web/test. F:/Temp/jobtrack-offer-web-frozen.json khóa riêng tám file web/test.

| Kiểm tra | Kết quả thực chạy |
| --- | --- |
| check:contract | 119 pass, 0 fail/skip, source giữ đúng hash của task contracts |
| build:api | Pass trên task API |
| Service cô lập Offer/email/CV | 16 pass, gồm năm ca Offer, source API giữ đúng hash |
| test:web | 205 pass, 29 file |
| build:web, gồm tsc -b | Pass |
| Offer mới và Company/Contacts regression | 22 pass, không retry |
| G4 routes, G6 honesty, Coach regression | 40 pass, không retry |
| Chạy lại chung trên source web khóa cuối | 62 pass, không retry |
| Responsive và axe | 42 trạng thái: sáu trạng thái tại 320/390/768/1440 sáng; sáu trạng thái CSS zoom 2 tại 1440; sáu trạng thái tối tại 390/1440 |
| Toàn trang | 0 horizontal overflow; 30 trạng thái sáng không axe violations; 12 trạng thái tối còn lỗi contrast ở shell chung |
| Riêng Offer workspace | 0 axe violations trong cả 42 trạng thái; kiểm tra computed opaque text/background cho control/nút/bảng có tỉ lệ thấp nhất 4.8396:1 |
| Review contracts/API | PASS trên manifest riêng, đã tạo commit cục bộ |
| Review web | PASS trên đúng tám hash source/test, gồm CSS cuối 6928f183; không mở rộng kết luận sang shell chung |

Ca Back trực tiếp ban đầu có fixture sai: chuyển hash trong tab có lịch sử không mô phỏng mở URL trực tiếp. Đã dùng tab mới và giữ assertion fallback về danh sách; lượt chạy sau pass. Không xóa assertion, dùng first() hoặc retry để che lỗi.

Log local: F:/Temp/jobtrack-offer-contract-final.log, jobtrack-offer-api-build.log, jobtrack-offer-api-honesty.log, jobtrack-offer-web-unit.log, jobtrack-offer-web-build.log, jobtrack-offer-web-e2e.log, jobtrack-offer-web-regression.log, jobtrack-offer-final-e2e.log. Reviewer kiểm tra hai bộ 22 + 40 trước khi bộ chạy lại chung kết thúc; controller xác nhận terminal 62 pass sau đó, không đổi source. Audit/script: F:/Temp/jobtrack-offer-audit.json và jobtrack-offer-audit.cjs. Ảnh tại F:/Temp/jobtrack-offer-review/. Đã xem negotiation-390 sáng/tối và mixed-comparison-1440 sáng. Dữ liệu đều là fixture tổng hợp.

## Giới hạn và việc còn mở

- Chưa chạy integration PostgreSQL hoặc check:all cuối chung. Việc sửa fixture integration không được tính là đã chạy DB test.
- Không coi scoped axe pass là full-page WCAG pass: dark shell còn breadcrumb, demo-label, skip-link; widget chat/bottom nav dùng màu nền sáng kế thừa. Giữ việc sửa shell trong increment token/overlay chung kế tiếp. Axe còn color-contrast incomplete cho textarea, gradient chat và ô bảng nằm ngoài vùng cuộn; computed opaque pairs là bằng chứng bổ sung có phạm vi, không thay kiểm tra toàn bộ WCAG.
- CSS zoom 2 kiểm tra reflow, không phải thao tác zoom giao diện trình duyệt thực. Chưa hoàn tất gate keyboard chung và bundle/build baseline cuối hai plan.
- Nháp chỉ ở bộ nhớ; có guard khi rời hoặc reload, không tuyên bố autosave. Reload tự nguyện có thể bỏ nháp, chỉ URL/context được phục hồi.
- Thưởng, ESOP và phụ cấp là số người dùng nhập, không xác minh nghĩa vụ chi trả. Không có dữ liệu khảo sát thị trường, quy đổi ngoại tệ, xác minh doanh nghiệp hoặc khuyến nghị nhận việc.
- Legacy DTO vẫn có annualGuaranteed; UI gọi đúng là phần lương/phụ cấp quy ra năm và nêu rõ không xác nhận bảo đảm chi trả. Chưa di chuyển hoặc xóa dữ liệu người dùng cũ.
- Tailor/Follow-up W2b, F2/W3, các mục AI audit còn lại, F4/W4 và F5/W5 chưa hoàn tất. Chưa push/deploy.
