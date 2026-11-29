# Tailor API yêu cầu CV nguồn thực

Dependency riêng của W2b, sau shell 269436f. Controller ghi patch; planner/reviewer chỉ đọc. Không đổi DTO, schema, migration, API route hoặc quyền sở hữu.

- Khi không có CV nguồn, trả 422 invalid_request với hướng dẫn chọn CV; bỏ CV giả có kinh nghiệm/kỹ năng phần mềm. Giữ thứ tự nguồn hiện có: resumeId của đúng owner, baseResume có tên, master mới nhất của đúng owner.
- ID chỉ định bị thiếu/xóa/thuộc owner khác vẫn trả 404, không thử master thay thế. CV hợp lệ có phần nội dung rỗng vẫn rỗng. Nội dung JD không trở thành kinh nghiệm/kỹ năng ứng viên.
- Giữ ensureTable hiện có; không tuyên bố service không có DDL. Kiểm thử dùng pool giả, không kết nối hoặc ghi DB thực.
- Sửa assertion integration cũ đòi tạo factual diffs: kiểm tra bằng nhau chính xác cho summary, experiences, skillGroups và zero factual diffs; giữ các assertion target/coverage/score cũ. Chưa chạy integration PostgreSQL.

Build API pass. Bốn file test service cô lập chạy trực tiếp bằng node --test: 24 pass, gồm Tailor mới 8, Offer 5, email 7, optimizer 4; không fail/skip. Fake pool Tailor từ chối mọi SQL ngoài initialization và owner-filtered source SELECT. Có ca master khác owner, nonmaster không được tự chọn, explicit missing/foreign ID, giữ nguồn không bị thay đổi qua nested output edit.

Review độc lập PASS trên ba SHA-256:

- services/resume-service.ts: af7c9790ea4cb86e0ec425df05d3f0568dd5f69ad3cb4be1dcbaf50f2f657a21
- resume.test.ts: 2b158128d8924de7d885e9ae67f0ec74e704e89d7fd032959cbe6914eee50f1a
- resume-tailor-honesty.test.ts: 219047b72ddd390c6e92ef9ec7bbc32d138da69acdbe546a53344a61ff50e91a

Logs local: F:/Temp/jobtrack-tailor-source-api-build.log, jobtrack-tailor-source-api-test.log. Manifest: F:/Temp/jobtrack-tailor-source-api-frozen.json. Reviewer đọc log, không tự chạy lại; controller xác nhận kết quả thực.

Giới hạn: validator baseResume hiện chỉ cast Partial, chưa deep-validate toàn bộ arrays; không thêm hành vi validation mới trong bản sửa fallback này. Web Tailor/demo parity, Follow-up và các gate chung vẫn đang tiếp tục. Không push/deploy hoặc chạy migration.
