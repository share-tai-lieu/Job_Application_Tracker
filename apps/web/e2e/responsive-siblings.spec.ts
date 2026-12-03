import { test, expect } from "@playwright/test";
async function measure(page, name) {
  return page.evaluate((name) => {
    const visible = (e) => {
      const s = getComputedStyle(e),
        r = e.getBoundingClientRect();
      return (
        r.width > 0 &&
        r.height > 0 &&
        s.visibility !== "hidden" &&
        s.display !== "none" &&
        !e.closest('[aria-hidden="true"]')
      );
    };
    const label = (e) => ({
        tag: e.tagName,
        cls: typeof e.className === "string" ? e.className : "",
        id: e.id,
        text: (e.getAttribute("aria-label") || e.textContent || "")
          .trim()
          .slice(0, 100),
      }),
      root = document.querySelector("dialog[open]") || document.body;
    const controls = [
        ...root.querySelectorAll(
          'button,input,select,textarea,summary,[role="button"],h1,h2,label,.crm-contact-card,.crm-details-drawer,.velocity-metric-tiles,.goals-grid',
        ),
      ].filter(visible),
      issues = [];
    for (const e of controls) {
      const r = e.getBoundingClientRect();
      let scroller = null,
        clip = null;
      for (
        let p = e.parentElement;
        p && p !== document.documentElement;
        p = p.parentElement
      ) {
        const s = getComputedStyle(p),
          b = p.getBoundingClientRect();
        if (
          ["auto", "scroll"].includes(s.overflowX) &&
          p.scrollWidth > p.clientWidth + 1
        ) {
          scroller = label(p);
          break;
        }
        if (
          ["hidden", "clip"].includes(s.overflowX) &&
          (r.left < b.left - 2 || r.right > b.right + 2)
        ) {
          clip = { ...label(p), left: b.left, right: b.right };
          break;
        }
      }
      if (clip || (!scroller && (r.left < -1 || r.right > innerWidth + 1)))
        issues.push({
          ...label(e),
          left: r.left,
          right: r.right,
          width: r.width,
          clip,
          scroller,
        });
    }
    const dialog = document.querySelector("dialog[open]"),
      r = dialog?.getBoundingClientRect(),
      bar = document
        .querySelector(".bulk-actions-bar")
        ?.getBoundingClientRect(),
      nav = document.querySelector(".bottom-nav"),
      n =
        nav && getComputedStyle(nav).display !== "none"
          ? nav.getBoundingClientRect()
          : null;
    return {
      name,
      hash: location.hash,
      viewport: { width: innerWidth, height: innerHeight },
      pageWidth: document.documentElement.scrollWidth,
      bodyWidth: document.body.scrollWidth,
      controls: controls.length,
      issues,
      dialog: r
        ? {
            x: r.x,
            y: r.y,
            width: r.width,
            height: r.height,
            centerX: Math.abs(r.x - (innerWidth - r.width) / 2),
            centerY: Math.abs(r.y - (innerHeight - r.height) / 2),
          }
        : null,
      bulkOverlapsNavigation: !!(
        bar &&
        n &&
        bar.bottom > n.top &&
        bar.top < n.bottom
      ),
      bulk: bar
        ? {
            x: bar.x,
            y: bar.y,
            width: bar.width,
            height: bar.height,
            bottom: bar.bottom,
          }
        : null,
    };
  }, name);
}

