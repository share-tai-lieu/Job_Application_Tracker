# Đóng kiểm chứng strict wrap modal — 2026-12-02

**Cập nhật phát hành:** bản sửa đã triển khai vào container Web; [báo cáo triển khai và kiểm chứng live](DIALOG-MODAL-WEB-RELEASE-20261202.md) là trạng thái hiện hành. Nội dung dưới đây giữ snapshot nghiệm thu source trước phát hành.

**Đã sửa và nghiệm thu ở source/bundle candidate. Firefox đạt wrap trực tiếp hai chiều ở cả bốn tổ hợp; gate SameSite WebKit 2404 chạy lại đạt 12/12 và từ chối toolchain cũ. Bản sửa modal mới chưa phát hành vào container Web.** C2 D0–D7 và tám khoản nợ bảo trì giữ trạng thái đã hoàn tất trong phạm vi các báo cáo trước; không mở lại hoặc chạy lại toàn bộ các phase đó.

## Phạm vi thay đổi

Baseline Git `8c81e57952f4ccb5bd406c35ddeceaf34b7f8742`, nhánh hiện có `fix/qa-backlog-reconcile-20261201`. Chỉ một file ứng dụng thay đổi trong lượt này: `apps/web/src/components/ui.tsx`. Native `showModal()`, Escape, busy guard, trả focus và nhánh inline/page được giữ. Handler mới chỉ xử lý Tab/Shift+Tab ở biên, hoặc khi không còn control khả dụng; danh sách control được tính lại cho từng sự kiện, bỏ qua disabled/ẩn/inert và giữ thứ tự tabindex/radio.

Hai lead chỉ đọc đề xuất source và kiểm thử; root là đầu mối duy nhất áp dụng patch. Reviewer độc lập `dialog_policy_independent_review` kết luận **PASS có phạm vi, không còn finding chặn tích hợp trong sáu file được review**. Không commit/push, thay dependency/lockfile, đổi API/cookie/schema hoặc triển khai runtime.

SHA256 `ui.tsx`: `1fae2ca0f2ad4905c7641f31877182aec18d2c0825d28a56cbdadc7d89ca2455`. Sáu file code/test/config/gate được ghi đầy đủ trong `F:/Temp/jobtrack-dialog-wrap-20261202/verification-final.json`; digest danh sách theo thứ tự trong artifact là `7cc855c0218f5605f6cebbfe2c851264a042c5396dca4e104ffdc9963cb05d35`. Reviewer đối chiếu cùng sáu hash theo thứ tự đường dẫn đã sắp xếp, digest `d18e0e4de7f37a75a2a1424d1b830d1452e86406ae5e17f1e63bc3fd8be6f264`.

## Kết quả kiểm thử mới

- Web unit: **284/284**, 34/34 file; build TypeScript/Vite exit **0**. Kết quả máy nằm trong `test-gate.json`, `build-gate.json` và log tương ứng.
- Suite modal: **30/30 ca duy nhất** trên Firefox, Chromium, WebKit, không skip/flaky/retry. Mỗi engine có bốn ca hồ sơ 390/1440 × light/dark và sáu ca fixture dùng chính React `Dialog`.
- Reviewer yêu cầu siết ba ca tabindex dương: giữ assertion strict hai biên, thêm kiểm tra truy cập đủ bốn control theo cả hai chiều và focus luôn trong modal ở từng bước. **3/3 ca cùng ID chạy lại đạt**, không cộng thành 33 ca duy nhất. Những thân test khác và toàn bộ source ứng dụng/fixture không đổi.
- Hồi quy hiện hữu `primitives.spec.ts` và `overlay-lifecycle.spec.ts`: **10/10 trên Chromium**, gồm pending save, lỗi, dirty guard, Escape, backdrop và CSV keyboard region.
- Bundle build candidate: **4/4 Firefox**. Mỗi ca đạt last + một Tab → first và first + một Shift+Tab → last, truy cập đủ 11 control, chặn focus nền, Escape trả trigger, không page error. Dùng API fixture tổng hợp trên loopback riêng, không gọi backend production.
- SameSite Windows WebKit 2404: **12/12 HTTP/HTTPS** bằng tên cookie server thực nhận. Guard từ chối package 1.65.1/revision cũ trước khi tạo output; lỗi OpenSSL tổng hợp được ghi là fail và vẫn dọn sạch tài nguyên.

Suite/bundle ban đầu có source digest `7ece23ca8c0306fba0d097ba64f7d0f66eade61a53975597c595714d63e06dbe`; lượt siết đúng ba test có digest `52e60e623f596ac8889f6bea51bbedef25a9488277b10623c3a42a10ba00cd17`. Đối chiếu manifest xác nhận chỉ block test đó thay đổi, không có source ứng dụng đổi sau unit/build hoặc kiểm tra bundle.

