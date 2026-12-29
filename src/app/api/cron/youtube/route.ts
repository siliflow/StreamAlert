import { NextRequest, NextResponse } from "next/server";
import webpush from "web-push";
import { createAdminClient } from "@/lib/supabase/server";
import { fetchYouTubeLatestVideo } from "@/lib/youtube";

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
    .eq("platform", "youtube");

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
    const latest = await fetchYouTubeLatestVideo(creator.external_id);
    if (!latest) {
      results.push({
        channelId: creator.external_id,
        name: creator.name,
        status: "FETCH_FAILED",
        sent: 0,
      });
      continue;
    }

    const isNewVideo =
      Boolean(creator.last_live_id) && latest.videoId !== creator.last_live_id;

    await supabase
      .from("creators")
      .update({
        last_live_id: latest.videoId,
        last_live_title: latest.title,
        last_checked_at: new Date().toISOString(),
      })
      .eq("id", creator.id);

    let sentCount = 0;

    if (isNewVideo) {
      const { error: logError } = await supabase
        .from("notification_logs")
        .insert({
          creator_id: creator.id,
          event_type: "youtube_video",
          event_id: latest.videoId,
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
            title: `▶ ${creator.name} 새 영상/방송!`,
            body: latest.title,
            url: latest.url,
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
            .eq("event_type", "youtube_video")
            .eq("event_id", latest.videoId);
        }
      }
    }

    results.push({
      channelId: creator.external_id,
      name: creator.name,
      status: isNewVideo ? "NEW_VIDEO" : "UNCHANGED",
      sent: sentCount,
    });
  }

  return NextResponse.json({ checked: results.length, results });
}
