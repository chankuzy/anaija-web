"use client";
import { SettingsGroupsSkeleton } from "@/components/ui/skeleton";

import { Icon } from "@/components/ui/icon";
import { ApiError } from "@/lib/api/client";
import { settingsApi, type NotifPrefs } from "@/lib/api/settings";
import { useCached } from "@/lib/cache/swr";
import { usePush, type PushState } from "@/lib/push/web-push";
import { Footnote, Group, SectionLabel, SettingsPage, Toggle, useRequireAuth, useToast } from "./settings-kit";

const fmtHour = (h: number) => `${h % 12 === 0 ? 12 : h % 12}:00 ${h >= 12 ? "PM" : "AM"}`;

const DEVICE_NOTE: Record<PushState, string> = {
  unsupported: "This browser can't receive push notifications.",
  "needs-install": "On iPhone and iPad, add Anaija to your Home Screen first (Share, then Add to Home Screen), then turn this on.",
  blocked: "Notifications are blocked for Anaija in your browser settings. Allow them there, then come back.",
  off: "Get likes, comments and messages even when Anaija is closed.",
  on: "This device gets notifications according to the settings below.",
};

function HourRow({ label, value, disabled, onChange }: { label: string; value: number; disabled: boolean; onChange: (h: number) => void }) {
  return (
    <div className={`flex items-center gap-3.5 px-4 py-3 ${disabled ? "opacity-50" : ""}`}>
      <Icon name="clockCircle" tone="sky" className="size-6 shrink-0" />
      <span className="min-w-0 flex-1 text-[16px] font-normal tracking-[-0.011em] text-fg">{label}</span>
      <select
        aria-label={label}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-10 rounded-[10px] bg-surface-interactive px-3 text-[16px] font-medium text-fg outline-none"
      >
        {Array.from({ length: 24 }, (_, h) => (
          <option key={h} value={h} className="bg-card-elevated">
            {fmtHour(h)}
          </option>
        ))}
      </select>
    </div>
  );
}

