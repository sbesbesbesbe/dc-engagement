"use client";

import { useRef, useState } from "react";

// Browser speech-to-text (Chrome, Edge, Safari). Hidden where unsupported.
type SR = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  start: () => void;
  stop: () => void;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
};

export default function Dictate({ onText }: { onText: (t: string) => void }) {
  const [on, setOn] = useState(false);
  const rec = useRef<SR | null>(null);
  const Ctor =
    typeof window !== "undefined"
      ? ((window as unknown as { SpeechRecognition?: new () => SR; webkitSpeechRecognition?: new () => SR }).SpeechRecognition ||
        (window as unknown as { webkitSpeechRecognition?: new () => SR }).webkitSpeechRecognition)
      : undefined;
  if (!Ctor) return null;

  function toggle() {
    if (on) {
      rec.current?.stop();
      return;
    }
    const r = new Ctor!();
    r.lang = "en-US";
    r.interimResults = false;
    r.continuous = false;
    r.onresult = (e) => {
      const parts: string[] = [];
      for (let i = 0; i < e.results.length; i++) if (e.results[i].isFinal) parts.push(e.results[i][0].transcript);
      if (parts.length) onText(parts.join(" ").trim());
    };
    r.onend = () => setOn(false);
    r.onerror = () => setOn(false);
    rec.current = r;
    r.start();
    setOn(true);
  }

  return (
    <button type="button" className={`mic ${on ? "on" : ""}`} onClick={toggle} aria-pressed={on}>
      {on ? "Listening… tap to stop" : "🎤 Speak"}
    </button>
  );
}
