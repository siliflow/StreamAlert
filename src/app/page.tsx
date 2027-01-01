"use client";

import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import DraggablePanel, { PanelLayout } from "@/components/DraggablePanel";

interface Creator {
  id: string;
  platform: string;
  external_id: string;
  name: string;
  avatar_url?: string | null;
  is_live: boolean;
  last_live_title: string | null;
}

type NoticeType = "info" | "success" | "error";

const BG_THEMES = [
  {
    id: "emerald",
    label: "에메랄드",
    swatch: "bg-emerald-400",
    style: {
      backgroundColor: "#09090b",
      backgroundImage:
        "radial-gradient(ellipse 80% 50% at 50% -20%, rgba(0, 255, 163, 0.16), transparent), radial-gradient(ellipse 60% 40% at 100% 100%, rgba(16, 185, 129, 0.08), transparent)",
    },
  },
  {
    id: "midnight",
    label: "미드나잇",
    swatch: "bg-sky-400",
    style: {
      backgroundColor: "#060b16",
      backgroundImage:
        "radial-gradient(ellipse 80% 50% at 20% -10%, rgba(56, 189, 248, 0.18), transparent), radial-gradient(ellipse 60% 40% at 90% 100%, rgba(59, 130, 246, 0.10), transparent)",
    },
  },
  {
    id: "purple",
    label: "퍼플",
    swatch: "bg-purple-400",
    style: {
      backgroundColor: "#0d0816",
      backgroundImage:
        "radial-gradient(ellipse 80% 50% at 50% -20%, rgba(168, 85, 247, 0.20), transparent), radial-gradient(ellipse 60% 40% at 100% 100%, rgba(236, 72, 153, 0.08), transparent)",
    },
  },
  {
    id: "sunset",
    label: "선셋",
    swatch: "bg-amber-400",
    style: {
      backgroundColor: "#110a08",
      backgroundImage:
        "radial-gradient(ellipse 80% 50% at 50% -20%, rgba(251, 146, 60, 0.18), transparent), radial-gradient(ellipse 60% 40% at 100% 100%, rgba(244, 63, 94, 0.09), transparent)",
    },
  },
  {
    id: "charcoal",
    label: "단색 다크",
    swatch: "bg-zinc-500",
    style: {
      backgroundColor: "#09090b",
      backgroundImage: "none",
    },
  },
] as const;

type ThemeId = (typeof BG_THEMES)[number]["id"];

const DEFAULT_PANEL_LAYOUTS: Record<string, PanelLayout> = {
  theme: { x: 28, y: 24, w: 740, h: 58 },
  follow: { x: 28, y: 102, w: 740, h: 168 },
  creators: { x: 28, y: 290, w: 740, h: 320 },
};

interface QuickLink {
  id: string;
  label: string;
  url: string;
}

