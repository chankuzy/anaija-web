"use client";

import { useEffect, useRef } from "react";
import { Icon } from "@/components/ui/icon";
import type { Message } from "@/lib/api/messaging";

export interface MessageMenuProps {
  m: Message;
  mine: boolean;
  canEdit: boolean;
  canDeleteEveryone: boolean;
  onReply: () => void;
  onEdit: () => void;
  onDeleteForMe: () => void;
  onDeleteEveryone: () => void;
  onCopy: () => void;
  onRetry?: () => void;
  onSaveSticker?: () => void;
  onForward?: () => void;
  onClose: () => void;
  position?: { x: number; y: number } | null;
}

export function MessageMenu({
  m,
  canEdit,
  canDeleteEveryone,
  onReply,
  onEdit,
  onDeleteForMe,
  onDeleteEveryone,
  onCopy,
  onRetry,
  onSaveSticker,
  onForward,
  onClose,
  position,
}: MessageMenuProps) {
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    function handleClickOutside(e: MouseEvent | TouchEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("touchstart", handleClickOutside);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("touchstart", handleClickOutside);
    };
  }, [onClose]);

  const hasCopy = m.type === "text" && !!m.body && !m.is_deleted;
  const isFailed = m.status === "failed";

  return (
    <div
      ref={menuRef}
      role="menu"
      aria-label="Message options"
      className="glass zoom-in z-50 flex min-w-[200px] flex-col overflow-hidden rounded-[18px] p-1.5 text-fg"
      style={
        position
          ? {
              position: "fixed",
              left: Math.min(position.x, window.innerWidth - 200),
              top: Math.min(position.y, window.innerHeight - 260),
            }
          : undefined
      }
    >
      {/* Reply */}
      <button
        type="button"
        role="menuitem"
        onClick={() => {
          onReply();
          onClose();
        }}
        className="press flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-[15px] font-normal text-fg hover:bg-fg/8 transition-colors text-left"
      >
        <Icon name="reply" tone="sky" className="size-4" />
        <span>Reply</span>
      </button>

      {/* Edit (if eligible) */}
      {canEdit && (
        <button
          type="button"
          role="menuitem"
          onClick={() => {
            onEdit();
            onClose();
          }}
          className="press flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-[15px] font-normal text-fg hover:bg-fg/8 transition-colors text-left"
        >
          <Icon name="pen" tone="amber" className="size-4" />
          <span>Edit</span>
        </button>
      )}

      {/* Copy */}
      {hasCopy && (
        <button
          type="button"
          role="menuitem"
          onClick={() => {
            onCopy();
            onClose();
          }}
          className="press flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-[15px] font-normal text-fg hover:bg-fg/8 transition-colors text-left"
        >
          <Icon name="copy" tone="mint" className="size-4" />
          <span>Copy text</span>
        </button>
      )}

      {/* Forward (stickers) */}
      {onForward && !m.is_deleted && (
        <button
          type="button"
          role="menuitem"
          onClick={() => {
            onForward();
            onClose();
          }}
          className="press flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-[15px] font-normal text-fg hover:bg-fg/8 transition-colors text-left"
        >
          <Icon name="shareArrow" filled tone="violet" className="size-4" />
          <span>Forward</span>
        </button>
      )}

      {/* Save sticker */}
      {m.type === "sticker" && onSaveSticker && !m.is_deleted && (
        <button
          type="button"
          role="menuitem"
          onClick={() => {
            onSaveSticker();
            onClose();
          }}
          className="press flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-[15px] font-normal text-fg hover:bg-fg/8 transition-colors text-left"
        >
          <Icon name="plus" tone="gold" className="size-4" />
          <span>Save to favourites</span>
        </button>
      )}

      {/* Retry if failed */}
      {isFailed && onRetry && (
        <button
          type="button"
          role="menuitem"
          onClick={() => {
            onRetry();
            onClose();
          }}
          className="press flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-[15px] font-normal text-brand hover:bg-fg/8 transition-colors text-left"
        >
          <Icon name="refresh" className="size-4 text-brand" />
          <span>Retry sending</span>
        </button>
      )}

      <div className="my-1 h-1" />

      {/* Delete for me */}
      <button
        type="button"
        role="menuitem"
        onClick={() => {
          onDeleteForMe();
          onClose();
        }}
        className="press flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-[15px] font-normal text-danger hover:bg-danger/10 transition-colors text-left"
      >
        <Icon name="trash" className="size-4 text-danger" />
        <span>Delete for me</span>
      </button>

      {/* Delete for everyone */}
      {canDeleteEveryone && (
        <button
          type="button"
          role="menuitem"
          onClick={() => {
            onDeleteEveryone();
            onClose();
          }}
          className="press flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-[15px] font-normal text-danger hover:bg-danger/10 transition-colors text-left"
        >
          <Icon name="trash" filled className="size-4 text-danger" />
          <span>Delete for everyone</span>
        </button>
      )}
    </div>
  );
}