export function NotificationsView() {
  const ready = useRequireAuth();
  const { toast, show } = useToast();
  const push = usePush();

  // Instant from cache, quiet revalidation behind it.
  const { data: p, error, refresh, mutate } = useCached<NotifPrefs>(
    ready ? "settings:notif-prefs" : null,
    () => settingsApi.notifPrefs(),
    { staleMs: 5 * 60_000 },
  );

  // Optimistic: flips immediately, reverts if the save fails.
  async function save(next: NotifPrefs) {
    const prev = p;
    mutate(() => next);
    try {
      await settingsApi.setNotifPrefs(next);
    } catch (e) {
      if (prev) mutate(() => prev);
      show(e instanceof ApiError ? e.message : "Couldn't save");
    }
  }

  async function toggleDevice(on: boolean) {
    try {
      await push.toggle(on);
    } catch (e) {
      show(e instanceof Error && e.message ? e.message : "Couldn't change notifications");
    }
  }

  let body;
  if (!p) {
    body = error ? (
      <div className="py-16 text-center">
        <p className="t-head text-fg">Couldn&apos;t load</p>
        <p className="mt-1 text-body text-muted">{error}</p>
        <button type="button" onClick={() => void refresh()} className="press mt-5 h-10 rounded-full bg-brand px-5 text-[15px] font-semibold text-brand-fg">
          Try again
        </button>
      </div>
    ) : (
      <SettingsGroupsSkeleton />
    );
  } else {
    const on = p.push_enabled;
    const start = p.quiet_hours_start ?? 22;
    const end = p.quiet_hours_end ?? 7;
    const deviceState = push.state;
    body = (
      <>
        {deviceState && (
          <>
            <SectionLabel>This device</SectionLabel>
            <Group>
              <Toggle
                icon="bell"
                label="Notifications on this device"
                value={deviceState === "on"}
                disabled={push.busy || (deviceState !== "on" && deviceState !== "off")}
                onChange={(v) => void toggleDevice(v)}
              />
            </Group>
            <Footnote>{DEVICE_NOTE[deviceState]}</Footnote>
            <div className="h-6" />
          </>
        )}

        <SectionLabel>Push</SectionLabel>
        <Group>
          <Toggle icon="bell" label="Push notifications" value={on} onChange={(v) => void save({ ...p, push_enabled: v })} />
        </Group>

        <div className="h-6" />
        <SectionLabel>Notify me about</SectionLabel>
        <Group>
          <Toggle icon="heart" label="Likes" value={p.likes} disabled={!on} onChange={(v) => void save({ ...p, likes: v })} />
          <Toggle icon="chatLine" label="Comments" value={p.comments} disabled={!on} onChange={(v) => void save({ ...p, comments: v })} />
          <Toggle icon="userPlus" label="Follows" value={p.follows} disabled={!on} onChange={(v) => void save({ ...p, follows: v })} />
          <Toggle icon="letter" label="Messages" value={p.messages} disabled={!on} onChange={(v) => void save({ ...p, messages: v })} />
          <Toggle icon="star" label="Discoveries" value={p.discoveries ?? true} disabled={!on} onChange={(v) => void save({ ...p, discoveries: v })} />
        </Group>
        <Footnote>Likes includes reposts and milestones. Comments includes replies and @mentions. Discoveries suggests people and opportunities.</Footnote>

        <div className="h-6" />
        <SectionLabel>Course Desks</SectionLabel>
        <Group>
          <Toggle icon="notebookMinimalistic" label="Announcements and materials" value={p.course_updates} disabled={!on} onChange={(v) => void save({ ...p, course_updates: v })} />
          <Toggle icon="message" label="Questions and answers" value={p.course_discussions} disabled={!on} onChange={(v) => void save({ ...p, course_discussions: v })} />
          <Toggle icon="clockCircle" label="Class and deadline reminders" value={p.course_reminders} disabled={!on} onChange={(v) => void save({ ...p, course_reminders: v })} />
        </Group>
        <Footnote>Announcements and materials includes schedule changes. Turning one off only holds back the push: the items still appear in Activity.</Footnote>

        <div className="h-6" />
        <SectionLabel>Communities</SectionLabel>
        <Group>
          <Toggle icon="usersGroupRounded" label="Community updates" value={p.community_updates ?? true} disabled={!on} onChange={(v) => void save({ ...p, community_updates: v })} />
        </Group>
        <Footnote>Announcements, join requests, live sessions and moments. Join decisions and moderation notices are always sent while push is on.</Footnote>

        <div className="h-6" />
        <SectionLabel>Privacy</SectionLabel>
        <Group>
          <Toggle icon="eyeClosed" label="Hide message previews" value={p.hide_message_preview} onChange={(v) => void save({ ...p, hide_message_preview: v })} />
        </Group>
        <Footnote>Notifications and Activity will say &quot;sent you a message&quot; instead of showing the text.</Footnote>

        <div className="h-6" />
        <SectionLabel>Quiet hours</SectionLabel>
        <Group>
          <Toggle
            icon="moon"
            label="Mute push at night"
            value={p.quiet_hours_enabled}
            disabled={!on}
            onChange={(v) => void save({ ...p, quiet_hours_enabled: v, quiet_hours_start: start, quiet_hours_end: end })}
          />
          {p.quiet_hours_enabled && (
            <>
              <HourRow label="From" value={start} disabled={!on} onChange={(h) => void save({ ...p, quiet_hours_start: h })} />
              <HourRow label="Until" value={end} disabled={!on} onChange={(h) => void save({ ...p, quiet_hours_end: h })} />
            </>
          )}
        </Group>
        {p.quiet_hours_enabled && (
          <Footnote>
            Held notifications arrive when quiet hours end. Important announcements, cancellations, join decisions and moderation notices still come through.
          </Footnote>
        )}
      </>
    );
  }

  return (
    <SettingsPage title="Notifications" backHref="/settings">
      {body}
      {toast}
    </SettingsPage>
  );
}
