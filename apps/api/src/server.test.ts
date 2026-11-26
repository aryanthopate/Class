import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { buildServer } from "./server.js";

describe("Classefy API server", () => {
  it("GET /health returns 200 ok", async () => {
    const app = await buildServer();
    const res = await app.inject({ method: "GET", url: "/health" });
    assert.equal(res.statusCode, 200);
    const body = res.json();
    assert.equal(body.status, "ok");
    assert.equal(body.service, "classefy-api");
    await app.close();
  });

  it("GET /me without Authorization header returns 401", async () => {
    const app = await buildServer();
    const res = await app.inject({ method: "GET", url: "/me" });
    assert.equal(res.statusCode, 401);
    await app.close();
  });

  it("POST /api/uploads/init without Authorization header returns 401", async () => {
    const app = await buildServer();
    const res = await app.inject({
      method: "POST",
      url: "/api/uploads/init",
      payload: {},
    });
    assert.equal(res.statusCode, 401);
    await app.close();
  });
});
