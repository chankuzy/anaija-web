"use client";
import { confirmDialog } from "@/lib/ui/dialog";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { isPlatformStaff } from "@/lib/api/platform-me";
import { settingsApi, type ContentSettings } from "@/lib/api/settings";
import { walletApi, type Wallet } from "@/lib/api/wallet";
import { usePlayback } from "@/components/feed/playback-context";
import { useAuth } from "@/lib/auth/auth-context";
import { useCached } from "@/lib/cache/swr";
import { Footnote, Group, SectionLabel, SettingsPage, Tile, Toggle, useRequireAuth, useToast } from "./settings-kit";
import { ThemeRow } from "./theme-row";

export function SettingsView() {
  const router = useRouter();
  const ready = useRequireAuth();
  const { signOut } = useAuth();
  const { setPrefs } = usePlayback();
  const { toast, show } = useToast();

  // Toggles render instantly from the cache; a quiet revalidation reconciles them.
  const { data: s, error, mutate } = useCached<ContentSettings>(
    ready ? "settings:content" : null,
    () => settingsApi.content(),
    { staleMs: 5 * 60_000 },
  );

  // Staff only: everyone else gets a 404 from the server and never sees the section.
  const { data: staff } = useCached<boolean>(
    ready ? "settings:platform-staff" : null,
    () => isPlatformStaff(),
    { staleMs: 10 * 60_000 },
  );

  // Same cache key the wallet and home pill use; backend-owned, display only.
  const { data: wallet } = useCached<Wallet>(
    ready ? "wallet:me" : null,
    () => walletApi.me(),
    { staleMs: 10_000 },
  );

  useEffect(() => {
    if (error) show("Couldn't load your settings");
  }, [error, show]);

  // Optimistic: flips instantly, reverts if the server says no.
  async function change(patch: Partial<ContentSettings>) {
    if (!s) return;
    const prev = s;
    mutate((old) => ({ ...old, ...patch }));
    try {
      await settingsApi.setContent(patch);
      if (patch.feed_start_muted !== undefined) setPrefs({ startMuted: patch.feed_start_muted });
      if (patch.feed_autoplay_video !== undefined) setPrefs({ autoplay: patch.feed_autoplay_video });
    } catch (e) {
      mutate(() => prev);
      show(e instanceof ApiError ? e.message : "Couldn't save");
    }
  }

  async function logout() {
    if (!(await confirmDialog({ title: "Log out?", message: "You can always log back in with your Google account.", confirmLabel: "Log out", danger: true }))) return;
    try {
      await signOut();
      router.replace("/");
    } catch {
      show("Couldn't log out");
    }
  }

  return (
    <SettingsPage title="Settings" backHref="/me">
      <SectionLabel>Shishi</SectionLabel>
      <Group>
        <Tile
          icon="gift"
          label="Shishi wallet"
          href="/wallet"
          trailing={wallet ? `${wallet.available.toLocaleString("en-NG")} available` : undefined}
        />
      </Group>
      <Footnote>Your balance, weekly top contributors and how to earn and spend Shishi.</Footnote>

      <div className="h-6" />
      <SectionLabel>Account</SectionLabel>
      <Group>
        <Tile icon="user" label="Edit profile" href="/settings/edit" />
        <Tile icon="diploma" label="Campus & Institution" href="/settings/campus" />
        <Tile icon="stars" label="Interests, skills & goals" href="/setup?personalize=1" />
        <Tile icon="forbidden" label="Blocked accounts" href="/settings/blocked" />
      </Group>

      <div className="h-6" />
      <SectionLabel>Appearance</SectionLabel>
      <Group>
        <ThemeRow />
      </Group>

      <div className="h-6" />
      <SectionLabel>Notifications</SectionLabel>
      <Group>
        <Tile icon="tuning2" label="Notification preferences" href="/settings/notifications" trailing="Categories, quiet hours" />
      </Group>

      <div className="h-6" />
      <SectionLabel>Feed</SectionLabel>
      <Group>
        <Toggle
          icon="volumeOff"
          label="Start videos muted"
          value={s?.feed_start_muted ?? false}
          disabled={!s}
          onChange={(v) => void change({ feed_start_muted: v })}
        />
        <Toggle
          icon="play"
          label="Autoplay videos"
          value={s?.feed_autoplay_video ?? true}
          disabled={!s}
          onChange={(v) => void change({ feed_autoplay_video: v })}
        />
      </Group>
      <Footnote>Applies to videos in your Home feed. You can still mute or play any video yourself.</Footnote>

      <div className="h-6" />
      <SectionLabel>Sharing</SectionLabel>
      <Group>
        <Toggle
          icon="plus"
          label="Let others add my posts to stories"
          value={s?.allow_story_sharing ?? true}
          disabled={!s}
          onChange={(v) => void change({ allow_story_sharing: v })}
        />
      </Group>
      <Footnote>When this is on, anyone can add your posts and listings to their own story.</Footnote>

      {staff === true && (
        <>
          <div className="h-6" />
          <SectionLabel>Platform</SectionLabel>
          <Group>
            <Tile icon="settings" label="Platform communications" href="/admin/accounts" trailing="Staff only" />
          </Group>
        </>
      )}

      <div className="h-6" />
      <SectionLabel>Support</SectionLabel>
      <Group>
        <Tile icon="questionCircle" label="Help Center" href="/settings/help" />
        <Tile icon="bug" label="Report a problem" href="/settings/report" />
      </Group>

      <div className="h-6" />
      <Group>
        <Tile icon="logout" label="Log out" danger onClick={() => void logout()} />
      </Group>

      <p className="pt-8 text-center text-supporting text-muted">Anaija web</p>
      {toast}
    </SettingsPage>
  );
}
