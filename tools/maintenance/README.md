# QA-047 — đối soát ngày liên hệ lịch sử

Công cụ bảo trì này chỉ nâng ngày liên hệ lên ngày tương tác hợp lệ mới nhất khi ngày đang lưu còn thiếu hoặc cũ hơn. Ngày thủ công mới hơn, ngày tương đương khác timezone, lịch sử và mọi trường khác được giữ nguyên. Không tạo ngày hiện tại để bù dữ liệu thiếu, không xóa tương tác và không tự xác định database hay tài khoản.

## Xác định nguồn

- Bản demo lưu riêng theo origin và trình duyệt: khóa localStorage `jobtrack.contacts.v1` và `jobtrack.contact_interactions.v1`. Khóa thứ nhất chứa mảng ContactDTO; khóa thứ hai chứa map contactId → ContactInteractionDTO[]. Chỉ dùng bản JSON do người duy trì chủ động cung cấp, không tự đọc trình duyệt hay credential store.
- API lưu trong PostgreSQL: `public.contacts` và `public.contact_interactions`, giới hạn bằng `user_id`. Không suy ra cấu hình thật từ URL mặc định trong source hoặc tìm trong dotenv/backup.
- Account export API có `version: "jobtrack-export@1"`, `account.id` và mảng snake_case tại `data.contacts` / `data.contact_interactions`. Bảng chưa tồn tại có thể bị lược bỏ. Bản tải xuống demo thông thường chỉ có thông báo, không chứa CRM; công cụ từ chối định dạng đó.

Chưa có nguồn dữ liệu lịch sử thật được xác định trong đợt này. Việc có công cụ và kiểm thử synthetic đạt không có nghĩa dữ liệu người dùng đã được phục hồi.

## Đối soát file và tạo bản đã sửa

Chạy từ gốc repository, với các đường dẫn cụ thể do người duy trì chọn:

```powershell
rtk run node tools/maintenance/qa047-contact-dates.mjs audit <input.json> <new-plan.json>
rtk run node tools/maintenance/qa047-contact-dates.mjs copy <input.json> <plan.json> <new-output.json>
```

Dấu ngoặc nhọn biểu thị tham số cần thay, không chạy nguyên ví dụ. Audit chỉ đọc input và tạo file plan mới. Xem candidate, ngày cũ/mới và diagnostics trước bước copy. Copy tính lại kế hoạch và đối chiếu SHA-256 của nguyên văn nguồn; bất kỳ thay đổi nguồn hoặc plan nào đều bị từ chối. Cả hai lệnh dùng tạo file độc quyền `wx`, không ghi đè nguồn, plan hay artifact đã có. Không tự nhập bản sửa vào ứng dụng.

Demo cần một envelope JSON có đủ hai khóa storage trên, mỗi giá trị có thể là dữ liệu đã parse hoặc chuỗi JSON gốc. Chuỗi lịch sử tương tác được giữ nguyên; chỉ giá trị contacts được mã hóa lại khi có sửa. Account export giữ nguyên các trường và dataset không liên quan về mặt dữ liệu, gồm `exportedAt`, `counts` và `updated_at`.

Ngày file phải có calendar hợp lệ, giờ/giây và timezone tường minh; so sánh chính xác tối đa9 chữ số thập phân. Các dòng có ngày không hợp lệ, owner không khớp, ID trùng, tương tác mồ côi hoặc map key khác contactId được cách ly và báo diagnostics. Hai đầu của map mismatch đều bị cách ly. Trường hợp không có bằng chứng lịch sử đủ dùng sẽ không được suy đoán sửa. Công cụ không phục hồi thông tin đã mất khỏi nguồn xuất.

## Adapter database dành cho người duy trì

Module `qa047-contact-dates-db.mjs` xuất `auditDatabase(client, { userId, targetId })` và `applyDatabasePlan(client, plan, { userId, targetId })`. Nó không tạo kết nối, không đọc dotenv, không có URL mặc định và không có CLI ghi database. Người duy trì phải xác định rõ database, owner UUID và định danh target, dùng riêng một pg client đã kết nối, đang idle, có `getTransactionStatus()`; không đưa Pool hoặc client có transaction/công việc đồng thời của caller vào.

Audit mở transaction REPEATABLE READ READ ONLY, dùng SQL SELECT trực tiếp. Không gọi ContactService vì các getter của service có thể khởi tạo schema. Apply là thao tác riêng: xác minh digest/target/user, khóa contact theo thứ tự ID và các tương tác hiện có, yêu cầu FK contact_id đã validated và immediate, đối soát timestamp/xmin/history fingerprint rồi cập nhật có điều kiện. Mọi candidate thuộc cùng transaction; lỗi sẽ rollback. Chỉ `last_contacted_at` đổi, `updated_at` giữ nguyên. So sánh và MAX chạy trong PostgreSQL để giữ microsecond.

Replay đã thỏa điều kiện trả0 thay đổi; ngày hiện tại phải ít nhất bằng cả ngày đã lập kế hoạch và lịch sử hiện hành. Dữ liệu thay đổi trước apply bị từ chối để audit lại. Diagnostics/quarantine cần xử lý riêng; không được gọi những dòng đó là đã sửa. Plan/receipt chứa ID và ngày, không chép tên, email hoặc ghi chú; vẫn phải lưu như artifact nội bộ. Không sửa hay tái tạo schema để vượt FK guard.

## Kiểm thử

```powershell
rtk run node --test tools/maintenance/qa047-contact-dates.test.mjs
```

Test file dùng fixture tổng hợp và thư mục tạm mới, xác minh đường dẫn trước khi xóa chính thư mục đó. Test database nằm ở `qa047-contact-dates-db.test.mjs`, chỉ chạy khi cung cấp rõ `JOBTRACK_QA047_OWNED_RUNTIME` cho PostgreSQL test mới do task tạo: manifest phải khớp Docker ID/image/owner label, loopback port, tmpfs256MiB, AutoRemove, không có bind/volume. Không có fallback sang DB vận hành. Bộ test giả lập thiếu FK bằng wrapper; ca khóa chặn thêm tương tác sử dụng hai kết nối thật. Không chạy migration, account generator hoặc đọc dữ liệu thật từ công cụ này.
