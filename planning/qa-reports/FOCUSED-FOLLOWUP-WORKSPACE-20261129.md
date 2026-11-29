# Follow-up workspace: verified facts, explicit copy, manual log

Ngày: 2026-11-29. Increment Follow-up của W2b, sau contract commit `f75892e`. Chỉ phạm vi web và demo repository; không đổi API/DTO hoặc gửi email.

## Thay đổi

- Follow-up từ chi tiết đơn mở workspace có URL riêng, định danh hồ sơ, điều hướng panel Soạn thư/Nhật ký, back an toàn, tiêu đề và focus phù hợp. Ứng dụng chỉ bật tạo mẫu/ghi nhật ký khi đúng hồ sơ còn tồn tại và giữ điều kiện trạng thái cho phép.
- Không tự tạo nội dung khi mở màn; tên ứng viên, người nhận, vòng phỏng vấn và các tình tiết tùy chọn để trống cho đến khi người dùng nhập. Nút điền mẫu là thao tác chủ động; đổi lựa chọn không âm thầm thay văn bản. Người dùng xem/sửa nội dung rồi tự sao chép qua ứng dụng email.
- Ghi nhật ký chỉ khả dụng qua bước xác nhận riêng sau khi người dùng khai đã gửi bên ngoài JobTrack. Biên nhận được mô tả là ghi nhận thủ công, không chứng minh email đã gửi/được nhận. Không có gửi hoặc lên lịch gửi email từ màn này.
- Lỗi tải, thử lại, lỗi dữ liệu demo hỏng, hồ sơ thiếu/xóa, phản hồi bất đồng bộ cũ, sao chép và điều hướng khi có thao tác đang chạy có trạng thái rõ ràng. Dữ liệu demo hỏng không bị thay bằng danh sách rỗng hoặc ghi đè.
- Màn rộng đã được chuyển khỏi dialog dài sang page workspace. Kiểu điều khiển, trường dài và nội dung thư có quy tắc responsive/wrapping.

## Kiểm chứng

- Build web: PASS, log `F:/Temp/jobtrack-followup-final-build.log`.
- Web unit: 213/213 PASS trên 29 file, log `F:/Temp/jobtrack-followup-final-unit.log`.
- E2E Follow-up và regression liên quan: 94/94 PASS, log `F:/Temp/jobtrack-followup-final-e2e.log`; bao gồm Follow-up, Tailor, Offer, Detail context, shell colors, G4 routes, G6 feature honesty và Coach.
- Responsive/axe: 49 trạng thái (input, history error, draft, confirmation, receipt, history, receipt-history error tại 320/390/768/1440 light, 1440 CSS zoom 2 light, 390/1440 dark). Không có horizontal overflow toàn trang; axe không báo violation. Contrast audit chưa hoàn tất ở cả 49 trạng thái, vì vậy đây không phải xác nhận WCAG/độ tương phản đầy đủ. CSS zoom không thay thế zoom trình duyệt thật.
- Ảnh audit lưu tạm tại `F:/Temp/jobtrack-followup-review/`; đã xem trạng thái confirmation 390px dark và history 1440px light.
- Independent read-only review: PASS trên đúng 8 file source/test đã khóa; reviewer xác nhận SHA-256 manifest khớp trước khi review. Reviewer không chạy kiểm thử; log trên là lượt chạy của controller.

## Phạm vi còn mở

Đây chỉ là hoàn tất UI Follow-up. Chưa chạy `check:all` hoặc gate cuối của các kế hoạch; F2/W3, AI feature audit/F4-W4 và các hạng mục F5/W5 còn lại tiếp tục. Không push/deploy, migration hoặc ghi production.
