import { NextRequest, NextResponse } from "next/server";
import webpush from "web-push";
import { createAdminClient } from "@/lib/supabase/server";
import { fetchSoopStation } from "@/lib/soop";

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

  const { data: creators, error: creatorsError } = await supabase
    .from("creators")
    .select("*")
    .eq("platform", "soop");

  if (creatorsError) {
    return NextResponse.json({ error: creatorsError.message }, { status: 500 });
  }

  const results: Array<{
    bjId: string;
    name: string;
    status: string;
    sent: number;
  }> = [];

  for (const creator of creators ?? []) {
    const station = await fetchSoopStation(creator.external_id);
    if (!station) {
      results.push({
        bjId: creator.external_id,
        name: creator.name,
        status: "FETCH_FAILED",
        sent: 0,
      });
      continue;
    }

    const isNewLive =
      station.isLive &&
      (!creator.is_live ||
        (station.broadNo && station.broadNo !== creator.last_live_id));

    await supabase
      .from("creators")
      .update({
        is_live: station.isLive,
        avatar_url: creator.avatar_url || station.profileImageUrl,
        last_live_id: station.isLive ? station.broadNo : creator.last_live_id,
        last_live_title: station.isLive
          ? station.broadTitle
          : creator.last_live_title,
        last_checked_at: new Date().toISOString(),
      })
      .eq("id", creator.id);

    let sentCount = 0;

    if (isNewLive && station.broadNo) {
      const { error: logError } = await supabase
        .from("notification_logs")
        .insert({
          creator_id: creator.id,
          event_type: "soop_live_start",
          event_id: station.broadNo,
          sent_count: 0,
        });

      if (!logError) {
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
            title: `🔵 ${creator.name} SOOP 방송 시작!`,
            body: station.broadTitle || "SOOP 라이브가 시작되었습니다.",
            url: `https://play.sooplive.co.kr/${creator.external_id}`,
            icon: creator.avatar_url || station.profileImageUrl || "/icon-192.png",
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
            .eq("event_type", "soop_live_start")
            .eq("event_id", station.broadNo);
        }
      }
    }

    results.push({
      bjId: creator.external_id,
      name: creator.name,
      status: isNewLive ? "LIVE_STARTED" : station.isLive ? "LIVE" : "OFFLINE",
      sent: sentCount,
    });
  }

  return NextResponse.json({ checked: results.length, results });
}
