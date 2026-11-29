# Follow-up: mẫu thư chỉ dùng thông tin đã cung cấp

Dependency contracts riêng cho W2b, baseline 784a9ce. Chỉ đổi câu chữ mẫu và render của generateFollowUpEmail; controller ghi patch, planner và reviewer đọc-only. Giữ nguyên DTO, template ID/stage/tone/name/wait days, cadence, log/event validation, API và schema.

Không tự kể đã làm dự án, đã nộp đơn vào một ngày, phỏng vấn hôm nay/vòng kỹ thuật, phù hợp hoàn toàn hoặc cần hỏi onboarding. Chỉ chèn vòng phỏng vấn, nội dung muốn trao đổi và ghi chú khi người dùng cung cấp chuỗi không trắng. Không tự đặt tên ứng viên. Tổ hợp stage/tone chưa có mẫu phù hợp dùng nội dung trung tính; ý định cảm ơn/bổ sung/offer do người dùng chọn được giữ. Phép chọn recommendedWaitDays giữ tương thích hành vi cũ, tách khỏi chọn câu chữ.

Render thay thế một lượt bằng callback, giữ nguyên dollar replacement syntax, dấu ngoặc kiểu placeholder và khoảng trắng trong dữ liệu người dùng. Nội dung người dùng được lặp lại, không phải được hệ thống xác minh. Ba placeholder tùy chọn trong template công khai nay là cả đoạn đã định dạng; API/demo caller được kiểm tra đều gọi generator. Không kết luận tương thích mọi consumer bên ngoài.

- TypeScript contracts build: PASS, F:/Temp/jobtrack-followup-contract-build.log.
- Contract tests: 124/124 PASS, F:/Temp/jobtrack-followup-contract-test.log. Năm test mới bao phủ 35 cặp status/tone, metadata/thời gian cũ, facts/blank/whitespace và literal substitution. Giữ nguyên test interpolation cũ.
- Independent review PASS trên follow-up.ts SHA-256 fa3f12a82614658beb06ed31aeb062569c2f439d26afbf61de4d59e6bfa4b24a và follow-up-truth.test.ts 26ae09803a94a827e4535bd8f2ef1b691200c6689a0523943ee662b9ad88fa60. Reviewer đọc source/diff/log, không tự chạy tests. Controller khóa và kiểm lại source trước stage.

Graph Tier 2, project F-Project-Job_Application_Tracker generation 2026-11-29T10:45:08Z; trace hai chiều generator tới API service/demo repository, kiểm coverage và đọc source trực tiếp cho phần đổi và tests bị excluded. Không đọc secrets hoặc chạy DB/provider.

Consumer web còn phải bỏ fallback tên demo và cập nhật assertion gợi ý cũ yêu cầu “24 giờ” sang bước kiểm tra thực tế trong increment web riêng. Chưa chốt Follow-up/W2b hoặc check:all cuối; không push/deploy.
