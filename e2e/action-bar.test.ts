import AxeBuilder from "statius/axe";
import type { Page } from "statius/test";
import { expect, test } from "./helpers/host";
import { parity } from "./helpers/parity";
import { nextFrames } from "./helpers/timers";

const bar = (page: Page) => page.getByRole("toolbar", { name: "Formatting" });
const more = (page: Page) => bar(page).getByRole("button", { name: "More" });
const names = (page: Page) =>
  bar(page)
    .locator(".bx--action-bar__button")
    .evaluateAll((nodes) =>
      nodes
        .filter((node) => node.checkVisibility())
        .map(
          (node) =>
            node.querySelector(".bx--assistive-text")?.firstChild
              ?.textContent ?? node.textContent?.trim(),
        ),
    );

/** Resize the bar and wait for the layout to settle. */
async function resize(page: Page, width: number, selector = "#basic") {
  await page.locator(selector).evaluate((node, value) => {
    node.style.width = `${value}px`;
  }, width);
  await nextFrames(page);
}

test.describe("ActionBar", () => {
  test("has no detectable accessibility violations", async ({ page }) => {
    await page.goto("/action-bar.html");
    await expect(bar(page)).toBeVisible();
    await parity(page).toHold("axe", { include: "#app" });
  });

  test("has none with the menu open, narrow, in Gray 100", async ({ page }) => {
    await page.goto("/action-bar.html");
    await page.evaluate(() =>
      document.documentElement.classList.add("bx--g100"),
    );
    await resize(page, 260);
    await more(page).click();
    await expect(page.getByRole("menu")).toBeVisible();
    // The menu is portalled out of #app, so the page's own rules are off.
    await parity(page).toHold("axe", {
      disableRules: ["region", "landmark-one-main", "page-has-heading-one"],
    });
  });

  test("shows the tooltip with its shortcut", async ({ page }) => {
    await page.goto("/action-bar.html");
    await page.getByRole("button", { name: "Bold" }).hover();
    const tooltip = page
      .locator(".bx--tooltip--visible, .bx--assistive-text")
      .filter({ hasText: "Bold" });
    await expect(tooltip.first()).toBeVisible();
    await expect(tooltip.first()).toContainText(/Ctrl|⌘/);
  });

  test("collapses what does not fit into the menu, last first", async ({
    page,
  }) => {
    await page.goto("/action-bar.html");
    expect(await names(page)).toContain("Delete");
    await expect(more(page)).toHaveCount(0);

    await resize(page, 420);
    await expect(more(page)).toBeVisible();
    // Underline has the lowest priority, then the end of the row goes.
    expect(await names(page)).not.toContain("Underline");
    expect(await names(page)).toContain("Undo");
    // The pinned Save never goes.
    expect(await names(page)).toContain("Save");

    await resize(page, 640);
    await expect(more(page)).toHaveCount(0);
    expect(await names(page)).toContain("Underline");
  });

  test("runs a collapsed button from the menu, and returns focus", async ({
    page,
  }) => {
    await page.goto("/action-bar.html");
    await resize(page, 300);
    const trigger = more(page);
    await trigger.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("menu")).toBeVisible();
    await page.getByRole("menuitem", { name: "Copy" }).click();
    await expect(page.getByTestId("clicks")).toHaveText("copy");
    await expect(page.getByRole("menu")).toHaveCount(0);
    await expect(trigger).toBeFocused();
  });

  test("closes the menu opened by the pointer with Escape", async ({
    page,
  }) => {
    await page.goto("/action-bar.html");
    await resize(page, 300);
    await more(page).click();
    await expect(page.getByRole("menu")).toBeVisible();
    // The trigger's tooltip is open from the hover; it must not take the key.
    await page.keyboard.press("Escape");
    await expect(page.getByRole("menu")).toHaveCount(0);
    await expect(more(page)).toBeFocused();
  });

  test("swaps Left and Right, and mirrors, under dir=rtl", async ({ page }) => {
    await page.goto("/action-bar.html");
    await page.evaluate(() =>
      document.documentElement.setAttribute("dir", "rtl"),
    );
    await resize(page, 300);
    const trigger = more(page);
    const toolbar = bar(page);
    const box = await toolbar.boundingBox();
    const moreBox = await trigger.boundingBox();
    // The trigger sits at the inline end, which is the left in RTL.
    if (!box || !moreBox) throw new Error("the bar has no box");
    expect(moreBox.x - box.x).toBeLessThan(2);

    await page.getByRole("button", { name: "Undo" }).focus();
    await page.keyboard.press("ArrowLeft");
    await expect(page.getByRole("button", { name: "Redo" })).toBeFocused();
    await page.keyboard.press("ArrowRight");
    await expect(page.getByRole("button", { name: "Undo" })).toBeFocused();
  });

  test("shows a pressed button without color in forced colors", async ({
    page,
  }) => {
    await page.emulateMedia({ forcedColors: "active" });
    await page.goto("/action-bar.html");
    const pressed = page.getByRole("radio", { name: "Align left" });
    const plain = page.getByRole("radio", { name: "Align center" });
    const paint = (node: ReturnType<Page["locator"]>) =>
      node.evaluate((el) => {
        const style = getComputedStyle(el);
        return `${style.backgroundColor}|${style.color}`;
      });
    expect(await paint(pressed)).not.toBe(await paint(plain));
  });

  test("keeps the keys of a nested field and dropdown", async ({ page }) => {
    await page.goto("/action-bar-fields.html");
    await page.getByRole("button", { name: "Add row" }).focus();
    await page.keyboard.press("ArrowRight");
    await expect(page.getByRole("combobox")).toBeFocused();
    await page.keyboard.press("ArrowRight");
    await expect(page.getByRole("searchbox", { name: "Find" })).toBeFocused();
    await page.keyboard.type("abc");
    await page.keyboard.press("ArrowLeft");
    await expect(page.getByRole("searchbox", { name: "Find" })).toBeFocused();
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("ArrowLeft");
    await expect(page.getByRole("searchbox", { name: "Find" })).toBeFocused();
    // At the start of the text, Left leaves the field.
    await page.keyboard.press("ArrowLeft");
    await expect(page.getByRole("combobox")).toBeFocused();
    // The bar is one tab stop, so Tab skips the buttons on either side.
    await page.keyboard.press("Tab");
    await expect(page.locator("#after")).toBeFocused();
    // And Shift+Tab comes back to the item that was last in focus.
    await page.keyboard.press("Shift+Tab");
    await expect(page.getByRole("combobox")).toBeFocused();
  });

  test("a vertical bar moves with Up and Down and collapses to its height", async ({
    page,
  }) => {
    await page.goto("/action-bar-vertical.html");
    const tools = page.getByRole("toolbar", { name: "Tools", exact: true });
    await expect(tools).toHaveAttribute("aria-orientation", "vertical");
    // A column is as wide as its buttons, not as wide as the page.
    expect((await tools.boundingBox())?.width).toBeLessThanOrEqual(48);
    await expect(tools.getByRole("button", { name: "More" })).toBeVisible();
    await tools.getByRole("button", { name: "Add" }).focus();
    await page.keyboard.press("ArrowRight");
    await expect(tools.getByRole("button", { name: "Add" })).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await expect(tools.getByRole("button", { name: "Copy" })).toBeFocused();
  });

  test("accounts for every button of forty as the bar resizes", async ({
    page,
  }) => {
    await page.goto("/action-bar-many.html");
    const many = page.getByRole("toolbar", { name: "Many tools" });
    for (const width of [1400, 700, 300, 700, 1400]) {
      await resize(page, width, "#many");
      const shown = await many
        .locator(".bx--action-bar__button")
        .evaluateAll(
          (nodes) => nodes.filter((node) => node.checkVisibility()).length,
        );
      const trigger = many.getByRole("button", { name: "More" });
      if (shown === 40) {
        await expect(trigger).toHaveCount(0);
        continue;
      }
      await trigger.click();
      await expect(
        page.locator('[role="menu"] [role^="menuitem"]'),
      ).toHaveCount(40 - shown);
      await page.keyboard.press("Escape");
      await expect(page.getByRole("menu")).toHaveCount(0);
    }
  });

  test("forces about one layout per frame while forty buttons resize", async ({
    page,
    browserName,
  }) => {
    test.skip(browserName !== "chromium", "reads Chromium's layout counters");
    await page.goto("/action-bar-many.html");
    await expect(page.getByRole("toolbar")).toBeVisible();
    const session = await page.context().newCDPSession(page);
    await session.send("Performance.enable");
    const layouts = async () => {
      const { metrics } = await session.send("Performance.getMetrics");
      return (
        metrics.find((metric) => metric.name === "LayoutCount")?.value ?? 0
      );
    };
    const frames = 120;
    const before = await layouts();
    await page.evaluate(
      (count) =>
        new Promise<void>((resolve) => {
          const node = document.querySelector<HTMLElement>("#many");
          let frame = 0;
          const step = () => {
            if (node) node.style.width = `${1400 - frame * 9}px`;
            frame += 1;
            if (frame < count) requestAnimationFrame(step);
            else resolve();
          };
          requestAnimationFrame(step);
        }),
      frames,
    );
    // Writing the width is one layout a frame, and a collapse the observer
    // causes in the same frame is a second. Reading a size per button would
    // add forty a frame.
    expect(((await layouts()) - before) / frames).toBeLessThan(2.5);
  });
});

