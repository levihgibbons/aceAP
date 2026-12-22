/**
 * Demonstration H — predict first. In the angled-projectile lesson the
 * student picks the graph they expect for vy before running the Projectile
 * Lab. The answer shows only once they have both picked and watched the run
 * to the end, and neither the prediction nor the lab writes anything but a
 * simulation engagement event.
 */
import { expect, test, type Request } from "@playwright/test";
import { signInAs } from "./helpers/auth";
import { dtValue } from "./helpers/ui";

const LESSON = "physics-1.l.projectiles-angled";

test("Demo H: a prediction is revealed only after the run is watched, and nothing is graded", async ({ page }) => {
  test.setTimeout(120_000);
  await signInAs(page, "alex");

  const writes: Request[] = [];
  page.on("request", (req) => {
    const path = new URL(req.url()).pathname;
    if (req.method() !== "GET" && path.startsWith("/api/") && !path.startsWith("/api/activity/")) writes.push(req);
  });

  await page.goto(`/app/learn/${LESSON}`);
  const block = page.getByRole("region", { name: "Projectile lab: launched at an angle" });
  const lab = block.getByRole("region", { name: "Projectile Lab" });
  await expect(lab.getByLabel("Launch angle")).toHaveValue("50"); // client-only dynamic import

  const predict = block.getByRole("group", { name: "Predict first" });
  await expect(predict).toContainText("Pick what you expect before you run it.");

  await test.step("pick a graph, then watch to the end", async () => {
    // "Up to a peak, then back down": the common wrong idea.
    await predict.getByRole("radio").nth(1).check({ force: true });
    await expect(predict).toContainText("Prediction made.");
    await expect(predict.getByRole("button", { name: "Predict again" })).toHaveCount(0);

    await lab.getByLabel("Time t").focus();
    await page.keyboard.press("End");
    // 20 m/s at 50°: lands after 2·20·sin 50° / 9.8 = 3.13 s, with vy = −15.32 m/s.
    await expect(dtValue(lab, "Time t")).toHaveText("3.13 s");
    await expect(dtValue(lab, "vy")).toHaveText("−15.32 m/s");
  });

  await test.step("the reveal shows, and the prediction can be made again", async () => {
    await expect(predict).toContainText("Not quite: here is what happened.");
    await expect(predict).toContainText("a straight line with slope");
    await predict.getByRole("button", { name: "Predict again" }).click();
    await expect(predict).toContainText("Pick what you expect before you run it.");
  });

  expect(writes.map((r) => new URL(r.url()).pathname)).toEqual([]);
});
