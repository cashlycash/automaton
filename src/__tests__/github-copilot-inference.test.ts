import { afterEach, describe, expect, it, vi } from "vitest";
import { createInferenceClient } from "../conway/inference.js";

const originalFetch = global.fetch;

afterEach(() => {
  global.fetch = originalFetch;
  vi.restoreAllMocks();
});

describe("GitHub Models (Copilot token) inference backend", () => {
  it("routes github/<model> through GitHub Models endpoint", async () => {
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      expect(url).toBe("https://models.github.ai/inference/chat/completions");
      expect((init?.headers as Record<string, string>).Authorization).toBe("Bearer ghp_test_token");
      const body = JSON.parse(String(init?.body));
      expect(body.model).toBe("openai/gpt-4.1");
      return new Response(
        JSON.stringify({
          id: "resp_1",
          model: "openai/gpt-4.1",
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
      defaultModel: "github/openai/gpt-4.1",
      maxTokens: 256,
      githubCopilotToken: "ghp_test_token",
    });

    const response = await client.chat([{ role: "user", content: "hello" }]);
    expect(response.message.content).toBe("ok");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("supports copilot/<model> alias and custom GitHub Models URL", async () => {
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      expect(url).toBe("https://github-models-proxy.example.com/chat/completions");
      expect((init?.headers as Record<string, string>).Authorization).toBe("Bearer ghp_test_token");
      const body = JSON.parse(String(init?.body));
      expect(body.model).toBe("openai/gpt-4.1-mini");
      return new Response(
        JSON.stringify({
          id: "resp_2",
          model: "openai/gpt-4.1-mini",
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
      defaultModel: "copilot/openai/gpt-4.1-mini",
      maxTokens: 256,
      githubCopilotToken: "ghp_test_token",
      githubModelsApiUrl: "https://github-models-proxy.example.com",
    });

    await client.chat([{ role: "user", content: "hello" }]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("throws when github/copilot model is requested without token", async () => {
    const client = createInferenceClient({
      apiUrl: "https://api.conway.tech",
      apiKey: "cnwy-test",
      defaultModel: "github/openai/gpt-4.1",
      maxTokens: 256,
    });

    await expect(client.chat([{ role: "user", content: "hello" }])).rejects.toThrow(
      "Model requests GitHub backend",
    );
  });
});
