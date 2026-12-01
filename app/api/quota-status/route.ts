import { NextResponse } from "next/server";
import { deviceIdentity, imageQuota } from "@/lib/image-quota";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const device = await deviceIdentity(true);
    const quota = await imageQuota("status", device!);
    return NextResponse.json(quota, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return NextResponse.json({ error: "하루 사용량을 확인할 수 없습니다. 잠시 후 다시 시도해 주세요." }, { status: 503, headers: { "Cache-Control": "private, no-store" } });
  }
}
