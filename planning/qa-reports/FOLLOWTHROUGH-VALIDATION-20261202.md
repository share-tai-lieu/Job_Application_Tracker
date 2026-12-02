# JobTrack — Kiểm chứng bổ sung và công cụ phục hồi QA-047, 2026-12-02

Baseline `7a43fa881787946b89399be6dde22dc0f10db6bd`, nhánh `fix/qa-backlog-reconcile-20261201`. Code và kiểm chứng có phạm vi đã hoàn thành, nghiệm thu độc lập cuối PASS; commit cục bộ còn pending tại thời điểm chốt báo cáo này. [Dữ liệu máy đọc](FOLLOWTHROUGH-VALIDATION-20261202.json).

**Còn một việc vận hành chưa thể đóng:** dữ liệu lịch sử QA-047 thật chưa xác định được nguồn, nên chưa được đọc hay phục hồi. Không ghi số0 cho số dòng lỗi chưa biết, không kết luận toàn dự án có0 lỗi.

## Các phần đã thực hiện

- Củng cố guard scale CSS: bắt sai family, biến thiếu, vòng lặp, chuỗi alias chuyển family và override sai. Thêm15 ca; giữ alias radius hợp lệ, foundation shadow, registry ngoại lệ và guard cũ. Không đổi CSS hoặc dependency.
- Chạy mới toàn bộ API396 trên PostgreSQL16 riêng, chỉ có fixture tổng hợp; build API đạt. Không dùng gate783 lịch sử làm kết quả mới.
- Lưu đầy đủ `axeIncomplete` trong G7/CV, giữ nguyên các trường và assertion contrast cũ. Lần đối soát đầu phát hiện13 occurrences ngoài contrast; đã xử lý hai finding bên dưới, không xóa raw evidence.
- Thêm kiểm thử bàn phím cuộn ngang Analytics/Decision ở390px, bảng benchmark rỗng/có dữ liệu, và calibration textarea cuộn nội bộ có cả nhánh dương/âm. Root đã xem hai ảnh mobile sau ArrowRight và hai ảnh bảng lương rỗng/có dữ liệu.
- Thêm công cụ QA-047 cho account export, explicit demo-storage envelope và adapter DB có audit chỉ đọc/apply riêng. [Hướng dẫn nguồn và cách dùng](../../tools/maintenance/README.md).

## Finding mới

| ID | Thay đổi nhỏ đã kiểm chứng |
| --- | --- |
| QA-050, P2 | Bổ sung `role="group"` cho hai nhóm nút có tên trong Applications.12 occurrences aria-prohibited-attr ở Applications/Kanban ×3 widths đã hết. Handler, bộ lọc và trạng thái giữ nguyên. |
| QA-051, P2 | Chỉ render bảng benchmark khi có salaryBenchmarks. Không tạo ô dữ liệu giả hoặc đổi bảng khi có bản ghi. Hai ca empty/populated đạt. |

## Gate mới

| Gate | Kết quả |
| --- | --- |
| API đầy đủ |396/396,0 fail/cancel/skip; chạy mới với database synthetic riêng |
| Web unit |284/284 trong34 file |
| Build API/web production | PASS; main462,01kB,0 cảnh báo lucide/chunk-size |
| Architecture | PASS |
| QA-047 JSON/file |8/8; gồm tạo artifact mới, không ghi đè và từ chối nguồn/plan đổi |
| QA-047 PostgreSQL |10/10 Node tests =1 parent +9 subtests; precision, scope, stale plan, replay, rollback và khóa2 client |
| CLI smoke |audit và copy đạt trên file tổng hợp; nguồn giữ nguyên |
| Trình duyệt |343 ca duy nhất được nghiệm thu theo tổ hợp được giải thích dưới đây |

Lượt browser đầy đủ ban đầu:342 đạt,1 calibration mới thất bại,0 skip/flaky. Fixture đó để dòng chữ bị cắt ở biên và resolver chủ động trả unresolved với lý do painted-font-band; không phải một lỗi tương phản sản phẩm đã xác nhận. Chỉ sửa fixture dương thành ba line box đầy đủ, giữ geometry cũ làm nhánh âm bắt buộc unresolved; không sửa/nới resolver. Sau đó cả5 ca trong file calibration đạt. Bốn ca cũ trùng với lượt đầy đủ và phần source trước ca mới giữ nguyên byte. Tổ hợp342 thành công +5 focused, trừ4 ca trùng, xác minh343 ca duy nhất, không retry/flaky. **Không gọi đây là một lượt đầy đủ343/343 PASS.** Lần thất bại gốc vẫn lưu tại final-browser-report.json; đối soát từng identity ở accepted-browser-evidence.json.

