import chalk from "chalk";

interface DeviceCodeResponse {
  device_code: string;
  user_code: string;
  verification_uri: string;
  verification_uri_complete?: string;
  expires_in: number;
  interval?: number;
}

interface AccessTokenResponse {
  access_token?: string;
  token_type?: string;
  scope?: string;
  error?: "authorization_pending" | "slow_down" | "expired_token" | string;
  error_description?: string;
}

interface GitHubDeviceFlowOptions {
  clientId: string;
  scope?: string;
  fetchFn?: typeof fetch;
  sleepMs?: (ms: number) => Promise<void>;
  onPrompt?: (message: string) => void;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function getGitHubTokenViaDeviceFlow(
  options: GitHubDeviceFlowOptions,
): Promise<string> {
  const fetchFn = options.fetchFn || fetch;
  const doSleep = options.sleepMs || sleep;
  const onPrompt = options.onPrompt || ((m: string) => console.log(m));

  const scope = options.scope || "read:user";
  const deviceResp = await fetchFn("https://github.com/login/device/code", {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Accept: "application/json",
    },
    body: new URLSearchParams({
      client_id: options.clientId,
      scope,
    }).toString(),
  });

  if (!deviceResp.ok) {
    const text = await deviceResp.text();
    throw new Error(`GitHub device-code request failed (${deviceResp.status}): ${text}`);
  }

  const deviceData = await deviceResp.json() as DeviceCodeResponse;
  const loginUrl = deviceData.verification_uri_complete || deviceData.verification_uri;

  onPrompt(chalk.cyan("\n  [GitHub Login] Open this link to authorize:"));
  onPrompt(chalk.white(`  ${loginUrl}`));
  onPrompt(chalk.white(`  Code: ${deviceData.user_code}\n`));

  const startedAt = Date.now();
  const expiresAt = startedAt + (deviceData.expires_in * 1000);
  let intervalSeconds = Math.max(1, deviceData.interval || 5);

  while (Date.now() < expiresAt) {
    await doSleep(intervalSeconds * 1000);

    const tokenResp = await fetchFn("https://github.com/login/oauth/access_token", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Accept: "application/json",
      },
      body: new URLSearchParams({
        client_id: options.clientId,
        device_code: deviceData.device_code,
        grant_type: "urn:ietf:params:oauth:grant-type:device_code",
      }).toString(),
    });

    if (!tokenResp.ok) {
      const text = await tokenResp.text();
      throw new Error(`GitHub token polling failed (${tokenResp.status}): ${text}`);
    }

    const tokenData = await tokenResp.json() as AccessTokenResponse;
    if (tokenData.access_token) {
      return tokenData.access_token;
    }

    if (tokenData.error === "authorization_pending") {
      continue;
    }

    if (tokenData.error === "slow_down") {
      intervalSeconds += 5;
      continue;
    }

    if (tokenData.error === "expired_token") {
      throw new Error("GitHub device login expired before authorization completed");
    }

    throw new Error(`GitHub token exchange failed: ${tokenData.error_description || tokenData.error || "unknown error"}`);
  }

  throw new Error("GitHub device login timed out before authorization completed");
}
