import { expect, test } from "@playwright/test";
import packageJson from "../../../../package.json";

test("the Site is served by the pinned Bun release", async ({ request }) => {
  const response = await request.get("/api/runtime");
  expect(await response.json()).toEqual({ bun: packageJson.packageManager.replace("bun@", "") });
});