Digest source cuối, chuẩn hóa LF: `0b3d4618e274127c496886a08bd14d56d2e2f3c0fd3b3675855205334ac0277a`. Ngoài file calibration vừa sửa,11 file còn lại khớp digest của lượt đầy đủ. CSS, old plan guard, API, contract và lock không đổi. Bằng chứng tương đương prefix và hash nằm trong calibration-source-equivalence.json/source-final.json.

## Accessibility và giới hạn

G7 mới có68 report,0 violations; sau sửa không còn incomplete ngoài contrast trong các fixture đã xét. Raw57 color-contrast nodes vẫn được giữ đúng phân loại của axe. Phép đo bổ sung có69 occurrences/97 samples G7 và6 occurrences/26 samples textarea: tổng75 occurrences/123 samples đều đạt. CV lưu đầy đủ raw; hai ca bảng lương mới không có violation/incomplete. Mobile390px dùng Tab/ArrowRight thật, thấy cột cuối và outline được vẽ, Tab ra ngoài, không overflow toàn trang. Calibration âm unresolved là kết quả đúng của fixture bị cắt, không được tính thành pass cho một target sản phẩm.

Đây là kiểm chứng các route/fixture/width đã công bố với axe tags WCAG2.0/2.1 A/AA và các phép đo hỗ trợ, không phải chứng nhận accessibility toàn diện, mọi focus order, screen reader hoặc browser. Một số luồng demo Pro vẫn log proxy /api/pro/plans khi backend64366 không chạy; không gọi đây là kiểm thử kết nối backend vận hành hoặc0 console errors.

## QA-047 và an toàn dữ liệu

File utility tính lại candidate và hash nguồn trước khi copy sang file mới bằng wx. Nó không tự mở trình duyệt hay database. Ngày được so sánh chính xác; bản ghi có ngày/owner/ID/map không nhất quán được cách ly. Bản download demo chỉ có note không chứa CRM và bị từ chối.

Adapter DB yêu cầu client kết nối riêng đang idle, từ chối Pool, transaction của caller và các helper call trùng nhau. Audit chạy READ ONLY bằng SELECT trực tiếp, không gọi getter có ensureSchema. Apply xác minh owner/target/digest/xmin/history, khóa contact/history và yêu cầu FK immediate đã validated, rồi CAS trong cùng transaction. Chỉ last_contacted_at đổi; updated_at giữ nguyên. Review độc lập P1 về transaction ownership đã sửa và review lại PASS. Test hai client thật chứng minh chặn insert cùng contact; test thiếu FK mô phỏng kết quả guard qua wrapper, không tháo FK thật.

PostgreSQL test mới dùng loopback/tmpfs/AutoRemove, không bind/volume; đã dừng đúng container có ID/label khớp và kiểm tra không còn. Inspect ngay sau stop còn thấy object trong lúc AutoRemove; lần đọc sau xác nhận no such object, không lặp stop. Không đọc dotenv/accounts/backups/credential stores, không ghi dữ liệu vận hành, không đổi schema source, không chiếm cổng64364/64366, không push/deploy.

## Điều phối, nghiệm thu và bàn giao

Lead guard, accessibility và API/recovery trả proposal chỉ đọc; root giữ quyền ghi/check/Git. Child JSON của API lead bị interrupted lặp lại và không có kết quả; sau xác nhận, lead hoàn thành proposal đó trực tiếp. Không nhận child gián đoạn là đã hoàn thành. Các reviewer độc lập đã phát hiện P1 transaction và P2 fixture; source/evidence của bản sửa cuối đã được reviewer độc lập nghiệm thu PASS, gồm phương pháp đối soát343 ca duy nhất. Đây là hồ sơ review thủ công có kết quả thực tế, không phải managed controller receipt.

Artifact nội bộ: `F:/Temp/jobtrack-followthrough-20261202/`. JSON kèm hash result/log, source manifest và giới hạn. Review cuối PASS, bản sửa sẵn sàng tích hợp; commit cục bộ còn pending tại thời điểm chốt báo cáo này; phần áp dụng phục hồi dữ liệu thật vẫn chờ nguồn/owner/target cụ thể và audit có thể xem xét.
