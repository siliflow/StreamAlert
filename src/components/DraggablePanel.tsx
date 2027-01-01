"use client";

import { useEffect, useRef, useState } from "react";

export interface PanelLayout {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface DraggablePanelProps {
  id: string;
  defaultLayout: PanelLayout;
  minWidth?: number;
  minHeight?: number;
  layout?: PanelLayout;
  onLayoutChange: (id: string, next: PanelLayout) => void;
  className?: string;
  children: React.ReactNode;
}

type Corner = "nw" | "ne" | "sw" | "se";

export default function DraggablePanel({
  id,
  defaultLayout,
  minWidth = 220,
  minHeight = 90,
  layout,
  onLayoutChange,
  className = "",
  children,
}: DraggablePanelProps) {
  const current = layout ?? defaultLayout;
  const [dragging, setDragging] = useState(false);
  const [resizing, setResizing] = useState<Corner | null>(null);
  const startRef = useRef<{
    mouseX: number;
    mouseY: number;
    x: number;
    y: number;
    w: number;
    h: number;
  } | null>(null);

  useEffect(() => {
    if (!dragging && !resizing) return;

    function handleMove(e: MouseEvent) {
      const s = startRef.current;
      if (!s) return;
      const dx = e.clientX - s.mouseX;
      const dy = e.clientY - s.mouseY;

      if (dragging) {
        onLayoutChange(id, {
          x: Math.max(0, s.x + dx),
          y: Math.max(0, s.y + dy),
          w: s.w,
          h: s.h,
        });
        return;
      }

      if (resizing) {
        let nextX = s.x;
        let nextY = s.y;
        let nextW = s.w;
        let nextH = s.h;

        if (resizing.includes("e")) {
          nextW = Math.max(minWidth, s.w + dx);
        }
        if (resizing.includes("s")) {
          nextH = Math.max(minHeight, s.h + dy);
        }
        if (resizing.includes("w")) {
          const candidateW = s.w - dx;
          if (candidateW >= minWidth) {
            nextW = candidateW;
            nextX = s.x + dx;
          }
        }
        if (resizing.includes("n")) {
          const candidateH = s.h - dy;
          if (candidateH >= minHeight) {
            nextH = candidateH;
            nextY = s.y + dy;
          }
        }

        onLayoutChange(id, {
          x: Math.max(0, nextX),
          y: Math.max(0, nextY),
          w: nextW,
          h: nextH,
        });
      }
    }

    function handleUp() {
      setDragging(false);
      setResizing(null);
      startRef.current = null;
    }

    window.addEventListener("mousemove", handleMove);
    window.addEventListener("mouseup", handleUp);
    return () => {
      window.removeEventListener("mousemove", handleMove);
      window.removeEventListener("mouseup", handleUp);
    };
  }, [dragging, resizing, id, minWidth, minHeight, onLayoutChange]);

  function startDrag(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    startRef.current = {
      mouseX: e.clientX,
      mouseY: e.clientY,
      x: current.x,
      y: current.y,
      w: current.w,
      h: current.h,
    };
    setDragging(true);
  }

  function startResize(corner: Corner) {
    return (e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      startRef.current = {
        mouseX: e.clientX,
        mouseY: e.clientY,
        x: current.x,
        y: current.y,
        w: current.w,
        h: current.h,
      };
      setResizing(corner);
    };
  }

  return (
    <div
      className={`group/panel relative lg:absolute overflow-visible ${
        dragging || resizing ? "z-40 select-none" : "z-10"
      } ${className}`}
      style={{
        left: `${current.x}px`,
        top: `${current.y}px`,
        width: `${current.w}px`,
        height: `${current.h}px`,
      }}
    >
      {/* 상단 중앙 가로 점 3개 이동 핸들 */}
      <button
        type="button"
        aria-label="패널 이동"
        onMouseDown={startDrag}
        className="absolute -top-2.5 left-1/2 z-30 flex -translate-x-1/2 cursor-grab items-center gap-1 rounded-full border border-zinc-600/80 bg-zinc-900/95 px-2.5 py-1 opacity-0 shadow-lg transition-opacity duration-150 group-hover/panel:opacity-100 active:cursor-grabbing"
      >
        <span className="h-1 w-1 rounded-full bg-zinc-300" />
        <span className="h-1 w-1 rounded-full bg-zinc-300" />
        <span className="h-1 w-1 rounded-full bg-zinc-300" />
      </button>

      {/* 좌측 상단 ㄱ(┌) 리사이즈 핸들 */}
      <div
        onMouseDown={startResize("nw")}
        className="absolute -left-1 -top-1 z-30 h-5 w-5 cursor-nwse-resize opacity-0 transition-opacity duration-150 group-hover/panel:opacity-100"
      >
        <div className="h-3.5 w-3.5 rounded-tl-md border-l-2 border-t-2 border-emerald-400" />
      </div>

      {/* 우측 상단 ㄱ 리사이즈 핸들 */}
      <div
        onMouseDown={startResize("ne")}
        className="absolute -right-1 -top-1 z-30 flex h-5 w-5 cursor-nesw-resize justify-end opacity-0 transition-opacity duration-150 group-hover/panel:opacity-100"
      >
        <div className="h-3.5 w-3.5 rounded-tr-md border-r-2 border-t-2 border-emerald-400" />
      </div>

      {/* 좌측 하단 ㄴ 리사이즈 핸들 */}
      <div
        onMouseDown={startResize("sw")}
        className="absolute -bottom-1 -left-1 z-30 flex h-5 w-5 cursor-nesw-resize items-end opacity-0 transition-opacity duration-150 group-hover/panel:opacity-100"
      >
        <div className="h-3.5 w-3.5 rounded-bl-md border-b-2 border-l-2 border-emerald-400" />
      </div>

      {/* 우측 하단 ㄴ(┘) 리사이즈 핸들 */}
      <div
        onMouseDown={startResize("se")}
        className="absolute -bottom-1 -right-1 z-30 flex h-5 w-5 cursor-nwse-resize items-end justify-end opacity-0 transition-opacity duration-150 group-hover/panel:opacity-100"
      >
        <div className="h-3.5 w-3.5 rounded-br-md border-b-2 border-r-2 border-emerald-400" />
      </div>

      {/* 실제 패널 내용 */}
      <div className="h-full w-full overflow-auto">{children}</div>
    </div>
  );
}
