'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Info, MessageCircle, Send, X } from 'lucide-react';
import {
  SAMPLE_STAFF_CONTACT,
  SAMPLE_SUGGESTED_QUESTIONS,
  buildSampleWasteReply,
} from '@/lib/waste-chat-sample';

export interface ChatMessage {
  id: string;
  sender: 'bot' | 'user';
  text: string;
}

export { SAMPLE_STAFF_CONTACT, SAMPLE_SUGGESTED_QUESTIONS, buildSampleWasteReply };

const INITIAL_MESSAGES: ChatMessage[] = [
  {
    id: 'greeting',
    sender: 'bot',
    text: 'Hello! I am the City of Northbrook automated waste guide (sample). Pick a question below or type your own about trash pickup and recycling.',
  },
];

const DIALOG_ID = 'waste-chat-dialog';
const TITLE_ID = 'waste-chat-title';

/**
 * Accessible floating chat launcher + speech bubble + 360px dialog.
 * - Fixed 64px round button, 24px from right and bottom edges
 * - One-line speech bubble above button with >= 44px dismiss hit target
 * - 360px role="dialog" window with aria-live conversation log, Escape close, and focus return
 */
export default function WasteChatWidget() {
  const [open, setOpen] = useState(false);
  const [bubbleDismissed, setBubbleDismissed] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>(INITIAL_MESSAGES);
  const [draft, setDraft] = useState('');

  const launchBtnRef = useRef<HTMLButtonElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const logEndRef = useRef<HTMLDivElement | null>(null);
  const msgCounterRef = useRef(1);

  const closeDialog = (returnFocus = true) => {
    setOpen(false);
    if (returnFocus) {
      requestAnimationFrame(() => {
        launchBtnRef.current?.focus();
      });
    }
  };

  // Focus input on open and close cleanly on Escape
  useEffect(() => {
    if (!open) return;
    requestAnimationFrame(() => inputRef.current?.focus());

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeDialog(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  // Keep latest message scrolled into view inside the log
  useEffect(() => {
    if (!open) return;
    logEndRef.current?.scrollIntoView({ block: 'nearest' });
  }, [messages, open]);

  const sendQuestion = (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed) return;
    const userId = `u-${msgCounterRef.current++}`;
    const botId = `b-${msgCounterRef.current++}`;
    const reply = buildSampleWasteReply(trimmed);
    setMessages((prev) => [
      ...prev,
      { id: userId, sender: 'user', text: trimmed },
      { id: botId, sender: 'bot', text: reply },
    ]);
    setDraft('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendQuestion(draft);
    inputRef.current?.focus();
  };

  const handleToggleLauncher = () => {
    if (open) {
      closeDialog(true);
    } else {
      setOpen(true);
    }
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-50">
      {/* One-line speech bubble directly above the 64px launch button */}
      {!open && !bubbleDismissed && (
        <div
          data-testid="chat-speech-bubble"
          className="pointer-events-auto fixed right-6 bottom-[102px] flex items-center rounded-2xl border border-line-strong bg-surface-1 pl-4 pr-1 shadow-lg text-ink-1"
        >
          <span className="whitespace-nowrap py-2.5 text-sm font-medium text-ink-1">
            Ask us about trash pickup here
          </span>
          <button
            type="button"
            onClick={() => setBubbleDismissed(true)}
            aria-label="Dismiss chat prompt"
            className="ml-1 inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-ink-2 hover:text-ink-1 hover:bg-surface-2 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#165144] dark:focus-visible:outline-[#41B784]"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          {/* Speech bubble tail pointing to the 64px round button below */}
          <span
            aria-hidden="true"
            className="absolute -bottom-[7px] right-6 h-3.5 w-3.5 rotate-45 border-r border-b border-line-strong bg-surface-1"
          />
        </div>
      )}

      {/* 360px chat window anchored at bottom right above the launcher */}
      {open && (
        <div
          id={DIALOG_ID}
          role="dialog"
          aria-labelledby={TITLE_ID}
          aria-modal="false"
          data-testid="chat-dialog"
          className="pointer-events-auto fixed right-6 bottom-[102px] flex w-[360px] max-w-[calc(100vw-3rem)] max-h-[min(560px,calc(100vh-132px))] flex-col overflow-hidden rounded-2xl border border-line-strong bg-surface-1 text-ink-1 shadow-2xl"
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-2 border-b border-line bg-surface-2 px-4 py-2.5">
            <div className="min-w-0">
              <h2
                id={TITLE_ID}
                className="font-display text-base/[1.3] font-bold text-ink-1 truncate"
              >
                Trash Pickup Chat
              </h2>
              <p className="text-xs text-ink-3 truncate">
                {SAMPLE_STAFF_CONTACT.city} · Automated guide
              </p>
            </div>
            <button
              type="button"
              onClick={() => closeDialog(true)}
              aria-label="Close chat"
              className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl text-ink-2 hover:text-ink-1 hover:bg-canvas transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#165144] dark:focus-visible:outline-[#41B784]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {/* Mandatory automated / accuracy / no-PII / staff-contact notice */}
          <div className="border-b border-line bg-canvas px-4 py-2.5 text-xs text-ink-2 leading-relaxed flex items-start gap-2">
            <Info
              className="h-4 w-4 shrink-0 text-[#165144] dark:text-[#41B784] mt-0.5"
              aria-hidden="true"
            />
            <p>
              Answers are automatic and can be wrong. Do not enter personal information. To reach a
              staff member, call{' '}
              <span className="font-mono font-semibold text-ink-1">{SAMPLE_STAFF_CONTACT.phone}</span>{' '}
              ({SAMPLE_STAFF_CONTACT.hours}) or email{' '}
              <a
                href={`mailto:${SAMPLE_STAFF_CONTACT.email}`}
                className="font-medium text-[#165144] dark:text-[#41B784] underline underline-offset-2"
              >
                {SAMPLE_STAFF_CONTACT.email}
              </a>
              .
            </p>
          </div>

          {/* Conversation log with aria-live */}
          <div
            role="log"
            aria-live="polite"
            aria-relevant="additions text"
            aria-label="Chat conversation"
            className="flex-1 overflow-y-auto px-4 py-3.5 space-y-3 bg-canvas/50"
          >
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs sm:text-[13px] leading-relaxed ${
                    msg.sender === 'user'
                      ? 'bg-[#165144] text-white dark:bg-[#41B784] dark:text-[#0B1612] rounded-br-md'
                      : 'border border-line bg-surface-1 text-ink-1 rounded-bl-md'
                  }`}
                >
                  {msg.text}
                </div>
              </div>
            ))}

            {/* Suggested questions */}
            <div className="pt-1 space-y-1.5" aria-label="Suggested questions">
              <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-3">
                Suggested questions
              </p>
              <div className="flex flex-col gap-1.5">
                {SAMPLE_SUGGESTED_QUESTIONS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => sendQuestion(q)}
                    className="min-h-[44px] w-full rounded-xl border border-line-strong bg-surface-1 hover:bg-surface-2 px-3 py-2 text-left text-xs font-medium text-ink-1 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#165144] dark:focus-visible:outline-[#41B784]"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
            <div ref={logEndRef} />
          </div>

          {/* Input form */}
          <form
            onSubmit={handleSubmit}
            className="border-t border-line bg-surface-1 p-3 flex items-center gap-2"
          >
            <label htmlFor="waste-chat-input" className="sr-only">
              Ask a question about trash pickup
            </label>
            <input
              ref={inputRef}
              id="waste-chat-input"
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Ask about pickup (no personal info)…"
              className="min-h-[44px] min-w-0 flex-1 rounded-xl border border-line-strong bg-canvas px-3 text-sm text-ink-1 placeholder:text-ink-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#165144] dark:focus-visible:outline-[#41B784]"
            />
            <button
              type="submit"
              aria-label="Send message"
              className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl bg-[#165144] hover:bg-[#103d33] dark:bg-[#41B784] dark:hover:bg-[#52c693] text-white dark:text-[#0B1612] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#165144] dark:focus-visible:outline-[#41B784]"
            >
              <Send className="h-4 w-4" aria-hidden="true" />
            </button>
          </form>
        </div>
      )}

      {/* Round 64px launch button fixed 24px from bottom and right edges */}
      <button
        ref={launchBtnRef}
        type="button"
        onClick={handleToggleLauncher}
        aria-label="Ask a question in chat"
        aria-expanded={open}
        aria-controls={DIALOG_ID}
        data-testid="chat-launch-button"
        className="pointer-events-auto fixed right-6 bottom-6 inline-flex h-16 w-16 items-center justify-center rounded-full bg-[#165144] hover:bg-[#103d33] dark:bg-[#41B784] dark:hover:bg-[#52c693] text-white dark:text-[#0B1612] shadow-xl transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#165144] dark:focus-visible:outline-[#41B784]"
      >
        <MessageCircle className="h-7 w-7" aria-hidden="true" />
      </button>
    </div>
  );
}
