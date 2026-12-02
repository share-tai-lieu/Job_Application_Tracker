# QA-052 — phát hành bản sửa Web, 2026-12-02

Trạng thái: **đã triển khai vào container Web, kiểm chứng sau chuyển và nghiệm thu độc lập PASS**. Phạm vi là lỗi tương phản nút tra cứu công ty; không kết luận toàn dự án không còn lỗi.

## Source và image

- Source commit: `164861e265e8de9b3ec44f973538a0989b833263`, branch `fix/qa-backlog-reconcile-20261201`.
- Image: `sha256:1abeb19be2aaa5af668ac05fe240b9511b05bd7292d1d9faafd4e1279bb124b9`, tag `jobtrack-web:qa052-164861e-20261202`.
- Container đang phục vụ: `8280ef916ce51f032776b5f38f34e7c774abe81896dc8ae71fc9b08377e502fe` (`jobtrack-web`), start `2026-12-02T11:05:31.976253535Z`, restart 0.
- Build production giữ `VITE_DATA_MODE=api`, base image pin digest, lockfile và nginx đang vận hành. Không dùng bundle demo của lượt kiểm chứng trước.
- Export 182 input Web/contract từ Git blob; 181 input ngoài CSS trùng release trước. Delta ứng dụng chỉ 9 dòng CSS scoped của QA-052. Không sửa code ứng dụng trong lượt phát hành này.

## Kiểm chứng mới trên image production

| Kiểm tra | Kết quả |
| --- | --- |
| Container thử | 8/8 ca PASS |
| Web chính sau chuyển | 8/8 ca PASS |
| Ma trận UI | 390/1440 × light/dark × bảng rỗng/có dữ liệu |
| Nút thường/hover | Light 5.42/7.45; dark 6.09/7.81, đều vượt 4.5:1 |
| Mẫu rendered | 16 mẫu ở canary và 16 mẫu sau chuyển; PNG/hash/pixel/hit-test được reviewer tính lại |
| Static | 143 file, gồm 140 asset, khớp hash; giữ 126 asset tương thích cho tab cũ |
| HTTP |HTML/SPA no-cache, assets immutable, MIME/security headers đạt, asset thiếu 404 |
| Proxy thật |`/api/health` 200, `/api/ready` 200 với migration version 18, `/api/auth/me` 401 khi chưa xác thực |
| Recovery |Diễn tập chuyển/khôi phục trên Web owned PASS; có mô phỏng mất phản hồi sau connect thành công |
| Lỗi I/O recovery | 3 ca source-bound PASS và negative control tái hiện lỗi bản script cũ |

Các ca UI dùng context Chromium mới và response auth/company/SSE synthetic; chặn mọi API thật từ browser, mutation và origin ngoài. Đây là kiểm chứng bundle production được container phục vụ, không phải phiên đăng nhập hoặc company backend roundtrip thật. Kiểm tra proxy thật được chạy riêng. Không chạy lại toàn bộ 386 browser/396 API/284 unit ở lượt này; các gate source đã đạt nằm trong [báo cáo kiểm chứng trước](VERIFICATION-CLOSURE-20261202.md).

## Bảo toàn API, cấu hình và dữ liệu

API giữ nguyên ID `6ff2dbbe2ec5060afea209fb979b8bc437540668a036964979f1675342ba8185`, image, start `2026-12-02T07:41:37.570513965Z`, restart 0, Config/HostConfig và network; vẫn healthy. Web giữ environment fingerprint, nginx, HostConfig, cổng `127.0.0.1:64364`, network/IP `172.18.0.4` và aliases `jobtrack-web`/`web`. Không build/restart API, chạy migration hoặc ghi dữ liệu vận hành.

Snapshot **REPEATABLE READ READ ONLY** trước/sau khớp 43 bảng public, 18 migration, 430 cột, data/schema/constraint digests và stale contacts 0. Fingerprint: `f681db827459807f51b4798511d1c531d919ec9db1f51f0a82e5bee9d19964ae`. Snapshot sau dọn tại `2026-12-02T11:10:53.827Z`; kiểm tra runtime cuối tại `2026-12-02T11:11:15.846Z`. Không xuất raw row hoặc giá trị environment.

## Review, chuyển và dọn tài nguyên

Lead build và lead probe đưa đề xuất chỉ đọc; root là người duy nhất build/test/runtime/Git. Reviewer trước triển khai PASS đúng 54 binding; reviewer nghiệm thu sau chuyển PASS đúng 76 binding, tính lại 16 mẫu contrast live và duyệt script dọn theo exact ID. Đây là native review thực tế, không phải managed-controller receipt.

Web chính chuyển một lượt thành công. Sau nghiệm thu đã gỡ đúng canary `2793999c93e02af0d8db968a8571e1d83f51d5f7d8ca714946b2af412f4b0dde` và Web cũ đã dừng/disconnect `4bc99b97ddba129a3d0a046037d9ba4fe3fd12325df77085af928bcb4e325fb3` bằng `force=0/v=0`. Cổng 64584 đã đóng; shared network, image và volume không bị prune/xóa. Chỉ Web mới còn mang owner của lượt phát hành.

Image rollback ngay trước QA-052 được giữ bằng tag `jobtrack-web:rollback-pre-qa052-20261202` → `sha256:368117c2fadd250c03604c3ae80d0a98fecf49340a9f0e80e486a607b8c5bd77`; hai pin rollback lịch sử API/Web cũng giữ nguyên. `.gitignore` có sẵn giữ hash `f7d0cff6659c71ad8ab46002f90775e2312750783ceeff8594cbcb7f863dad75` và nằm ngoài commit; file chưa tracked của người dùng không bị gom hoặc xóa. Không push.

## Chẩn đoán được giữ nguyên

- Probe đầu chặn GET `/api/events` chưa nằm trong whitelist; sửa đúng fixture SSE synthetic rồi lượt 8 ca mới đạt. Không sửa code ứng dụng.
- Diễn tập owned đầu gặp ECONNRESET ở read HTTP ngay sau Running; rollback canary đã thành công. Lượt mới dùng quan sát readiness chỉ đọc có giới hạn và đã chuyển/khôi phục đạt; production chưa bị tác động ở các lượt này.
- Reviewer phát hiện journal/receipt I/O có thể chặn recovery. Đã sửa logging thành best-effort, tách runtime restored/data verified/receipt saved, kiểm tra lỗi rồi mới được phép rollout.

Không biến các lượt chẩn đoán trên thành PASS. Lượt triển khai vận hành đầu tiên của QA-052 mới bắt đầu sau review v2 và đã đạt.

## Bằng chứng

Báo cáo máy đọc: [QA052-WEB-RELEASE-20261202.json](QA052-WEB-RELEASE-20261202.json). Artifact gốc: `F:/Temp/jobtrack-qa052-web-release-20261202`. Có 88 binding trực tiếp; manifest source/image và từng case giữ binding con. Evidence digest: `52bbe0235f8351fe7740c8a7397d6cf1d86cbe52ac7ac5f4cdf455c575983b91`. Các báo cáo verification/full-release trước được giữ nguyên ý nghĩa lịch sử. Không chứng nhận accessibility toàn diện hoặc mọi môi trường.