for (const width of [320, 390, 768, 1024, 1440])
  for (const colorScheme of ["light", "dark"] as const)
    test(
      "expanded surfaces " + width + " " + colorScheme,
      async ({ page }, info) => {
        await page.setViewportSize({ width, height: 900 });
        await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
        const results = [],
          errors = [],
          denied = [];
        page.on("pageerror", (e) => errors.push(e.message));
        page.on("dialog", (d) => d.accept());
        await page.route("**/api/**", (route) => {
          const p = new URL(route.request().url()).pathname;
          if (p === "/api/pro/status")
            return route.fulfill({ json: { isPro: false } });
          denied.push({ method: route.request().method(), path: p });
          return route.abort();
        });
        await page.addInitScript(() => {
          localStorage.setItem("jobtrack.sidebar.pinned", "1");
        });
        const record = async (name) => {
          await page.evaluate(() => document.fonts.ready);
          const row = await measure(page, name);
          if (name === "resume-create" || name === "company-review") {
            const unstyled = await page
              .locator(".text-input,.textarea-input,.select-input")
              .evaluateAll((elements) =>
                elements
                  .filter(
                    (e) => parseFloat(getComputedStyle(e).borderTopWidth) < 1,
                  )
                  .map((e) => ({ id: e.id, cls: e.className })),
              );
            row.issues.push(
              ...unstyled.map((e) => ({
                reason: "missing shared control style",
                ...e,
              })),
            );
          }
          if (name === "ai-custom-client" && width <= 700) {
            const fields = await page
              .locator("#ai-client-select,#custom-client-input")
              .evaluateAll((elements) =>
                elements.map((e) => e.getBoundingClientRect().width),
              );
            row.issues.push(
              ...fields
                .filter((w) => w < 180)
                .map((w) => ({
                  reason: "squeezed AI connection field",
                  width: w,
                })),
            );
          }
          if (name === "resume-create" || name === "company-review") {
            const field = page.locator(".text-input").first();
            await field.focus();
            await field.evaluate(async (element) => {
              getComputedStyle(element).borderColor;
              await Promise.all(
                element
                  .getAnimations()
                  .map((animation) => animation.finished.catch(() => undefined)),
              );
            });
            const focus = await field.evaluate((e) => {
              const s = getComputedStyle(e),
                reference = document.createElement("span");
              reference.style.color = "var(--blue-500)";
              reference.style.backgroundColor = "var(--white)";
              reference.style.display = "none";
              e.parentElement.append(reference);
              const r = getComputedStyle(reference),
                expected = { border: r.color, background: r.backgroundColor };
              reference.remove();
              return {
                border: s.borderColor,
                background: s.backgroundColor,
                ring: s.boxShadow,
                focused: document.activeElement === e,
                expected,
                darkPreference: matchMedia("(prefers-color-scheme: dark)")
                  .matches,
              };
            });
            if (
              !focus.focused ||
              focus.ring === "none" ||
              focus.border !== focus.expected.border ||
              focus.background !== focus.expected.background ||
              focus.darkPreference !== (colorScheme === "dark")
            )
              row.issues.push({
                reason: "shared input focus/theme mismatch",
                focus,
              });
          }
          if (name === "decision-weights" && width <= 700) {
            const squeezed = await page
              .locator(".dm-weight-info")
              .evaluateAll((elements) =>
                elements
                  .filter((e) => e.getBoundingClientRect().width < 150)
                  .map((e) => e.textContent),
              );
            row.issues.push(
              ...squeezed.map((text) => ({
                reason: "squeezed weight label",
                text,
              })),
            );
          }
          if (name === "company-populated" && width <= 700) {
            const w = await page
              .locator(".company-info-block")
              .evaluate((e) => e.getBoundingClientRect().width);
            if (w < 150)
              row.issues.push({
                reason: "squeezed company identity",
                width: w,
              });
          }
          if (name === "bulk-selected" && width <= 700) {
            await page.evaluate(() =>
              window.scrollTo(0, document.documentElement.scrollHeight),
            );
            const last = await page
                .locator(".application-row")
                .last()
                .boundingBox(),
              toolbar = await page.locator(".bulk-actions-bar").boundingBox();
            row.lastRow = {
              bottom: last.y + last.height,
              toolbarTop: toolbar.y,
            };
            if (row.lastRow.bottom > row.lastRow.toolbarTop - 4)
              row.issues.push({
                reason: "bulk toolbar hides final application row",
                ...row.lastRow,
              });
          }
          results.push(row);
          if (
            row.issues.length ||
            row.pageWidth > width + 1 ||
            row.bulkOverlapsNavigation
          )
            await info.attach(name, {
              body: await page.screenshot({ fullPage: true }),
              contentType: "image/png",
            });
        };
        try {
          await page.goto("/#applications", { waitUntil: "domcontentloaded" });
          await page
            .getByRole("button", { name: "Danh sách", exact: true })
            .click();
          await page
            .locator(".application-list input[type=checkbox]")
            .nth(1)
            .check();
          await expect(
            page.getByRole("toolbar", { name: "Thao tác hàng loạt" }),
          ).toBeVisible();
          await record("bulk-selected");
          await page
            .getByRole("button", { name: "Bỏ chọn tất cả", exact: true })
            .click();
          if (width > 700) {
            await page
              .getByRole("button", {
                name: "Thu thanh điều hướng thành biểu tượng",
                exact: true,
              })
              .click();
            await page.mouse.move(width - 30, 200);
            await page.evaluate(async () => {
              await Promise.all(
                document
                  .getAnimations()
                  .filter(
                    (a) =>
                      a.effect?.target instanceof Element &&
                      a.effect.target.closest("aside.sidebar"),
                  )
                  .map((a) => a.finished.catch(() => {})),
              );
            });
            await record("sidebar-collapsed");
            const pin = page.getByRole("button", {
              name: "Ghim thanh điều hướng mở rộng",
              exact: true,
            });
            await pin.focus();
            await page.keyboard.press("Enter");
            await record("sidebar-pinned-again");
          }
          await page.getByLabel("Thao tác khác", { exact: true }).click();
          await page
            .getByRole("button", { name: "Nhập từ link", exact: true })
            .click();
          let modal = page.getByRole("dialog", {
            name: "Nhập tin tuyển dụng từ link",
            exact: true,
          });
          await modal
            .getByLabel("Đường dẫn tin tuyển dụng (URL)")
            .fill("https://example.invalid/jobs/layout");
          await page.evaluate(async () => {
            const { repository } = await import("/src/data.ts");
            repository.importUrl = async (url) => ({
              isJobPosting: true,
              company: "Công ty kiểm thử giao diện với tên doanh nghiệp dài",
              position: "Kỹ sư phát triển phần mềm và bảo đảm chất lượng",
              url,
              detectionNotes: [],
              warnings: [
                "Đây là nội dung tổng hợp dành cho kiểm thử giao diện.",
              ],
            });
          });
          await modal
            .getByRole("button", { name: "Phân tích", exact: true })
            .click();
          await expect(
            modal.getByLabel("Công ty *", { exact: true }),
          ).toBeVisible();
          await record("url-preview");
          await modal
            .getByRole("button", { name: "Đóng", exact: true })
            .click();
          const discard = page.getByRole("button", {
            name: "Bỏ thay đổi",
            exact: true,
          });
          if (await discard.count()) await discard.click();
          await page.goto("/#settings/connections", {
            waitUntil: "domcontentloaded",
          });
          await page.evaluate(async () => {
            const { repository } = await import("/src/data.ts");
            repository.listGrants = async () => [
              {
                id: "synthetic-layout-grant",
                client:
                  "custom-recruitment-assistant-for-front-end-interview-preparation",
                createdAt: "2026-12-01T00:00:00.000Z",
              },
            ];
          });
          await page
            .getByRole("button", {
              name: "Quản lý kết nối AI & MCP",
              exact: true,
            })
            .click();
          await expect(
            page.getByLabel("Chọn trợ lý AI", { exact: true }),
          ).toBeVisible();
          await record("ai-connections");
          await page
            .getByLabel("Chọn trợ lý AI", { exact: true })
            .selectOption("other");
          await expect(
            page.getByLabel("Tên client", { exact: true }),
          ).toBeVisible();
          await record("ai-custom-client");
          await page
            .getByRole("button", { name: "Đóng", exact: true })
            .first()
            .click();
          await page.goto("/#f/resume", { waitUntil: "domcontentloaded" });
          await page
            .getByRole("button", { name: "+ Thêm phiên bản mới", exact: true })
            .click();
          await expect(page.locator(".manager-form-view")).toBeVisible();
          await record("resume-create");
          await page.goto("/#f/decision", { waitUntil: "domcontentloaded" });
          await page
            .getByRole("button", {
              name: "Trọng số ưu tiên cá nhân",
              exact: true,
            })
            .click();
          await record("decision-weights");
          await page
            .getByRole("button", { name: "Chấm điểm cơ hội", exact: true })
            .click();
          await record("decision-scorecard");
          await page.goto("/#dashboard", { waitUntil: "domcontentloaded" });
          await page.evaluate(async () => {
            const { companyRepository } = await import("/src/data.ts");
            companyRepository.get = async (name) => ({
              name,
              industry: "Công nghệ thông tin và dịch vụ phát triển phần mềm",
              size: "1000+",
              headquarters: "Thành phố Hồ Chí Minh",
              website: "https://example.invalid/company",
              description: "Thông tin tổng hợp để kiểm tra giao diện.",
              techStack: ["TypeScript", "React", "PostgreSQL"],
              cultureScores: null,
              salaryBenchmarks: [
                {
                  role: "Kỹ sư phát triển phần mềm và bảo đảm chất lượng",
                  level: "Senior",
                  min: 20000000,
                  max: 40000000,
                  median: 30000000,
                  currency: "VND",
                  sampleSize: 7,
                },
              ],
              interviewQuestions: [],
              recentReviews: [],
              keyPros: [],
              keyRedFlags: [],
              provenance: {},
              places: null,
              enrichment: {
                canEnrich: false,
                running: false,
                attempts: 0,
                lastAttemptAt: null,
                lastError: null,
                missing: [],
              },
              updatedAt: "2026-12-01T00:00:00.000Z",
            });
            companyRepository.listSalaryContributions = async () => [];
            location.hash = "f/company";
          });
          await page
            .getByLabel("Tên công ty", { exact: true })
            .fill("Công ty phát triển phần mềm và công nghệ tuyển dụng");
          await page
            .getByRole("button", { name: "Tra cứu", exact: true })
            .click();
          await expect(
            page.getByRole("button", {
              name: "Đóng góp mức lương của bạn",
              exact: true,
            }),
          ).toBeVisible();
          await record("company-populated");
          await page
            .getByRole("button", {
              name: "Đóng góp mức lương của bạn",
              exact: true,
            })
            .click();
          await expect(page.locator(".salary-form")).toBeVisible();
          await record("company-salary");
          await page.locator(".tab-reviews").click();
          await page
            .getByRole("button", { name: "+ Viết đánh giá mới", exact: true })
            .click();
          await record("company-review");
          await page.goto("/#applications", { waitUntil: "domcontentloaded" });
          await page
            .getByRole("button", {
              name: "Mở công cụ và tài khoản",
              exact: true,
            })
            .click();
          await expect(page.locator(".mobile-drawer")).toBeVisible();
          await record("mobile-tools");
          await page.keyboard.press("Escape");
          await page.goto("/#auth", { waitUntil: "domcontentloaded" });
          await expect(page.locator(".auth-layout")).toBeVisible();
          await record("auth");
          await page.goto("/#forgot-password", { waitUntil: "domcontentloaded" });
          await expect(page.locator("input[type=email]")).toBeVisible();
          await record("forgot-password");
        } finally {
          await info.attach("geometry", {
            body: JSON.stringify({
              width,
              colorScheme,
              results,
              errors,
              denied,
            }),
            contentType: "application/json",
          });
        }
        expect(results).toHaveLength(width > 700 ? 15 : 13);
        expect(
          results.filter(
            (r) =>
              r.issues.length ||
              r.pageWidth > width + 1 ||
              r.bulkOverlapsNavigation,
          ),
        ).toEqual([]);
        expect(errors).toEqual([]);
        expect(denied).toEqual([]);
      },
    );
