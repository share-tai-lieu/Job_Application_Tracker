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

for (const width of [320, 390, 768, 1440])
  for (const height of [480, 900])
    test(
      "secondary overlays " + width + "x" + height,
      async ({ page }, info) => {
        await page.setViewportSize({ width, height });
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
        const record = async (name) => {
          await page.evaluate(() => document.fonts.ready);
          const row = await measure(page, name);
          if (name === "roadmap") {
            row.inset = await page.locator("dialog[open]").evaluate((d) => {
              const r = d.getBoundingClientRect(),
                e = d.querySelector("input"),
                b = e.getBoundingClientRect();
              return { left: b.left - r.left, right: r.right - b.right };
            });
          }
          if (row.inset && Math.min(row.inset.left, row.inset.right) < 12)
            row.issues.push({
              reason: "roadmap fields touch dialog edges",
              inset: row.inset,
            });
          results.push(row);
          if (row.issues.length || row.pageWidth > width + 1)
            await info.attach(name, {
              body: await page.screenshot({ fullPage: true }),
              contentType: "image/png",
            });
        };
        try {
          await page.goto("/#applications", { waitUntil: "networkidle" });
          await page.evaluate(async () => {
            const { chatRepository } = await import("/src/data.ts");
            chatRepository.getHistory = async () => ({
              sessionId: "synthetic-layout",
              total: 1,
              messages: [
                {
                  id: "m-layout",
                  sender: "assistant",
                  message:
                    "Lịch sử tổng hợp để kiểm tra bố cục.\n\n```text\n" +
                    "synthetic-long-line-".repeat(30) +
                    "\n```",
                  createdAt: "2026-12-01T00:00:00.000Z",
                  provenance: "local_fallback",
                  receipts: [],
                },
              ],
            });
          });
          await page.getByLabel("Thao tác khác", { exact: true }).click();
          await page
            .getByRole("button", { name: "Mở trợ lý JobTrack", exact: true })
            .click();
          await expect(
            page.getByRole("dialog", { name: "Trợ lý JobTrack", exact: true }),
          ).toContainText("Lịch sử tổng hợp");
          await record("chat-history");
          await page
            .getByRole("button", { name: "Đóng trợ lý AI", exact: true })
            .click();
          await page.evaluate(async () => {
            const { chatRepository } = await import("/src/data.ts");
            chatRepository.getHistory = async () => {
              throw new Error(
                "Lỗi tải lịch sử tổng hợp dành cho kiểm thử bố cục trên màn hình hẹp.",
              );
            };
          });
          await page
            .getByRole("button", { name: "Mở trợ lý JobTrack", exact: true })
            .click();
          await expect(
            page.getByRole("button", {
              name: "Thử tải lại lịch sử",
              exact: true,
            }),
          ).toBeVisible();
          await record("chat-error");
          await page
            .getByRole("button", { name: "Đóng trợ lý AI", exact: true })
            .click();
          await page.goto("/#settings/security", { waitUntil: "networkidle" });
          await page
            .getByRole("button", {
              name: "Mật khẩu & phiên đăng nhập",
              exact: true,
            })
            .click();
          await expect(page.locator("dialog[open]")).toBeVisible();
          await record("security");
          await page.keyboard.press("Escape");
          await page.goto("/#application/demo-0", { waitUntil: "networkidle" });
          await page
            .getByRole("button", { name: "Thay / xóa hành động", exact: true })
            .click();
          await expect(page.locator("dialog[open]")).toBeVisible();
          await record("quick-action");
          await page.keyboard.press("Escape");
          await page.goto("/#application/demo-0/interviews", {
            waitUntil: "networkidle",
          });
          await page
            .getByRole("button", { name: "Thêm phỏng vấn", exact: true })
            .click();
          await expect(page.locator("dialog[open]")).toBeVisible();
          await record("interview-create");
          await page.keyboard.press("Escape");
          await page.goto("/#analytics/skills", { waitUntil: "networkidle" });
          await page
            .getByRole("button", {
              name: /^(Tạo kế hoạch kỹ năng|Tạo lại kế hoạch)$/,
            })
            .click();
          await expect(
            page.getByRole("dialog", {
              name: "Tạo kế hoạch kỹ năng",
              exact: true,
            }),
          ).toBeVisible();
          await record("roadmap");
          await page.keyboard.press("Escape");
          await page.goto("/#applications", { waitUntil: "networkidle" });
          await page.getByLabel("Thao tác khác", { exact: true }).click();
          await page
            .getByRole("button", { name: "Nhập từ file CSV", exact: true })
            .click();
          const csv = page.getByRole("dialog", {
            name: "Nhập hồ sơ hàng loạt từ file CSV",
            exact: true,
          });
          await csv
            .locator("input[type=file]")
            .setInputFiles({
              name: "synthetic-layout.csv",
              mimeType: "text/csv",
              buffer: Buffer.from(
                "company,position,status\nCông ty tổng hợp kiểm tra giao diện,Kỹ sư phát triển phần mềm và bảo đảm chất lượng,Saved",
              ),
            });
          await expect(csv.locator("tbody")).toContainText("Công ty tổng hợp");
          await record("csv-preview");
        } finally {
          await info.attach("geometry", {
            body: JSON.stringify({ width, height, results, errors, denied }),
            contentType: "application/json",
          });
        }
        expect(results).toHaveLength(7);
        expect(
          results.filter((r) => r.issues.length || r.pageWidth > width + 1),
        ).toEqual([]);
        expect(errors).toEqual([]);
        expect(denied).toEqual([]);
      },
    );
