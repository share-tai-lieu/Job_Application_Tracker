# Kiểm chứng các khoảng trống còn lại — JobTrack, 2026-12-02

Trạng thái: **đã hoàn tất các kiểm chứng trong phạm vi này trên source cuối; bản sửa UI QA-052 chưa được triển khai vào container Web**. Không kết luận toàn dự án không còn lỗi.

## Source và cách điều phối

Baseline Git: `e5fab5380546796a52d32500bb2d4b2ea0d0ae13`, branch `fix/qa-backlog-reconcile-20261201`. Source ứng dụng trước đó ở `7eacb000eb178ebca4889cdf5a5274cf6f015950`; HEAD baseline bổ sung tài liệu. Export chỉ lấy381 file tracked, loại dotenv và file người dùng chưa tracked. Digest source cuối: `d83b14a91e99934a4b1486536181cc421c553208996b334f2de51dc6dd6497fb`. API/contract/MCP180 entry không đổi qua bản sửa Web; API digest `f142235ceff1e2bc8b8705a7be1b3a2c73d2b924fde71e97b99a0301aa4de000`.

Lead API/browser và các agent đề xuất chạy chỉ đọc; root giữ quyền ghi, chạy test, runtime và Git. Proposal được đối chiếu hash trước khi áp dụng. Reviewer độc lập đã PASS bản sửa baseline, bản sửa màu nút và phạm vi dọn fixture. Đây là các review native thực tế; không tuyên bố có managed-controller receipt.

## Kết quả đã chạy

| Gate | Kết quả | Phạm vi |
| --- | --- | --- |
| Full browser cuối | **386/386 PASS**,39 file,0 skip/0 flaky/0 retry | Một lượt đầy đủ trên source cuối, không ghép composite |
| API đầy đủ | **396/396 PASS**,0 skip/0 fail | Local HTTP và PostgreSQL synthetic; source API không đổi qua sửa Web |
| Chrome thực thi | PASS | Chromium thật render JavaScript, trích xuất JobPosting JSON-LD; guard public URL vẫn từ chối loopback |
| Web unit | **284/284 PASS**,34 file | Chạy lại sau bản sửa CSS |
| Build API | PASS | TypeScript noEmit, source API giữ nguyên |
| Build Web production | PASS | NODE_ENV=production; bundle chính khoảng462.01kB |
| Focused baseline | **5/5 PASS** | Có trong full suite; không cộng thêm vào386 identity |
| Focused company salary | **4/4 PASS** | Empty/populated × light/dark; có trong full suite |
| Salary rendered companion | **8/8 PASS** | 320/390/768/1440 × light/dark |
| Reminder bổ sung | **4 hành vi đạt** |3 fixture,0 fetch ra ngoài,2 console-send attempts |

Các kiểm chứng API hiện có bao phủ đăng ký/session/logout, ownership, rate limit, origin và reset-password; thanh toán fixture bao phủ chữ ký/HMAC, amount, replay/concurrency, order expiry và owner binding. Reminder bổ sung xác minh bỏ qua khi tắt console, giải phóng claim khi thiếu Brevo key, retry sau lỗi và hai lượt đồng thời chỉ gửi một lần. Không gọi các kết quả synthetic này là đăng nhập Google thật, thanh toán PayOS/chuyển khoản thật hoặc email đã tới hộp thư ngoài.

## Finding và bản sửa nhỏ

- Baseline cũ tìm `.lane-heading strong` dù DOM dùng heading `h2`: đổi riêng selector sang heading trong vùng Pipeline. Bật lại test sidebar `fixme` có sẵn; toàn bộ assertion giữ nguyên.
- **QA-052, P2:** nút “Tra cứu” công ty ở dark mode đạt2.51:1 khi hover. Thêm đúng hai rule scoped `.company-search-row .btn-primary` và enabled-hover dùng cặp semantic token đã có. Không đổi global token, handler, dữ liệu hoặc các consumer nút khác. Test salary hiện có mở rộng light/dark, giữ mọi assertion cũ.
- Sau sửa, tỷ lệ nút thường/hover: light **5.42/7.45**, dark **6.09/7.81**. 80 phép đo header/cell bảng +16 phép đo trạng thái nút +6 occurrence incomplete =102 lượt đo rendered đều PASS; tỷ lệ thấp nhất5.42. Đây là lượt đo theo trạng thái, không phải102 phần tử duy nhất.

