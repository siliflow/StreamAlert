export interface ChzzkChannelInfo {
  channelId: string;
  channelName: string;
  channelImageUrl: string | null;
  openLive: boolean;
}

export interface ChzzkLiveDetail {
  liveId: number;
  liveTitle: string;
  status: "OPEN" | "CLOSE";
  liveCategoryValue: string | null;
}

const CHZZK_HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
};

export async function fetchChzzkChannel(
  channelId: string
): Promise<ChzzkChannelInfo | null> {
  const res = await fetch(
    `https://api.chzzk.naver.com/service/v1/channels/${encodeURIComponent(channelId)}`,
    {
      headers: CHZZK_HEADERS,
      cache: "no-store",
    }
  );

  if (!res.ok) return null;
  const json = await res.json();
  const content = json?.content;
  if (!content?.channelId) return null;

  return {
    channelId: content.channelId,
    channelName: content.channelName,
    channelImageUrl: content.channelImageUrl ?? null,
    openLive: Boolean(content.openLive),
  };
}

export async function fetchChzzkLiveDetail(
  channelId: string
): Promise<ChzzkLiveDetail | null> {
  const res = await fetch(
    `https://api.chzzk.naver.com/service/v2/channels/${encodeURIComponent(channelId)}/live-detail`,
    {
      headers: CHZZK_HEADERS,
      cache: "no-store",
    }
  );

  if (!res.ok) return null;
  const json = await res.json();
  const content = json?.content;
  if (!content?.liveId) return null;

  return {
    liveId: content.liveId,
    liveTitle: content.liveTitle ?? "라이브 방송 시작",
    status: content.status,
    liveCategoryValue: content.liveCategoryValue ?? null,
  };
}
