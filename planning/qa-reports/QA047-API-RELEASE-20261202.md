# QA-047 — Phát hành bản sửa chống ghi lùi ngày, 2026-12-02

> Cập nhật vòng đời sau phát hành: [container rollback cũ đã được gỡ an toàn](QA047-ROLLBACK-RETIREMENT-20261202.md), chỉ còn một container mang nhãn service api. Image cũ vẫn được giữ. Phần bên dưới giữ snapshot lúc phát hành; hướng dẫn dùng container rollback cũ được thay bằng runbook tái tạo trong báo cáo cập nhật.

Baseline tài liệu `52e10c2cec9b090a6be42936be2a95b87bdfa123`. [Dữ liệu kiểm chứng](QA047-API-RELEASE-20261202.json). API đã triển khai và kiểm tra sau phát hành thành công; nghiệm thu bằng chứng cuối PASS; commit tài liệu còn pending tại thời điểm chốt báo cáo này.

## Kết quả vận hành

Container API mới `eeea5a1251fd94fdc94b38a53dd678800284950e8ff3583c01052c6142b354de` chạy image `sha256:01b91b309e42f5132292f376893e0c8cce813994c5e38c8319f5328eae2f5472`. Source ContactService có SHA-256 `82ee73bb3870135df00ff318395412ba012f0051773d7f59fcfb24a15064651f`, xác nhận trực tiếp trong container đang chạy. Image kế thừa image cũ đã khóa ID, thêm đúng một COPY cho một file; thay đổi duy nhất là `$1` thành `GREATEST(last_contacted_at, $1::timestamptz)` trong câu lệnh cập nhật khi tạo tương tác. Điều kiện owner và các byte source khác giữ nguyên. Quyền, UID/GID của file giữ nguyên; không cài dependency hoặc rebuild toàn bộ repository HEAD.

Health và readiness trả200 cả trong API lẫn qua web proxy. Container hiện tại có0 restart tại lượt kiểm tra mới. Environment fingerprint khớp trước phát hành; không ghi giá trị credential ra file/log/commit. Command, entrypoint, working directory, healthcheck, logging, restart policy và các cấu hình khác giữ nguyên. Engine chuẩn hóa duy nhất `OomKillDisable` từ null chưa đặt thành false; khác biệt này đã được kiểm tra riêng và công bố, các field khác so sánh chặt. IP `172.18.0.2` và alias `api`/`jobtrack-api` được giữ để web nginx tiếp tục gọi đúng upstream.

Lượt kiểm tra mới lúc `2026-12-02T05:21:12.518Z` dùng kết nối chỉ đọc mới: **17 liên hệ,14 tương tác,0 candidate ghi lùi**. Toàn bộ hash hàng CRM, schema và lịch sử migration khớp snapshot chụp ngay trước cutover. Không ghi dữ liệu vận hành hoặc chạy migration vận hành. Web và hai container PostgreSQL vẫn giữ nguyên ID/thời điểm khởi động. Phần [phục hồi lịch sử](QA047-HISTORICAL-RECOVERY-20261202.md) đã hoàn tất trước đó; chốt phòng tái phát nay đã có trong API đang hoạt động. Phạm vi QA-047 này đã hoàn thành ở nguồn/API được audit, không chứng nhận mọi deployment hoặc toàn dự án0 lỗi.

## Kiểm chứng và các lần thử được giữ lại

- Ba kiểm tra service chạy bằng image mới, network none, không kết nối database.

- Bảy ca PostgreSQL18 riêng chạy chính câu lệnh lấy từ image: ngày cũ/mới/null/bằng nhau, microsecond, owner isolation và giữ ngày thủ công tương lai. Container test tmpfs đã được dọn đúng ID/owner.

- Canary đầu tiên khởi động được nhưng chốt PGOPTIONS không hiệu lực qua kết nối pooler; probe URL options sau đó cũng trả default read-only off. Hai kết quả thất bại được giữ, không gọi là PASS; dừng cách đó, xác nhận CRM vận hành vẫn khớp bản sau phục hồi.

- Canary thay thế dùng mạng internal và PostgreSQL tmpfs hoàn toàn riêng, không nhận credential vận hành. Chạy11 migration của image chỉ trên database tổng hợp. API chạy bằng role SELECT-only, default read-only on, không có quyền INSERT/UPDATE/DELETE. Health/readiness đạt; toàn bộ tài nguyên canary đã được dọn.

- Stopped-container probe kiểm tra sao chép Config/HostConfig/Env trước khi cutover. Probe không được start và đã được dọn.

- Review độc lập đầu tiên BLOCKED vì xử lý mất phản hồi Docker và lỗi ghi journal còn có thể cắt ngang rollback. Bản v2 sửa cả hai, thêm12 kiểm thử lỗi đạt, rồi được reviewer mới nghiệm thu PASS gắn đúng19 hash artifact. Candidate được tạo ở trạng thái dừng và kiểm tra trước khi dừng API cũ. Mỗi mutation chỉ gửi một lần; sau lỗi/mất phản hồi chỉ đọc lại trạng thái có giới hạn. Lỗi ghi journal/failure artifact không ngăn phục hồi.

Không chạy lại toàn bộ API/unit/browser suites vì không sửa source repository. Các gate cũ vẫn là lịch sử; kiểm chứng mới là image/service, native SQL, canary cách ly, runtime/config preservation và dữ liệu trước/sau phát hành. Không có managed controller receipt được tạo tay.

## Cutover và rollback

Kịch bản được duyệt đã chạy một lần và thành công; không cần kích hoạt rollback. API cũ được dừng graceful với allowance45 giây và xác nhận exit0, đổi tên, tách mạng trước khi ứng viên nhận đúng IP/alias và tên chính thức. Sau health, proxy và data checks đạt, tag local `job_application_tracker-api` được cập nhật sang image mới. Không push image hoặc source ra remote.

Container rollback `jobtrack-api-qa047-rollback-20261202` giữ ID `37af811a40400b108c63ff5d2f0578ab2a28f9dd545479557c1dd2f8b3f0c577`, image cũ `sha256:f98683581cff06270ed31d7a77bd450a74ccc78a022ec110af4153267ca823da`, đang dừng và không gắn mạng. Base image được giữ tại tag `jobtrack-api:qa047-base-20261202-f98683581cff`. Khi cần rollback, người duy trì phải xác minh đúng ID/image của hai container, dừng/gỡ chỉ ứng viên của release, khôi phục IP/alias/tên của container cũ rồi health/proxy-check; không restore dữ liệu DB. Bản cũ có lại hành vi ghi lùi nên rollback sẽ mở lại rủi ro QA-047.

Container cũ còn nhãn Compose của service api. Trong thời gian giữ rollback container, không chạy một lệnh vòng đời Compose độc lập; lần bảo trì tiếp theo phải kiểm tra ID cụ thể và xử lý bản rollback trước. Đây là lưu ý vận hành đã được reviewer ghi nhận. Không restart web/DB để xử lý DNS.

Source repository vẫn khớp digest `0b3d4618e274127c496886a08bd14d56d2e2f3c0fd3b3675855205334ac0277a`; `.gitignore` có sẵn giữ nguyên. Artifact nội bộ: `F:/Temp/jobtrack-qa047-api-release-20261202/`. Review bằng chứng cuối PASS bởi reviewer độc lập; hash hồ sơ thực tế nằm trong JSON kèm theo.
