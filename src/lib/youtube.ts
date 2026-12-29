export interface YouTubeLatestVideo {
  videoId: string;
  title: string;
  url: string;
  publishedAt: string | null;
}

function decodeXml(text: string): string {
  return text
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

export async function fetchYouTubeLatestVideo(
  channelId: string
): Promise<YouTubeLatestVideo | null> {
  const res = await fetch(
    `https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(channelId)}`,
    { cache: "no-store" }
  );

  if (!res.ok) return null;
  const xml = await res.text();

  const entryMatch = xml.match(/<entry>([\s\S]*?)<\/entry>/);
  if (!entryMatch) return null;
  const entry = entryMatch[1];

  const videoIdMatch = entry.match(/<yt:videoId>([^<]+)<\/yt:videoId>/);
  const titleMatch = entry.match(/<title>([^<]+)<\/title>/);
  const publishedMatch = entry.match(/<published>([^<]+)<\/published>/);

  if (!videoIdMatch) return null;
  const videoId = videoIdMatch[1].trim();
  const title = titleMatch ? decodeXml(titleMatch[1].trim()) : "새 영상/라이브";

  return {
    videoId,
    title,
    url: `https://www.youtube.com/watch?v=${videoId}`,
    publishedAt: publishedMatch ? publishedMatch[1].trim() : null,
  };
}
