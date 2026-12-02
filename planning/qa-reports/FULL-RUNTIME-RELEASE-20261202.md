# Full runtime release — JobTrack, 2026-12-02

Hai việc còn lại đã hoàn tất trong phạm vi yêu cầu: phát hành đầy đủ Web/API từ HEAD đã khóa và sửa câu plan còn ghi 8 khoản nợ bảo trì mở. Source ứng dụng không đổi trong lượt này. D0–D7, maintenance closure và QA-047 giữ trạng thái đã nghiệm thu theo các báo cáo tương ứng.

## Source và image đã phát hành

- Source HEAD: `7eacb000eb178ebca4889cdf5a5274cf6f015950`, branch `fix/qa-backlog-reconcile-20261201`.
- Build context xuất từ **316 Git blobs** được allowlist; digest `9d3f1328078bc4c86b6adf9fbbf404515076adcb732a51fc1abc9fec6199ecac`. Không đưa dotenv, node_modules, dist cũ hoặc file untracked vào context.
- Dependency dùng lockfile và npm ci; base images được ghim digest. Dockerfile/nginx dùng cho lượt này ở thư mục bằng chứng ngoài repository; không sửa Dockerfile/source trong repo.
- API image: `sha256:5c43b59dbda151d3adf6cd95d4358e6655a6ebbd0dfa2f2c033b778e42d90b65`; container `6ff2dbbe2ec5060afea209fb979b8bc437540668a036964979f1675342ba8185`.
- Web image: `sha256:368117c2fadd250c03604c3ae80d0a98fecf49340a9f0e80e486a607b8c5bd77`; container `4bc99b97ddba129a3d0a046037d9ba4fe3fd12325df77085af928bcb4e325fb3`.
- API unit/integration chạy trên image a4793e95; image triển khai 5c43b59d có RootFS giống hệt, chỉ bỏ metadata EXPOSE10000 để khớp cổng64366 hiện hành. Image cuối có canary kiểm tra riêng.
- 175 file API/contract/MCP trong API đang chạy khớp manifest; reviewer độc lập kiểm lại đủ316 file context và Git blob IDs. Web có126 asset khớp hash qua HTTP, gồm101 asset cũ được giữ cho tab đang mở. HTML/SPA no-cache, asset immutable; asset thiếu trả404.

## Gate mới của đợt phát hành

| Gate | Kết quả |
| --- | --- |
| API build/typecheck; Web production build | PASS |
| API synthetic database suite | 396 tổng:395 pass,0 fail,1 skip |
| Web unit | 284 pass/34 files,0 fail |
| Rollback/state/settings tests | 20 pass,0 fail |
| Endpoint regression bổ sung | 7 pass,0 fail |
| Chuyển và khôi phục thật trên canary riêng | PASS; có mô phỏng mất phản hồi sau network connect |
| Post-deployment và final runtime check | PASS |

API test bị skip cần Chrome/Chromium, vốn cũng không có trong runtime cũ. Đây không phải gate396/396 pass. Các lượt harness ban đầu bị lỗi cấu hình được giữ trong bằng chứng; chỉ lượt v2 hoàn tất được tính. Web unit dùng builder khóa dependency và network none. Không gọi bộ browser343 hay check:all783 lịch sử là lượt chạy mới của release này.

## Triển khai, sự cố lượt đầu và kiểm chứng

Lượt đầu dừng API rồi bị guard quan sát endpoint chặn: Docker trả NetworkID rỗng khi container còn dừng dù IPAM đã cấu hình. API tạm gián đoạn; root đã khôi phục container gốc, kiểm tra lại health/proxy200 và đối chiếu43 bảng/schema/config không đổi. Không che giấu hoặc tính lượt này là thành công.

Bản sửa guard yêu cầu IPAM tĩnh đúng khi dừng và xác minh độc lập tên/ID mạng, aliases và đúng một mạng; container đang chạy vẫn phải khớp NetworkID/IP thực. Finding về stale IPAddress che IPAM sai đã được sửa, có test hồi quy thứ7. Lượt diễn tập canary thật xác nhận chuyển và khôi phục thành công. Reviewer predeploy PASS trên61 binding trước lượt thứ hai.

Lượt thứ hai hoàn tất lúc `2026-12-02T07:42:08.298Z`. API/Web thay lần lượt, graceful stop, giữ environment/configuration/HostConfig/network/ports. Health/ready/providers trả200; unauthenticated me trả401; readiness version18. HTML/SPA/assets và proxy kiểm tra đạt, không có logging failure. Reviewer nghiệm thu runtime PASS trên15 binding và đối chiếu lại61 binding predeploy.

