import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Mic,
  MicOff,
  Phone,
  PhoneIncoming,
  PhoneOff,
  ShieldCheck,
  Video,
  VideoOff,
} from 'lucide-react';
import {
  CallType,
  IncomingCallSignal,
  isZegoCloudConfigured,
  joinZegoOneOnOneRoom,
} from '../lib/zegoCall';

export interface ActiveCallSession {
  callId: string;
  roomId: string;
  callType: CallType;
  currentUserId: string;
  currentUserName: string;
  otherUserId: string;
  otherUserName: string;
  propertyId?: string;
  propertyTitle?: string;
  chatId?: string;
  isCaller: boolean;
}

interface IncomingCallPopupProps {
  incomingCall: IncomingCallSignal | null;
  onAccept: (signal: IncomingCallSignal) => void;
  onDecline: (signal: IncomingCallSignal) => void;
}

export const IncomingCallPopup: React.FC<IncomingCallPopupProps> = ({
  incomingCall,
  onAccept,
  onDecline,
}) => {
  if (!incomingCall || incomingCall.status !== 'ringing') return null;

  const isVideo = incomingCall.callType === 'video';

  return (
    <div className="fixed inset-0 z-[100] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in">
      <div className="w-full max-w-sm rounded-3xl bg-slate-900 border border-slate-700/80 text-white p-6 shadow-2xl text-center space-y-5">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-extrabold uppercase tracking-wider">
          <PhoneIncoming className="w-3.5 h-3.5 animate-bounce" />
          <span>Incoming {isVideo ? 'Video' : 'Voice'} Call</span>
        </div>

        <div className="relative mx-auto w-20 h-20 rounded-full bg-[var(--brand-primary)]/20 border-2 border-[var(--brand-primary)] flex items-center justify-center shadow-lg">
          <span className="absolute inset-0 rounded-full border-2 border-emerald-400/50 animate-ping" />
          <span className="text-2xl font-extrabold text-white">
            {(incomingCall.callerName || 'U').slice(0, 1).toUpperCase()}
          </span>
        </div>

        <div>
          <h3 className="text-lg font-extrabold text-white">
            {incomingCall.callerName}
          </h3>
          {incomingCall.propertyTitle && (
            <p className="mt-1 text-xs font-medium text-slate-300 truncate px-2">
              Regarding: {incomingCall.propertyTitle}
            </p>
          )}
          <p className="mt-1 text-[11px] text-slate-400">
            Room: {incomingCall.roomId.slice(0, 22)}...
          </p>
        </div>

        <div className="pt-2 grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => onDecline(incomingCall)}
            className="h-12 rounded-2xl bg-rose-600 hover:bg-rose-500 text-white font-extrabold text-xs flex items-center justify-center gap-2 shadow-lg active:scale-95 transition"
          >
            <PhoneOff className="w-4 h-4" />
            <span>Decline</span>
          </button>

          <button
            type="button"
            onClick={() => onAccept(incomingCall)}
            className="h-12 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs flex items-center justify-center gap-2 shadow-lg active:scale-95 transition"
          >
            {isVideo ? (
              <Video className="w-4 h-4" />
            ) : (
              <Phone className="w-4 h-4" />
            )}
            <span>Accept</span>
          </button>
        </div>
      </div>
    </div>
  );
};

interface ZegoCallOverlayProps {
  session: ActiveCallSession | null;
  onEndCall: (session: ActiveCallSession) => void;
}

