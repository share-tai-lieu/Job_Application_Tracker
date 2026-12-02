# QA-047 — Gỡ container rollback cũ, 2026-12-02

Baseline `8c739ac8b72531df6cd6c1c4a7d5d041e1e1d750`. [Bằng chứng máy đọc](QA047-ROLLBACK-RETIREMENT-20261202.json). Đã gỡ container cũ và kiểm tra runtime sau thao tác; nghiệm thu bằng chứng cuối PASS; commit tài liệu còn pending tại thời điểm chốt báo cáo này.

## Kết quả

Đã gỡ đúng container `jobtrack-api-qa047-rollback-20261202`, ID `37af811a40400b108c63ff5d2f0578ab2a28f9dd545479557c1dd2f8b3f0c577`, lúc `2026-12-02T05:34:51.167Z`. Trước khi gỡ, xác minh container đã dừng, exit0, không gắn mạng/volume và writable layer rỗng. ID khác API đang chạy. Thực hiện một yêu cầu DELETE không force, không xóa volume hoặc image; sau phản hồi kiểm tra lại container đã biến mất. Không stop/start API hiện tại.

API `eeea5a1251fd94fdc94b38a53dd678800284950e8ff3583c01052c6142b354de` vẫn dùng image `sha256:01b91b309e42f5132292f376893e0c8cce813994c5e38c8319f5328eae2f5472`, source hash `82ee73bb3870135df00ff318395412ba012f0051773d7f59fcfb24a15064651f` và biểu thức GREATEST chống ghi lùi. Thời điểm khởi động, restart count0, Config/HostConfig, environment fingerprint, IP `172.18.0.2` và alias giữ nguyên. Health/readiness trực tiếp và qua web proxy đều200. Web và hai PostgreSQL giữ nguyên ID/trạng thái/thời điểm khởi động.

Snapshot chỉ đọc trước/sau khớp toàn bộ hash hàng CRM, schema và lịch sử migration: **17 liên hệ,14 tương tác,0 candidate ghi lùi**. Không ghi dữ liệu hay chạy migration vận hành. Không chạy lại API/unit/build/browser vì image và source ứng dụng không đổi; không trình bày gate lịch sử như kết quả mới.

## Metadata Compose

Danh sách tất cả container có nhãn project `job_application_tracker`, service `api` hiện còn đúng một ID, là API mới đang chạy. Vướng mắc duplicate service metadata do container rollback cũ gây ra đã được xử lý. Không chạy Compose up/down/build trong task này và không suy ra mọi cấu hình Compose khác đã được nghiệm thu.

## Đường rollback sau khi gỡ container

Image cũ vẫn còn nguyên với ID `sha256:f98683581cff06270ed31d7a77bd450a74ccc78a022ec110af4153267ca823da`, được ghim bởi tag `jobtrack-api:qa047-base-20261202-f98683581cff`. Không prune hoặc xóa image. Trước khi gỡ đã so sánh cấu hình cũ với API đang chạy: Env fingerprint giống nhau, Config/HostConfig tương ứng còn tái tạo được; khác biệt image/label release và chuẩn hóa default OOM đã được xác định từ đợt phát hành. Không xuất raw Env hoặc credential ra artifact.

Container cũ không còn tồn tại: các bước start/rename/reconnect ID cũ trong runbook phát hành ban đầu đã hết hiệu lực. Nếu cần rollback trong một task được giao riêng, người duy trì phải:

1. Xác minh lại API/image đang hoạt động, image cũ đã ghim và chụp snapshot chỉ đọc mới. Nếu Config/Env đã thay đổi từ fingerprint trong báo cáo thì rà soát tương thích trước.

2. Tạo candidate từ image cũ bằng Config/HostConfig được kiểm tra lại của API hiện tại; Env chỉ giữ trong bộ nhớ tiến trình vận hành. Cập nhật label image theo image cũ và bỏ các nhãn xác nhận release QA-047 mới, không giả định image cũ có bản sửa.

3. Dùng một quy trình cutover được review, bảo toàn IP/alias/health/proxy và dữ liệu, kèm phương án phục hồi API mới. Không gọi start trên ID container đã gỡ, không restore DB để rollback mã.

Image cũ có lại lỗi ghi lùi ngày. Nếu dùng image đó thì rủi ro QA-047 phải được mở lại và kiểm tra dữ liệu; task hiện tại không thực hiện rollback.

Source repository vẫn khớp digest `0b3d4618e274127c496886a08bd14d56d2e2f3c0fd3b3675855205334ac0277a`; `.gitignore` có sẵn giữ nguyên. Artifact nội bộ: `F:/Temp/jobtrack-qa047-rollback-retire-20261202/`. Review bằng chứng cuối PASS bởi reviewer độc lập; hash hồ sơ thực tế nằm trong JSON kèm theo.
