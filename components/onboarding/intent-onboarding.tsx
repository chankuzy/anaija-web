"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { messageOf } from "@/components/community/kit";
import { Button } from "@/components/ui/button";
import { Icon, type IconName } from "@/components/ui/icon";
import { inputClass } from "@/components/ui/input";
import { Picker } from "@/components/ui/picker";
import { Wordmark } from "@/components/ui/wordmark";
import { onboardingApi, type AcademicLevel, type IntentKey, type OnboardingOptions } from "@/lib/api/onboarding";
import { opportunitiesApi } from "@/lib/api/opportunities";
import { settingsApi, type Institution } from "@/lib/api/settings";
import { useAuth } from "@/lib/auth/auth-context";
import { needsProfileSetup } from "@/lib/auth/guards";
import { readNext } from "@/lib/auth/next";

const TILES: { key: IntentKey; title: string; sub: string; icon: IconName }[] = [
  { key: "academic", title: "Academic resources", sub: "Course materials and class spaces", icon: "school" },
  { key: "communities", title: "Communities", sub: "People who share your interests", icon: "usersGroupRounded" },
  { key: "market", title: "Buy and sell", sub: "Products around your campus", icon: "shop" },
  { key: "entertainment", title: "Entertainment", sub: "Posts, conversations and Reels", icon: "clapperboardPlay" },
  { key: "create", title: "Create and share", sub: "Publish and grow an audience", icon: "pen" },
  { key: "opportunities", title: "Opportunities and earning", sub: "Ways to take part and earn Shishi", icon: "stars" },
];
const FALLBACK_LEVELS: AcademicLevel[] = ["100L", "200L", "300L", "400L", "500L", "Postgraduate"].map((l) => ({ code: l, label: l, tier: "" }));
const NO_OPTS: OnboardingOptions = { curated: false, faculties: [], departments: [], tree: [], levels: [] };
const LABEL = "px-1 pb-2 pt-5 text-micro font-semibold uppercase tracking-[0.08em] text-muted";

async function destinationFor(p: IntentKey, listings: number): Promise<string> {
  try {
    switch (p) {
      case "academic":
      case "communities": {
        const k = await onboardingApi.picks();
        return k.desks.length + k.communities.length + k.popular.length + k.platform.length > 0 ? "/communities" : "/";
      }
      case "market": return listings > 0 ? "/market" : "/";
      case "entertainment": return "/watch";
      case "create": return "/create/new";
      case "opportunities": return (await opportunitiesApi.list({ limit: 1 })).data.length > 0 ? "/discoveries" : "/";
    }
  } catch {
    return "/";
  }
}

