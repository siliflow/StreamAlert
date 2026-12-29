import { NextRequest, NextResponse } from "next/server";
import webpush from "web-push";
import { createAdminClient } from "@/lib/supabase/server";
import { fetchChzzkLiveDetail } from "@/lib/chzzk";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function configureWebPush() {
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT || "mailto:admin@example.com";

  if (!publicKey || !privateKey) {
    throw new Error("VAPID 키가 설정되지 않았습니다.");
  }

  webpush.setVapidDetails(subject, publicKey, privateKey);
}

export async function GET(req: NextRequest) {
  // Vercel Cron 또는 외부 스케줄러 인증 체크
  const authHeader = req.headers.get("authorization");
  if (
    process.env.CRON_SECRET &&
    authHeader !== `Bearer ${process.env.CRON_SECRET}`
  ) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    configureWebPush();
  } catch (err) {
    return NextResponse.json(
      { error: (err as Error).message },
      { status: 500 }
    );
  }

  const supabase = createAdminClient();

  // 고유 치지직 방송인 목록 조회 (유저 수가 많아도 방송인당 1회만 체크)
  const { data: creators, error: creatorsError } = await supabase
    .from("creators")
    .select("*")
    .eq("platform", "chzzk");

  if (creatorsError) {
    return NextResponse.json({ error: creatorsError.message }, { status: 500 });
  }

  const results: Array<{
    channelId: string;
    name: string;
    status: string;
    sent: number;
  }> = [];

  for (const creator of creators ?? []) {
    const live = await fetchChzzkLiveDetail(creator.external_id);
    const isNowLive = live?.status === "OPEN";
    const liveIdStr = live?.liveId ? String(live.liveId) : null;
    const isNewLive =
      isNowLive &&
      (!creator.is_live || (liveIdStr && liveIdStr !== creator.last_live_id));

    await supabase
      .from("creators")
      .update({
        is_live: isNowLive,
        last_live_id: isNowLive ? liveIdStr : creator.last_live_id,
        last_live_title: isNowLive ? live?.liveTitle ?? null : creator.last_live_title,
        last_checked_at: new Date().toISOString(),
      })
      .eq("id", creator.id);

    let sentCount = 0;

    if (isNewLive && liveIdStr) {
      // 중복 발송 방지 체크
      const { error: logError } = await supabase
        .from("notification_logs")
        .insert({
          creator_id: creator.id,
          event_type: "live_start",
          event_id: liveIdStr,
          sent_count: 0,
        });

      if (!logError) {
        // 이 방송인을 구독한 유저 목록 조회
        const { data: subs } = await supabase
          .from("subscriptions")
          .select("user_id")
          .eq("creator_id", creator.id)
          .eq("notify_live", true);

        const userIds = (subs ?? []).map((s) => s.user_id);

        if (userIds.length > 0) {
          const { data: pushSubs } = await supabase
            .from("push_subscriptions")
            .select("*")
            .in("user_id", userIds);

          const payload = JSON.stringify({
            title: `🔴 ${creator.name} 방송 시작!`,
            body: live?.liveTitle || "치지직 라이브가 시작되었습니다.",
            url: `https://chzzk.naver.com/live/${creator.external_id}`,
            icon: creator.avatar_url || "/icon-192.png",
          });

          const expiredEndpoints: string[] = [];

          await Promise.all(
            (pushSubs ?? []).map(async (sub) => {
              try {
                await webpush.sendNotification(
                  {
                    endpoint: sub.endpoint,
                    keys: { p256dh: sub.p256dh, auth: sub.auth },
                  },
                  payload
                );
                sentCount += 1;
              } catch (pushErr: unknown) {
                const statusCode = (pushErr as { statusCode?: number })?.statusCode;
                if (statusCode === 404 || statusCode === 410) {
                  expiredEndpoints.push(sub.endpoint);
                }
              }
            })
          );

          if (expiredEndpoints.length > 0) {
            await supabase
              .from("push_subscriptions")
              .delete()
              .in("endpoint", expiredEndpoints);
          }

          await supabase
            .from("notification_logs")
            .update({ sent_count: sentCount })
            .eq("creator_id", creator.id)
            .eq("event_type", "live_start")
            .eq("event_id", liveIdStr);
        }
      }
    }

    results.push({
      channelId: creator.external_id,
      name: creator.name,
      status: isNewLive ? "LIVE_STARTED" : isNowLive ? "LIVE" : "OFFLINE",
      sent: sentCount,
    });
  }

  return NextResponse.json({ checked: results.length, results });
}
