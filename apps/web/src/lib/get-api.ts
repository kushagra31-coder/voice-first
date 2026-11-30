import { env } from "@/lib/env";
import { createHttpApi, type Api } from "./api";
import { createMockApi } from "./mock-api";

let cachedMock: Api | null = null;
let cachedHttp: Api | null = null;

function isMockRequested(): boolean {
  if (process.env.NEXT_PUBLIC_MOCK === "true") {
    return true;
  }
  if (typeof window !== "undefined") {
    return new URLSearchParams(window.location.search).get("mock") === "1";
  }
  return false;
}

export function getApi(): Api {
  if (isMockRequested()) {
    if (!cachedMock) {
      cachedMock = createMockApi({ autoAccept: true });
    }
    return cachedMock;
  }
  if (!cachedHttp) {
    cachedHttp = createHttpApi(env.apiUrl);
  }
  return cachedHttp;
}
