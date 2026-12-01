import "server-only";
import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import type { ImageQuota } from "./quota-types";

const cookieName = "material_device";

function serverSecret(): string {
  const secret = process.env.IMAGE_QUOTA_SECRET;
  if (!secret) throw new Error("Quota configuration unavailable");
  return secret;
}

function signature(id: string): string {
  return createHmac("sha256", serverSecret()).update(id).digest("hex");
}

export async function deviceIdentity(create = false): Promise<string | null> {
  const cookieStore = await cookies();
  const value = cookieStore.get(cookieName)?.value;
  const [id, digest] = value?.split(".") ?? [];
  if (id && /^[0-9a-f-]{36}$/.test(id) && /^[0-9a-f]{64}$/.test(digest ?? "")) {
    if (timingSafeEqual(Buffer.from(digest, "hex"), Buffer.from(signature(id), "hex"))) return id;
  }
  if (!create) return null;
  const newId = randomUUID();
  cookieStore.set(cookieName, `${newId}.${signature(newId)}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: 60 * 60 * 24 * 365
  });
  return newId;
}

export async function imageQuota(action: "status" | "reserve" | "release", device: string, requestId?: string): Promise<ImageQuota & { allowed: boolean }> {
  const url = process.env.IMAGE_QUOTA_URL;
  if (!url) throw new Error("Quota configuration unavailable");
  const deviceHash = createHmac("sha256", serverSecret()).update(`device:${device}`).digest("hex");
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Quota-Secret": serverSecret() },
    body: JSON.stringify({ action, device: deviceHash, requestId }),
    cache: "no-store",
    signal: AbortSignal.timeout(10000)
  });
  if (!response.ok) throw new Error("Quota service unavailable");
  const quota = await response.json();
  if (!Number.isInteger(quota.used) || quota.used < 0 || quota.used > 3 || quota.limit !== 3 || typeof quota.allowed !== "boolean" || !Number.isFinite(Date.parse(quota.resetAt))) {
    throw new Error("Invalid quota response");
  }
  return quota;
}
