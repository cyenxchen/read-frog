import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const { proxyFetch } = vi.hoisted(() => ({
  proxyFetch: vi.fn<(...args: unknown[]) => Promise<unknown>>(),
}))
vi.mock("../flag", () => ({ ACCOUNT_FEATURES_ENABLED: false }))
vi.mock("@/env", () => ({ env: { WXT_API_URL: "https://api.readfrog.app" } }))
vi.mock("@/utils/message", () => ({ sendMessage: proxyFetch }))

const directFetch = vi.fn<typeof fetch>()
vi.stubGlobal("fetch", directFetch)
const { authClient, uncachedAuthFetch } = await import("@/utils/auth/auth-client")
const { backgroundAuthClient } = await import("@/utils/auth/background-auth-client")
const { anonymousBackgroundOrpcClient } = await import("@/utils/orpc/anonymous-background-client")
const { backgroundOrpcClient } = await import("@/utils/orpc/background-client")
const { orpcClient } = await import("@/utils/orpc/client")
beforeEach(() => {
  proxyFetch.mockReset().mockResolvedValue({
    body: "null",
    status: 200,
    statusText: "OK",
    headers: [["content-type", "application/json"]],
  })
  directFetch.mockReset().mockImplementation(async () => Response.json(null))
  vi.stubGlobal("fetch", directFetch)
})
afterEach(() => vi.unstubAllGlobals())

describe("account clients with the fork flag off", () => {
  it.each([
    ["UI auth", authClient],
    ["background auth", backgroundAuthClient],
  ] as const)("%s returns a null session without transport", async (_name, client) => {
    const session = await client.getSession({ query: { disableCookieCache: true } })
    expect(session.data).toBeNull()
    expect(directFetch).not.toHaveBeenCalled()
    expect(proxyFetch).not.toHaveBeenCalled()
  })

  it("uncached auth fetch returns null without transport", async () => {
    const response = await uncachedAuthFetch("/api/identity/signed-in-browsers/list")
    expect(await response.json()).toBeNull()
    expect(directFetch).not.toHaveBeenCalled()
    expect(proxyFetch).not.toHaveBeenCalled()
  })

  it.each([
    ["UI oRPC", orpcClient],
    ["background oRPC", backgroundOrpcClient],
  ] as const)("%s rejects before transport", async (_name, client) => {
    await expect(client.hostedAi.status({})).rejects.toThrow("Account features are disabled")
    expect(directFetch).not.toHaveBeenCalled()
    expect(proxyFetch).not.toHaveBeenCalled()
  })

  it("blocks anonymous experiment requests before transport", async () => {
    await expect(
      anonymousBackgroundOrpcClient.extensionExperiment.status(undefined),
    ).rejects.toThrow("Account features are disabled")
    expect(directFetch).not.toHaveBeenCalled()
    expect(proxyFetch).not.toHaveBeenCalled()
  })

  it("blocks hosted Notebase and review-count requests before transport", async () => {
    await expect(orpcClient.notebase.list({})).rejects.toThrow("Account features are disabled")
    await expect(orpcClient.srs.scheduleStatusStats({ timezone: "UTC" })).rejects.toThrow(
      "Account features are disabled",
    )
    expect(directFetch).not.toHaveBeenCalled()
    expect(proxyFetch).not.toHaveBeenCalled()
  })

  it("blocks background auth and oRPC transport in Safari too", async () => {
    vi.stubEnv("BROWSER", "safari")
    try {
      vi.resetModules()
      const { backgroundAuthClient: safariBackgroundAuthClient } =
        await import("@/utils/auth/background-auth-client")
      const session = await safariBackgroundAuthClient.getSession({
        query: { disableCookieCache: true },
      })
      expect(session.data).toBeNull()
      await expect(backgroundOrpcClient.hostedAi.status({})).rejects.toThrow(
        "Account features are disabled",
      )
      expect(directFetch).not.toHaveBeenCalled()
      expect(proxyFetch).not.toHaveBeenCalled()
    } finally {
      vi.unstubAllEnvs()
    }
  })
})
