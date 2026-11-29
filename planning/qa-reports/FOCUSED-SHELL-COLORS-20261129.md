# Đồng nhất màu shell ở chế độ sáng và tối

Increment riêng sau Offer web 2f33ef1, trong yêu cầu token màu thống nhất và gate accessibility còn mở. Không đổi layout hoặc logic. Controller là người ghi duy nhất.

## Thay đổi

- Nền topbar và bottom-nav chuyển từ white cố định sang color-background-surface. Ở chế độ sáng giữ nguyên màu trắng; ở chế độ tối dùng cùng surface với sidebar.
- Skip link dùng semantic token color-text-on-accent: trắng ở chế độ sáng và màu body tối trên accent sáng ở chế độ tối. Giữ vị trí focus, keyboard và outline hiện có.
- Không đổi màu active/hover của navigation hoặc tự sửa từng nhãn để che lỗi nền.

## Kiểm chứng

- Bốn E2E mới pass: 390/1440 × sáng/tối, mỗi ca kiểm tra dashboard, applications, settings và Offer; đo nền semantic, contrast chữ ít nhất 4.5:1, không overflow và Enter trên skip link đưa focus tới main.
- Audit lại sáu trạng thái Offer tại 320/390/768/1440 sáng, CSS zoom 2 tại 1440 sáng, 390/1440 tối: 42 trạng thái, 0 overflow toàn trang, 0 axe violations toàn trang. Đây là kiểm tra lại đúng lỗi shell tìm thấy trong increment Offer trước đó.
- build:web pass, gồm tsc -b. Các cảnh báo use client của lucide không làm build thất bại.
- Manifest F:/Temp/jobtrack-shell-colors-frozen.json khóa hai file source/test; review độc lập PASS trên đúng hai hash, không có blocking findings.

Source hashes: jobtrack.css e607d4e37af0ebb439352980ab9dc8b59f3019f800139346acd1f0eaae9fe8ab; shell-colors.spec.ts 162fcdf2381337bbaed081ab26b91f6799ca04db06e0ff04381e6bfbf3896ddc.

Logs: F:/Temp/jobtrack-shell-colors-e2e.log, jobtrack-shell-colors-audit.log, jobtrack-shell-colors-build.log. JSON kết quả mới được lưu riêng tại F:/Temp/jobtrack-shell-colors-audit.json. Ảnh mới tại F:/Temp/jobtrack-offer-review/; các ảnh cùng tên được tạo lại sau sửa shell, không dùng làm ảnh trước sửa.

## Giới hạn

- Bộ 62 E2E Offer/routes/Coach đã pass trước sửa shell, không tính bốn ca mới thành 66 ca chạy chung. Không chạy lại check:all trong increment CSS nhỏ này; gate cuối hai plan vẫn còn.
- Axe vẫn có incomplete contrast với gradient chat/textarea/ô bảng ngoài vùng cuộn; không coi 0 violations là chứng nhận WCAG đầy đủ. CSS zoom không thay kiểm thử zoom trình duyệt thực.
- Dark cộng tùy chọn high-contrast còn override muted bằng màu tối cố định trong Settings; sẽ xử lý cùng F2/Giao diện. Không ghi đã pass tổ hợp đó.
- Không sửa .gitignore, dependency, lockfile, dữ liệu hoặc production. Chưa push/deploy.
