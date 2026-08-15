"use client";

import { useMemo, useState } from "react";
import {
  ArrowRight,
  Check,
  CircleAlert,
  FileText,
  LoaderCircle,
  LockKeyhole,
  Mic,
  PhoneCall,
  Play,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Timer,
  Upload,
} from "lucide-react";
import type { DemoRunResult, LaneState } from "@/lib/contracts";

const laneOrder = ["intake", "policy", "drafting", "voice", "tracking"] as const;

const laneIcons = {
  intake: FileText,
  policy: ShieldCheck,
  drafting: Sparkles,
  voice: Mic,
  tracking: Timer,
};

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function laneLabel(id: string) {
  return id[0].toUpperCase() + id.slice(1);
}

function laneColor(status: LaneState["status"]) {
  if (status === "done") return "border-emerald-200 bg-emerald-50";
  if (status === "running") return "border-blue-300 bg-blue-50 lane-running";
  if (status === "blocked") return "border-red-200 bg-red-50";
  return "border-slate-200 bg-white";
}

function formatDate(value: string) {
  const date = value.length === 10 ? new Date(`${value}T12:00:00`) : new Date(value);
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" }).format(date);
}

export default function Home() {
  const [run, setRun] = useState<DemoRunResult | null>(null);
  const [fileName, setFileName] = useState("");
  const [busy, setBusy] = useState(false);
  const [calling, setCalling] = useState(false);
  const [error, setError] = useState("");
  const [callMessage, setCallMessage] = useState("");

  const hasAppeal = Boolean(run?.appeal);
  const allPrepDone = Boolean(run?.voice_script && run.lanes.some((lane) => lane.id === "voice" && lane.status === "done"));
  const tracking = run?.tracking;
  const transcript = run?.call_result?.transcript_segments ?? [];
  const confirmation = run?.call_result?.confirmation_number;

  const runtimeLabel = useMemo(() => {
    if (!run) return "Standby";
    if (run.runtime === "managed-agent") return "Antigravity managed agents";
    if (run.runtime === "raw-gemini") return "Gemini 3.5 Flash raw SDK";
    return "Demo rehearsal mode";
  }, [run]);

  async function handleRun() {
    setBusy(true);
    setError("");
    setCallMessage("");
    try {
      const response = await fetch("/api/run/demo", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({}),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "The planner could not complete the run.");

      const finalRun = data as DemoRunResult;
      const queued = finalRun.lanes.map((lane) => ({ ...lane, status: "queued" as const, detail: "Queued" }));
      setRun({ ...finalRun, lanes: queued });

      for (const id of laneOrder.slice(0, 4)) {
        await sleep(340);
        setRun((current) => current ? {
          ...current,
          lanes: current.lanes.map((lane) => lane.id === id ? { ...lane, status: "running", detail: "Working" } : lane),
        } : current);
        await sleep(390);
        setRun((current) => current ? {
          ...current,
          lanes: current.lanes.map((lane) => {
            if (lane.id !== id) return lane;
            const finalLane = finalRun.lanes.find((item) => item.id === id);
            return finalLane ?? { ...lane, status: "done", detail: "Complete" };
          }),
        } : current);
      }
      setRun((current) => current ? { ...current, lanes: current.lanes.map((lane) => lane.id === "tracking" ? { ...lane, status: "queued", detail: "Waiting for a call result" } : lane) } : current);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The planner could not complete the run.");
    } finally {
      setBusy(false);
    }
  }

  async function handleCall() {
    if (!run) return;
    setCalling(true);
    setError("");
    setCallMessage("Connecting to the owned simulated insurer line...");
    setRun((current) => current ? { ...current, lanes: current.lanes.map((lane) => lane.id === "tracking" ? { ...lane, status: "running", detail: "Waiting for CallResult" } : lane) } : current);
    try {
      const response = await fetch("/api/call/start", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ run_id: run.run_id, run }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "The call could not start.");
      if (data.lanes) setRun(data as DemoRunResult);
      setCallMessage(data.message ?? "Call complete.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The call could not start.");
      setRun((current) => current ? { ...current, lanes: current.lanes.map((lane) => lane.id === "tracking" ? { ...lane, status: "blocked", detail: "Call result unavailable" } : lane) } : current);
    } finally {
      setCalling(false);
    }
  }

  return (
    <main className="min-h-screen">
      <header className="border-b border-line bg-white/85 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-5 px-5 py-5 lg:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-ink text-white"><Sparkles size={19} /></div>
            <div>
              <div className="text-xs font-bold uppercase tracking-[0.18em] text-electric">PriorAuth Advocate</div>
              <div className="text-sm text-slate-500">Administrative advocacy. Not medical advice.</div>
            </div>
          </div>
          <div className="hidden items-center gap-2 text-xs text-slate-500 sm:flex"><LockKeyhole size={14} /> Redacted demo workspace</div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-5 pb-20 pt-8 lg:px-8">
        <section className="grid gap-8 border-b border-line pb-9 lg:grid-cols-[1.1fr_0.9fr] lg:items-end">
          <div>
            <p className="mb-3 text-xs font-bold uppercase tracking-[0.2em] text-coral">A denial should not be a dead end.</p>
            <h1 className="max-w-3xl text-4xl font-black leading-[1.02] tracking-tight text-ink sm:text-6xl">Make the appeal. Make the call. Keep the deadline.</h1>
            <p className="mt-5 max-w-xl text-base leading-7 text-slate-600">A bounded agent team turns a synthetic denial letter into a policy-grounded administrative appeal, files it through a simulated insurer line, and arms the follow-up work.</p>
          </div>
          <div className="flex flex-col gap-3 lg:items-end">
            <div className="flex w-full max-w-md items-center gap-3 border border-line bg-white p-3 shadow-soft">
              <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 text-sm text-slate-600">
                <Upload size={17} className="shrink-0 text-electric" />
                <span className="truncate">{fileName || "Attach a denial letter"}</span>
                <input className="sr-only" type="file" accept="image/*,.pdf,.txt" onChange={(event) => setFileName(event.target.files?.[0]?.name ?? "")} />
              </label>
              <button className="shrink-0 border border-line px-3 py-2 text-xs font-bold text-ink hover:border-electric hover:text-electric" onClick={() => setFileName("Synthetic Aetna denial")}>Use sample</button>
            </div>
            <button disabled={busy} onClick={handleRun} className="flex w-full max-w-md items-center justify-center gap-2 bg-ink px-5 py-3.5 text-sm font-bold text-white transition hover:bg-electric disabled:cursor-wait disabled:opacity-60">
              {busy ? <LoaderCircle className="animate-spin" size={17} /> : <Play size={17} />}
              {busy ? "Agents are working" : "Run the appeal workspace"}
            </button>
            <div className="flex w-full max-w-md items-center justify-between text-[11px] uppercase tracking-[0.16em] text-slate-400"><span>Gemini thinks</span><ArrowRight size={13} /><span>ElevenLabs speaks</span><ArrowRight size={13} /><span>n8n remembers</span></div>
          </div>
        </section>

        {error && <div className="mt-6 flex items-start gap-3 border border-red-200 bg-red-50 p-4 text-sm text-red-800"><CircleAlert size={18} className="mt-0.5 shrink-0" />{error}</div>}

        <section className="pt-8">
          <div className="mb-4 flex items-end justify-between gap-4">
            <div><p className="text-xs font-bold uppercase tracking-[0.18em] text-electric">Agent run</p><h2 className="mt-1 text-2xl font-black">Five lanes, one bounded handoff</h2></div>
            <div className="text-right text-xs text-slate-500"><div>{runtimeLabel}</div>{run && <div className="mt-1 font-mono text-[10px]">{run.run_id}</div>}</div>
          </div>
          <div className="grid gap-3 md:grid-cols-5">
            {(run?.lanes ?? laneOrder.map((id) => ({ id, label: laneLabel(id), status: "queued", detail: "Waiting to start", runtime: "demo" } as LaneState))).map((lane) => {
              const Icon = laneIcons[lane.id];
              return <div key={lane.id} className={`min-h-[148px] border p-4 transition ${laneColor(lane.status)}`}>
                <div className="flex items-center justify-between"><div className="flex h-8 w-8 items-center justify-center rounded-md bg-white text-electric shadow-sm"><Icon size={16} /></div><span className={`text-[10px] font-bold uppercase tracking-[0.15em] ${lane.status === "done" ? "text-emerald-700" : lane.status === "running" ? "text-electric" : "text-slate-400"}`}>{lane.status}</span></div>
                <h3 className="mt-5 font-bold">{lane.label}</h3>
                <p className="mt-1 text-xs leading-5 text-slate-500">{lane.detail}</p>
                <div className="mt-3 text-[10px] uppercase tracking-[0.12em] text-slate-400">{lane.runtime}</div>
              </div>;
            })}
          </div>
        </section>

        {run && <section className="mt-10 grid gap-6 lg:grid-cols-[0.75fr_1.25fr]">
          <div className="space-y-6">
            <section className="border-t-4 border-electric bg-white p-5 shadow-soft">
              <div className="flex items-center justify-between"><div><p className="text-xs font-bold uppercase tracking-[0.16em] text-electric">Intake</p><h2 className="mt-1 text-xl font-black">Denial facts</h2></div><FileText size={19} className="text-electric" /></div>
              <dl className="mt-5 space-y-3 text-sm"><div><dt className="text-xs text-slate-400">Insurer / plan</dt><dd className="font-bold">{run.denial.insurer} / {run.denial.plan_name}</dd></div><div><dt className="text-xs text-slate-400">Service</dt><dd>{run.denial.service_or_drug}</dd></div><div><dt className="text-xs text-slate-400">Denial reason</dt><dd>{run.denial.denial_reason_code}: {run.denial.denial_reason_text}</dd></div><div><dt className="text-xs text-slate-400">Appeal deadline</dt><dd className="font-bold text-coral">{formatDate(run.denial.appeal_deadline_iso)}</dd></div></dl>
            </section>
            <section className="border-t-4 border-mint bg-white p-5 shadow-soft"><p className="text-xs font-bold uppercase tracking-[0.16em] text-emerald-700">Policy match</p><h2 className="mt-1 text-xl font-black">{run.policy.policy_title}</h2><div className="mt-4 space-y-3">{run.policy.pulled_clauses.map((clause) => <blockquote key={clause.text} className="border-l-2 border-emerald-400 pl-3 text-sm leading-6 text-slate-600">“{clause.text}” <span className="text-xs text-slate-400">p. {clause.page}</span></blockquote>)}</div></section>
          </div>

          <div className="space-y-6">
            {hasAppeal && <section className="border-t-4 border-coral bg-white p-5 shadow-soft"><div className="flex items-start justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-[0.16em] text-coral">Drafting</p><h2 className="mt-1 text-xl font-black">Appeal letter</h2></div><div className="text-right"><div className="text-2xl font-black text-coral">{Math.round(run.appeal.win_probability * 100)}%</div><div className="text-[10px] uppercase tracking-[0.12em] text-slate-400">heuristic fit</div></div></div><div className="mt-5 whitespace-pre-wrap border-t border-line pt-5 text-sm leading-7 text-slate-700">{run.appeal.body_markdown}</div><div className="mt-5 flex items-center gap-2 border-t border-line pt-4 text-xs text-slate-500"><Check size={15} className="text-emerald-600" /> {run.appeal.citations.length} source-backed administrative claims</div></section>}

            {allPrepDone && <section className="border-t-4 border-ink bg-ink p-5 text-white shadow-soft"><div className="flex items-center justify-between"><div><p className="text-xs font-bold uppercase tracking-[0.16em] text-mint">Voice</p><h2 className="mt-1 text-xl font-black">Ready to file by phone</h2></div><PhoneCall size={21} className="text-mint" /></div><p className="mt-4 text-sm leading-6 text-slate-300">{run.voice_script.appeal_summary_30_sec}</p><div className="mt-5 flex flex-col gap-3 border-t border-white/15 pt-4 sm:flex-row sm:items-center sm:justify-between"><span className="text-xs text-slate-400">Owned Twilio IVR · confirmation target A4-7821</span><button disabled={calling} onClick={handleCall} className="flex items-center justify-center gap-2 bg-mint px-4 py-3 text-sm font-bold text-ink hover:bg-white disabled:opacity-60">{calling ? <LoaderCircle className="animate-spin" size={16} /> : <PhoneCall size={16} />}{calling ? "Calling" : "Place the call now"}</button></div>{callMessage && <p className="mt-3 text-xs text-mint">{callMessage}</p>}</section>}

            {(confirmation || tracking) && <section className="border-t-4 border-emerald-500 bg-white p-5 shadow-soft"><div className="flex items-center justify-between"><div><p className="text-xs font-bold uppercase tracking-[0.16em] text-emerald-700">Tracking</p><h2 className="mt-1 text-xl font-black">The work continues</h2></div><RefreshCw size={18} className="text-emerald-600" /></div>{confirmation && <div className="mt-5 flex items-center justify-between border-b border-line pb-4"><span className="text-sm text-slate-500">Appeal confirmation</span><span className="font-mono text-lg font-bold text-ink">{confirmation}</span></div>}<div className="mt-4 space-y-3">{tracking?.followups.map((followup) => <div key={followup.task} className="flex items-center justify-between gap-3 text-sm"><div><div className="font-bold">{followup.task.replaceAll("_", " ")}</div><div className="text-xs text-slate-400">{formatDate(followup.at_iso)} · owner {followup.owner}</div></div><span className="text-[10px] font-bold uppercase tracking-[0.12em] text-emerald-700">{followup.status}</span></div>)}</div></section>}

            {transcript.length > 0 && <section className="border-t border-line pt-5"><p className="text-xs font-bold uppercase tracking-[0.16em] text-slate-400">Call transcript</p><div className="mt-3 space-y-2">{transcript.map((segment) => <div key={`${segment.t}-${segment.text}`} className="flex gap-3 text-sm"><span className="w-14 shrink-0 font-mono text-xs text-slate-400">{segment.t}s</span><span className="font-bold text-slate-500">{segment.speaker}</span><span className="text-slate-700">{segment.text}</span></div>)}</div></section>}
          </div>
        </section>}

        <footer className="mt-12 flex flex-col gap-2 border-t border-line pt-5 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between"><span>PriorAuth Advocate · synthetic denial · simulated insurer line</span><span className="font-bold text-ink">Administrative advocacy. Not medical advice.</span></footer>
      </div>
    </main>
  );
}