Kiểm tra cuối lúc `2026-12-02T07:47:26.274Z`: API healthy, Web running, restartCount0; mỗi service Compose api/web còn đúng một container. Ba peer container giữ image/start time/restart count theo kiểm tra sau triển khai.

## Dữ liệu và phạm vi không ghi

Các snapshot PostgreSQL dùng transaction REPEATABLE READ READ ONLY, chỉ lưu số lượng/hash/metadata, không lưu hàng dữ liệu hay thông tin đăng nhập. Preflight, phục hồi lượt đầu, trước/sau lượt hai và kiểm tra cuối khớp: **43 bảng,18 migration,430 cột**, cùng constraints fingerprint; stale contacts0. Data/schema fingerprint: `f681db827459807f51b4798511d1c531d919ec9db1f51f0a82e5bee9d19964ae`. Không chạy migration hoặc DML trên database hoạt động. Smoke production chỉ đọc health/readiness/providers, unauthenticated me và static; không gọi feature GET có lazy DDL/default insert.

## Dọn dẹp và rollback

Hai container gốc đã dừng sạch exit0, không mount và không nối mạng được gỡ theo đúng ID sau review nghiệm thu:

- API `eeea5a1251fd94fdc94b38a53dd678800284950e8ff3583c01052c6142b354de`.
- Web `b856549879d8546957200d45e91afcdcaa7ff93cc61ebd65d9d56034ed9df1c1`.

Đã dọn9 container test và mạng test riêng có owner `full-7eacb000-20261202`; database test là tmpfs synthetic. Không force, không gỡ volume, không prune image; API/Web mới không restart. Dữ liệu/schema và proxy được kiểm lại sau từng bước.

Hai image rollback còn nguyên:

- `jobtrack-api:qa047-20261202` → `sha256:01b91b309e42f5132292f376893e0c8cce813994c5e38c8319f5328eae2f5472` (bản API có chốt QA-047).
- `jobtrack-web:rollback-live-20261202` → `sha256:32d5a07ae038e0aac50d6b34f5508aec1e74c34c9a08335171f678d8cf771c57`. Image này chụp đúng104 static files của Web đã phục vụ, không dùng riêng base image cũ vì writable layer có thay đổi.

Container cũ không còn để docker start. Nếu cần rollback sau này, phải tái tạo có kiểm soát từ hai image ghim trên: lấy cấu hình/environment hiện hành trong bộ nhớ của người vận hành, kiểm lại identity và snapshot read-only, dừng/ngắt nối candidate theo từng service, tái tạo đúng IP/aliases/ports/config, xác minh health/static/data rồi mới đổi tag. Không tái dùng script chuyển lượt2 vì ID và điều kiện ban đầu đã thay đổi; không dùng image API cũ thiếu chốt QA-047. Bí mật không được ghi vào lệnh/hồ sơ.

## Plan, Git và giới hạn

Đã thay đúng câu “8 khoản nợ bảo trì còn mở” ở mục4 bằng liên kết báo cáo closure, đồng thời thêm trạng thái release hiện hành vào plan và QA backlog. Hồ sơ commit chỉ gồm plan, backlog và cặp báo cáo release này; thay đổi .gitignore có sẵn cùng file untracked khác được giữ ngoài phạm vi. Commit cục bộ được báo sau khi review hồ sơ và tạo commit; không push.

Không có source ứng dụng thay đổi;12 file được bảo vệ còn đúng LF digest `0b3d4618e274127c496886a08bd14d56d2e2f3c0fd3b3675855205334ac0277a`. Những bằng chứng trên xác nhận phạm vi phát hành và dữ liệu tại thời điểm đo, không chứng nhận toàn dự án0 lỗi hoặc accessibility toàn diện. Full browser E2E/luồng có xác thực/tích hợp payment-reminder không chạy lại trong release này.

## Bằng chứng

Dữ liệu machine-readable và hash file bằng chứng: [FULL-RUNTIME-RELEASE-20261202.json](FULL-RUNTIME-RELEASE-20261202.json). Thư mục local: `F:/Temp/jobtrack-full-release-20261202/`. Các mốc chính:

- `predeploy-review-attempt2.json`, `live-acceptance-review.json`: verdict thực của reviewer native; không giả receipt managed controller.
- `rollout-failure.json`, `manual-recovery-verification.json`: sự cố và khôi phục lượt đầu.
- `attempt-2/rollout-journal.jsonl`, `attempt-2/rollout-result.json`: lượt thành công riêng biệt.
- `post-deployment-verification.json`, `retirement-result.json`, `test-cleanup-result.json`, `final-runtime-verification.json`: nghiệm thu và trạng thái cuối.
- `source-manifest.json`, test logs/results, image receipts và canary receipts giữ bằng chứng build/test trước phát hành.