Bundle manifest đối chiếu 1.311 file trong thư mục dist đang giữ cả asset lịch sử; không gọi đây là 1.311 file mới hoặc image mới. HTML entry candidate SHA256 `65cc8399100fd0e21dc11bdac18c724f92daf82b48e964795e45ba056b78bb30`.

## Chẩn đoán được giữ nguyên

Red test trước sửa thất bại đúng tại Tab từ nút lưu về nút đóng trên Firefox. Lần khởi tạo runner trước đó lỗi khai báo browserName ở describe được giữ riêng, không tính là red sản phẩm. Candidate đầu đạt 27/30; probe native độc lập xác nhận Firefox/WebKit có bước DIALOG giữa nhóm tabindex dương và control zero. Điều kiện xử lý trên chính DIALOG được thu hẹp để không tạo vòng lặp nội bộ. Ca mở modal lồng chuyển sang focus + Enter, phù hợp kiểm thử bàn phím và hợp đồng trả focus thật trước mở.

Harness bundle kế thừa bản r3 có hash đã xác minh. Giữ trường chẩn đoán `keyboardReturnedAfterBoundary`, nhưng bỏ yêu cầu phải có fallback DIALOG/BODY khỏi predicate isolation vì yêu cầu mới là wrap trực tiếp. Hai assertion strict không bị nới; harness mới còn assert rõ `strictWrapPassed === true` và `nativeIsolationPassed === true`. Toàn bộ kết quả NOT PASS của image cũ trong báo cáo trước vẫn giữ nguyên.

## Gate chạy lại được

Từ gốc repository, dùng thư mục output mới cho mỗi lượt:

```powershell
rtk run node apps/web/node_modules/@playwright/test/cli.js test --config apps/web/playwright.policy.config.ts --output F:/Temp/jobtrack-dialog-policy-next
rtk run node apps/web/scripts/verify-samesite.mjs --toolchain F:/Temp/jobtrack-policy-closure-20261202/toolchain/node_modules/playwright-core --output F:/Temp/jobtrack-samesite-next --openssl "C:/Program Files/Git/usr/bin/openssl.exe"
```

`playwright.policy.config.ts` chỉ chạy suite modal trên ba engine, không đổi cấu hình Playwright gốc. Script SameSite yêu cầu đường dẫn toolchain tường minh; không tự cài hoặc fallback sang browser dự án. Pin `playwright-core@1.66.0-alpha-2026-12-02`, revision 2404 và executable Windows SHA256 `7987fbd51cc17a4159cb1626c024fddee2e31762018e2df1e7d82dbb7a361a19`; lệch provenance thì dừng. Pin này phục vụ kiểm thử riêng, không nâng dependency ứng dụng. Khi đổi toolchain phải nghiệm thu lại provenance và ma trận, không tái dùng PASS hiện tại cho binary khác.

## Bảo toàn và giới hạn

Đối soát chỉ đọc cuối xác nhận Web/API ID, image, start/restart, cấu hình và network khớp mốc trước. Snapshot vẫn 43 bảng, 18 migration, 430 cột, stale 0; fingerprint `f681db827459807f51b4798511d1c531d919ec9db1f51f0a82e5bee9d19964ae` không đổi. `.gitignore`, hai CSS có patch từ trước, manifest/lockfile package và cấu hình Playwright gốc khớp hash baseline. Guard comment chạy strict trên đúng sáu file đạt. Browser/server thử nghiệm đã đóng, TLS tổng hợp đã xóa.

Web production vẫn image `sha256:3dd9d8e461c7f4aee752e45e26c58f4598554356eb72cc507b4982f8a8f0c364` của QA-053/QA-054; strict wrap mới cần một lượt phát hành riêng trước khi áp dụng cho người dùng container. Không suy kết quả candidate thành live PASS. Không chứng nhận Safari thật, mọi shadow DOM/iframe, accessibility toàn diện hoặc toàn dự án không còn lỗi. Google OAuth, email inbox và PayOS thật vẫn thiếu môi trường test bên ngoài theo xác nhận của người dùng.

Raw artifact ở `F:/Temp/jobtrack-dialog-wrap-20261202/`: `red-baseline/`, `red-firefox/`, `candidate-1/`, `candidate-2/`, `positive-tightened/`, `existing-regression/`, `native-positive-result.json`, `firefox-built-result.json`, bốn PNG kèm hash, `built-probe-provenance.json`, `samesite-2404/result.json`, `samesite-guards.json`, `samesite-tls-failure/result.json`, các cleanup và `verification-final.json`.
