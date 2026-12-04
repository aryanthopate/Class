import type { ApiErrorPayload } from "@classefy/shared";
import { clientEnv } from "./env";

export class ApiClientError extends Error {
  status: number;
  code?: string;
  details?: unknown;

  constructor(status: number, payload: ApiErrorPayload) {
    const detailText =
      Array.isArray(payload.details) && payload.details.length > 0
        ? ": " +
          payload.details
            .map((d: unknown) => {
              if (typeof d === "object" && d !== null && "message" in d) {
                const item = d as { path?: string; message?: string };
                return item.path ? `${item.path} (${item.message})` : String(item.message);
              }
              return String(d);
            })
            .join(", ")
        : "";
    super(`${payload.error}${detailText}`);
    this.name = "ApiClientError";
    this.status = status;
    this.code = payload.code;
    this.details = payload.details;
  }
}

export interface ApiFetchOptions extends Omit<RequestInit, "headers"> {
  token?: string | null;
  headers?: Record<string, string>;
  /**
   * Called if the request takes longer than 2 seconds (e.g. Render free-tier cold start).
   */
  onWakingUp?: (waking: boolean) => void;
}

/**
 * Typed client for the separate Fastify backend (apps/api).
 * Automatically handles cold-start "waking up" notifications after 2s.
 */
export async function apiFetch<T>(
  path: string,
  options: ApiFetchOptions = {}
): Promise<T> {
  const { token, headers = {}, onWakingUp, ...rest } = options;
  const url = `${clientEnv.NEXT_PUBLIC_API_URL}${path.startsWith("/") ? path : `/${path}`}`;

  let wakeTimer: ReturnType<typeof setTimeout> | null = null;
  let didNotifyWake = false;

  if (onWakingUp) {
    wakeTimer = setTimeout(() => {
      didNotifyWake = true;
      onWakingUp(true);
    }, 2000);
  }

  try {
    const res = await fetch(url, {
      ...rest,
      headers: {
        ...(rest.body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...headers,
      },
    });

    const contentType = res.headers.get("content-type") ?? "";
    const body = contentType.includes("application/json")
      ? await res.json()
      : await res.text();

    if (!res.ok) {
      const payload: ApiErrorPayload =
        typeof body === "object" && body !== null && "error" in body
          ? (body as ApiErrorPayload)
          : { error: typeof body === "string" && body ? body : `HTTP ${res.status}` };
      throw new ApiClientError(res.status, payload);
    }

    return body as T;
  } finally {
    if (wakeTimer) clearTimeout(wakeTimer);
    if (didNotifyWake && onWakingUp) {
      onWakingUp(false);
    }
  }
}
