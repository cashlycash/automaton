import { describe, it, expect, vi } from "vitest";
import { getGitHubTokenViaDeviceFlow } from "../setup/github-auth.js";

describe("getGitHubTokenViaDeviceFlow", () => {
  it("returns token after authorization_pending", async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({
        device_code: "dev_1",
        user_code: "ABCD-EFGH",
        verification_uri: "https://github.com/login/device",
        verification_uri_complete: "https://github.com/login/device?user_code=ABCD-EFGH",
        expires_in: 600,
        interval: 1,
      }), { status: 200, headers: { "Content-Type": "application/json" } }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ error: "authorization_pending" }), { status: 200, headers: { "Content-Type": "application/json" } }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ access_token: "ghp_token", token_type: "bearer" }), { status: 200, headers: { "Content-Type": "application/json" } }));

    const token = await getGitHubTokenViaDeviceFlow({
      clientId: "client_123",
      fetchFn: fetchMock as any,
      sleepMs: async () => {},
      onPrompt: () => {},
    });

    expect(token).toBe("ghp_token");
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("throws on expired_token", async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({
        device_code: "dev_2",
        user_code: "WXYZ-1234",
        verification_uri: "https://github.com/login/device",
        expires_in: 600,
        interval: 1,
      }), { status: 200, headers: { "Content-Type": "application/json" } }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ error: "expired_token" }), { status: 200, headers: { "Content-Type": "application/json" } }));

    await expect(getGitHubTokenViaDeviceFlow({
      clientId: "client_123",
      fetchFn: fetchMock as any,
      sleepMs: async () => {},
      onPrompt: () => {},
    })).rejects.toThrow("expired");
  });
});
