import { NextRequest, NextResponse } from "next/server";
import { fetchChzzkChannel } from "@/lib/chzzk";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const channelId = req.nextUrl.searchParams.get("channelId")?.trim();
  if (!channelId) {
    return NextResponse.json(
      { error: "channelId가 필요합니다." },
      { status: 400 }
    );
  }

  try {
    const channel = await fetchChzzkChannel(channelId);
    if (!channel) {
      return NextResponse.json(
        { error: "치지직 채널 정보를 찾을 수 없습니다." },
        { status: 404 }
      );
    }
    return NextResponse.json(channel);
  } catch (err) {
    return NextResponse.json(
      { error: (err as Error).message },
      { status: 500 }
    );
  }
}
