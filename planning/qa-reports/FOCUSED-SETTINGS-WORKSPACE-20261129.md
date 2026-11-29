# Tài khoản và cài đặt trong cùng workspace

Ngày: 2026-11-29. Increment F2/W3 giao diện. Bảo toàn dữ liệu, API và các luồng tài khoản hiện hữu.

## Thay đổi

- Gộp trang Tài khoản vào tab Hồ sơ của Cài đặt. Sidebar và menu mobile vẫn có điểm mở tài khoản/cài đặt; loại các đường tắt trùng tới CV, Pro, MCP và mật khẩu khỏi trang cũ. Giữ thông tin tài khoản/gói, hồ sơ ứng viên, quản lý Pro, MCP, bảo mật, đăng xuất, xuất dữ liệu, thùng rác, liên kết chia sẻ cũ, xác nhận xóa tài khoản và reset chỉ trong demo.
- Tab “Nâng cao” chỉ giới thiệu đã được bỏ; nội dung thật về nơi lưu dữ liệu chuyển vào Dữ liệu, còn kết nối đặt tại tab Kết nối. URL cũ `#account` được thay sang `#settings/profile`; `#settings/advanced` sang `#settings/data`, không thêm bước lịch sử trình duyệt. Tab đổi theo hash kể cả khi alias được mở ngay trong cùng phiên.
- Bỏ công tắc nhắc email, bản tin và tính năng mới vốn chỉ lưu trong localStorage mà không được tiêu thụ; mô tả đúng dịch vụ nhắc deadline hiện có và giới hạn phần chưa được cung cấp. Giá trị cũ localStorage không bị xóa. Không thêm chức năng email, API hay thay cấu hình server.
- Giữ cài đặt giao diện/trợ năng, CSV/JSON export, chia sẻ cũ, thùng rác và các luồng bảo mật hiện có. Không chuyển Import URL/CSV thành page: bước review CSV có bảng/scroll region riêng; CSV là luồng ngắn chọn file → review → xác nhận, còn Import URL là form theo bước có thể chỉnh/sửa trước khi lưu. Kế hoạch W3 cho phép giữ dialog nếu kiểm thử cho thấy phù hợp.

## Kiểm chứng

- Build web: PASS, log `F:/Temp/jobtrack-f2-final-build.log`.
- Web unit: 213/213 PASS trên 29 file, log `F:/Temp/jobtrack-f2-final-unit.log`.
- Playwright G3 navigation + G5 workspaces: 13/13 PASS, log `F:/Temp/jobtrack-f2-final-e2e.log`. Có regression cho chuyển URL cũ ngay khi đang ở tab Data. Vite in cảnh báo kết nối `/api/pro/status` tới mock port 64366 bị từ chối; các test trong lượt này vẫn pass, đây không phải xác minh status Pro live.
- Ảnh responsive từ E2E ở `apps/web/snapshots/g5/settings-390.png`, `settings-768.png`, `settings-1440.png`; đã kiểm tra trực quan ảnh 390px và 1440px.
- `git diff --check`: PASS. Frozen source manifest: `F:/Temp/jobtrack-f2-final-source.json`; reviewer độc lập sẽ kiểm lại digest và alias fix trước khi commit.

## Giới hạn

Không có tab Trợ giúp riêng trong app hiện tại; URL Nâng cao cũ sang Dữ liệu vì nội dung đó chỉ giải thích nguồn lưu trữ. Tab thông báo hiện báo giới hạn dịch vụ; điều khiển bật/tắt reminder cấp tài khoản, reminder phỏng vấn, newsletter và product news vẫn chưa được cung cấp. Đây chưa phải kết thúc F2/W3, F4/W4 hoặc gate F5/W5 chung. Không push/deploy, migration hay ghi production.
