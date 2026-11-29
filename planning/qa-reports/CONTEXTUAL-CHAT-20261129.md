# Trợ lý Chat theo ngữ cảnh — kiểm thử và review

Ngày: 2026-11-29. Increment F4 Chat UI trên base `bab0ca8`.

## Thay đổi

- Gỡ nút trợ lý nổi toàn cục; mở trợ lý từ menu Công cụ, trang Ứng tuyển và trang Chi tiết hồ sơ.
- Thay tuyên bố “Full Control” và các lời mời giao việc bằng mô tả tra cứu/gợi ý, không tự thay đổi hồ sơ hay đặt lịch.
- Bỏ refresh hồ sơ sau mỗi câu trả lời vì chat không thực hiện mutation.
- Bỏ `aria-modal` khỏi panel không modal; khôi phục focus về nút mở, hoặc về nút avatar sau khi menu mobile đã đóng.
- Nhãn nút trên trang Chi tiết không hứa ngữ cảnh hồ sơ đang xem vì API chat hiện tại không nhận application context.

## Kiểm chứng

- `npm run build:web`: PASS.
- `npm run test:web`: 213/213 PASS trên 29 file.
- Playwright `contextual-chat.spec.ts`: 1/1 PASS; kiểm tra không còn FAB trên Dashboard, mở từ Ứng tuyển/menu mobile/Chi tiết, copy chỉ đọc và focus sau khi đóng.
- Playwright `g3-navigation.spec.ts` + `g5-workspaces.spec.ts`: 13/13 PASS.
- `git diff --check`: PASS.
- Review độc lập trên source digest đã khóa: PASS, không có finding chặn.

Playwright demo ghi cảnh báo kết nối `/api/pro/status` tới mock port 64366 bị từ chối. Các test liên quan vẫn PASS; lượt này không xác minh trạng thái Pro live.

## Phạm vi

Không thay API, DTO, dữ liệu hoặc quyền MCP. Đây là phần Chat UI trong F4, không phải nghiệm thu toàn bộ F4/F5 hay toàn bộ plan. Chưa chạy `check:all`, gate cuối G7 mới, hoặc push/deploy.