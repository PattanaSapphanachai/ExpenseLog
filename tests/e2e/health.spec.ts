import { expect, test } from "@playwright/test";

test("public health endpoint does not expose financial state", async ({ request }) => {
  const response = await request.get("/api/health");
  await expect(response).toBeOK();
  expect(await response.json()).toEqual({ status: "ok", service: "inoutcome" });
});
