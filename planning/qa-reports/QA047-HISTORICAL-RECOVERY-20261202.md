# QA-047 — Phục hồi lịch sử trên nguồn đã xác định, 2026-12-02

Baseline `1d9aeb31a0ffa56cea2f2c83d6b461c3d074e3f5`. [Bằng chứng máy đọc](QA047-HISTORICAL-RECOVERY-20261202.json). Phần phục hồi dữ liệu lịch sử đã hoàn tất trên nguồn và snapshot được kiểm tra; nghiệm thu bằng chứng cuối PASS; commit tài liệu còn pending tại thời điểm chốt báo cáo này.

## Kết quả thực tế

Đã truy từ cấu hình runtime của container API JobTrack đến PostgreSQL Supabase mà API đang kết nối. Đây là nguồn đang được ứng dụng sử dụng, không phải database được đoán từ mặc định trong source. Nguồn có17 liên hệ và14 tương tác thuộc2 phạm vi tài khoản. Audit chỉ đọc phát hiện đúng2 bản ghi có ngày liên hệ cũ hơn MAX ngày tương tác cùng chủ sở hữu; không có dòng cách ly, ngày không hữu hạn, owner mismatch hoặc tương tác mồ côi. Không khẳng định các bản ghi này là dữ liệu của người thật thay vì dữ liệu kiểm thử đã lưu trong môi trường đó.

Đã cập nhật đúng2 giá trị `contacts.last_contacted_at` theo lịch sử hiện có. Hai transaction theo chủ sở hữu hoàn tất. Post-check xác nhận chỉ các bản ghi dự kiến thay đổi; mọi trường khác, gồm `updated_at`, toàn bộ tương tác và số lượng17/14 giữ nguyên. Kết nối mới chỉ đọc kiểm tra lại lúc `2026-12-02T04:39:43.372Z`:0 candidate,0 quarantine, và toàn bộ trạng thái khớp snapshot sau phục hồi đã kiểm chứng. Đây là số0 trong phạm vi audit, không phải toàn dự án0 lỗi.

Database compose local có0 liên hệ/0 tương tác; database dev local không có hai bảng CRM. Các database test được phân biệt khỏi nguồn vận hành; không restore hoặc chạy migration. Chưa đọc localStorage của trình duyệt, export chưa được cung cấp hoặc deployment khác.

## Cách phục hồi và bảo vệ

Dùng nguyên adapter đã review và kiểm thử từ commit trước, SHA-256 `7af8995eb62de90bcefb4c7486f19c03e67a160ca35a3e6981084f3aaf5ebb4d`; không sửa mã ứng dụng, package, lockfile, schema hoặc dependency. Audit mở transaction READ ONLY. Trước apply, reviewer độc lập PASS đã gắn với runner, adapter, scope và hash plan thật. Runner kiểm tra đúng container/endpoint, trước ảnh đầy đủ, owner, digest và nguồn chưa thay đổi. Adapter khóa contact/history, xác minh FK immediate đã validated, dùng timestamp PostgreSQL và row-version CAS; chỉ nâng ngày liên hệ và kiểm tra lại trước COMMIT. Không có trigger người dùng trên hai bảng ở preflight.

Before-image tối thiểu, ID, ngày, plan và receipt thô nằm trong artifact riêng ngoài Git; báo cáo commit chỉ chứa số liệu và hash, không chứa UUID, tên, email, ghi chú hoặc credential. Hai chủ sở hữu dùng transaction riêng; nếu có timeout hoặc thiếu receipt, phải đọc trạng thái thật trước thao tác tiếp theo, không lặp apply. Lần này cả hai scope và lượt kiểm chứng mới đều thành công; apply chỉ chạy một lần.

Một tương tác đã lưu mang ngày2027-05-01. Phục hồi giữ nguyên ngày tương tác và tuân thủ hợp đồng MAX hiện hành; không tự thay bằng ngày hiện tại hoặc xác nhận ngày đó đúng về nghiệp vụ. Ngày thủ công mới hơn được giữ nguyên.

## Rủi ro tái diễn còn riêng

Source repository đã có bản sửa `GREATEST(last_contacted_at, interaction_date)` tại commit `441a8ebc40b409d60b00e2cd73aaff486cf482d6`. Tuy nhiên container API hiện tại khởi chạy từ2026-11-25 vẫn chứa câu lệnh ghi đè ngày vô điều kiện. Đợt này không restart, build lại image, push hoặc deploy. **Dữ liệu lịch sử của snapshot đã sửa; việc đưa bản sửa phòng tái phát vào môi trường đang chạy vẫn chờ một đợt phát hành được kiểm soát. Không đánh dấu QA-047 đã đóng ở mọi môi trường.**

## Truy nguyên và nghiệm thu

Lead truy nguyên xác nhận QA-047 ban đầu chỉ là nghi vấn chưa đọc backend, có tham chiếu lỗi ghi lùi trong ERRORS.md mục2.2; các tài liệu cũ chưa chỉ ra bản ghi bị ảnh hưởng. Vì vậy bằng chứng cần phục hồi trong báo cáo này đến từ audit runtime mới, không phải suy diễn từ số liệu lịch sử. Root giữ quyền thao tác dữ liệu; reviewer chỉ đọc proposal/evidence đã lược định danh. Không có managed controller receipt được tạo tay.

Source digest cuối vẫn `0b3d4618e274127c496886a08bd14d56d2e2f3c0fd3b3675855205334ac0277a`. Không chạy lại toàn bộ API/unit/build/browser vì không đổi mã ứng dụng; không trình bày các gate cũ thành kết quả mới. Kiểm chứng mới là audit thật, receipt apply và đối soát bảo toàn bằng kết nối mới. Review bằng chứng cuối PASS bởi reviewer độc lập; hồ sơ thực tế được tham chiếu bằng hash trong JSON kèm theo. Artifact nội bộ: `F:/Temp/jobtrack-qa047-recovery-20261202/`.