function urlBase64ToUint8Array(base64String: string) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export default function HomePage() {
  const [creators, setCreators] = useState<Creator[]>([]);
  const [userId, setUserId] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [channelId, setChannelId] = useState("");
  const [channelName, setChannelName] = useState("");
  const [platform, setPlatform] = useState<"chzzk" | "youtube" | "soop">("chzzk");
  const [notice, setNotice] = useState<{ text: string; type: NoticeType } | null>(null);
  const [pushEnabled, setPushEnabled] = useState(false);
  const [loading, setLoading] = useState(false);
  const [themeId, setThemeId] = useState<ThemeId>("emerald");
  const [customBg, setCustomBg] = useState<string | null>(null);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [panelLayouts, setPanelLayouts] = useState<Record<string, PanelLayout>>(
    DEFAULT_PANEL_LAYOUTS
  );
  const [quickLinks, setQuickLinks] = useState<QuickLink[]>([]);
  const [linkLabel, setLinkLabel] = useState("");
  const [linkUrl, setLinkUrl] = useState("");

  function handleAddQuickLink(e: React.FormEvent) {
    e.preventDefault();
    const rawUrl = linkUrl.trim();
    if (!rawUrl) return;
    const normalizedUrl =
      rawUrl.startsWith("http://") || rawUrl.startsWith("https://")
        ? rawUrl
        : `https://${rawUrl}`;
    const next: QuickLink = {
      id: `${Date.now()}`,
      label: linkLabel.trim() || normalizedUrl.replace(/^https?:\/\//, ""),
      url: normalizedUrl,
    };
    const updated = [next, ...quickLinks];
    setQuickLinks(updated);
    setLinkLabel("");
    setLinkUrl("");
    try {
      localStorage.setItem("streamalert-custom-links", JSON.stringify(updated));
    } catch {
      // ignore storage errors
    }
  }

  function handleDeleteQuickLink(id: string) {
    const updated = quickLinks.filter((l) => l.id !== id);
    setQuickLinks(updated);
    try {
      localStorage.setItem("streamalert-custom-links", JSON.stringify(updated));
    } catch {
      // ignore storage errors
    }
  }

  const handleLayoutChange = useCallback((id: string, next: PanelLayout) => {
    setPanelLayouts((prev) => {
      const updated = { ...prev, [id]: next };
      try {
        localStorage.setItem("streamalert-panel-layouts", JSON.stringify(updated));
      } catch {
        // ignore storage errors
      }
      return updated;
    });
  }, []);

  function handleResetLayouts() {
    setPanelLayouts(DEFAULT_PANEL_LAYOUTS);
    try {
      localStorage.removeItem("streamalert-panel-layouts");
    } catch {
      // ignore storage errors
    }
    showNotice("패널 위치와 크기를 기본값으로 초기화했습니다.", "info");
  }

  const supabaseConfigured = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );

  const liveCreators = creators.filter((c) => c.is_live);
  const currentTheme = BG_THEMES.find((t) => t.id === themeId) ?? BG_THEMES[0];
  const backgroundStyle = customBg
    ? {
        backgroundColor: "#09090b",
        backgroundImage: `linear-gradient(rgba(9, 9, 11, 0.55), rgba(9, 9, 11, 0.72)), url("${customBg}")`,
        backgroundSize: "cover",
        backgroundPosition: "center",
        backgroundAttachment: "fixed",
      }
    : currentTheme.style;

  function showNotice(text: string, type: NoticeType = "info") {
    setNotice({ text, type });
  }

  function handleSelectTheme(id: ThemeId) {
    setThemeId(id);
    setCustomBg(null);
    try {
      localStorage.setItem("streamalert-bg-theme", id);
      localStorage.removeItem("streamalert-bg-image");
    } catch {
      // ignore storage errors
    }
  }

  function handleUploadBg(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      showNotice("이미지 파일만 업로드할 수 있습니다.", "error");
      return;
    }
    if (file.size > 3 * 1024 * 1024) {
      showNotice("배경 사진은 3MB 이하로 올려주세요.", "error");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result);
      setCustomBg(dataUrl);
      try {
        localStorage.setItem("streamalert-bg-image", dataUrl);
        showNotice("배경 사진이 적용되었습니다!", "success");
      } catch {
        showNotice("사진이 적용되었습니다. (용량이 커서 새로고침 시 초기화될 수 있습니다.)", "info");
      }
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  }

  function handleClearCustomBg() {
    setCustomBg(null);
    try {
      localStorage.removeItem("streamalert-bg-image");
    } catch {
      // ignore storage errors
    }
    showNotice("기본 배경 테마로 돌아갔습니다.", "info");
  }

  useEffect(() => {
    try {
      const saved = localStorage.getItem("streamalert-bg-theme") as ThemeId | null;
      if (saved && BG_THEMES.some((t) => t.id === saved)) {
        setThemeId(saved);
      }
      const savedBg = localStorage.getItem("streamalert-bg-image");
      if (savedBg) {
        setCustomBg(savedBg);
      }
      const savedLayouts = localStorage.getItem("streamalert-panel-layouts");
      if (savedLayouts) {
        setPanelLayouts({
          ...DEFAULT_PANEL_LAYOUTS,
          ...JSON.parse(savedLayouts),
        });
      }
      const savedLinks = localStorage.getItem("streamalert-custom-links");
      if (savedLinks) {
        setQuickLinks(JSON.parse(savedLinks));
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  useEffect(() => {
    if (!supabaseConfigured) return;
    const supabase = createClient();

    supabase.auth.getUser().then(({ data }) => {
      setUserId(data.user?.id ?? null);
      setUserEmail(data.user?.email ?? null);
    });

    supabase
      .from("creators")
      .select("id, platform, external_id, name, avatar_url, is_live, last_live_title")
      .order("is_live", { ascending: false })
      .order("created_at", { ascending: false })
      .then(({ data }) => {
        if (data) setCreators(data);
      });
  }, [supabaseConfigured]);

  async function handleSignIn(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim() || !password.trim()) {
      showNotice("이메일과 비밀번호를 먼저 입력해 주세요.", "error");
      return;
    }
    setLoading(true);
    const supabase = createClient();
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    setLoading(false);
    if (error) {
      showNotice(`로그인 실패: ${error.message}`, "error");
      return;
    }
    setUserId(data.user.id);
    setUserEmail(data.user.email ?? null);
    showNotice("로그인되었습니다!", "success");
  }

  async function handleSignUp() {
    if (!email.trim() || !password.trim()) {
      showNotice("이메일과 비밀번호를 먼저 입력해 주세요.", "error");
      return;
    }
    if (password.length < 6) {
      showNotice("비밀번호는 6자 이상으로 입력해 주세요.", "error");
      return;
    }
    setLoading(true);
    const supabase = createClient();
    const { error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
    });
    setLoading(false);
    if (error) {
      showNotice(`회원가입 실패: ${error.message}`, "error");
      return;
    }
    showNotice("회원가입 요청 완료! 이메일 인증 메일을 확인해 주세요.", "success");
  }

  async function handleSignOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    setUserId(null);
    setUserEmail(null);
    setPushEnabled(false);
    showNotice("로그아웃되었습니다.", "info");
  }

  async function handleEnablePush() {
    if (!userId) {
      showNotice("먼저 로그인해 주세요.", "error");
      return;
    }
    if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
      showNotice("이 브라우저는 웹 푸시 알림을 지원하지 않습니다.", "error");
      return;
    }

    const permission = await Notification.requestPermission();
    if (permission !== "granted") {
      showNotice("알림 권한이 거부되었습니다.", "error");
      return;
    }

    const registration = await navigator.serviceWorker.register("/sw.js");
    const vapidKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
    if (!vapidKey) {
      showNotice("NEXT_PUBLIC_VAPID_PUBLIC_KEY 환경변수가 설정되지 않았습니다.", "error");
      return;
    }

    const subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(vapidKey),
    });

    const res = await fetch("/api/push/subscribe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, subscription }),
    });

    if (res.ok) {
      setPushEnabled(true);
      showNotice("푸시 알림이 활성화되었습니다!", "success");
    } else {
      showNotice("푸시 구독 저장에 실패했습니다.", "error");
    }
  }

  async function handleAddCreator(e: React.FormEvent) {
    e.preventDefault();
    if (!userId) {
      showNotice("방송인을 추가하려면 먼저 로그인해 주세요.", "error");
      return;
    }
    const cleanId = channelId.trim();
    if (!cleanId) {
      showNotice("치지직 채널 ID를 입력해 주세요.", "error");
      return;
    }

    setLoading(true);
    let resolvedName = channelName.trim() || cleanId;
    let avatarUrl: string | null = null;
    let isLive = false;

    if (platform === "chzzk") {
      try {
        const res = await fetch(
          `/api/chzzk/channel?channelId=${encodeURIComponent(cleanId)}`
        );
        if (res.ok) {
          const info = await res.json();
          if (!channelName.trim() && info.channelName) {
            resolvedName = info.channelName;
          }
          avatarUrl = info.channelImageUrl ?? null;
          isLive = Boolean(info.openLive);
        }
      } catch {
        // 프로필 조회 실패 시 기본값으로 진행
      }
    }

    const supabase = createClient();
    const { data, error } = await supabase
      .from("creators")
      .insert({
        platform,
        external_id: cleanId,
        name: resolvedName,
        avatar_url: avatarUrl,
        is_live: isLive,
      })
      .select()
      .single();
    setLoading(false);

    if (error) {
      showNotice(`추가 실패: ${error.message}`, "error");
      return;
    }

    await supabase.from("subscriptions").upsert(
      { user_id: userId, creator_id: data.id, notify_live: true },
      { onConflict: "user_id,creator_id" }
    );

    setCreators((prev) => [data, ...prev]);
    setChannelId("");
    setChannelName("");
    showNotice(`${data.name} 방송인 알림을 팔로우했습니다!`, "success");
  }

  async function handleDeleteCreator(creator: Creator) {
    setOpenMenuId(null);
    if (!userId) {
      showNotice("삭제하려면 먼저 로그인해 주세요.", "error");
      return;
    }

    const supabase = createClient();
    const { error } = await supabase
      .from("creators")
      .delete()
      .eq("id", creator.id);

    if (error) {
      showNotice(`삭제 실패: ${error.message}`, "error");
      return;
    }

    setCreators((prev) => prev.filter((c) => c.id !== creator.id));
    showNotice(`${creator.name} 방송인이 목록에서 삭제되었습니다.`, "info");
  }

  return (
    <div
      className="min-h-screen transition-colors duration-300"
      style={backgroundStyle}
    >
      {/* 완전 좌측 고정 사이드바 */}
      <aside className="fixed left-0 top-0 z-40 flex h-screen w-[280px] flex-col gap-4 overflow-y-auto border-r border-zinc-800/80 bg-[#141517]/95 p-4 backdrop-blur-md">
        {/* 브랜드 */}
        <div className="flex items-center gap-3 px-1 pt-1">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-400 text-zinc-950 font-black shadow-lg shadow-emerald-500/20">
            S
          </div>
          <div>
            <h1 className="text-base font-bold tracking-tight leading-none">
              StreamAlert
            </h1>
            <p className="mt-0.5 text-[11px] text-zinc-400">
              치지직 · 라이브 알림
            </p>
          </div>
        </div>

        {/* 팔로잉 채널 (상단 배치) */}
        <section className="space-y-2 border-y border-zinc-800/80 py-3">
          <div className="flex items-center justify-between px-1">
            <h3 className="text-[11px] font-semibold text-zinc-400">
              팔로잉 채널
            </h3>
            <span className="text-[11px] text-zinc-500">{creators.length}</span>
          </div>
          {creators.length === 0 ? (
            <p className="px-1 text-[11px] text-zinc-500">
              팔로우한 채널이 없습니다.
            </p>
          ) : (
            <ul className="space-y-1">
              {creators.map((c) => (
                <li
                  key={c.id}
                  className="group relative flex items-center gap-1 rounded-xl pr-1 hover:bg-zinc-800/80 transition"
                >
                  <a
                    href={
                      c.platform === "youtube"
                        ? `https://www.youtube.com/channel/${c.external_id}`
                        : c.platform === "soop"
                          ? `https://play.sooplive.co.kr/${c.external_id}`
                          : `https://chzzk.naver.com/live/${c.external_id}`
                    }
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex min-w-0 flex-1 items-center gap-2.5 px-2 py-1.5"
                  >
                    {c.avatar_url ? (
                      <img
                        src={c.avatar_url}
                        alt={c.name}
                        className={`h-7 w-7 shrink-0 rounded-full object-cover ${
                          c.is_live
                            ? "ring-2 ring-rose-500"
                            : "ring-1 ring-zinc-700"
                        }`}
                      />
                    ) : (
                      <div
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                          c.is_live
                            ? "bg-rose-500/20 text-rose-300 ring-2 ring-rose-500"
                            : "bg-zinc-800 text-zinc-300"
                        }`}
                      >
                        {c.name.slice(0, 1)}
                      </div>
                    )}
                    <div className="flex min-w-0 flex-1 items-center justify-between gap-1">
                      <span className="truncate text-xs font-medium text-zinc-200">
                        {c.name}
                      </span>
                      {c.is_live && (
                        <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-rose-500 animate-pulse" />
                      )}
                    </div>
                  </a>

                  <div className="relative shrink-0">
                    <button
                      type="button"
                      aria-label="채널 메뉴"
                      onClick={() =>
                        setOpenMenuId((prev) =>
                          prev === `sidebar-${c.id}` ? null : `sidebar-${c.id}`
                        )
                      }
                      className="flex h-6 w-6 items-center justify-center rounded-md text-zinc-500 opacity-0 group-hover:opacity-100 hover:bg-zinc-700/80 hover:text-zinc-100 transition"
                    >
                      <svg
                        className="h-3.5 w-3.5"
                        viewBox="0 0 24 24"
                        fill="currentColor"
                      >
                        <circle cx="12" cy="5" r="2" />
                        <circle cx="12" cy="12" r="2" />
                        <circle cx="12" cy="19" r="2" />
                      </svg>
                    </button>

                    {openMenuId === `sidebar-${c.id}` && (
                      <div className="absolute right-0 top-7 z-30 w-24 rounded-xl border border-zinc-700 bg-zinc-900 p-1 shadow-xl">
                        <button
                          type="button"
                          onClick={() => handleDeleteCreator(c)}
                          className="w-full rounded-lg px-2.5 py-1.5 text-left text-xs font-medium text-rose-400 hover:bg-rose-500/15 transition"
                        >
                          삭제
                        </button>
                      </div>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* 로그인 / 계정 카드 */}
        <section className="rounded-2xl border border-zinc-800/90 bg-zinc-900/65 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold">로그인 & 알림</h2>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                  userId
                    ? "bg-emerald-500/15 text-emerald-300"
                    : "bg-zinc-800 text-zinc-400"
                }`}
              >
                {userId ? "로그인됨" : "게스트"}
              </span>
            </div>

            {userId ? (
              <div className="space-y-3">
                <div className="rounded-xl border border-zinc-800 bg-zinc-950/70 px-3 py-2 text-xs">
                  <p className="text-[10px] text-zinc-500">접속 계정</p>
                  <p className="truncate font-medium text-zinc-200 mt-0.5">
                    {userEmail ?? "인증된 사용자"}
                  </p>
                </div>
                <button
                  onClick={handleEnablePush}
                  className={`w-full rounded-xl px-3.5 py-2.5 text-xs font-semibold transition ${
                    pushEnabled
                      ? "border border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                      : "bg-emerald-400 text-zinc-950 hover:bg-emerald-300"
                  }`}
                >
                  {pushEnabled ? "✓ 웹 푸시 알림 켜짐" : "🔔 웹 푸시 알림 허용하기"}
                </button>
                <button
                  onClick={handleSignOut}
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-950/60 px-3.5 py-2 text-xs font-medium text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200 transition"
                >
                  로그아웃
                </button>
              </div>
            ) : (
              <form onSubmit={handleSignIn} className="space-y-2.5">
                <input
                  type="email"
                  placeholder="이메일 주소"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-950/80 px-3 py-2 text-sm outline-none transition focus:border-emerald-400"
                  required
                />
                <input
                  type="password"
                  placeholder="비밀번호 (6자 이상)"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-950/80 px-3 py-2 text-sm outline-none transition focus:border-emerald-400"
                  required
                />
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    type="submit"
                    disabled={loading}
                    className="rounded-xl bg-zinc-100 px-3 py-2 text-xs font-semibold text-zinc-950 hover:bg-white transition disabled:opacity-50"
                  >
                    로그인
                  </button>
                  <button
                    type="button"
                    onClick={handleSignUp}
                    disabled={loading}
                    className="rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-800 transition disabled:opacity-50"
                  >
                    회원가입
                  </button>
                </div>
              </form>
            )}
        </section>

        {/* 방송 중 카드 */}
        <section className="rounded-2xl border border-zinc-800/90 bg-zinc-900/65 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold flex items-center gap-2">
                <span
                  className={`h-2 w-2 rounded-full ${
                    liveCreators.length > 0
                      ? "bg-rose-500 animate-pulse"
                      : "bg-zinc-600"
                  }`}
                />
                방송 중
              </h2>
              <span className="text-xs font-medium text-zinc-400">
                {liveCreators.length}명
              </span>
            </div>

            {liveCreators.length === 0 ? (
              <p className="text-xs text-zinc-500">
                현재 라이브 중인 방송인이 없습니다.
              </p>
            ) : (
              <ul className="space-y-2">
                {liveCreators.map((c) => (
                  <li key={c.id}>
                    <a
                      href={`https://chzzk.naver.com/live/${c.external_id}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-2.5 rounded-xl border border-zinc-800/80 bg-zinc-950/60 p-2.5 hover:border-rose-500/40 transition"
                    >
                      {c.avatar_url ? (
                        <img
                          src={c.avatar_url}
                          alt={c.name}
                          className="h-8 w-8 shrink-0 rounded-lg object-cover ring-1 ring-rose-500/40"
                        />
                      ) : (
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-rose-500/20 text-xs font-bold text-rose-300">
                          {c.name.slice(0, 1)}
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-semibold text-zinc-100">
                          {c.name}
                        </p>
                        <p className="truncate text-[11px] text-zinc-400">
                          {c.last_live_title || "라이브 중"}
                        </p>
                      </div>
                    </a>
                  </li>
                ))}
              </ul>
            )}
        </section>

        {/* 작은 광고 배너 영역 (AdSense / 카카오 애드핏 연동 자리) */}
        <div className="rounded-2xl border border-dashed border-zinc-800 bg-zinc-900/45 p-4 text-center space-y-1.5">
          <span className="inline-block rounded bg-zinc-800 px-1.5 py-0.5 text-[9px] font-semibold tracking-wider text-zinc-400">
            AD
          </span>
          <p className="text-xs font-medium text-zinc-300">
            작은 광고 배너 영역
          </p>
          <p className="text-[11px] text-zinc-500">
            Google AdSense · 카카오 애드핏 코드를 여기에 넣으시면 됩니다.
          </p>
        </div>

        {/* 바로가기 */}
        <section className="rounded-2xl border border-zinc-800/90 bg-zinc-900/65 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold">바로가기</h3>
            <span className="text-[11px] text-zinc-500">
              {quickLinks.length}
            </span>
          </div>

          <form onSubmit={handleAddQuickLink} className="space-y-2">
            <input
              type="text"
              placeholder="사이트 이름"
              value={linkLabel}
              onChange={(e) => setLinkLabel(e.target.value)}
              className="w-full rounded-xl border border-zinc-800 bg-zinc-950/80 px-3 py-1.5 text-xs outline-none focus:border-emerald-400"
            />
            <div className="flex gap-1.5">
              <input
                type="text"
                placeholder="https://example.com"
                value={linkUrl}
                onChange={(e) => setLinkUrl(e.target.value)}
                className="min-w-0 flex-1 rounded-xl border border-zinc-800 bg-zinc-950/80 px-3 py-1.5 text-xs outline-none focus:border-emerald-400"
                required
              />
              <button
                type="submit"
                className="shrink-0 rounded-xl bg-emerald-400 px-3 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-emerald-300 transition"
              >
                +
              </button>
            </div>
          </form>

          {quickLinks.length === 0 ? (
            <p className="text-[11px] text-zinc-500">
              자주 가는 사이트나 내가 만든 웹 링크를 추가해 보세요.
            </p>
          ) : (
            <ul className="space-y-1.5">
              {quickLinks.map((link) => (
                <li
                  key={link.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-zinc-800/80 bg-zinc-950/60 px-3 py-2 hover:border-emerald-500/40 transition"
                >
                  <a
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-w-0 flex-1 truncate text-xs font-medium text-zinc-200 hover:text-emerald-300 transition"
                  >
                    🔗 {link.label}
                  </a>
                  <button
                    type="button"
                    onClick={() => handleDeleteQuickLink(link.id)}
                    className="shrink-0 text-xs text-zinc-500 hover:text-rose-400 transition"
                    aria-label="링크 삭제"
                  >
                    ×
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </aside>

      {/* 오른쪽 메인 영역 */}
      <div className="relative min-h-screen ml-[280px] p-6">
        {/* 상단 바: 배경 테마 선택 */}
        <DraggablePanel
          id="theme"
          defaultLayout={DEFAULT_PANEL_LAYOUTS.theme}
          layout={panelLayouts.theme}
          onLayoutChange={handleLayoutChange}
          minWidth={320}
          minHeight={54}
          className="mb-4 lg:mb-0"
        >
          <div className="h-full flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-800/80 bg-zinc-900/55 px-4 py-2.5 backdrop-blur-md">
            <div className="flex items-center gap-2 text-xs text-zinc-400">
              <span>배경 테마</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {BG_THEMES.map((t) => (
                <button
                  key={t.id}
                  onClick={() => handleSelectTheme(t.id)}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition ${
                    !customBg && themeId === t.id
                      ? "border-emerald-400/60 bg-emerald-500/15 text-zinc-100"
                      : "border-zinc-800 bg-zinc-950/60 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200"
                  }`}
                >
                  <span className={`h-2.5 w-2.5 rounded-full ${t.swatch}`} />
                  {t.label}
                </button>
              ))}
              <label className="cursor-pointer inline-flex items-center gap-1.5 rounded-full border border-zinc-700 bg-zinc-950/80 px-3 py-1 text-xs font-medium text-zinc-200 hover:border-emerald-400/60 hover:text-emerald-300 transition">
                <span>사진 업로드</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleUploadBg}
                  className="hidden"
                />
              </label>
              {customBg && (
                <button
                  onClick={handleClearCustomBg}
                  className="rounded-full border border-rose-500/40 bg-rose-500/10 px-3 py-1 text-xs font-medium text-rose-300 hover:bg-rose-500/20 transition"
                >
                  초기화
                </button>
              )}
              <button
                type="button"
                onClick={handleResetLayouts}
                className="rounded-full border border-zinc-700 bg-zinc-950/80 px-3 py-1 text-xs font-medium text-zinc-300 hover:border-emerald-400/60 hover:text-emerald-300 transition"
              >
                배치 초기화
              </button>
            </div>
          </div>
        </DraggablePanel>

        {/* 알림 배너 (오른쪽 상단) */}
        {notice && (
          <div
            className={`fixed bottom-5 right-5 z-50 flex items-center justify-between rounded-xl border px-4 py-3 text-sm shadow-xl backdrop-blur-md ${
              notice.type === "success"
                ? "border-emerald-500/30 bg-emerald-500/15 text-emerald-200"
                : notice.type === "error"
                  ? "border-rose-500/30 bg-rose-500/15 text-rose-200"
                  : "border-zinc-700 bg-zinc-900/90 text-zinc-200"
            }`}
          >
            <span>{notice.text}</span>
            <button
              onClick={() => setNotice(null)}
              className="ml-4 text-xs opacity-70 hover:opacity-100"
            >
              닫기
            </button>
          </div>
        )}

        {/* 채널 추가 카드 (치지직 / 유튜브) */}
        <DraggablePanel
          id="follow"
          defaultLayout={DEFAULT_PANEL_LAYOUTS.follow}
          layout={panelLayouts.follow}
          onLayoutChange={handleLayoutChange}
          minWidth={320}
          minHeight={130}
          className="mb-4 lg:mb-0"
        >
          <section className="h-full rounded-2xl border border-zinc-800/90 bg-zinc-900/65 p-6 backdrop-blur-md space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-base font-semibold">
                {platform === "chzzk"
                  ? "치지직 채널 팔로우"
                  : platform === "soop"
                    ? "SOOP 채널 팔로우"
                    : "유튜브 채널 팔로우"}
              </h3>
              <div className="inline-flex rounded-full border border-zinc-800 bg-zinc-950/80 p-0.5">
                <button
                  type="button"
                  onClick={() => setPlatform("chzzk")}
                  className={`rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                    platform === "chzzk"
                      ? "bg-[#00ffa3]/15 text-[#00ffa3]"
                      : "text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  치지직
                </button>
                <button
                  type="button"
                  onClick={() => setPlatform("soop")}
                  className={`rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                    platform === "soop"
                      ? "bg-sky-500/20 text-sky-300"
                      : "text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  SOOP
                </button>
                <button
                  type="button"
                  onClick={() => setPlatform("youtube")}
                  className={`rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                    platform === "youtube"
                      ? "bg-rose-500/20 text-rose-300"
                      : "text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  유튜브
                </button>
              </div>
            </div>

            <form
              onSubmit={handleAddCreator}
              className="grid gap-3 sm:grid-cols-[1fr_1fr_auto]"
            >
              <input
                type="text"
                placeholder={
                  platform === "chzzk"
                    ? "치지직 채널 ID"
                    : platform === "soop"
                      ? "SOOP BJ 아이디"
                      : "유튜브 채널 ID (UC로 시작)"
                }
                value={channelId}
                onChange={(e) => setChannelId(e.target.value)}
                className="rounded-xl border border-zinc-800 bg-zinc-950/80 px-3.5 py-2.5 text-sm outline-none transition focus:border-emerald-400"
                required
              />
              <input
                type="text"
                placeholder="방송인 / 유튜버 이름"
                value={channelName}
                onChange={(e) => setChannelName(e.target.value)}
                className="rounded-xl border border-zinc-800 bg-zinc-950/80 px-3.5 py-2.5 text-sm outline-none transition focus:border-emerald-400"
              />
              <button
                type="submit"
                disabled={loading}
                className="rounded-xl bg-emerald-400 px-5 py-2.5 text-sm font-semibold text-zinc-950 hover:bg-emerald-300 transition disabled:opacity-50"
              >
                + 팔로우
              </button>
            </form>
            <p className="text-[11px] text-zinc-500">
              {platform === "chzzk" ? (
                <>
                  예: <code>chzzk.naver.com/</code> 뒤의 32자리 영문·숫자 ID
                </>
              ) : platform === "soop" ? (
                <>
                  예: <code>sooplive.co.kr/</code> 뒤의 BJ 아이디
                </>
              ) : (
                <>
                  예: <code>youtube.com/channel/</code> 뒤의 <code>UC...</code> ID (새 영상/라이브 알림 지원)
                </>
              )}
            </p>
          </section>
        </DraggablePanel>

        {/* 등록된 방송인 그리드 */}
        <DraggablePanel
          id="creators"
          defaultLayout={DEFAULT_PANEL_LAYOUTS.creators}
          layout={panelLayouts.creators}
          onLayoutChange={handleLayoutChange}
          minWidth={280}
          minHeight={140}
        >
          <section className="h-full rounded-2xl border border-zinc-800/80 bg-zinc-900/50 p-5 backdrop-blur-md space-y-3">
            <h3 className="text-base font-semibold flex items-center gap-2">
              <span
                className={`h-2 w-2 rounded-full ${
                  liveCreators.length > 0
                    ? "bg-rose-500 animate-pulse"
                    : "bg-zinc-600"
                }`}
              />
              스트리머의 라이브{" "}
              <span className="ml-1 text-sm font-normal text-zinc-500">
                {liveCreators.length}
              </span>
            </h3>

            {liveCreators.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-zinc-800 bg-zinc-900/30 p-10 text-center space-y-2">
                <p className="text-sm font-medium text-zinc-300">
                  현재 라이브 중인 스트리머가 없습니다
                </p>
                <p className="text-xs text-zinc-500">
                  팔로우한 스트리머가 방송을 시작하면 여기에 자동으로 표시됩니다.
                </p>
              </div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {liveCreators.map((c) => (
                  <div
                    key={c.id}
                    className="group relative flex items-center gap-3 rounded-2xl border border-zinc-800/90 bg-zinc-900/65 p-4 backdrop-blur-md transition hover:border-emerald-500/40 hover:bg-zinc-900"
                  >
                    <a
                      href={
                        c.platform === "youtube"
                          ? `https://www.youtube.com/channel/${c.external_id}`
                          : c.platform === "soop"
                            ? `https://play.sooplive.co.kr/${c.external_id}`
                            : `https://chzzk.naver.com/live/${c.external_id}`
                      }
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex min-w-0 flex-1 items-center gap-3.5"
                    >
                      {c.avatar_url ? (
                        <img
                          src={c.avatar_url}
                          alt={c.name}
                          className={`h-12 w-12 shrink-0 rounded-xl object-cover ${
                            c.is_live ? "ring-2 ring-rose-500/60" : "ring-1 ring-zinc-700/80"
                          }`}
                        />
                      ) : (
                        <div
                          className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-base font-bold ${
                            c.is_live
                              ? "bg-rose-500/20 text-rose-300 ring-2 ring-rose-500/50"
                              : "bg-zinc-800 text-zinc-300"
                          }`}
                        >
                          {c.name.slice(0, 1)}
                        </div>
                      )}

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <p className="truncate font-semibold text-zinc-100 group-hover:text-emerald-300 transition">
                            {c.name}
                          </p>
                          <span
                            className={`shrink-0 rounded-full px-1.5 py-0.5 text-[9px] font-bold tracking-wide ${
                              c.platform === "youtube"
                                ? "bg-rose-500/15 text-rose-300"
                                : c.platform === "soop"
                                  ? "bg-sky-500/15 text-sky-300"
                                  : "bg-[#00ffa3]/10 text-[#00ffa3]"
                            }`}
                          >
                            {c.platform === "youtube"
                              ? "YT"
                              : c.platform === "soop"
                                ? "SOOP"
                                : "CHZZK"}
                          </span>
                          <span
                            className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold tracking-wide ${
                              c.is_live
                                ? "bg-rose-500/20 text-rose-300"
                                : "bg-zinc-800 text-zinc-400"
                            }`}
                          >
                            {c.is_live ? "● LIVE" : c.platform === "youtube" ? "RSS" : "OFF"}
                          </span>
                        </div>
                        <p className="mt-0.5 truncate text-xs text-zinc-400">
                          {c.is_live
                            ? c.last_live_title || "라이브 방송 중"
                            : c.platform === "youtube"
                              ? c.last_live_title || "새 영상/라이브 대기 중"
                              : "현재 오프라인"}
                        </p>
                      </div>
                    </a>

                    {/* 세로 점 3개 메뉴 */}
                    <div className="relative shrink-0">
                      <button
                        type="button"
                        aria-label="메뉴 열기"
                        onClick={() =>
                          setOpenMenuId((prev) =>
                            prev === `card-${c.id}` ? null : `card-${c.id}`
                          )
                        }
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100 transition"
                      >
                        <svg
                          className="h-4 w-4"
                          viewBox="0 0 24 24"
                          fill="currentColor"
                        >
                          <circle cx="12" cy="5" r="2" />
                          <circle cx="12" cy="12" r="2" />
                          <circle cx="12" cy="19" r="2" />
                        </svg>
                      </button>

                      {openMenuId === `card-${c.id}` && (
                        <div className="absolute right-0 top-9 z-20 w-28 rounded-xl border border-zinc-700 bg-zinc-900 p-1 shadow-xl">
                          <button
                            type="button"
                            onClick={() => handleDeleteCreator(c)}
                            className="w-full rounded-lg px-3 py-2 text-left text-xs font-medium text-rose-400 hover:bg-rose-500/15 transition"
                          >
                            삭제
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </DraggablePanel>
      </div>
    </div>
  );
}
