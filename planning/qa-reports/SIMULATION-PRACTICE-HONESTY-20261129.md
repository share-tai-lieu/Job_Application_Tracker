# Luyện phỏng vấn — kiểm thử và review UI

Ngày: 2026-11-29. Increment F4 trên base `a926945`.

## Thay đổi

- Đổi nhãn tính năng thành luyện tập với câu hỏi mẫu; nói rõ câu hỏi là template và không do AI tạo.
- Bỏ điểm heuristic, rubric điểm, xếp loại sẵn sàng, nhận xét được suy ra từ từ khóa và câu trả lời mẫu có thành tích/số liệu tạo sẵn khỏi giao diện.
- Giữ lựa chọn cấu hình, đồng hồ, lưu câu trả lời, lịch sử theo câu hỏi và thời lượng; thay nhận xét máy tạo bằng các câu hỏi để người dùng tự rà soát.
- Phần tổng kết nay chỉ mô tả số câu trả lời đã lưu và lịch sử buổi luyện.

## Kiểm chứng

- `npm run build:web`: PASS.
- `npm run test:web`: 213/213 PASS trên 29 file.
- Playwright `simulation-honesty.spec.ts`: 1/1 PASS; tạo buổi luyện demo, lưu ba câu trả lời và xác nhận lịch sử hiển thị mà không có điểm/xếp loại.
- Playwright `g6-feature-honesty.spec.ts` + `g4-feature-routes.spec.ts`: 26/26 PASS trước chỉnh copy cuối; sau chỉnh copy đã chạy lại build, unit và E2E mới.
- `git diff --check`: PASS.
- Review độc lập trên digest source cuối: PASS, không có finding chặn.

Playwright ghi cảnh báo kết nối `/api/pro/status` tới mock port 64366 bị từ chối; các bài test vẫn PASS. Lượt này không xác minh trạng thái Pro live.

## Giới hạn phạm vi

Giao diện không trình bày các trường điểm, xếp loại hoặc câu trả lời mẫu. API và bản ghi lưu trữ vẫn chứa các trường điểm/xếp loại do logic hiện có tạo ra; không thay đổi contract, API, database hay business logic trong increment UI này. Review chỉ chứng nhận ba file giao diện/test trong manifest đã kiểm tra, không chứng nhận API hoặc dữ liệu lưu trữ.

Đây là một increment trong F4, không phải nghiệm thu F4/F5 hay toàn bộ plan. Chưa chạy `check:all`, gate cuối responsive/a11y/bundle, push hoặc deploy.