**QA-052 đã sửa và kiểm chứng trong source cách ly; Web đang vận hành giữ image cũ, cần lượt phát hành riêng để nhận bản sửa.** Không có deploy hoặc push trong đợt kiểm chứng này.

## Đối soát accessibility

G7 trên source cuối tạo đủ68 JSON và68 PNG được ghim hash. Raw axe có0 violation;16 rule incomplete chứa57 node, tất cả thuộc color-contrast.69 lượt contrast closure, gồm cả selector baseline, đều có mẫu rendered không rỗng và PASS;0 unresolved. Không xóa incomplete khỏi bằng chứng.

Mười attachment axe bổ sung của company/CV/profile giữ raw arrays. Bốn control CV light tại320/390/768/1440 và Bio placeholder light/dark tại1440 có6 companion rendered PASS. Salary companion đóng thêm6 occurrence incomplete tại320/390 và chủ động đo đủ10 header/cell mỗi case. Hai vùng bảng analytics/decision390 có8 attachment geometry/keyboard trace cho Tab/ArrowRight/rời focus. Synthetic calibration âm được giữ trong raw report, không trộn thành finding sản phẩm.

Phạm vi này dùng Chromium và các tag WCAG2A/AA,2.1A/AA được cấu hình.36 ca snapshot là capture smoke, không so ảnh với pixel baseline. Không chứng nhận WCAG toàn diện, mọi trình duyệt/theme/state hoặc production browser roundtrip.

## Bảo toàn runtime và dữ liệu

Snapshot read-only trước/sau tại `2026-12-02T08:34:45.025Z` và `2026-12-02T10:19:28.686Z` khớp:43 bảng public,18 migration,430 cột và constraint/data digests. Fingerprint `f681db827459807f51b4798511d1c531d919ec9db1f51f0a82e5bee9d19964ae`. Hai container API/Web giữ ID, image, thời điểm start, restart count, Config/HostConfig/environment fingerprints. Proxy health/readiness đều200. Không xuất raw row hoặc giá trị environment.

Đã gửi yêu cầu stop với15 giây grace, kiểm tra exit0 rồi xóa đúng một PostgreSQL synthetic bằng force=0/v=0 và đúng mạng owned đã rỗng. Không prune image hoặc xóa volume. Bốn cổng test52808/56813/64983/64579 đã đóng. `.gitignore` có sẵn giữ hash `f7d0cff6659c71ad8ab46002f90775e2312750783ceeff8594cbcb7f863dad75`, nằm ngoài phạm vi commit; file chưa tracked của người dùng không bị gom vào.

## Lịch sử và khả năng truy nguyên

Hai lượt trước bị máy chủ/phiên ngắt mà không có terminal receipt được giữ là **chưa hoàn tất**, không tính PASS. Lượt386 cuối là full run mới. Lượt384 trước sửa màu đã PASS nhưng không thay cho386 trên source cuối; kiểm tra bổ sung8 ca khi đó có4 fail dark và được giữ nguyên.

Các lỗi harness được giữ: thiếu fixture axe tracked lúc discovery; cổng64368 bận và bị từ chối trước khi chạy; lỗi parse script gate trước khi gate bắt đầu; build ban đầu NODE_ENV=test chỉ là diagnostic rồi đã chạy production đúng chế độ; peer PostgreSQL trả inet /32 được chuẩn hóa bằng host() trước khi tạo fixture. Không biến các lượt thiếu môi trường hoặc lỗi harness thành PASS.

Báo cáo máy đọc và các SHA-256 artifact nằm ở [VERIFICATION-CLOSURE-20261202.json](VERIFICATION-CLOSURE-20261202.json). Evidence digest: `5c59d160b8d71300990818a0f02c57941ca30c9ba555f9e89650e5ec2cd942d2`. Artifact gốc ở `F:/Temp/jobtrack-verification-closure-20261202/`; báo cáo giữ binding tới91 file bằng chứng và136 file G7 qua manifest con. Các báo cáo [FOLLOWTHROUGH](FOLLOWTHROUGH-VALIDATION-20261202.md) và [FULL-RUNTIME-RELEASE](FULL-RUNTIME-RELEASE-20261202.md) giữ nguyên ý nghĩa lịch sử.
