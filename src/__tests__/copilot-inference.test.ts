import { afterEach, describe, expect, it, vi } from "vitest";
import { createInferenceClient } from "../conway/inference.js";

const originalFetch = global.fetch;

afterEach(() => {
  global.fetch = originalFetch;
  vi.restoreAllMocks();
});

describe("GitHub Copilot inference backend", () => {
  it("routes gpt models to Copilot endpoint when copilot key is configured", async () => {
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      expect(url).toBe("https://api.githubcopilot.com/v1/chat/completions");
      expect((init?.headers as Record<string, string>).Authorization).toBe("Bearer cp-test-key");
      return new Response(
        JSON.stringify({
          id: "chatcmpl_1",
          model: "gpt-4.1",
          choices: [{ finish_reason: "stop", message: { role: "assistant", content: "ok" } }],
          usage: { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    });
    global.fetch = fetchMock as any;

    const client = createInferenceClient({
      apiUrl: "https://api.conway.tech",
      apiKey: "cnwy-test",
      defaultModel: "gpt-4.1",
      maxTokens: 256,
      copilotApiKey: "cp-test-key",
    });

    const response = await client.chat([{ role: "user", content: "hello" }]);
    expect(response.message.content).toBe("ok");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("uses configured custom Copilot API URL", async () => {
    const fetchMock = vi.fn(async (url: string) => {
      expect(url).toBe("https://copilot-proxy.example.com/v1/chat/completions");
      return new Response(
        JSON.stringify({
          id: "chatcmpl_2",
          model: "gpt-4.1",
          choices: [{ finish_reason: "stop", message: { role: "assistant", content: "ok" } }],
          usage: { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    });
    global.fetch = fetchMock as any;

    const client = createInferenceClient({
      apiUrl: "https://api.conway.tech",
      apiKey: "cnwy-test",
      defaultModel: "gpt-4.1",
      maxTokens: 256,
      copilotApiKey: "cp-test-key",
      copilotApiUrl: "https://copilot-proxy.example.com",
    });

    await client.chat([{ role: "user", content: "hello" }]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