/** Set the width of the bar with this name, and wait for it to settle. */
async function resizeFlush(page: Page, box: string, width: number) {
  await resize(page, width, box);
  await nextFrames(page);
}

test.describe("ActionBar flush", () => {
  test("a path that fits stands at the start of the bar", async ({ page }) => {
    const text = page.locator("#path .bx--action-bar__text");
    const gap = await text.evaluate((el) => {
      const path = el.querySelector("bdi") ?? el;
      return (
        path.getBoundingClientRect().left - el.getBoundingClientRect().left
      );
    });
    // Its padding and the line of the bar.
    expect(gap).toBeLessThanOrEqual(17);
  });

  test("a path loses its start, and shows it on hover", async ({ page }) => {
    const path = page.locator("#path");
    await path.evaluate((el) => {
      el.style.width = "280px";
    });
    const text = path.locator(".bx--action-bar__text");
    const box = await text.boundingBox();
    const name = await path.getByText("pgpool.go").boundingBox();
    if (!box || !name) throw new Error("no box");
    expect(name.x).toBeGreaterThan(box.x);
    expect(name.x + name.width).toBeLessThanOrEqual(box.x + box.width);
    await text.hover();
    await expect(text).toHaveAttribute("title", /^platform.*pgpool\.go$/);
  });

  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1100, height: 520 });
    await page.goto("/action-bar-flush.html");
  });

  const collapsed = (page: Page, name: string) =>
    page
      .getByRole("toolbar", { name })
      .locator(".bx--action-bar__button--collapsed");

  test("has no detectable accessibility violations", async ({ page }) => {
    await expect(page.getByRole("toolbar", { name: "Logs" })).toBeVisible();
    await parity(page).toHold("axe", { include: "#app" });
  });

  // The field takes the room of the buttons that collapsed.
  test("brings the buttons beside a growing field back", async ({ page }) => {
    for (const [box, name] of [
      ["#logs", "Logs"],
      ["#change", "Change"],
    ]) {
      await expect(collapsed(page, name)).toHaveCount(0);
      await resizeFlush(page, box, 390);
      await expect(collapsed(page, name)).toHaveCount(3);
      await resizeFlush(page, box, 1068);
      await expect(collapsed(page, name)).toHaveCount(0);
    }
  });

  test("a growing field keeps its least width", async ({ page }) => {
    await resizeFlush(page, "#logs", 390);
    const field = page.locator("#logs .bx--action-bar__item--grow");
    expect((await field.boundingBox())?.width).toBe(160);
  });

  test("is as high as its size, and so is every part", async ({ page }) => {
    const heights = await page
      .locator("#query [role=toolbar]")
      .evaluateAll((bars) =>
        bars.map((node) => {
          const parts = node.querySelectorAll(
            ".bx--action-bar__items > *, .bx--search-input, .bx--list-box__field",
          );
          return [
            node.getBoundingClientRect().height,
            ...new Set(
              Array.from(parts, (part) => part.getBoundingClientRect().height),
            ),
          ];
        }),
      );
    expect(heights).toEqual([
      [24, 23],
      [32, 31],
      [40, 39],
      [48, 47],
    ]);
  });

  test("the text below a query field does not scroll the bar", async ({
    page,
  }) => {
    const field = page.getByRole("combobox", { name: "Query" });
    await field.focus();
    const logs = page.getByRole("toolbar", { name: "Logs" });
    const room = await logs.evaluate(
      (node) => node.scrollHeight - node.clientHeight,
    );
    expect(room).toBe(0);
    await expect(field).toHaveAccessibleDescription(/Level: error/);
  });

  test("a primary button differs from the others in high contrast", async ({
    page,
  }) => {
    await page.emulateMedia({ forcedColors: "active" });
    const fill = (name: string) =>
      page
        .locator("#change")
        .getByRole("button", { name })
        .evaluate((node) => getComputedStyle(node).backgroundColor);
    expect(await fill("Approve")).not.toBe(await fill("Request changes"));
  });
});

test("a flush bar shows a mistake in the menu of its field, not below it", async ({
  page,
}) => {
  await page.goto("/action-bar-flush.html");
  const bar = page.getByRole("toolbar", { name: "Logs" });
  const query = page.getByRole("combobox", { name: "Query" });
  const height = async () => (await bar.boundingBox())?.height;
  const before = await height();

  await query.fill("servce:pgpool levl:warn lev");
  await expect(page.getByRole("option")).toHaveCount(3);
  await expect(page.getByRole("group", { name: /servce/ })).toBeVisible();
  expect(await height()).toBe(before);

  const { violations } = await new AxeBuilder({ page })
    .include(".bx--token-search__menu")
    .include("#logs")
    .analyze();
  expect(violations).toEqual([]);

  await query.fill("zzz:pgpool level:zzzzz ");
  await expect(page.locator(".bx--token-search__menu")).toBeVisible();
  await expect(page.getByRole("option")).toHaveCount(0);
  const { violations: alone } = await new AxeBuilder({ page })
    .include(".bx--token-search__menu")
    .include("#logs")
    .analyze();
  expect(alone).toEqual([]);
});
