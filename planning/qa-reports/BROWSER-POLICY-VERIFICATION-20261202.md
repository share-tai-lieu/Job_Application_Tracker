# Firefox modal và WebKit SameSite — 2026-12-02

## Cập nhật sau yêu cầu strict wrap bắt buộc

[Bản sửa và nghiệm thu source mới](DIALOG-STRICT-WRAP-CLOSURE-20261202.md) đã đạt strict forward/reverse ở cả bốn tổ hợp Firefox trên bundle candidate, cùng suite modal 30 ca trên ba engine và gate SameSite 2404 chạy lại đạt 12/12. Reviewer độc lập PASS. **Chưa triển khai bản sửa modal mới vào container Web**; snapshot image đang phát hành và các NOT PASS bên dưới vẫn đúng cho lượt kiểm chứng cũ, không được chuyển thành live PASS.

## Snapshot kiểm chứng trước bản sửa

Đã hoàn thành lượt kiểm chứng bổ sung với lead phân tích và reviewer độc lập. **SameSite đạt trên WebKit revision 2404. Firefox đạt kiểm tra isolation và khả năng thao tác bằng bàn phím; strict wrap trực tiếp vẫn không đạt ở cả bốn tổ hợp.** Không chuyển một kết quả fail thành PASS và không kết luận toàn kế hoạch đạt 100%.

## Phạm vi và bảo toàn

Không sửa code ứng dụng, dependency, lockfile, cấu hình cookie hoặc container. Firefox chạy bundle trích từ image đang phát hành `sha256:3dd9d8e461c7f4aee752e45e26c58f4598554356eb72cc507b4982f8a8f0c364`: 157 file được đối chiếu hash trước chạy. Server loopback riêng trả fixture API tổng hợp; đây không phải kiểm thử tài khoản/backend thật.

Gói công cụ bổ sung được cài tại `F:/Temp/jobtrack-policy-closure-20261202/toolchain`, pin `playwright-core@1.66.0-alpha-2026-12-02`. Browser revision mới được thêm song song trong cache Playwright Windows; không thay browser cũ hoặc dependency dự án. WebKit cũ 2388 và mới 2404 cùng tự báo version 27.2, nên provenance ghi riêng revision, đường dẫn executable và SHA256; không suy bản sửa chỉ từ version string.

Đối soát production sau kiểm thử: Web vẫn `f17e4aa639f2453f8056f90cfc6f280e8883ce1cec2653c0d8f1fb0d02c98327`, image giữ nguyên; API ID/image/start/config/network giữ nguyên. Snapshot chỉ đọc vẫn 43 bảng, 18 migration, 430 cột, stale 0; fingerprint `f681db827459807f51b4798511d1c531d919ec9db1f51f0a82e5bee9d19964ae` không đổi. Không commit/push.

## SameSite: đã có bằng chứng enforcement

Hai server owned bind `127.0.0.1:port0` và `127.0.0.2:port0`, tương ứng hai site khác nhau. Cookie hoàn toàn tổng hợp được seed bằng HTTP `Set-Cookie` thật, không dùng `addCookies()`. Mỗi ca dùng context mới; server ghi tên cookie thực nhận, không suy từ enum của Playwright. Không route interception hoặc fulfillment. Các trang fixture chỉ chứa URL owned; không quan sát request ra origin ngoài. Không gọi đây là cơ chế chặn egress được cưỡng chế.

HTTP dùng Lax/Strict không có Secure; HTTPS dùng Lax/Strict/None với Secure. Tất cả cookie đều HttpOnly, Path=/api. Sáu ca mỗi protocol gồm same-site top-level GET, same-site POST bằng fetch, same-site GET bằng fetch; cross-site top-level GET bằng link, POST bằng form và GET fetch có credentials.

| Engine | Kết quả | Ý nghĩa |
| --- | --- | --- |
| Chromium 159.0.8154.6 | 12/12 PASS | Đối chứng cùng ma trận |
| WebKit Windows revision 2388 | 6/12 PASS, sáu ca cross-site FAIL | Browser cũ thực sự gửi cả Lax/Strict sai ngữ cảnh; không chỉ sai metadata |
| WebKit Windows revision 2404 | 12/12 PASS | Đã xác minh policy bằng request server thực nhận |

Ở HTTPS trên 2404, cross-site GET nhận Lax + None nhưng không Strict; cross-site POST nhận **chỉ None**, Lax/Strict vắng mặt. Đây là đối chứng quan trọng, loại cách giải thích mọi cookie đều bị chặn. Cross-site fetch cũng chỉ nhận None. HTTP cross-site GET chỉ nhận Lax; POST/fetch không nhận Lax/Strict.

