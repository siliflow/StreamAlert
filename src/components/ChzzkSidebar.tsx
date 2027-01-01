"use client";

import { useState } from "react";

export interface SidebarCreator {
  id: string;
  platform: string;
  external_id: string;
  name: string;
  avatar_url?: string | null;
  is_live: boolean;
}

export interface SidebarLink {
  id: string;
  label: string;
  url: string;
}

interface ChzzkSidebarProps {
  creators: SidebarCreator[];
  quickLinks: SidebarLink[];
  onResetLayouts: () => void;
}

function getCreatorHref(c: SidebarCreator) {
  if (c.platform === "youtube") {
    return `https://www.youtube.com/channel/${c.external_id}`;
  }
  if (c.platform === "soop") {
    return `https://play.sooplive.co.kr/${c.external_id}`;
  }
  return `https://chzzk.naver.com/live/${c.external_id}`;
}

export default function ChzzkSidebar({
  creators,
  quickLinks,
  onResetLayouts,
}: ChzzkSidebarProps) {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <aside
      className={`fixed left-0 top-0 z-50 flex h-screen flex-col border-r border-zinc-800/80 bg-[#141517]/95 backdrop-blur-md transition-all duration-200 ${
        collapsed ? "w-16" : "w-60"
      }`}
    >
      {/* 상단: 햄버거 메뉴 + 로고 */}
      <div className="flex h-14 shrink-0 items-center gap-3 px-3.5 border-b border-zinc-800/60">
        <button
          type="button"
          onClick={() => setCollapsed((prev) => !prev)}
          title={collapsed ? "메뉴 펼치기" : "메뉴 접기"}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-zinc-300 hover:bg-zinc-800 hover:text-white transition"
        >
          <svg
            className="h-5 w-5"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M4 6h16M4 12h16M4 18h16"
            />
          </svg>
        </button>

        {!collapsed && (
          <div className="flex items-center gap-2 min-w-0">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-400 text-xs font-black text-zinc-950">
              S
            </span>
            <span className="truncate text-sm font-bold tracking-tight text-white">
              StreamAlert
            </span>
          </div>
        )}
      </div>

      {/* 스크롤 영역 */}
      <div className="flex-1 overflow-y-auto px-2.5 py-3 space-y-4">
        {/* 기본 메뉴 */}
        <nav className="space-y-1">
          <button
            type="button"
            onClick={onResetLayouts}
            className="flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-xs font-medium text-zinc-300 hover:bg-zinc-800/80 hover:text-white transition"
            title="배치 초기화"
          >
            <span className="text-base leading-none shrink-0">⊞</span>
            {!collapsed && <span className="truncate">배치 초기화</span>}
          </button>

          {quickLinks.map((link) => (
            <a
              key={link.id}
              href={link.url}
              target="_blank"
              rel="noopener noreferrer"
              title={link.label}
              className="flex items-center gap-3 rounded-xl px-2.5 py-2 text-xs font-medium text-zinc-300 hover:bg-zinc-800/80 hover:text-emerald-300 transition"
            >
              <span className="text-sm leading-none shrink-0">🔗</span>
              {!collapsed && <span className="truncate">{link.label}</span>}
            </a>
          ))}
        </nav>

        <div className="border-t border-zinc-800/80" />

        {/* 팔로잉 채널 (치지직 스타일) */}
        <div className="space-y-2">
          {!collapsed && (
            <div className="flex items-center justify-between px-2.5">
              <span className="text-[11px] font-semibold text-zinc-400">
                팔로잉 채널
              </span>
              <span className="text-[11px] text-zinc-500">
                {creators.length}
              </span>
            </div>
          )}

          {creators.length === 0 ? (
            !collapsed && (
              <p className="px-2.5 text-[11px] text-zinc-500">
                팔로우한 채널이 없습니다.
              </p>
            )
          ) : (
            <ul className="space-y-1">
              {creators.map((c) => (
                <li key={c.id}>
                  <a
                    href={getCreatorHref(c)}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={c.name}
                    className="flex items-center gap-2.5 rounded-xl px-2 py-1.5 hover:bg-zinc-800/80 transition"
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

                    {!collapsed && (
                      <div className="flex min-w-0 flex-1 items-center justify-between gap-1">
                        <span className="truncate text-xs font-medium text-zinc-200">
                          {c.name}
                        </span>
                        {c.is_live && (
                          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-rose-500 animate-pulse" />
                        )}
                      </div>
                    )}
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </aside>
  );
}
