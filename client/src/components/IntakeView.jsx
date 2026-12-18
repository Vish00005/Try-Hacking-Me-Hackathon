import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Info, Mic, MicOff, Sparkles, Upload } from 'lucide-react';
import { apiUrl } from '../utils/api';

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
  const [fileError, setFileError] = useState('');
  const [extracting, setExtracting] = useState(false);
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

  const uploadFile = async (file) => {
    if (!file) return;
    setFileError(''); setExtracting(true);
    try {
      const data = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result).split(',')[1]);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
      const response = await fetch(apiUrl('/api/extract-file'), {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fileName: file.name, mimeType: file.type, data }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not read file.');
      setRequestText((previous) => previous.trim() ? `${previous.trim()}\n\n${result.text}` : result.text);
    } catch (err) { setFileError(err.message); }
    finally { setExtracting(false); }
  };

  const labelThread = () => {
    const messages = requestText.split(/(?=^From:\s*.+$)/gim).filter((part) => part.trim());
    if (messages.length < 2) return;
    setRequestText(messages.map((message, index) => {
      const sender = message.match(/^From:\s*(.+)$/im)?.[1]?.trim() || `Message ${index + 1}`;
      return `[Message ${index + 1} — ${sender}]\n${message.trim()}`;
    }).join('\n\n'));
  };

  return (
    <main className="intake-page mx-auto max-w-6xl px-4 pb-12 pt-8 sm:px-6 sm:pt-12 lg:pt-16">
      <div className="intake-intro">
        <div className="intake-copy">
          <p className="intake-kicker"><span className="intake-kicker-dot" /> Project clarity starts here</p>
          <h1>Make the brief<br className="hidden sm:block" /> <em>before</em> the build.</h1>
          <p className="intake-lede">
            Turn the first client message into a brief your team can trust. We keep every decision tied to its source, and surface the gaps that still need an answer.
          </p>
        </div>
        <div className="intake-method" aria-label="How BriefReady works">
          <div className="method-heading"><span>From request to ready</span><span className="method-line" /></div>
          <div className="method-step"><span className="method-mark mark-confirmed">✓</span><div><strong>Keep what’s clear</strong><small>Facts stay linked to the original words.</small></div></div>
          <div className="method-step"><span className="method-mark mark-open">?</span><div><strong>Find what’s missing</strong><small>Open decisions are easy to review.</small></div></div>
          <div className="method-step"><span className="method-mark mark-brief">↗</span><div><strong>Shape a usable brief</strong><small>Edit, approve, then share with your team.</small></div></div>
        </div>
      </div>

      {/* Sample Requests */}
      <div className="intake-samples">
        <span className="samples-label">Start with an example</span>
        {samples.map((sample) => (
          <button
            key={sample.id}
            type="button"
            onClick={() => setRequestText(sample.text)}
            className="sample-chip"
          >
            {sample.label}
          </button>
        ))}
      </div>

      {/* Input Card */}
      <div className="intake-editor">
        <div className="editor-topline">
          <label
            htmlFor="client-request-input"
            className="editor-label"
          >
            The client’s words
          </label>
          <div className="flex items-center gap-3">
            <label className="tool-button">
              <Upload className="h-3 w-3" /> {extracting ? 'Reading…' : 'Upload spec'}
              <input type="file" accept=".pdf,.docx,.txt,.md,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain,text/markdown" className="hidden" disabled={extracting} onChange={(e) => uploadFile(e.target.files?.[0])} />
            </label>
            {/^From:\s*.+\n[\s\S]*From:\s*.+/im.test(requestText) && <button type="button" onClick={labelThread} className="tool-button">Label messages</button>}
            {voiceSupported && (
              <button
                type="button"
                onClick={toggleVoiceTyping}
                className={`inline-flex items-center gap-1.5 rounded border px-2.5 py-0.5 font-mono text-[11px] transition-colors ${
                  isListening
                    ? 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]'
                    : 'border-[#DCE2EA] bg-white text-[#34445B] hover:border-[#5475B8]'
                }`}
              >
                {isListening ? (
                  <>
                    <MicOff className="h-3 w-3" />
                    Voice Typing
                  </>
                ) : (
                  <>
                    <Mic className="h-3 w-3" />
                  Dictate
                  </>
                )}
              </button>
            )}
            <span className="char-count">
              {charCount.toLocaleString()} / 15,000
            </span>
          </div>
        </div>

        <textarea
          id="client-request-input"
          rows={9}
          value={requestText}
          onChange={(e) => setRequestText(e.target.value)}
          placeholder={'Paste a client email, chat, or project note here…\n\nFor example: “We need a new customer portal before the autumn launch. It should be easy to use and work on mobile.”'}
          className="intake-textarea"
        />

        {voiceError && (
          <div className="border-t border-[#FECACA] bg-[#FEF2F2] px-4 py-2 text-[11px] text-[#991B1B]">
            {voiceError}
          </div>
        )}

        <div className="editor-footer">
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
            className="analyze-button"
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
      {fileError && <p className="mt-2 text-xs text-[#991B1B]">{fileError}</p>}

      {error && (
        <div
          role="alert"
          className="mt-4 rounded border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-xs text-[#991B1B]"
        >
          {error}
        </div>
      )}

      {/* Transparency & Privacy Notice (Section 10) */}
      <div className="intake-privacy">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#5973A6]" />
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
