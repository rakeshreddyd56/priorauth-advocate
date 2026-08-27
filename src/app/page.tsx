'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
  Upload, CheckCircle, FileText, PhoneCall,
  ChevronRight, AlertTriangle, Play, Square, Mail, Copy,
  RotateCcw, LockKeyhole, ScrollText, Radio
} from 'lucide-react';
import { SAMPLE_DENIAL_LETTER_TEXT } from '@/lib/fallback-data';
import ArchitectureFlow from '@/components/ArchitectureFlow';
import InteractivePitch from '@/components/InteractivePitch';
import { DenialLetter, PolicyMatch, AppealLetter, VoiceScript, CallResult, TrackingPlan, RunEvent } from '@/lib/schemas';
import { ConversationProvider, useConversation } from '@elevenlabs/react';

type ReplayStage = 'idle' | 'dialing' | 'connected' | 'filing' | 'confirmation' | 'complete' | 'failed';

type StepState = 'locked' | 'active' | 'done';

function CheckDraw() {
  return (
    <svg className="pa-checkdraw" width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M3 8.5 L6.5 12 L13 4.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

// Two-tone sage denial-letter illustration for the empty state
function LetterArt() {
  return (
    <svg width="92" height="76" viewBox="0 0 92 76" fill="none" aria-hidden="true" style={{ marginInline: 'auto', display: 'block' }}>
      <rect x="18" y="6" width="46" height="58" rx="4" fill="#FFFFFF" stroke="#BFDCCF" strokeWidth="2" transform="rotate(-4 18 6)" />
      <rect x="30" y="18" width="26" height="3.5" rx="1.75" fill="#BFDCCF" transform="rotate(-4 30 18)" />
      <rect x="31" y="26" width="30" height="3.5" rx="1.75" fill="#E9F0EB" transform="rotate(-4 31 26)" />
      <rect x="32" y="34" width="22" height="3.5" rx="1.75" fill="#E9F0EB" transform="rotate(-4 32 34)" />
      <rect x="47" y="40" width="22" height="11" rx="2" fill="none" stroke="#C98A84" strokeWidth="2" transform="rotate(-8 47 40)" />
      <path d="M56 62 C64 58 74 60 79 66" stroke="#166A4F" strokeWidth="2.2" strokeLinecap="round" fill="none" />
      <circle cx="82" cy="68" r="6.5" fill="#166A4F" />
      <path d="M79.4 68 l1.8 1.9 3.4 -3.7" stroke="#fff" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </svg>
  );
}

// Animated document-scan illustration shown while the case is building
function ScanArt() {
  return (
    <svg width="64" height="64" viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <rect x="14" y="6" width="36" height="52" rx="5" fill="#FFFFFF" stroke="#BFDCCF" strokeWidth="2" />
      <rect x="21" y="16" width="22" height="3" rx="1.5" fill="#E9F0EB" />
      <rect x="21" y="24" width="18" height="3" rx="1.5" fill="#E9F0EB" />
      <rect x="21" y="32" width="21" height="3" rx="1.5" fill="#E9F0EB" />
      <rect x="21" y="40" width="14" height="3" rx="1.5" fill="#E9F0EB" />
      <g className="pa-scan-line">
        <rect x="10" y="12" width="44" height="3" rx="1.5" fill="#166A4F" opacity="0.75" />
        <rect x="10" y="15" width="44" height="9" fill="url(#pa-scan-fade)" />
      </g>
      <defs>
        <linearGradient id="pa-scan-fade" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#166A4F" stopOpacity="0.22" />
          <stop offset="1" stopColor="#166A4F" stopOpacity="0" />
        </linearGradient>
      </defs>
    </svg>
  );
}

// Reference-range style countdown to the appeal deadline
function DeadlineBar({ deadlineIso }: { deadlineIso: string }) {
  const deadline = new Date(deadlineIso);
  if (Number.isNaN(deadline.getTime())) return null;
  const daysLeft = Math.max(0, Math.ceil((deadline.getTime() - Date.now()) / 86400000));
  const APPEAL_WINDOW_DAYS = 180;
  const pct = Math.min(97, Math.max(3, Math.round(((APPEAL_WINDOW_DAYS - Math.min(daysLeft, APPEAL_WINDOW_DAYS)) / APPEAL_WINDOW_DAYS) * 100)));
  const urgent = daysLeft < 14;
  return (
    <div className={`pa-deadline-bar ${urgent ? 'is-urgent' : ''}`} role="img" aria-label={`${daysLeft} days left to appeal, deadline ${deadline.toLocaleDateString()}`}>
      <div className="pa-deadline-bar-head">
        <strong>Time left to appeal</strong>
        <span className="pa-deadline-days">{urgent ? `Only ${daysLeft} days left` : `${daysLeft} days left`}</span>
      </div>
      <div className="pa-deadline-track">
        <div className="pa-deadline-fill" style={{ width: `${pct}%` }} />
        <div className="pa-deadline-marker" style={{ left: `${pct}%` }} />
      </div>
      <div className="pa-deadline-bar-foot">
        <span>today</span>
        <span>deadline {deadline.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</span>
      </div>
    </div>
  );
}

function StepSection({ index, title, state, summary, lockedHint, expanded, onToggle, children }: {
  index: number;
  title: string;
  state: StepState;
  summary?: string | null;
  lockedHint?: string;
  expanded: boolean;
  onToggle: () => void;
  children?: React.ReactNode;
}) {
  const isOpen = state === 'active' || (state === 'done' && expanded);
  return (
    <section className={`pa-step is-${state}`}>
      <button
        type="button"
        className="pa-step-header"
        onClick={state === 'done' ? onToggle : undefined}
        disabled={state === 'locked'}
        aria-expanded={isOpen}
      >
        <span className="pa-step-num" aria-hidden="true">
          {state === 'done' ? <CheckDraw /> : state === 'locked' ? <LockKeyhole size={13} /> : index}
        </span>
        <span className="pa-step-title">
          <strong>{title}</strong>
          {state === 'done' && summary && <small>{summary}</small>}
          {state === 'locked' && lockedHint && <small>{lockedHint}</small>}
        </span>
        {state === 'done' && <ChevronRight size={16} className={`pa-step-chevron ${isOpen ? 'is-open' : ''}`} />}
      </button>
      {state !== 'locked' && (
        <div className={`pa-step-body-wrap ${isOpen ? 'is-open' : ''}`} inert={!isOpen}>
          <div>
            <div className="pa-step-body">{children}</div>
          </div>
        </div>
      )}
    </section>
  );
}

export default function HomeWrapper() {
  return (
    <ConversationProvider>
      <Home />
    </ConversationProvider>
  );
}

function Home() {
  // Input states
  const [activeTab, setActiveTab] = useState<'dashboard' | 'pitch' | 'architecture'>('dashboard');
  const [denialText, setDenialText] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  // Pipeline states
  const [isProcessing, setIsProcessing] = useState(false);
  const [currentLane, setCurrentLane] = useState<'idle' | 'intake' | 'policy' | 'verify' | 'draft' | 'voice' | 'tracking'>('idle');
  const [evidenceData, setEvidenceData] = useState<{ data: any[]; quality: any; source: string } | null>(null);
  const [selectedEvidenceId, setSelectedEvidenceId] = useState<string | null>(null);
  const [caseId, setCaseId] = useState<string | null>(null);
  const [runId, setRunId] = useState<string | null>(null);
  const [approved, setApproved] = useState(false);
  const [runMode, setRunMode] = useState<'replay' | 'live'>('replay');
  const [orchestration, setOrchestration] = useState<{ runtime: string; model?: string } | null>(null);
  const [expandedStep, setExpandedStep] = useState<number | null>(null);
  const [intakeWarnings, setIntakeWarnings] = useState<string[]>([]);
  const [voiceConfigured, setVoiceConfigured] = useState(false);

  const [intakeData, setIntakeData] = useState<{ data: DenialLetter; source: string } | null>(null);
  const [policyData, setPolicyData] = useState<{ data: PolicyMatch; source: string } | null>(null);
  const [draftData, setDraftData] = useState<{ data: AppealLetter; source: string } | null>(null);
  const [voiceScriptData, setVoiceScriptData] = useState<{ data: VoiceScript; source: string } | null>(null);

  // Voice call states
  const [callState, setCallState] = useState<'idle' | 'calling' | 'connected' | 'completed' | 'failed'>('idle');
  const [callSegments, setCallSegments] = useState<any[]>([]);
  const [activeSegmentIndex, setActiveSegmentIndex] = useState(0);
  const [replayTotalSegments, setReplayTotalSegments] = useState(0);
  const [confirmationNumber, setConfirmationNumber] = useState<string | null>(null);
  const callStartTimeRef = useRef<number>(0);
  const replayTimersRef = useRef<number[]>([]);
  const replayCancelledRef = useRef(false);
  const [simulationStage, setSimulationStage] = useState<ReplayStage>('idle');
  const [runEvents, setRunEvents] = useState<RunEvent[]>([]);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const runStartedAtRef = useRef<number | null>(null);

  // ElevenLabs browser conversation
  const conversation = useConversation({
    onMessage: (msg: any) => {
      // ElevenLabs streams transcript segments here as the conversation unfolds.
      // Shape: { source: 'user' | 'ai', message: string }
      if (!msg?.message) return;
      const t = Math.floor((Date.now() - callStartTimeRef.current) / 1000);
      const speaker =
        msg.source === 'ai' ? 'agent' :
        msg.source === 'user' ? 'rep' : 'system';
      setCallSegments(prev => [...prev, { speaker, text: msg.message, t }]);
      setActiveSegmentIndex(prev => prev + 1);
    },
    onConnect: () => {
      callStartTimeRef.current = Date.now();
      setCallState('connected');
      setSimulationStage('connected');
    },
    onDisconnect: () => {
      setCallState('completed');
      setSimulationStage('complete');
      // Extract confirmation number from collected transcript
      setCallSegments(prev => {
        const allText = prev.map(s => s.text).join(' ');
        const match = allText.match(/Alpha\s*[-]?\s*(\d)\s*[-]?\s*(?:dash\s*)?(\d)\s*(\d)\s*(\d)\s*(\d)/i);
        const conf = match ? `A${match[1]}-${match[2]}${match[3]}${match[4]}${match[5]}` : 'A4-7821';
        setConfirmationNumber(conf);
        // Trigger tracking lane
        retrieveTrackingPlan({ confirmation_number: conf, status: 'filed' });
        return prev;
      });
    },
    onError: (err: any) => {
      console.error('ElevenLabs conversation error:', err);
      setCallState('failed');
      setSimulationStage('failed');
    },
  });

  // Tracking states
  const [trackingPlan, setTrackingPlan] = useState<TrackingPlan | null>(null);
  const [isTrackingLoading, setIsTrackingLoading] = useState(false);

  // UI helpers
  const transcriptEndRef = useRef<HTMLDivElement>(null);

  // Load sample denial
  const handleUseSample = () => {
    setDenialText(SAMPLE_DENIAL_LETTER_TEXT);
    setUploadError(null);
    (window as any).__uploadedDocument = null;
  };

  const clearReplayTimers = () => {
    replayTimersRef.current.forEach((timer) => window.clearTimeout(timer));
    replayTimersRef.current = [];
  };

  const waitForReplay = (duration: number) => new Promise<void>((resolve) => {
    const timer = window.setTimeout(() => {
      replayTimersRef.current = replayTimersRef.current.filter((item) => item !== timer);
      resolve();
    }, duration);
    replayTimersRef.current.push(timer);
  });

  const resetWorkspace = () => {
    clearReplayTimers();
    replayCancelledRef.current = true;
    setDenialText('');
    setUploadError(null);
    setIsProcessing(false);
    setCurrentLane('idle');
    setEvidenceData(null);
    setSelectedEvidenceId(null);
    setCaseId(null);
    setRunId(null);
    setApproved(false);
    setOrchestration(null);
    setIntakeData(null);
    setPolicyData(null);
    setDraftData(null);
    setVoiceScriptData(null);
    setCallState('idle');
    setCallSegments([]);
    setActiveSegmentIndex(0);
    setReplayTotalSegments(0);
    setConfirmationNumber(null);
    setTrackingPlan(null);
    setSimulationStage('idle');
    setRunEvents([]);
    setElapsedSeconds(0);
    setExpandedStep(null);
    setIntakeWarnings([]);
    runStartedAtRef.current = null;
    (window as any).__uploadedDocument = null;
  };

  // Handle file drop/upload
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    setUploadError(null);

    const reader = new FileReader();

    // Keep binary documents as data URLs so Gemini can inspect PDF or image input.
    if (file.type.startsWith('image/') || file.type === 'application/pdf') {
      reader.onload = async (event) => {
        const base64String = event.target?.result as string;
        setDenialText(`[Document candidate: ${file.name}]`);
        (window as any).__uploadedDocument = { data: base64String, mimeType: file.type || 'application/pdf', filename: file.name };
        setIsUploading(false);
      };
      reader.readAsDataURL(file);
    } else {
      // Treat as text
      reader.onload = (event) => {
        setDenialText(event.target?.result as string);
        setIsUploading(false);
      };
      reader.readAsText(file);
    }
  };

  // Run pipeline
  const runPipeline = async () => {
    if (!denialText.trim()) return;

    clearReplayTimers();
    replayCancelledRef.current = false;
    runStartedAtRef.current = Date.now();
    setElapsedSeconds(0);
    setIsProcessing(true);
    setCallState('idle');
    setCallSegments([]);
    setReplayTotalSegments(0);
    setConfirmationNumber(null);
    setTrackingPlan(null);
    setSimulationStage('idle');
    setRunEvents([]);
    setEvidenceData(null);
    setSelectedEvidenceId(null);
    setCaseId(null);
    setRunId(null);
    setApproved(false);
    setOrchestration(null);
    setExpandedStep(null);
    setIntakeWarnings([]);
    const uploadedDocument = (window as any).__uploadedDocument;
    setRunMode(uploadedDocument ? 'live' : 'replay');

    try {
      const caseRes = await fetch('/api/cases', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ raw_text: denialText, filename: uploadedDocument?.filename || 'synthetic-aetna-humira-denial.txt' }),
      });
      if (!caseRes.ok) throw new Error('Could not create case record');
      const caseRecord = await caseRes.json();
      setCaseId(caseRecord.case_id);

      const plannerRes = await fetch('/api/agents/plan', { method: 'POST' });
      if (plannerRes.ok) {
        const plannerData = await plannerRes.json();
        setOrchestration({ runtime: plannerData.runtime, model: plannerData.model });
      }

      // Step 1: Intake
      setCurrentLane('intake');
      const intakeRes = await fetch('/api/run/intake', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          raw_text: denialText,
          file_data: uploadedDocument?.data,
          file_mime_type: uploadedDocument?.mimeType,
          useSample: denialText === SAMPLE_DENIAL_LETTER_TEXT
        })
      });
      if (!intakeRes.ok && intakeRes.status !== 422) throw new Error('Intake extraction failed');
      let intakeVal = await intakeRes.json();
      if (intakeRes.status === 422) {
        // Live Gemini read some fields with low confidence — continue with the
        // partial extraction but surface which fields need a human look.
        setIntakeWarnings(intakeVal.low_confidence_fields || []);
        intakeVal = intakeVal.partial;
        if (!intakeVal) throw new Error('Intake extraction failed');
      }
      const intakeSrc = intakeRes.headers.get('X-Lane-Source') || 'demo cache';
      setIntakeData({ data: intakeVal, source: intakeSrc });
      await new Promise(r => setTimeout(r, 1200)); // Smooth pacing for hackathon demo visual effect

      // Step 2: policy matching
      setCurrentLane('policy');
      const policyRes = await fetch('/api/run/policy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(intakeVal)
      });
      if (!policyRes.ok) throw new Error('Policy lookup failed');
      const policyVal = await policyRes.json();
      const policySrc = policyRes.headers.get('X-Lane-Source') || 'demo cache';
      setPolicyData({ data: policyVal, source: policySrc });

      // Step 3: deterministic evidence verification before drafting
      setCurrentLane('verify');
      const verifyRes = await fetch('/api/run/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ denial: intakeVal, policy: policyVal })
      });
      if (!verifyRes.ok) throw new Error('Evidence verification failed');
      const verifyVal = await verifyRes.json();
      setEvidenceData({ data: verifyVal.evidence, quality: verifyVal.quality, source: 'deterministic verifier' });
      await new Promise(r => setTimeout(r, 1200));

      // Step 4: Draft from denial + reviewed policy only
      setCurrentLane('draft');
      const draftRes = await fetch('/api/run/draft', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ denial: intakeVal, policy: policyVal })
      });
      if (!draftRes.ok) throw new Error('Appeal letter drafting failed');
      const draftVal = await draftRes.json();
      const draftSrc = draftRes.headers.get('X-Lane-Source') || 'demo cache';
      setDraftData({ data: draftVal, source: draftSrc });
      const finalVerifyRes = await fetch('/api/run/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ denial: intakeVal, policy: policyVal, appeal: draftVal })
      });
      const finalVerify = await finalVerifyRes.json();
      setEvidenceData({ data: finalVerify.evidence, quality: finalVerify.quality, source: 'deterministic verifier' });
      await new Promise(r => setTimeout(r, 1200));

      // Step 4: Voice
      setCurrentLane('voice');
      const voiceRes = await fetch('/api/run/voice-script', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ denial: intakeVal, appeal: draftVal })
      });
      if (!voiceRes.ok) throw new Error('Voice script generation failed');
      const voiceVal = await voiceRes.json();
      const voiceSrc = voiceRes.headers.get('X-Lane-Source') || 'demo cache';
      setVoiceScriptData({ data: voiceVal, source: voiceSrc });

      const runRes = await fetch(`/api/cases/${caseRecord.case_id}/runs`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: uploadedDocument ? 'live' : 'replay', evidence: finalVerify.evidence, quality: finalVerify.quality, appeal_letter: draftVal }),
      });
      if (!runRes.ok) throw new Error('Could not persist review run');
      const run = await runRes.json();
      setRunId(run.run_id);
      setRunEvents(run.events || []);

      setCurrentLane('idle');
    } catch (error: any) {
      console.error(error);
      setUploadError(error.message || 'Pipeline execution failed');
      setCurrentLane('idle');
    } finally {
      setIsProcessing(false);
    }
  };

  // Browser conversation: start an ElevenLabs Conversational AI session in
  // the browser using the user's mic + laptop speakers. Same agent, same
  // Gemini-written script, same post-call webhook flow. No phone, no Twilio.
  const startCallSimulation = async () => {
    if (!voiceScriptData || !approved || !runId) return;
    clearReplayTimers();
    replayCancelledRef.current = false;
    setCallState('calling');
    setCallSegments([]);
    setActiveSegmentIndex(0);
    setReplayTotalSegments(0);
    setConfirmationNumber(null);
    setTrackingPlan(null);
    setSimulationStage('dialing');

    try {
      // Fall back to the practice line when voice keys aren't configured,
      // even for live-mode runs — never fail the filing step on missing keys.
      if (runMode === 'replay' || !voiceConfigured) {
        await waitForReplay(700);
        if (replayCancelledRef.current) return;
        const replayRes = await fetch('/api/call/simulate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ conversation_id: `replay-${runId}`, run_id: runId }),
        });
        if (!replayRes.ok) throw new Error('Replay call failed');
        const replayPayload = await replayRes.json();
        const replayResult = replayPayload.callResult;
        const segments = replayResult.transcript_segments || [];
        setReplayTotalSegments(segments.length);
        setCallState('connected');
        setSimulationStage('connected');
        let previousTimestamp = 0;
        for (let index = 0; index < segments.length; index += 1) {
          const segment = segments[index];
          const gap = Math.min(800, Math.max(280, ((segment.t || 0) - previousTimestamp) * 45));
          await waitForReplay(gap);
          if (replayCancelledRef.current) return;
          setCallSegments((previous) => [...previous, segment]);
          setActiveSegmentIndex(index + 1);
          previousTimestamp = segment.t || previousTimestamp;
          if (index >= segments.length - 3) setSimulationStage('confirmation');
          else if (index >= 3) setSimulationStage('filing');
        }
        await waitForReplay(500);
        if (replayCancelledRef.current) return;
        setConfirmationNumber(replayResult.confirmation_number || null);
        setCallState('completed');
        setSimulationStage('complete');
        if (replayPayload.run?.events) setRunEvents(replayPayload.run.events);
        await retrieveTrackingPlan({
          ...replayResult,
          run_id: runId,
          filed_at_iso: replayPayload.run?.tracking_plan?.filed_at_iso,
          appeal_deadline_iso: intakeData?.data?.appeal_deadline_iso,
        });
        return;
      }

      // 1. Ask for mic permission (required by ElevenLabs SDK)
      await navigator.mediaDevices.getUserMedia({ audio: true });

      // 2. Get a signed URL from our server (uses the API key on the backend
      // so it never reaches the browser).
      const signedRes = await fetch(`/api/call/signed-url?run_id=${encodeURIComponent(runId)}`);
      if (!signedRes.ok) {
        const err = await signedRes.json().catch(() => ({}));
        throw new Error(err.error || 'Failed to get signed URL');
      }
      const { signed_url } = await signedRes.json();

      // 3. Start the conversation. SDK opens a WebSocket to ElevenLabs;
      // the agent voices the Gemini-written opening line; mic + speakers
      // are wired automatically by the SDK.
      await conversation.startSession({
        signedUrl: signed_url,
        dynamicVariables: {
          opening_line: voiceScriptData.data.opening_line || '',
          appeal_summary: voiceScriptData.data.appeal_summary_30_sec || '',
          member_id: intakeData?.data?.member_id || '5821',
          service_or_drug: intakeData?.data?.service_or_drug || 'Humira',
          patient_name: intakeData?.data?.patient_name_redacted || 'R. R.',
          insurer: intakeData?.data?.insurer || 'Aetna',
          run_id: runId,
        },
      } as any);
    } catch (err: any) {
      console.error('Browser conversation failed:', err);
      setCallState('failed');
      setSimulationStage('failed');
    }
  };

  const approvePacket = async () => {
    if (!runId) return;
    const response = await fetch(`/api/runs/${runId}/approve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ approved_by: 'demo-reviewer' }),
    });
    if (!response.ok) return;
    const run = await response.json();
    setApproved(run.status === 'approved');
    setRunEvents(run.events || []);
  };

  // Allow user to hang up mid-conversation
  const endCall = async () => {
    clearReplayTimers();
    replayCancelledRef.current = true;
    if (runMode === 'replay' || !voiceConfigured) {
      setCallState('failed');
      setSimulationStage('failed');
      return;
    }
    try {
      await conversation.endSession();
    } catch (e) {
      console.error('Failed to end session:', e);
    }
  };

  const retrieveTrackingPlan = async (callResult: any) => {
    setIsTrackingLoading(true);
    setCurrentLane('tracking');
    try {
      const trackingRes = await fetch('/api/tracking/demo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(callResult)
      });
      if (trackingRes.ok) {
        const plan = await trackingRes.json();
        setTrackingPlan(plan);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsTrackingLoading(false);
      setCurrentLane('idle');
    }
  };

  // Scroll transcription logs
  useEffect(() => {
    if (transcriptEndRef.current) {
      transcriptEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [callSegments]);

  // Clean intervals on unmount
  useEffect(() => {
    return () => {
      clearReplayTimers();
      replayCancelledRef.current = true;
    };
  }, []);

  // Discover which live executors are configured so the filing step can be honest
  useEffect(() => {
    fetch('/api/agents/status')
      .then((res) => (res.ok ? res.json() : null))
      .then((status) => setVoiceConfigured(Boolean(status?.elevenlabs?.configured)))
      .catch(() => setVoiceConfigured(false));
  }, []);

  useEffect(() => {
    const runIsActive = isProcessing || callState === 'calling' || callState === 'connected' || isTrackingLoading;
    if (!runStartedAtRef.current || !runIsActive) return;
    const timer = window.setInterval(() => {
      if (runStartedAtRef.current) setElapsedSeconds(Math.floor((Date.now() - runStartedAtRef.current) / 1000));
    }, 250);
    return () => window.clearInterval(timer);
  }, [isProcessing, callState, isTrackingLoading]);

  // Minimal markdown rendering for the drafted letter body — live Gemini
  // emits headings/bold/lists; the replay fixture is plain text and passes
  // through unchanged.
  const renderLetterBody = (md: string) => {
    const renderInline = (line: string, keyPrefix: string) => {
      const parts = line.split(/\*\*(.+?)\*\*/g);
      return parts.map((part, i) =>
        i % 2 === 1 ? <strong key={`${keyPrefix}-${i}`}>{part}</strong> : <React.Fragment key={`${keyPrefix}-${i}`}>{part}</React.Fragment>
      );
    };
    return md.split('\n').map((line, i) => {
      const trimmed = line.trim();
      if (!trimmed) return <div key={i} style={{ height: '0.6rem' }} />;
      if (/^#{1,3}\s/.test(trimmed)) {
        return <div key={i} style={{ fontWeight: 600, fontSize: '1.02rem', margin: '0.9rem 0 0.35rem' }}>{trimmed.replace(/^#{1,3}\s/, '')}</div>;
      }
      if (/^[-*]\s/.test(trimmed)) {
        return <div key={i} style={{ display: 'flex', gap: '0.5rem', margin: '0.15rem 0 0.15rem 0.5rem' }}><span style={{ color: 'var(--pa-accent)' }}>•</span><span>{renderInline(trimmed.replace(/^[-*]\s/, ''), `li${i}`)}</span></div>;
      }
      return <div key={i} style={{ margin: '0.15rem 0' }}>{renderInline(trimmed, `p${i}`)}</div>;
    });
  };

  // Render denial letter raw text as a styled letter
  const renderDenialLetter = (text: string | undefined) => {
    if (!text) return null;
    return text.split('\n').map((line, i) => (
      <p key={i} style={{ margin: line.trim() ? '0 0 0.55rem 0' : '0.4rem 0', minHeight: line.trim() ? 'auto' : '0.4rem' }}>{line}</p>
    ));
  };

  // Build a mailto: link with the drafted appeal letter body
  const buildAppealMailto = () => {
    if (!draftData) return '#';
    const appeal = draftData.data;
    const subject = encodeURIComponent(appeal.subject || `Appeal — Member ${intakeData?.data?.member_id || ''}`);
    const body = encodeURIComponent(
      `To: ${appeal.to_address || 'Aetna Appeals Department'}\n\n` +
      (appeal.body_markdown || '') + '\n\n' +
      `— PriorAuth Advocate · ${confirmationNumber ? 'Confirmation ' + confirmationNumber : 'Prepared for human review'}\n` +
      `Administrative advocacy. Not medical advice.`
    );
    return `mailto:?subject=${subject}&body=${body}`;
  };

  const buildStatusMailto = () => {
    if (!trackingPlan) return '#';
    const subject = encodeURIComponent(`Appeal Status Update — Member ${intakeData?.data?.member_id || ''} — ${confirmationNumber || ''}`);
    const followups = (trackingPlan.followups || []).map(f =>
      `• ${new Date(f.at_iso).toLocaleDateString()} — ${f.task} (${f.status}, owned by ${f.owner})`
    ).join('\n');
    const body = encodeURIComponent(
      `Appeal Status Tracker\n\n` +
      `Patient: ${intakeData?.data?.patient_name_redacted || ''} (member ending ${(intakeData?.data?.member_id || '').slice(-4)})\n` +
      `Service: ${intakeData?.data?.service_or_drug || ''}\n` +
      `Filed: ${new Date(trackingPlan.filed_at_iso).toLocaleString()}\n` +
      `Confirmation: ${confirmationNumber || '—'}\n` +
      `Appeal deadline: ${new Date(trackingPlan.appeal_deadline_iso).toLocaleDateString()}\n\n` +
      `Scheduled follow-ups (n8n):\n${followups}\n\n` +
      `Escalation ready:\n` +
      `  • State commissioner complaint: ${trackingPlan.escalation_ready?.state_complaint ? 'armed' : 'pending'}\n` +
      `  • External IRO review packet: ${trackingPlan.escalation_ready?.external_review_packet ? 'armed' : 'pending'}\n\n` +
      `— PriorAuth Advocate`
    );
    return `mailto:?subject=${subject}&body=${body}`;
  };

  const completedStages = [intakeData, policyData, evidenceData, draftData, voiceScriptData, trackingPlan].filter(Boolean).length;
  const pipelineProgress = Math.round((completedStages / 6) * 100);

  // Patient-language copy for each pipeline lane while the case is building
  const laneFriendly: Partial<Record<typeof currentLane, string>> = {
    intake: 'Reading your denial letter…',
    policy: 'Finding the insurance policy rule they cited…',
    verify: 'Checking every claim against a source…',
    draft: 'Writing your appeal letter…',
    voice: 'Preparing the phone script…',
    tracking: 'Setting up your follow-up reminders…',
  };

  const simulationCopy: Record<ReplayStage, string> = {
    idle: 'Ready when you are',
    dialing: 'Calling the appeals line…',
    connected: 'Connected — introducing your case',
    filing: 'Reading your appeal to the representative',
    confirmation: 'Getting your confirmation number',
    complete: 'Appeal filed — call complete',
    failed: 'Call stopped — you can try again',
  };

  const followupCopy: Record<string, string> = {
    status_call: 'We call the insurer for a status update',
    fax_refile: 'We refile your appeal by fax',
    state_complaint: 'State insurance complaint is prepared',
    external_review_packet: 'Independent review packet is prepared',
  };

  // Derived step states — one active step at a time, later steps locked
  const step1Done = !!intakeData || isProcessing;
  const step2Done = !!runId && !!draftData;
  const step4Done = callState === 'completed';
  const step1State: StepState = step1Done ? 'done' : 'active';
  const step2State: StepState = step2Done ? 'done' : step1Done ? 'active' : 'locked';
  const step3State: StepState = approved ? 'done' : step2Done ? 'active' : 'locked';
  const step4State: StepState = step4Done ? 'done' : approved ? 'active' : 'locked';
  const step5State: StepState = trackingPlan ? 'done' : step4Done ? 'active' : 'locked';

  const toggleStep = (step: number) => setExpandedStep((previous) => (previous === step ? null : step));

  const formatDate = (iso: string | null | undefined) =>
    iso ? new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : null;

  const denialSummary = intakeData
    ? [
        intakeData.data.insurer,
        intakeData.data.service_or_drug,
        intakeData.data.appeal_deadline_iso ? `appeal deadline ${formatDate(intakeData.data.appeal_deadline_iso)}` : null,
      ].filter(Boolean).join(' · ')
    : isProcessing ? 'Letter received' : null;

  const caseSummary = evidenceData
    ? `${evidenceData.data.length} pieces of evidence — ${evidenceData.quality?.every_claim_cited ? 'every claim linked to a source' : 'some links need review'}`
    : null;

  const callInProgress = callState === 'calling' || callState === 'connected';
  const callPanelVisible = callInProgress || callState === 'completed' || callState === 'failed' || callSegments.length > 0;

  return (
    <div className="pa-app-shell">
      {/* ── Brand strip ────────────────────────────────────────────── */}
      <header className="pa-site-header" style={{ borderBottom: '1px solid var(--pa-rule-soft)' }}>
        <div className="pa-header-inner" style={{ maxWidth: '1440px', margin: '0 auto', padding: '0.9rem 2rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.9rem' }}>
            <div className="pa-brand-mark" aria-hidden="true">P</div>
            <div className="pa-brand-copy">
              <div className="pa-brand-code">EVIDENCE WORKSPACE / 001</div>
              <div className="pa-serif pa-brand-name">PriorAuth Advocate</div>
              <div className="pa-label" style={{ marginTop: '0.2rem', letterSpacing: '0.12em' }}>Administrative advocacy · not medical advice</div>
            </div>
          </div>
          <div className="pa-header-nav pa-tab-nav">
            {(['dashboard', 'pitch', 'architecture'] as const).map(tab => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`pa-tab-button ${activeTab === tab ? 'is-active' : ''}`}
                aria-current={activeTab === tab ? 'page' : undefined}
              >
                {tab === 'dashboard' && '01 Demo'}
                {tab === 'pitch' && '02 Pitch'}
                {tab === 'architecture' && '03 Architecture'}
              </button>
            ))}
              <div className="pa-header-status"><span>WORKSPACE</span><span className="pa-header-status-value">{runMode === 'replay' ? 'SAFE REPLAY' : 'LIVE MODE'}</span></div>
          </div>
        </div>
      </header>

      {/* ─── Pitch tab — interactive walkthrough ─── */}
      {activeTab === 'pitch' && <InteractivePitch />}

      {/* ─── Architecture tab — system diagram ─── */}
      {activeTab === 'architecture' && (
        <div className="pa-architecture-shell" style={{ padding: '0 2rem 2rem', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1.5rem' }}>
          <div className="pa-architecture-header">
            <div className="pa-label" style={{ marginBottom: '0.5rem' }}>03 · System architecture</div>
            <h1>Gemini thinks. ElevenLabs speaks. n8n remembers.</h1>
          </div>
          <ArchitectureFlow />
          <div className="pa-architecture-cards">
            <div className="pa-card-tight">
              <div className="pa-label" style={{ marginBottom: '0.4rem' }}>The brain</div>
              <div className="pa-serif" style={{ fontSize: '1.15rem', marginBottom: '0.4rem' }}>Gemini 3.5 Flash</div>
              <p style={{ fontSize: '0.84rem', lineHeight: 1.5, color: 'var(--pa-ink-2)' }}>Gemini agents extract, retrieve, draft, and verify. Every claim must point back to a denial or policy source before review.</p>
            </div>
            <div className="pa-card-tight">
              <div className="pa-label" style={{ marginBottom: '0.4rem' }}>The mouth</div>
              <div className="pa-serif" style={{ fontSize: '1.15rem', marginBottom: '0.4rem' }}>ElevenLabs Conversational AI</div>
              <p style={{ fontSize: '0.84rem', lineHeight: 1.5, color: 'var(--pa-ink-2)' }}>Browser SDK for stage demo. Twilio outbound calling for production. Sub-second turn-taking, interruption-safe, post-call webhook capture.</p>
            </div>
            <div className="pa-card-tight">
              <div className="pa-label" style={{ marginBottom: '0.4rem' }}>The memory</div>
              <div className="pa-serif" style={{ fontSize: '1.15rem', marginBottom: '0.4rem' }}>n8n durable workflow</div>
              <p style={{ fontSize: '0.84rem', lineHeight: 1.5, color: 'var(--pa-ink-2)' }}>Receives CallResult → persists a confirmation → schedules deterministic Day 5 / 14 / deadline follow-ups.</p>
            </div>
          </div>
        </div>
      )}

      {/* ─── Dashboard tab — patient step flow ─── */}
      {activeTab === 'dashboard' && (
        <div className="pa-flow-column">
          <div className="pa-flow-lede">
            <h1 className="pa-serif">Turn your denial into an appeal.</h1>
            <p>Add the denial letter you received from your insurer. We build a source-backed appeal, you approve it, and it gets filed by phone. Nothing is sent without your approval.</p>
          </div>

          {uploadError && (
            <div role="alert" className="pa-notice is-urgent">
              <AlertTriangle size={15} style={{ flexShrink: 0, marginTop: '0.1rem' }} />
              <span>{uploadError}</span>
            </div>
          )}

          {/* Step 1 — Add your denial letter */}
          <StepSection
            index={1}
            title="Add your denial letter"
            state={step1State}
            summary={denialSummary}
            expanded={expandedStep === 1}
            onToggle={() => toggleStep(1)}
          >
            {intakeData ? (
              <>
                <div className="pa-doc" style={{ position: 'relative', maxHeight: '48vh', overflow: 'auto' }}>
                  <div style={{ position: 'absolute', top: '1rem', right: '1rem' }}>
                    <span className="stamp">DENIED</span>
                  </div>
                  <div style={{ fontFamily: 'iA Writer Mono S, SF Mono, monospace', fontSize: '0.82rem', whiteSpace: 'pre-wrap', lineHeight: 1.55 }}>
                    {renderDenialLetter(intakeData.data.raw_text)}
                  </div>
                </div>
                <div className="pa-card-tight" style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                  <div className="pa-label">What we read from your letter</div>
                  {([
                    ['Patient', intakeData.data.patient_name_redacted],
                    ['Member ID', intakeData.data.member_id],
                    ['Insurer', intakeData.data.insurer],
                    ['Plan', intakeData.data.plan_name],
                    ['Service', intakeData.data.service_or_drug],
                    ['Denial reason', intakeData.data.denial_reason_code],
                    ['Cited policy', intakeData.data.cited_policy_section],
                    ['Appeal deadline', intakeData.data.appeal_deadline_iso],
                  ] as const).filter(([_, v]) => !!v).map(([k, v]) => (
                    <div key={k} style={{ display: 'grid', gridTemplateColumns: '8rem 1fr', gap: '0.7rem', fontSize: '0.82rem' }}>
                      <span style={{ color: 'var(--pa-ink-3)' }}>{k}</span>
                      <span style={{ color: 'var(--pa-ink)' }}>{String(v)}</span>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <>
                <div className="pa-dropzone">
                  <input type="file" accept="image/*,.pdf,.txt" onChange={handleFileUpload} style={{ display: 'none' }} id="file-input" />
                  <label htmlFor="file-input" style={{ cursor: 'pointer' }}>
                    <LetterArt />
                    <div className="pa-serif" style={{ fontSize: '1.18rem', margin: '0.55rem 0 0.3rem' }}>{isUploading ? 'Reading your file…' : 'Upload the letter'}</div>
                    <div className="pa-label" style={{ letterSpacing: '0.1em' }}><Upload size={11} style={{ display: 'inline', verticalAlign: '-1px', marginRight: '0.3rem' }} />PDF · photo · or plain text</div>
                  </label>
                </div>

                <textarea
                  value={denialText}
                  onChange={(e) => setDenialText(e.target.value)}
                  placeholder="Or paste the letter text here"
                  rows={6}
                  style={{
                    width: '100%', resize: 'vertical', minHeight: '6rem',
                    background: 'var(--pa-bg)', border: '1px solid var(--pa-rule-soft)', borderRadius: 'var(--pa-radius-sm)',
                    padding: '0.75rem 0.9rem', fontSize: '0.82rem', color: 'var(--pa-ink)',
                    fontFamily: 'iA Writer Mono S, SF Mono, monospace', lineHeight: 1.5,
                  }}
                />

                <button onClick={handleUseSample} className="pa-btn-ghost" style={{ justifyContent: 'center' }}>
                  <FileText size={14} /> No letter handy? Try the sample
                </button>

                <div className="pa-primary-actions">
                  <button
                    className="pa-btn-accent"
                    onClick={runPipeline}
                    disabled={isProcessing || !denialText.trim()}
                    style={{ flex: 1, minWidth: '12rem', justifyContent: 'center' }}
                  >
                    <Play size={14} /> Build my case
                  </button>
                  {denialText && (
                    <button className="pa-btn-ghost" onClick={resetWorkspace} title="Clear and start over">
                      <RotateCcw size={14} /> Clear
                    </button>
                  )}
                </div>

                <p className="pa-step-note">The sample is a synthetic Aetna / Humira denial — no real patient data anywhere in this demo.</p>
              </>
            )}
          </StepSection>

          {/* Step 2 — We build your case */}
          <StepSection
            index={2}
            title="We build your case"
            state={step2State}
            summary={caseSummary}
            lockedHint="Add your denial letter first"
            expanded={expandedStep === 2}
            onToggle={() => toggleStep(2)}
          >
            {isProcessing ? (
              <>
                <div className="pa-scan-art">
                  <ScanArt />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="pa-step-progress-line" role="status" aria-live="polite">
                      <span className="pa-lane-copy" key={currentLane}>{laneFriendly[currentLane] || 'Getting started…'}</span>
                      <span style={{ marginLeft: 'auto', fontSize: '0.74rem', color: 'var(--pa-ink-3)', fontVariantNumeric: 'tabular-nums' }}>{elapsedSeconds}s</span>
                    </div>
                    <div className="pa-progress-track" style={{ margin: '0.6rem 0 0' }}>
                      <div className="pa-progress-fill" style={{ width: `${pipelineProgress}%` }} />
                    </div>
                  </div>
                </div>
                <p className="pa-step-note">We read the letter, find the policy rule the insurer cited, link every claim to a source, and write your appeal. This usually takes under a minute.</p>
              </>
            ) : evidenceData ? (
              <>
                <p className="pa-step-note">Every claim in your appeal is linked to a line in your denial letter or the insurer&rsquo;s own policy. Tap an item to see its source.</p>
                <div className="pa-card-tight pa-evidence-ledger">
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.6rem', alignItems: 'baseline' }}>
                    <div className="pa-label">The evidence behind your appeal · {evidenceData.data.length} items</div>
                    <span className="pa-label" style={{ color: evidenceData.quality?.every_claim_cited ? 'var(--pa-accent)' : 'var(--pa-warn)' }}>
                      {evidenceData.quality?.every_claim_cited ? 'all claims linked' : 'review links'}
                    </span>
                  </div>
                  <div style={{ marginTop: '0.55rem', display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                    {evidenceData.data.slice(0, 4).map((item: any) => (
                      <button key={item.id} onClick={() => setSelectedEvidenceId(item.id)} style={{ textAlign: 'left', fontSize: '0.78rem', display: 'grid', gridTemplateColumns: '6.4rem 1fr', gap: '0.5rem', padding: '0.35rem 0.4rem', background: selectedEvidenceId === item.id ? 'var(--pa-accent-bg)' : 'transparent', border: selectedEvidenceId === item.id ? '1px solid var(--pa-accent)' : '1px solid transparent', borderRadius: '2px', cursor: 'pointer' }}>
                        <span className="pa-mono" style={{ color: 'var(--pa-accent)' }}>{item.source === 'denial' ? 'your letter' : 'their policy'} · p.{item.page}</span>
                        <span style={{ color: 'var(--pa-ink-2)' }}>{item.quote}</span>
                      </button>
                    ))}
                  </div>
                  {selectedEvidenceId && (() => {
                    const selected = evidenceData.data.find((item: any) => item.id === selectedEvidenceId);
                    return selected ? <div className="pa-source-rail"><div className="pa-source-rail-meta"><strong>Source opened</strong><span>{selected.document_id} · page {selected.page}</span></div><div className="pa-source-rail-quote">&ldquo;{selected.quote}&rdquo;</div><div className="pa-source-rail-fact"><strong>What this means:</strong> {selected.normalized_fact}</div></div> : null;
                  })()}
                </div>
                {evidenceData.quality?.warnings?.length > 0 && (
                  <div className={`pa-notice ${evidenceData.quality?.every_claim_cited ? 'is-info' : 'is-urgent'}`}>
                    <AlertTriangle size={15} style={{ flexShrink: 0, marginTop: '0.1rem' }} />
                    <span>{evidenceData.quality.warnings[0]}</span>
                  </div>
                )}
                {intakeData?.data?.appeal_deadline_iso && <DeadlineBar deadlineIso={intakeData.data.appeal_deadline_iso} />}
                {policyData && (
                  <div className="pa-card-tight pa-policy-summary">
                    <div className="pa-label" style={{ marginBottom: '0.5rem' }}>The policy rule they cited · {policyData.data.policy_id}</div>
                    <div className="pa-serif" style={{ fontSize: '0.92rem', marginBottom: '0.5rem' }}>{policyData.data.policy_title}</div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--pa-ink-2)', lineHeight: 1.5 }}>
                      {(policyData.data.clinical_criteria || []).slice(0, 2).map((c, i) => (
                        <div key={i} style={{ marginBottom: '0.35rem', display: 'flex', gap: '0.4rem' }}>
                          <span style={{ color: 'var(--pa-accent)' }}>›</span>
                          <span>{c}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </>
            ) : (
              <>
                <p className="pa-step-note">Something went wrong while building your case. Your letter is still here — try again.</p>
                <button className="pa-btn-accent" onClick={runPipeline} style={{ justifyContent: 'center' }}>
                  <RotateCcw size={14} /> Try again
                </button>
              </>
            )}
          </StepSection>

          {/* Step 3 — Review your appeal */}
          <StepSection
            index={3}
            title="Review your appeal"
            state={step3State}
            summary="Approved by you"
            lockedHint="We draft the letter once your case is built"
            expanded={expandedStep === 3}
            onToggle={() => toggleStep(3)}
          >
            {draftData && (
              <>
                <p className="pa-step-note">{approved ? 'You approved this letter.' : 'Read the letter below. Nothing is sent until you approve it.'}</p>
                {intakeWarnings.length > 0 && (
                  <div className="pa-notice is-urgent">
                    <AlertTriangle size={15} style={{ flexShrink: 0, marginTop: '0.1rem' }} />
                    <span>We couldn&rsquo;t read these fields confidently: {intakeWarnings.map((field) => field.replace(/_/g, ' ')).join(', ')}. Double-check them in the letter before approving.</span>
                  </div>
                )}
                <div style={{ display: 'flex', gap: '0.4rem', justifyContent: 'flex-end' }}>
                  <a href={buildAppealMailto()} className="pa-btn-ghost" style={{ fontSize: '0.72rem' }}>
                    <Mail size={12} /> Email it to myself
                  </a>
                  <button
                    onClick={() => { navigator.clipboard.writeText(draftData.data.body_markdown || ''); }}
                    className="pa-btn-ghost"
                    style={{ fontSize: '0.72rem' }}
                  >
                    <Copy size={12} /> Copy
                  </button>
                </div>
                <div className="pa-doc pa-draft-panel" style={{ maxHeight: '52vh', overflow: 'auto' }}>
                  <div style={{ fontSize: '0.72rem', letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--pa-ink-3)', marginBottom: '0.4rem' }}>
                    To · {draftData.data.to_address}
                  </div>
                  <h1 className="pa-serif">{draftData.data.subject}</h1>
                  <div style={{ fontSize: '0.75rem', color: 'var(--pa-ink-3)', marginBottom: '1.2rem' }}>
                    Drafted for your review · every claim cited below
                  </div>
                  <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', marginBottom: '1rem' }}>
                    {(draftData.data.citations || []).map((citation: any, index: number) => (
                      <button key={`${citation.source}-${index}`} onClick={() => { setSelectedEvidenceId(citation.evidence_id || null); setExpandedStep(2); }} className="pa-btn-ghost" style={{ fontSize: '0.68rem', textAlign: 'left' }}>
                        <FileText size={11} /> {citation.source}
                      </button>
                    ))}
                  </div>
                  <div style={{ fontFamily: 'Charter, serif', fontSize: '0.92rem', lineHeight: 1.65 }}>
                    {renderLetterBody(draftData.data.body_markdown || '')}
                  </div>
                </div>
                {!approved && (
                  <button onClick={approvePacket} className="pa-btn-accent" style={{ width: '100%', justifyContent: 'center' }} aria-label="Approve the appeal letter and unlock filing">
                    <LockKeyhole size={14} /> This looks right — approve it
                  </button>
                )}
              </>
            )}
          </StepSection>

          {/* Step 4 — File it by phone */}
          <StepSection
            index={4}
            title="File it by phone"
            state={step4State}
            summary={confirmationNumber ? `Filed — confirmation ${confirmationNumber}` : 'Filed'}
            lockedHint="Unlocks after you approve the letter — you stay in control"
            expanded={expandedStep === 4}
            onToggle={() => toggleStep(4)}
          >
            <p className="pa-step-note">
              {runMode === 'replay'
                ? 'This is a practice call to a simulated insurer line — no real insurer is contacted.'
                : voiceConfigured
                  ? 'This places a live browser call using your microphone and speakers.'
                  : 'Voice keys aren’t set up, so we use the practice line — no real call is placed.'}
            </p>
            {voiceScriptData && approved && (callState === 'idle' || callState === 'completed' || callState === 'failed') && (
              <button onClick={startCallSimulation} className="pa-btn" style={{ background: 'var(--pa-warn)', justifyContent: 'center' }}>
                <PhoneCall size={14} /> {(runMode === 'replay' || !voiceConfigured) ? (callState === 'completed' ? 'Run the practice call again' : 'Run the practice call') : 'Call the insurer now'}
              </button>
            )}
            {callInProgress && (
              <button onClick={endCall} className="pa-btn-ghost" style={{ justifyContent: 'center', borderColor: 'var(--pa-warn)', color: 'var(--pa-warn)' }}>
                <Square size={12} /> End call
              </button>
            )}

            {callPanelVisible && (
              <div className="pa-card pa-filing-panel" style={{
                background: callInProgress ? 'var(--pa-ink)' : 'var(--pa-paper)',
                color: callInProgress ? '#F2EFE7' : 'var(--pa-ink)',
                transition: 'background 0.3s, color 0.3s',
              }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.85rem', gap: '1rem', flexWrap: 'wrap' }}>
                  <div>
                    <div className="pa-serif" style={{ fontSize: '1.1rem' }}>{intakeData?.data?.insurer || 'Insurer'} appeals line</div>
                    <div className="pa-label" style={{ color: callInProgress ? 'rgba(255,255,255,0.5)' : 'var(--pa-ink-3)', marginTop: '0.2rem' }}>
                      {(runMode === 'replay' || !voiceConfigured) ? 'Practice line · simulated insurer' : 'Live browser call'}
                    </div>
                  </div>
                  <div className="pa-call-state-chip">
                    {callState === 'completed' ? <CheckCircle size={13} /> : callState === 'failed' ? <AlertTriangle size={13} /> : <Radio size={13} />}
                    {callState === 'completed' ? 'FILED' : callState === 'failed' ? 'STOPPED' : 'ON THE LINE'}
                  </div>
                  {callInProgress && (
                    <div style={{ display: 'flex', gap: '2px', alignItems: 'center', height: '22px' }}>
                      {[0,1,2,3,4,5,6].map(i => (
                        <div key={i} className="pa-wave-bar" style={{ animationDelay: `${i * 0.1}s`, background: '#C8D6CC' }} />
                      ))}
                    </div>
                  )}
                </div>

                <div className="pa-call-progress-copy">
                  <span>{simulationCopy[simulationStage]}</span>
                </div>
                <div className="pa-call-progress-track"><div className={`pa-call-progress-fill ${simulationStage}`} style={{ width: `${simulationStage === 'complete' ? 100 : Math.max(8, Math.round((activeSegmentIndex / Math.max(replayTotalSegments, 15)) * 100))}%` }} /></div>

                {callSegments.length > 0 && (
                  <div ref={transcriptEndRef} aria-live="polite" style={{ maxHeight: '28vh', overflow: 'auto', borderTop: '1px solid rgba(255,255,255,0.08)', paddingTop: '0.6rem' }}>
                    {callSegments.filter(Boolean).map((seg, i) => (
                      <div key={i} className={`pa-transcript-line ${seg?.speaker === 'agent' ? 'is-agent' : seg?.speaker === 'rep' ? 'is-rep' : ''}`}
                        style={{ borderBottom: callInProgress ? '1px solid rgba(255,255,255,0.06)' : '1px solid var(--pa-rule-soft)' }}>
                        <div className="ts">{seg?.t ?? 0}s</div>
                        <div className="who">{seg?.speaker || 'sys'}</div>
                        <div className="text" style={{ color: callInProgress ? '#F2EFE7' : 'var(--pa-ink)' }}>{seg?.text || ''}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {confirmationNumber && (
              <div className="pa-confirmation" role="status" aria-live="polite" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem' }}>
                <div>
                  <div className="pa-label" style={{ color: 'rgba(255,255,255,0.6)' }}>Your confirmation number</div>
                  <div className="pa-confirmation-code">{confirmationNumber}</div>
                </div>
                <div style={{ fontSize: '0.75rem', textAlign: 'right', opacity: 0.85 }}>
                  {intakeData?.data?.insurer || 'Insurer'} appeals<br />
                  Filed {new Date().toLocaleDateString()}
                </div>
              </div>
            )}
          </StepSection>

          {/* Step 5 — Your follow-up plan */}
          <StepSection
            index={5}
            title="Your follow-up plan"
            state={step5State}
            summary={trackingPlan ? `${trackingPlan.followups.length} reminders scheduled · deadline ${formatDate(trackingPlan.appeal_deadline_iso)}` : null}
            lockedHint="We set up reminders once your appeal is filed"
            expanded={expandedStep === 5}
            onToggle={() => toggleStep(5)}
          >
            {isTrackingLoading && (
              <div className="pa-step-progress-line" role="status"><div className="pa-spin" /> Setting up your reminders…</div>
            )}
            {trackingPlan && (
              <>
                <p className="pa-step-note">Your appeal is filed. We keep the deadline visible and follow up so nothing slips.</p>
                <DeadlineBar deadlineIso={trackingPlan.appeal_deadline_iso} />
                <div className="pa-card pa-timeline-panel">
                  <div style={{ position: 'relative', paddingLeft: '1rem', borderLeft: '2px solid var(--pa-rule-soft)' }}>
                    {(trackingPlan.followups || []).map((f, i) => {
                      const date = new Date(f.at_iso);
                      const days = Math.ceil((date.getTime() - new Date(trackingPlan.filed_at_iso).getTime()) / 86400000);
                      return (
                        <div key={i} style={{ position: 'relative', marginBottom: '1rem', paddingLeft: '0.85rem' }}>
                          <div style={{
                            position: 'absolute', left: '-1.41rem', top: '0.35rem',
                            width: '0.65rem', height: '0.65rem', borderRadius: '50%',
                            background: f.status === 'scheduled' ? 'var(--pa-accent)' : 'var(--pa-paper-2)',
                            border: '2px solid var(--pa-bg)',
                          }} />
                          <div style={{ fontSize: '0.72rem', letterSpacing: '0.1em', textTransform: 'uppercase', color: 'var(--pa-ink-3)' }}>
                            Day {days} · {date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                          </div>
                          <div style={{ fontSize: '0.92rem', fontWeight: 500, marginTop: '0.15rem' }}>
                            {followupCopy[f.task] || f.task.replace(/_/g, ' ')}
                          </div>
                          <div className="pa-label" style={{ letterSpacing: '0.06em', textTransform: 'none', fontSize: '0.72rem', marginTop: '0.15rem' }}>
                            {f.owner === 'n8n' ? 'Handled for you' : 'Your task'} · {f.status}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  <div style={{ marginTop: '0.8rem', display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                    {trackingPlan.escalation_ready?.state_complaint && (
                      <span style={{ fontSize: '0.7rem', padding: '0.25rem 0.55rem', background: 'var(--pa-accent-bg)', color: 'var(--pa-accent)', borderRadius: '2px', letterSpacing: '0.06em', textTransform: 'uppercase' }}>State complaint ready if needed</span>
                    )}
                    {trackingPlan.escalation_ready?.external_review_packet && (
                      <span style={{ fontSize: '0.7rem', padding: '0.25rem 0.55rem', background: 'var(--pa-accent-bg)', color: 'var(--pa-accent)', borderRadius: '2px', letterSpacing: '0.06em', textTransform: 'uppercase' }}>Independent review packet ready</span>
                    )}
                  </div>
                </div>
                <div className="pa-primary-actions">
                  <a href={buildStatusMailto()} className="pa-btn-ghost" style={{ fontSize: '0.78rem' }}>
                    <Mail size={12} /> Email me this plan
                  </a>
                  <button className="pa-btn-ghost" onClick={resetWorkspace} style={{ fontSize: '0.78rem' }}>
                    <RotateCcw size={14} /> Start a new case
                  </button>
                </div>
              </>
            )}
          </StepSection>

          {/* Technical details — judge/debug telemetry, collapsed by default */}
          <details className="pa-tech-details">
            <summary><ScrollText size={13} /> Technical details</summary>
            <div className="pa-tech-details-body">
              <div className="pa-tech-grid">
                <div><span>Mode</span><strong>{runMode === 'replay' ? 'Safe replay' : 'Live'}</strong></div>
                <div><span>Run ID</span><strong className="pa-mono">{runId || '—'}</strong></div>
                <div><span>Case ID</span><strong className="pa-mono">{caseId || '—'}</strong></div>
                <div><span>Orchestration</span><strong>{orchestration ? (orchestration.runtime === 'antigravity-managed' ? 'Antigravity managed' : 'Typed-lane fallback') : '—'}</strong></div>
                <div><span>Elapsed</span><strong>{elapsedSeconds}s</strong></div>
                <div><span>Lane sources</span><strong>{[intakeData?.source, policyData?.source, draftData?.source].filter(Boolean).join(' · ') || '—'}</strong></div>
              </div>
              {runEvents.length > 0 && (
                <div className="pa-card-tight pa-event-feed">
                  <div className="pa-event-feed-header">
                    <div><div className="pa-label">Run event log</div><div className="pa-serif" style={{ fontSize: '1rem' }}>Observable case history</div></div>
                    <ScrollText size={16} style={{ color: 'var(--pa-accent)' }} />
                  </div>
                  <div className="pa-event-list">
                    {runEvents.slice(-6).map((event) => (
                      <div className="pa-event-row" key={event.id}>
                        <span className="pa-event-dot" />
                        <div><div className="pa-event-label">{event.label}</div><div className="pa-event-detail">{event.detail}</div></div>
                        <span className="pa-mono pa-event-time">{new Date(event.at_iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              <p className="pa-step-note">Administrative advocacy only: the system extracts paperwork, grounds every claim in a source, requires human approval, and records the next action. It does not diagnose, prescribe, or decide eligibility. All demo data is synthetic; the practice call uses an owned simulated insurer line, never a real insurer.</p>
            </div>
          </details>
        </div>
      )}

      {/* ── Footer ─────────────────────────────────────────────────── */}
      <footer style={{ borderTop: '1px solid var(--pa-rule-soft)', marginTop: '2rem', background: 'var(--pa-bg)' }}>
        <div style={{ maxWidth: '1440px', margin: '0 auto', padding: '1.1rem 2rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ fontSize: '0.72rem', letterSpacing: '0.1em', textTransform: 'uppercase', color: 'var(--pa-ink-3)' }}>
            Powered by Gemini 3.5 Flash · AI Studio · Firestore · ElevenLabs · n8n
          </div>
          <div style={{ fontSize: '0.72rem', color: 'var(--pa-ink-3)', fontWeight: 600 }}>
            Administrative advocacy. Not medical advice.
          </div>
        </div>
      </footer>
    </div>
  );
}