Reviewer tái dựng harness cũ và xác nhận giữa các lượt chỉ thêm import/whitelist/lựa chọn engine mới; không nới assertion. Harness cũ SHA256 `d6ad7a9bb0abd29893d7f0be92d7079e4e0d2b366301779c229f662b0ad7a9c5`, harness hiện hành `e5b74c19f84956f903044b0eadeccdd8044d9bbfa10d5469e4fb8b9c86284cd2`.

Lỗi 2388 phù hợp issue primary upstream `https://github.com/microsoft/playwright/issues/44141`. Kết luận 2404 dựa trên thực thi, không khẳng định ancestry của binary hay nó chứa một commit WebKit cụ thể. Không suy kết quả thành chứng nhận Safari macOS/iOS, mọi browser, CSRF end-to-end hoặc OAuth thật. Stable 2388 cũ vẫn lỗi; test dùng bản đó chưa được coi là gate SameSite đáng tin cậy.

## Firefox: xác minh hành vi, giữ strict wrap là NOT PASS

Firefox 159.0, revision 1572, headless, preference mặc định. Chạy đủ 390/1440 × light/dark trên bundle production với fixture API owned. Tất cả bốn tổ hợp đều:

- Truy cập đủ 11 control bằng bàn phím.
- Không quan sát focus vào control nền khi modal mở; thử focus nút mở ở nền bị chặn.
- Sau các bước biên, bàn phím quay lại control thực trong modal ở cả hai chiều.
- Escape đóng modal và trả focus về nút mở.
- Không page error; ảnh chụp được lưu và hash.

**Strict forward wrap và reverse wrap đều FALSE ở 4/4 tổ hợp.** Cụ thể, không quan sát last + một Tab → first hoặc first + một Shift+Tab → last. Trace có trạng thái DIALOG/BODY trước khi trở lại control. Không gọi BODY là bằng chứng chắc chắn focus đang ở browser chrome.

Positive calibration dùng native `showModal()` tối giản cũng cho hành vi biên tương tự và chặn focus nền; negative control dùng `show()` thực sự cho focus thoát ra nút nền. Kết quả không cho thấy lỗi riêng của implementation JobTrack, nên không thêm custom focus trap chỉ để làm assertion cũ đạt. Đây là PASS có phạm vi cho isolation/khả năng thao tác, **không phải strict-wrap PASS hoặc chứng nhận H102/WCAG toàn diện**. Mục strict-wrap được chuyển từ “chưa đo đủ” sang “đã tái hiện, không đạt tiêu chí trực tiếp”; nếu strict wrapping là yêu cầu sản phẩm bắt buộc, việc thay đổi hành vi Dialog vẫn là công việc còn mở.

Giữ nguyên các lần chẩn đoán: lượt đầu selector dùng thiếu phần “cá nhân” trong tên dialog; r2 đã đo đủ bốn ca nhưng fail cuối do hai GET `/favicon.ico` của trang calibration bị coi là request ngoài allowlist. R3 sửa đúng link favicon calibration sang asset SVG đã hash; các assertion bàn phím không bị nới. R3 exit 0 biểu thị runner hoàn tất, không biến `strictWrapPassed:false` thành true.

## Bằng chứng và review

Thư mục `F:/Temp/jobtrack-policy-closure-20261202/`:

- `samesite-failure.json`: lượt đầu có interception, giữ làm chẩn đoán.
- `samesite-r2-chromium-result.json`, `samesite-r2-webkit-result.json`, `samesite-r2-webkitNext-result.json`: ma trận HTTP/HTTPS không interception và tên cookie nhận được.
- `firefox-failure.json`, `firefox-r2-failure.json`, `firefox-r3-result.json`: lịch sử và trace bốn tổ hợp cuối.
- `firefox-r3-*.png`, `toolchain-provenance.json`, `operational-after.json`.
- Các `*-cleanup.json`: browser/server riêng đã đóng, TLS tổng hợp đã xóa.

Lead `firefox_boundary_lead` và `webkit_samesite_lead` phân tích chỉ đọc; root viết/chạy harness. Reviewer `browser_policy_independent_review` đối chiếu raw JSON, tái dựng hash harness, kiểm tra PNG và cleanup: **PASS cho bằng chứng và kết luận có phạm vi**, không xác nhận strict wrap Firefox đạt.

Google OAuth, email inbox và PayOS thật tiếp tục thiếu môi trường test bên ngoài; lượt này không thay trạng thái các mục đó.