export const ZegoCallOverlay: React.FC<ZegoCallOverlayProps> = ({
  session,
  onEndCall,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const zegoInstanceRef = useRef<{ destroy?: () => void } | null>(null);
  const [zegoError, setZegoError] = useState<string | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [muted, setMuted] = useState(false);
  const [cameraOff, setCameraOff] = useState(
    session?.callType === 'voice'
  );

  useEffect(() => {
    if (!session) return;
    setElapsedSeconds(0);
    setCameraOff(session.callType === 'voice');
    const timer = setInterval(() => {
      setElapsedSeconds((s) => s + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [session]);

  useEffect(() => {
    if (!session || !isZegoCloudConfigured || !containerRef.current) {
      return;
    }

    let cancelled = false;
    setZegoError(null);

    const mountZegoCall = async () => {
      try {
        if (cancelled || !containerRef.current) return;
        const zp = await joinZegoOneOnOneRoom({
          container: containerRef.current,
          roomId: session.roomId,
          userId: session.currentUserId,
          userName: session.currentUserName || 'Property User',
          callType: session.callType,
          onLeaveRoom: () => {
            if (!cancelled) {
              onEndCall(session);
            }
          },
        });
        zegoInstanceRef.current = zp;
      } catch (err) {
        if (!cancelled) {
          setZegoError(
            err instanceof Error
              ? err.message
              : 'Could not initialize ZegoCloud room.'
          );
        }
      }
    };

    mountZegoCall();

    return () => {
      cancelled = true;
      try {
        zegoInstanceRef.current?.destroy?.();
      } catch {
        // ignore cleanup errors
      }
      zegoInstanceRef.current = null;
    };
  }, [session, onEndCall]);

  if (!session) return null;

  const formatTimer = (sec: number) => {
    const mins = Math.floor(sec / 60);
    const rem = sec % 60;
    return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  };

  return (
    <div className="fixed inset-0 z-[95] bg-slate-950 text-white flex flex-col">
      {/* Top Call Bar */}
      <div className="shrink-0 h-14 px-4 bg-slate-900/95 border-b border-slate-800 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse shrink-0" />
          <div className="min-w-0">
            <h3 className="text-sm font-extrabold text-white truncate">
              {session.callType === 'video' ? '1-on-1 Video Call' : '1-on-1 Voice Call'} ·{' '}
              {session.otherUserName}
            </h3>
            <p className="text-[11px] text-slate-400 truncate">
              {session.propertyTitle || 'Direct Inquiry'} · Room: {session.roomId}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onEndCall(session)}
          className="h-9 px-3.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-extrabold flex items-center gap-1.5 shrink-0 active:scale-95 transition"
        >
          <PhoneOff className="w-3.5 h-3.5" />
          <span>End Call</span>
        </button>
      </div>

      {/* Main Call Viewport */}
      {isZegoCloudConfigured && !zegoError ? (
        <div ref={containerRef} className="flex-1 w-full h-full bg-slate-950" />
      ) : (
        <div className="flex-1 flex flex-col items-center justify-center p-6 text-center max-w-lg mx-auto space-y-6">
          {/* Interactive Fallback Call UI + Friendly Setup Notice */}
          <div className="w-24 h-24 rounded-full bg-[var(--brand-primary)]/20 border-2 border-[var(--brand-primary)] flex items-center justify-center shadow-xl">
            <span className="text-3xl font-extrabold text-white">
              {(session.otherUserName || 'U').slice(0, 1).toUpperCase()}
            </span>
          </div>

          <div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-300 text-xs font-bold mb-2">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>
                {session.callType === 'video' ? 'Video Call' : 'Audio-Only Call'} Active ·{' '}
                {formatTimer(elapsedSeconds)}
              </span>
            </span>
            <h2 className="text-xl font-extrabold text-white">
              {session.otherUserName}
            </h2>
            {session.propertyTitle && (
              <p className="mt-1 text-xs text-slate-400">
                Property: {session.propertyTitle}
              </p>
            )}
          </div>

          {/* Setup Notice Box when VITE_ZEGO_SERVER_SECRET is empty */}
          <div className="w-full rounded-2xl bg-amber-500/10 border border-amber-500/30 p-4 text-left space-y-2">
            <div className="flex items-center gap-2 text-amber-300 text-xs font-extrabold">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>ZegoCloud ServerSecret Required for WebRTC Stream</span>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              {zegoError
                ? `ZegoCloud notice: ${zegoError}`
                : 'Real-time Firebase Firestore ringing (property_incoming_calls) & call logs are active! ZegoCloud AppID (761605861) is connected — paste your 32-character ZegoCloud ServerSecret in .env or Vercel Environment Variables to start live WebRTC audio/video:'}
            </p>
            <div className="rounded-xl bg-slate-900/90 border border-slate-800 p-2.5 font-mono text-[11px] text-emerald-300 space-y-0.5">
              <div>VITE_ZEGO_APP_ID=&quot;761605861&quot;</div>
              <div>
                VITE_ZEGO_SERVER_SECRET=&quot;PASTE_32_CHAR_ZEGO_SERVER_SECRET&quot;
              </div>
            </div>
          </div>

          {/* Call Control Bar */}
          <div className="flex items-center gap-4 pt-2">
            <button
              type="button"
              onClick={() => setMuted((m) => !m)}
              aria-label={muted ? 'Unmute microphone' : 'Mute microphone'}
              className={`w-12 h-12 rounded-full flex items-center justify-center transition ${
                muted
                  ? 'bg-amber-600 text-white'
                  : 'bg-slate-800 hover:bg-slate-700 text-white'
              }`}
            >
              {muted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
            </button>

            {session.callType === 'video' && (
              <button
                type="button"
                onClick={() => setCameraOff((c) => !c)}
                aria-label={cameraOff ? 'Turn camera on' : 'Turn camera off'}
                className={`w-12 h-12 rounded-full flex items-center justify-center transition ${
                  cameraOff
                    ? 'bg-amber-600 text-white'
                    : 'bg-slate-800 hover:bg-slate-700 text-white'
                }`}
              >
                {cameraOff ? (
                  <VideoOff className="w-5 h-5" />
                ) : (
                  <Video className="w-5 h-5" />
                )}
              </button>
            )}

            <button
              type="button"
              onClick={() => onEndCall(session)}
              aria-label="End Call"
              className="w-14 h-14 rounded-full bg-rose-600 hover:bg-rose-500 text-white flex items-center justify-center shadow-lg active:scale-95 transition"
            >
              <PhoneOff className="w-6 h-6" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