export function IntentOnboarding() {
  const router = useRouter();
  const { status, user, refresh } = useAuth();
  const [next] = useState(() => (typeof window === "undefined" ? "/" : readNext()));
  const began = useRef(false);
  const started = useRef(false);

  const [name, setName] = useState("");
  const [insts, setInsts] = useState<Institution[] | null>(null);
  const [instId, setInstId] = useState("");
  const [opts, setOpts] = useState<OnboardingOptions | null>(null);
  const [facultyId, setFacultyId] = useState("");
  const [departmentId, setDepartmentId] = useState("");
  const [programmeId, setProgrammeId] = useState("");
  const [level, setLevel] = useState<string | null>(null);
  const [skipAcademic, setSkipAcademic] = useState(false);
  const [picked, setPicked] = useState<IntentKey[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (status === "guest") router.replace(`/login?next=${encodeURIComponent(next)}`);
    else if (status === "authed" && !began.current && !needsProfileSetup(user)) router.replace(next);
  }, [status, user, next, router]);

  useEffect(() => {
    if (status !== "authed") return;
    if (!started.current) {
      started.current = true;
      onboardingApi.event({ kind: "start", step: "intent", source: "direct" });
      settingsApi.institutions("").then(setInsts).catch(() => setInsts([]));
    }
  }, [status]);

  function onInstitution(v: string) {
    setInstId(v);
    setOpts(null);
    setFacultyId(""); setDepartmentId(""); setProgrammeId(""); setLevel(null);
    onboardingApi.options(Number(v)).then(setOpts).catch(() => setOpts(NO_OPTS));
  }

  const curated = opts?.curated === true;
  const tree = opts?.tree ?? [];
  const fac = tree.find((f) => String(f.id) === facultyId) ?? null;
  const dep = fac?.departments.find((d) => String(d.id) === departmentId) ?? null;
  const programmes = dep?.programmes ?? [];
  const needsProgramme = programmes.length > 1;
  const programme = programmes.find((p) => String(p.id) === programmeId) ?? programmes[0] ?? null;

  const levels = useMemo(() => {
    const all = opts?.levels ?? [];
    if (!curated || all.length === 0) return FALLBACK_LEVELS;
    const tier = programme?.tier ?? "degree";
    return all.filter((l) => l.tier === tier || l.tier === "postgraduate");
  }, [opts, curated, programme]);
  const lvl = levels.some((l) => l.code === level) ? level : null;

  const withCampus = !skipAcademic && !!instId;
  const academicOk = !withCampus || opts === null ? !withCampus : !curated || (!!dep && (!needsProgramme || !!programmeId) && !!lvl);
  const needsName = !!user && !user.name;
  const ready = picked.length > 0 && academicOk && (!needsName || name.trim().length > 1) && !busy;

  const toggle = (k: IntentKey) => setPicked((p) => (p.includes(k) ? p.filter((x) => x !== k) : [...p, k]));

  async function submit() {
    if (!ready) return;
    setBusy(true);
    setErr(null);
    try {
      const primary = picked[0];
      const r = await onboardingApi.complete({
        ...(needsName ? { name: name.trim() } : {}),
        ...(withCampus
          ? {
              institution_id: Number(instId),
              campus_role: "student",
              level: lvl,
              ...(curated && dep ? { academic_unit_id: dep.id, academic_programme_id: programme?.id ?? null } : {}),
            }
          : {}),
        intents: picked,
        primary_intent: primary,
      });
      began.current = true;
      await refresh();
      onboardingApi.event({ kind: "step_done", step: "intent", source: "direct" });
      onboardingApi.event({ kind: "complete", source: "direct" });
      const dest = next !== "/" ? next : await destinationFor(primary, r.signals.listings);
      onboardingApi.event({ kind: "discovery_shown", step: "intent", source: "direct" });
      router.replace(dest);
    } catch (e) {
      setErr(messageOf(e));
      setBusy(false);
    }
  }

  if (status !== "authed") return <div className="min-h-dvh" />;

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col px-5" style={{ paddingTop: "max(env(safe-area-inset-top), 18px)", paddingBottom: "max(env(safe-area-inset-bottom), 20px)" }}>
      <Wordmark />
      <h1 className="t-hero mt-6">Let’s set you up.</h1>
      <p className="t-body mt-2 text-muted">Tell us a little about you and what you’re here for. You can change any of it later.</p>

      {needsName && (
        <>
          <p className={LABEL}>Your name</p>
          <input className={inputClass} value={name} maxLength={60} autoComplete="name" placeholder="Full name" onChange={(e) => setName(e.target.value)} />
        </>
      )}

      {!skipAcademic && (
        <>
          <p className={LABEL}>Institution</p>
          <Picker label="Institution" value={instId} options={(insts ?? []).map((i) => ({ value: String(i.id), label: i.name }))} onChange={onInstitution} placeholder={insts === null ? "Loading…" : "Select your institution"} />
          {instId && curated && (
            <div className="mt-3 grid gap-3 md:grid-cols-2">
              <Picker label="Faculty" value={facultyId} options={tree.map((f) => ({ value: String(f.id), label: f.name }))} onChange={(v) => { setFacultyId(v); setDepartmentId(""); setProgrammeId(""); }} placeholder="Faculty" />
              <Picker label="Department" value={departmentId} options={(fac?.departments ?? []).map((d) => ({ value: String(d.id), label: d.name }))} onChange={(v) => { setDepartmentId(v); setProgrammeId(""); }} placeholder="Department" disabled={!fac} disabledText="Choose a faculty first" />
              {needsProgramme && (
                <Picker label="Programme" value={programmeId} options={programmes.map((p) => ({ value: String(p.id), label: p.name, hint: p.award }))} onChange={setProgrammeId} placeholder="Programme" />
              )}
            </div>
          )}
          {instId && opts !== null && (
            <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto" role="group" aria-label="Level">
              {levels.map((l) => (
                <button key={l.code} type="button" aria-pressed={lvl === l.code} onClick={() => setLevel(lvl === l.code ? null : l.code)}
                  className={`press h-10 shrink-0 rounded-full px-4 text-[14px] ${lvl === l.code ? "bg-brand font-semibold text-brand-fg" : "bg-card font-medium text-fg"}`}>
                  {l.label}
                </button>
              ))}
            </div>
          )}
        </>
      )}
      <button type="button" onClick={() => setSkipAcademic((s) => !s)} className="mt-3 self-start px-1 text-secondary font-semibold text-muted hover:text-fg">
        {skipAcademic ? "Add academic details" : "Not a student? Skip this"}
      </button>

      <p className={LABEL}>What brings you to Anaija?</p>
      <div role="group" aria-label="What brings you to Anaija" className="grid grid-cols-2 gap-2.5">
        {TILES.map((t) => {
          const on = picked.includes(t.key);
          return (
            <button key={t.key} type="button" aria-pressed={on} onClick={() => toggle(t.key)}
              className={`press relative flex flex-col items-start gap-1 rounded-2xl p-3.5 text-left transition-colors ${on ? "bg-fg text-bg" : "bg-card text-fg hover:bg-card-elevated"}`}>
              <Icon name={t.icon} tone="none" className="size-6" />
              <span className="text-[14px] font-bold leading-tight">{t.title}</span>
              <span className={`text-[12px] leading-snug ${on ? "text-bg/70" : "text-muted"}`}>{t.sub}</span>
              {on && picked[0] === t.key && picked.length > 1 && (
                <span className="absolute right-2.5 top-2.5 rounded-full bg-bg/15 px-2 py-0.5 text-[10px] font-bold">Start here</span>
              )}
            </button>
          );
        })}
      </div>
      <p className="mt-2 px-1 text-supporting text-muted">Pick as many as you like. Your first pick is where we start you.</p>

      {err && <p role="alert" className="mt-4 text-secondary text-danger">{err}</p>}
      <Button disabled={!ready} onClick={() => void submit()} className="mt-6 h-14 w-full">{busy ? "Setting up…" : "Let’s go"}</Button>
    </div>
  );
}
