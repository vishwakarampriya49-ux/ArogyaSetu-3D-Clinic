import React, { useEffect, useRef, useState } from 'react';
import {
  RotateCcw,
  Monitor,
  Footprints,
  Fan,
  Upload,
  ChevronDown,
  ChevronUp,
  ArrowDown,
} from 'lucide-react';
import { HospitalSceneController, type CharacterState } from '../three/HospitalScene';
import type { Translations } from '../i18n';

interface HospitalViewport3DProps {
  t: Translations;
  darkMode: boolean;
  scrollProgress: number;
  onJumpScroll: (target01: number) => void;
  patientName: string;
  doctorName: string;
  patientSpeaking: boolean;
  doctorSpeaking: boolean;
  entryTriggerKey: number;
  startSeated: boolean;
  glassScreenSlot?: React.ReactNode;
}

export const HospitalViewport3D: React.FC<HospitalViewport3DProps> = ({
  t,
  darkMode,
  scrollProgress,
  onJumpScroll,
  patientName,
  doctorName,
  patientSpeaking,
  doctorSpeaking,
  entryTriggerKey,
  startSeated,
  glassScreenSlot,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<HospitalSceneController | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [dockExpanded, setDockExpanded] = useState(true);
  const [fanOn, setFanOn] = useState(true);
  const [charState, setCharState] = useState<CharacterState>(startSeated ? 'SIT' : 'WALK');
  const [glbMessage, setGlbMessage] = useState<string | null>(null);
  const [contextLost, setContextLost] = useState(false);

  // Mount WebGL canvas once in isolated container
  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const controller = new HospitalSceneController(el, darkMode, {
      onPatientStateChange: (s) => setCharState(s),
      onGlbLoaded: (name) => setGlbMessage(`Loaded: ${name}`),
      onGlbError: (err) => setGlbMessage(`GLB error: ${err}`),
      onContextLost: () => setContextLost(true),
    });
    controllerRef.current = controller;

    if (startSeated) {
      controller.seatPatientImmediately();
    } else {
      controller.triggerPatientEntry();
    }

    return () => {
      controller.dispose();
      controllerRef.current = null;
    };
  }, []);

  // Sync theme to 3D room
  useEffect(() => {
    controllerRef.current?.setDarkTheme(darkMode);
  }, [darkMode]);

  // Sync smooth scroll camera progress (0% -> 50% -> 100%)
  useEffect(() => {
    controllerRef.current?.setScrollProgress(scrollProgress);
  }, [scrollProgress]);

  // Replay entry choreography when login triggers
  useEffect(() => {
    if (!controllerRef.current || entryTriggerKey === 0) return;
    if (startSeated) {
      controllerRef.current.seatPatientImmediately();
    } else {
      controllerRef.current.triggerPatientEntry();
    }
  }, [entryTriggerKey, startSeated]);

  // Sync speaking animations
  useEffect(() => {
    controllerRef.current?.setSpeakingState(patientSpeaking, doctorSpeaking);
  }, [patientSpeaking, doctorSpeaking]);

  const handleToggleFan = () => {
    const next = !fanOn;
    setFanOn(next);
    controllerRef.current?.setFanEnabled(next);
  };

  const handleGlbChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    controllerRef.current?.loadCustomGlbFile(file);
    e.target.value = '';
  };

  const scrollPct = Math.round(scrollProgress * 100);
  const glassVisible = scrollProgress >= 0.72;

  return (
    <div className="relative w-full h-full bg-[#0e1012] overflow-hidden select-none">
      {/* Isolated WebGL canvas mount */}
      <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

      {contextLost && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#0e1012]/95 text-[#f2efe8] p-6 text-center z-30">
          <div>
            <p className="font-display text-xl">3D Graphics Context Paused</p>
            <p className="text-sm text-[#c2beb4] mt-1">Reload to restore the 3D consultation room.</p>
          </div>
        </div>
      )}

      {/* Minimal Architectural Caption (Top-Left, solid surface — zero backdrop-blur over WebGL) */}
      <div className="pointer-events-none absolute top-4 left-4 z-10 bg-[#15181b]/90 text-[#f2efe8] px-4 py-2.5 rounded-xl border border-[#f2efe8]/15">
        <div className="text-xs font-mono-tabular text-[#ecc27a]">
          OPD 101 · STATE: {charState} · CAMERA {scrollPct}%
        </div>
        <div className="text-xs text-[#c2beb4] mt-0.5">
          {doctorName} · {patientName}
        </div>
      </div>

      {/* Scroll-hint cue when at 0%–60% */}
      {!glassVisible && (
        <button
          type="button"
          onClick={() => onJumpScroll(1)}
          className="absolute top-4 right-4 z-10 inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#15181b]/90 hover:bg-[#1d2125] text-[#f2efe8] text-xs font-medium border border-[#ecc27a]/35 transition-colors"
        >
          <span>{scrollPct < 40 ? 'Scroll down to approach Glass Screen' : 'Continue scrolling to Glass Screen'}</span>
          <ArrowDown className="w-3.5 h-3.5 text-[#ecc27a]" />
        </button>
      )}

      {glbMessage && (
        <div className="absolute top-16 right-4 z-10 bg-[#15181b]/95 text-[#7fd0a8] text-xs px-3 py-1.5 rounded-lg border border-[#7fd0a8]/35">
          {glbMessage}
        </div>
      )}

      {/* STEP 7: Interactive HTML Transparent Glass Screen Projected Directly When Camera Approaches (72%–100%) */}
      {glassScreenSlot && (
        <div
          className={`absolute inset-x-3 sm:inset-x-8 md:inset-x-auto md:left-1/2 md:-translate-x-1/2 top-16 bottom-20 md:w-[min(720px,90vw)] z-20 transition-all duration-300 ease-out ${
            glassVisible
              ? 'opacity-100 scale-100 pointer-events-auto'
              : 'opacity-0 scale-95 pointer-events-none'
          }`}
        >
          <div className="w-full h-full rounded-2xl bg-[#15181b]/92 border border-[#ecc27a]/40 shadow-2xl overflow-hidden flex flex-col">
            {glassScreenSlot}
          </div>
        </div>
      )}

      {/* Hidden custom .GLB file loader */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".glb,.gltf"
        onChange={handleGlbChange}
        className="hidden"
      />

      {/* Unified Collapsible Bottom Control Dock (Zero Viewport Occlusion, Zero backdrop-blur) */}
      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center max-w-[95%]">
        <button
          type="button"
          onClick={() => setDockExpanded((v) => !v)}
          className="mb-1.5 flex items-center gap-1.5 px-3 py-1 rounded-md bg-[#15181b]/95 text-[#f2efe8] text-xs font-medium border border-[#f2efe8]/15 hover:bg-[#1d2125] transition-colors whitespace-nowrap"
        >
          {dockExpanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
          <span>{dockExpanded ? t.hideControls : t.showControls}</span>
        </button>

        {dockExpanded && (
          <div className="flex items-center gap-1.5 p-1.5 bg-[#15181b]/95 border border-[#f2efe8]/15 rounded-xl shadow-xl overflow-x-auto max-w-full">
            <button
              type="button"
              onClick={() => onJumpScroll(0)}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                scrollPct < 35
                  ? 'bg-[#d99a2b] text-[#0e1012]'
                  : 'bg-[#1d2125] hover:bg-[#2a2f34] text-[#f2efe8]'
              }`}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>0% {t.resetView}</span>
            </button>

            <button
              type="button"
              onClick={() => onJumpScroll(0.5)}
              className={`px-3 py-2 rounded-lg text-xs font-semibold font-mono-tabular transition-colors whitespace-nowrap shrink-0 ${
                scrollPct >= 35 && scrollPct < 72
                  ? 'bg-[#d99a2b] text-[#0e1012]'
                  : 'bg-[#1d2125] hover:bg-[#2a2f34] text-[#f2efe8]'
              }`}
            >
              50% Orbit
            </button>

            <button
              type="button"
              onClick={() => onJumpScroll(1)}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                scrollPct >= 72
                  ? 'bg-[#d99a2b] text-[#0e1012]'
                  : 'bg-[#1d2125] hover:bg-[#2a2f34] text-[#f2efe8]'
              }`}
            >
              <Monitor className="w-3.5 h-3.5" />
              <span>100% {t.screenFocus}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onJumpScroll(0);
                controllerRef.current?.triggerPatientEntry();
              }}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#1d2125] hover:bg-[#2a2f34] text-[#f2efe8] text-xs font-medium transition-colors whitespace-nowrap shrink-0"
            >
              <Footprints className="w-3.5 h-3.5" />
              <span>{t.replayWalk}</span>
            </button>

            <button
              type="button"
              onClick={handleToggleFan}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                fanOn
                  ? 'bg-[#1d2125] hover:bg-[#2a2f34] text-[#ecc27a]'
                  : 'bg-[#1d2125]/70 text-[#8f8c85]'
              }`}
            >
              <Fan className="w-3.5 h-3.5" />
              <span>{t.fanToggle}</span>
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#1d2125] hover:bg-[#2a2f34] text-[#f2efe8] text-xs font-medium transition-colors whitespace-nowrap shrink-0"
              title="Upload Mixamo / Sketchfab .GLB model"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>{t.uploadGlb}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
