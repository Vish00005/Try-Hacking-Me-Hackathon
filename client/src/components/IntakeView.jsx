import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Info, Mic, MicOff, Sparkles } from 'lucide-react';

export function IntakeView({
  requestText,
  setRequestText,
  samples,
  onAnalyze,
  loading,
  error,
  geminiConfigured,
  apiConnected,
  demoMode,
  setDemoMode,
}) {
  const charCount = requestText.length;
  const [isListening, setIsListening] = useState(false);
  const [voiceError, setVoiceError] = useState('');
  const recognitionRef = useRef(null);

  const SpeechRecognition =
    typeof window !== 'undefined'
      ? window.SpeechRecognition || window.webkitSpeechRecognition
      : null;
  const voiceSupported = Boolean(SpeechRecognition);

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
    };
  }, []);

  const toggleVoiceTyping = () => {
    if (!SpeechRecognition) return;
    setVoiceError('');

    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = 'en-US';
    recognition.continuous = true;
    recognition.interimResults = false;

    recognition.onresult = (event) => {
      let transcript = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        if (event.results[i].isFinal) {
          transcript += event.results[i][0].transcript + ' ';
        }
      }
      const clean = transcript.trim();
      if (clean) {
        setRequestText((prev) => (prev.trim() ? `${prev.trim()} ${clean}` : clean));
      }
    };

    recognition.onerror = (event) => {
      setIsListening(false);
      if (event.error === 'not-allowed') {
        setVoiceError('Microphone access was denied. Please allow mic permissions in your browser.');
      } else if (event.error !== 'aborted') {
        setVoiceError(`Voice input error: ${event.error}`);
      }
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    recognitionRef.current = recognition;
    recognition.start();
    setIsListening(true);
  };

  return (
    <main className="mx-auto max-w-3xl px-4 py-6 sm:px-6 sm:py-12 md:py-16">
      <div className="mb-8">
        <p className="mb-2 font-mono text-[11px] uppercase tracking-widest text-[#8C8C85]">
          Requirement Clarification Workbench
        </p>
        <h1 className="text-2xl font-semibold tracking-tight text-[#141413] sm:text-3xl">
          Turn a vague client request into an evidence-backed brief.
        </h1>
        <p className="mt-2.5 text-sm leading-relaxed text-[#5C5C57]">
          Paste or dictate an informal email, chat message, or project note. BriefReady separates{' '}
          <span className="font-medium text-[#141413]">Confirmed</span> facts with exact source
          quotes from <span className="font-medium text-[#141413]">Unclear</span> wording and{' '}
          <span className="font-medium text-[#141413]">Missing</span> decisions—so nothing is
          silently assumed.
        </p>
      </div>

      {/* Sample Requests */}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium text-[#8C8C85]">Try a sample:</span>
        {samples.map((sample) => (
          <button
            key={sample.id}
            type="button"
            onClick={() => setRequestText(sample.text)}
            className="rounded border border-[#E5E5E0] bg-white px-2.5 py-1 text-xs text-[#5C5C57] transition-colors hover:border-[#141413] hover:text-[#141413]"
          >
            {sample.label}
          </button>
        ))}
      </div>

      {/* Input Card */}
      <div className="rounded-md border border-[#E5E5E0] bg-white">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E5E0] px-4 py-2.5">
          <label
            htmlFor="client-request-input"
            className="font-mono text-xs font-medium text-[#5C5C57]"
          >
            CLIENT PROJECT REQUEST (ENGLISH)
          </label>
          <div className="flex items-center gap-3">
            {voiceSupported && (
              <button
                type="button"
                onClick={toggleVoiceTyping}
                className={`inline-flex items-center gap-1.5 rounded border px-2.5 py-0.5 font-mono text-[11px] transition-colors ${
                  isListening
                    ? 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]'
                    : 'border-[#E5E5E0] bg-[#FAFAF8] text-[#141413] hover:border-[#141413]'
                }`}
              >
                {isListening ? (
                  <>
                    <MicOff className="h-3 w-3" />
                    Listening · Stop
                  </>
                ) : (
                  <>
                    <Mic className="h-3 w-3" />
                    Voice Typing
                  </>
                )}
              </button>
            )}
            <span className="font-mono text-[11px] text-[#8C8C85]">
              {charCount.toLocaleString()} / 15,000
            </span>
          </div>
        </div>

        <textarea
          id="client-request-input"
          rows={8}
          value={requestText}
          onChange={(e) => setRequestText(e.target.value)}
          placeholder='Paste or use Voice Typing — e.g. "Build a modern e-commerce website ASAP. It needs to be simple, fast, and user-friendly for our customers..."'
          className="w-full resize-y bg-transparent p-4 text-sm leading-relaxed text-[#141413] placeholder:text-[#A8A8A0] focus:outline-none"
        />

        {voiceError && (
          <div className="border-t border-[#FECACA] bg-[#FEF2F2] px-4 py-2 text-[11px] text-[#991B1B]">
            {voiceError}
          </div>
        )}

        <div className="flex flex-col gap-3 border-t border-[#E5E5E0] bg-[#FAFAF8] px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            {!apiConnected ? (
              <span className="inline-flex items-center gap-1.5 text-xs text-[#991B1B]">
                <Sparkles className="h-3.5 w-3.5" />
                {import.meta.env.PROD ? (
                  <>
                    Backend API unreachable — check <code className="font-mono">VITE_API_URL</code> and{' '}
                    <code className="font-mono">CLIENT_ORIGIN</code>
                  </>
                ) : (
                  <>
                    Backend API unreachable — start with <code className="font-mono">npm run dev</code>
                  </>
                )}
              </span>
            ) : geminiConfigured ? (
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[#5C5C57]">
                <input
                  type="checkbox"
                  checked={demoMode}
                  onChange={(e) => setDemoMode(e.target.checked)}
                  className="h-3.5 w-3.5 rounded border-[#D6D6D0] accent-[#141413]"
                />
                Use local demo heuristic instead of Gemini
              </label>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-xs text-[#9A3412]">
                <Sparkles className="h-3.5 w-3.5" />
                Running in Demo Mode (add <code className="font-mono">GEMINI_API_KEY</code> in{' '}
                <code className="font-mono">server/.env</code> and restart server)
              </span>
            )}
          </div>

          <button
            type="button"
            disabled={loading || requestText.trim().length < 10}
            onClick={onAnalyze}
            className="inline-flex w-full items-center justify-center gap-2 rounded bg-[#141413] px-4 py-2 text-sm font-medium text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40 sm:w-auto"
          >
            {loading ? (
              <>
                <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" />
                Analysing Evidence...
              </>
            ) : (
              <>
                Analyse Request
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="mt-4 rounded border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-xs text-[#991B1B]"
        >
          {error}
        </div>
      )}

      {/* Transparency & Privacy Notice (Section 10) */}
      <div className="mt-6 flex items-start gap-2.5 rounded border border-[#E5E5E0] bg-white px-4 py-3 text-xs leading-relaxed text-[#5C5C57]">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#8C8C85]" />
        <div>
          <span className="font-medium text-[#141413]">Privacy & AI Processing Notice:</span>{' '}
          Your request text is sent to Google Gemini for structured analysis when live AI is
          enabled. BriefReady does not store submitted requests or generated briefs in any
          database—session state is cleared when you reset or close the tab. You remain in full
          control to edit classifications and approve the final brief.
        </div>
      </div>
    </main>
  );
}
