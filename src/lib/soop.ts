export interface SoopStationInfo {
  bjId: string;
  nickname: string;
  profileImageUrl: string | null;
  isLive: boolean;
  broadNo: string | null;
  broadTitle: string | null;
}

const SOOP_HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
};

export async function fetchSoopStation(
  bjId: string
): Promise<SoopStationInfo | null> {
  const res = await fetch(
    `https://chapi.sooplive.co.kr/api/${encodeURIComponent(bjId)}/station`,
    {
      headers: SOOP_HEADERS,
      cache: "no-store",
    }
  );

  if (!res.ok) return null;
  const json = await res.json();
  const station = json?.station;
  if (!station) return null;

  const broad = json?.broad ?? null;
  const profileImg = json?.profile_image
    ? String(json.profile_image).startsWith("//")
      ? `https:${json.profile_image}`
      : String(json.profile_image)
    : null;

  return {
    bjId: station.user_id ?? bjId,
    nickname: station.user_nick ?? bjId,
    profileImageUrl: profileImg,
    isLive: Boolean(broad?.broad_no),
    broadNo: broad?.broad_no ? String(broad.broad_no) : null,
    broadTitle: broad?.broad_title ?? null,
  };
}
