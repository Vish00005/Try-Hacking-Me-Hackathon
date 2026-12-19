import { useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { encodePayload } from '../utils/clarification';

export function ClarificationPage({ request, onDone }) {
  const [answers, setAnswers] = useState({});
  const [responseLink, setResponseLink] = useState('');
  const [copied, setCopied] = useState(false);
  const submit = () => {
    const answered = request.questions.map((q) => ({ id: q.id, title: q.title, category: q.category, answer: answers[q.id] || '' })).filter((q) => q.answer.trim());
    if (!answered.length) return;
    const payload = encodePayload({ projectTitle: request.projectTitle, answers: answered });
    setResponseLink(`${location.origin}${location.pathname}?response=${payload}`);
  };
  return <main className="mx-auto max-w-2xl px-4 py-12">
    <p className="font-mono text-[11px] uppercase tracking-widest text-[#8C8C85]">BriefReady · Client Clarification</p>
    <h1 className="mt-2 text-2xl font-semibold">A few details for {request.projectTitle}</h1>
    <p className="mt-2 mb-6 text-sm text-[#5C5C57]">Please answer what you can. Your responses are encoded into a link you can send back to your project team.</p>
    <div className="space-y-4">{request.questions.map((q) => <label key={q.id} className="block rounded border border-[#E5E5E0] bg-white p-4"><span className="text-sm font-medium">{q.title}</span>{q.question && <span className="mt-1 block text-xs text-[#5C5C57]">{q.question}</span>}<textarea rows={2} className="mt-3 w-full rounded border border-[#D6D6D0] p-2 text-sm" value={answers[q.id] || ''} onChange={(e) => setAnswers({ ...answers, [q.id]: e.target.value })} placeholder="Type your answer" /></label>)}</div>
    {!responseLink ? <button onClick={submit} className="mt-5 rounded bg-[#141413] px-4 py-2 text-sm text-white">Create response link</button> : <section className="mt-5 rounded border border-[#BBF7D0] bg-[#F0FDF4] p-4"><p className="flex items-center gap-2 text-sm font-medium text-[#166534]"><CheckCircle2 className="h-4 w-4"/>Response ready</p><p className="mt-2 break-all text-xs">{responseLink}</p><button className="mt-3 rounded border border-[#D6D6D0] bg-white px-3 py-1.5 text-xs" onClick={async () => { await navigator.clipboard.writeText(responseLink); setCopied(true); }}>{copied ? 'Copied' : 'Copy response link'}</button></section>}
    {onDone && <button className="mt-8 block text-xs underline" onClick={onDone}>Return to BriefReady</button>}
  </main>;
}
