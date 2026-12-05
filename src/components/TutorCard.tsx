import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Award,
  BookOpen,
  Eye,
  Lightbulb,
  RefreshCw,
  Send,
  Sparkles,
} from 'lucide-react';
import { ChatMessage, UnderstandingLabel } from '../types';

interface TutorCardProps {
  messages: ChatMessage[];
  status: 'active' | 'solved' | 'revealed';
  turnCount: number;
  maxTurns: number;
  hintCount: number;
  maxHints: number;
  arrayLength: number;
  target: number;
  understandingLabel: UnderstandingLabel | null;
  evidence: string | null;
  nextStep: string | null;
  isLoading: boolean;
  error: string | null;
  onSendMessage: (message: string) => void;
  onRequestHint: () => void;
  onRevealSolution: () => void;
  onStartNewRun: () => void;
}

function renderFormattedLine(line: string, lineKey: string): React.ReactNode {
  const tokens = line.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return (
    <React.Fragment key={lineKey}>
      {tokens.map((token, idx) => {
        if (token.startsWith('**') && token.endsWith('**')) {
          return <strong key={idx}>{token.slice(2, -2)}</strong>;
        }
        if (token.startsWith('`') && token.endsWith('`')) {
          return <code key={idx}>{token.slice(1, -1)}</code>;
        }
        return <React.Fragment key={idx}>{token}</React.Fragment>;
      })}
    </React.Fragment>
  );
}

function renderMessageContent(content: string): React.ReactNode {
  const lines = content.split('\n');
  return lines.map((line, i) => (
    <React.Fragment key={i}>
      {renderFormattedLine(line, `line-${i}`)}
      {i < lines.length - 1 && <br />}
    </React.Fragment>
  ));
}

export const TutorCard: React.FC<TutorCardProps> = ({
  messages,
  status,
  turnCount,
  maxTurns,
  hintCount,
  maxHints,
  arrayLength,
  target,
  understandingLabel,
  evidence,
  nextStep,
  isLoading,
  error,
  onSendMessage,
  onRequestHint,
  onRevealSolution,
  onStartNewRun,
}) => {
  const [draft, setDraft] = useState('');
  const [isSlowLoading, setIsSlowLoading] = useState(false);
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const summaryRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages, status]);

  useEffect(() => {
    if (!isLoading) {
      setIsSlowLoading(false);
      return;
    }
    const timer = setTimeout(() => setIsSlowLoading(true), 5000);
    return () => clearTimeout(timer);
  }, [isLoading]);

  useEffect(() => {
    if (status !== 'active') {
      summaryRef.current?.focus();
    }
  }, [status]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading || status !== 'active') return;
    const trimmed = draft.trim();
    if (!trimmed) {
      onSendMessage('');
      return;
    }
    onSendMessage(trimmed);
    setDraft('');
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    }
  };

  const applyPromptTemplate = (template: string) => {
    setDraft(template);
    textareaRef.current?.focus();
  };

  const hintsRemaining = Math.max(0, maxHints - hintCount);

  const labelToneClass =
    understandingLabel === 'Demonstrated Understanding'
      ? 'label-demonstrated'
      : understandingLabel === 'Developing'
        ? 'label-developing'
        : 'label-getting-started';

  const lastIdx = arrayLength - 1;
  const promptTemplates = [
    {
      label: 'Start bounds',
      text: `Start with low = 0 and high = ${lastIdx}. The first middle index is `,
    },
    {
      label: 'Step-by-step template',
      text: `Start: low = 0, high = ${lastIdx}.\nCheck 1: mid = , value = , so .\nCheck 2: mid = , value = , so .\nFinal: found ${target} at index ___ in ___ checks.`,
    },
    {
      label: 'Ask for guidance',
      text: `I'm not sure how to pick the first middle index for target ${target}. Can you guide me?`,
    },
  ];

  return (
    <section className="bb-card bb-tutor-card" aria-labelledby="tutor-heading">
      <div className="bb-tutor-header">
        <div className="bb-tutor-identity">
          <div className="bb-tutor-avatar" aria-hidden="true">
            <Sparkles size={18} />
          </div>
          <div>
            <h2 id="tutor-heading" className="bb-tutor-title">
              Coach Conversation
            </h2>
            <p className="bb-tutor-caption">
              Explain your trace step by step ({maxTurns - turnCount}{' '}
              {maxTurns - turnCount === 1 ? 'turn' : 'turns'} remaining)
            </p>
          </div>
        </div>

        <div className="bb-header-actions">
          {status === 'active' ? (
            <>
              <button
                type="button"
                className="bb-btn bb-btn-hint"
                onClick={onRequestHint}
                disabled={isLoading || hintsRemaining === 0}
                title={
                  hintsRemaining > 0
                    ? `Get a guided hint (${hintsRemaining} left)`
                    : 'All hints used for this run'
                }
              >
                <Lightbulb size={15} aria-hidden="true" />
                {hintsRemaining > 0 ? `Get hint (${hintsRemaining})` : 'No hints left'}
              </button>
              <button
                type="button"
                className="bb-btn bb-btn-secondary"
                onClick={onRevealSolution}
                disabled={isLoading}
              >
                <Eye size={15} aria-hidden="true" />
                Show solution
              </button>
            </>
          ) : (
            <button
              type="button"
              className="bb-btn bb-btn-primary"
              onClick={onStartNewRun}
              disabled={isLoading}
            >
              <RefreshCw size={15} aria-hidden="true" />
              Start new run
            </button>
          )}
        </div>
      </div>

      {/* Chat message list */}
      <div
        className="bb-chat-scroll"
        role="log"
        aria-live="polite"
        aria-label="Tutoring conversation"
      >
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`bb-msg-row ${msg.role === 'learner' ? 'is-learner' : 'is-tutor'}`}
          >
            <div className={`bb-msg-bubble ${msg.role === 'learner' ? 'is-learner' : 'is-tutor'}`}>
              <div className="bb-msg-meta">
                <span className="bb-msg-sender">
                  {msg.role === 'tutor' ? 'Binary Buddy' : 'You'}
                </span>
                {msg.isFallback && (
                  <span
                    className="bb-fallback-chip"
                    title="Generated by offline fallback because AI service was unavailable"
                  >
                    <AlertTriangle size={11} aria-hidden="true" />
                    Offline fallback
                  </span>
                )}
              </div>
              <div className="bb-msg-text">{renderMessageContent(msg.content)}</div>
            </div>
          </div>
        ))}

        {isLoading && (
          <div className="bb-msg-row is-tutor">
            <div className="bb-msg-bubble is-tutor is-thinking" aria-label="Binary Buddy is thinking">
              <span className="bb-typing-dots">
                <span />
                <span />
                <span />
              </span>
              <span className="bb-thinking-text">
                {isSlowLoading ? 'Still thinking…' : 'Reviewing your explanation…'}
              </span>
            </div>
          </div>
        )}

        <div ref={chatEndRef} />
      </div>

      {/* Outcome Summary Card when run ends */}
      {status !== 'active' && understandingLabel && (
        <div
          ref={summaryRef}
          tabIndex={-1}
          className={`bb-summary-card ${status === 'solved' ? 'is-success-calm' : ''}`}
          role="region"
          aria-label="Session summary and understanding assessment"
        >
          <div className="bb-summary-top">
            <span className={`bb-understanding-badge ${labelToneClass}`}>
              <Award size={15} aria-hidden="true" />
              {understandingLabel}
            </span>
          </div>

          {evidence && (
            <p className="bb-summary-evidence">
              <strong>Evidence:</strong> {evidence}
            </p>
          )}

          {nextStep && (
            <p className="bb-summary-next">
              <BookOpen size={14} aria-hidden="true" />
              <span>
                <strong>Next step:</strong> {nextStep}
              </span>
            </p>
          )}
        </div>
      )}

      {error && (
        <div className="bb-error-banner" role="alert">
          <AlertTriangle size={15} aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {/* Input area */}
      {status === 'active' ? (
        <form className="bb-composer" onSubmit={handleSubmit}>
          <div className="bb-prompt-bar" aria-label="Quick prompt starters">
            <span className="bb-prompt-bar-label">Prompts:</span>
            {promptTemplates.map((pt) => (
              <button
                key={pt.label}
                type="button"
                className="bb-chip-btn"
                onClick={() => applyPromptTemplate(pt.text)}
                disabled={isLoading}
              >
                {pt.label}
              </button>
            ))}
          </div>

          <label htmlFor="learner-input" className="bb-sr-only">
            Your Binary Search explanation
          </label>
          <textarea
            id="learner-input"
            ref={textareaRef}
            className="bb-textarea"
            rows={3}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Explain starting low & high, each mid index and value checked, how the range changes, and the final index & check count…"
            disabled={isLoading}
            maxLength={2000}
          />
          <div className="bb-composer-footer">
            <span className="bb-composer-hint">
              Press <kbd>Enter</kbd> to send, <kbd>Shift</kbd>+<kbd>Enter</kbd> for new line
            </span>
            <button
              type="submit"
              className="bb-btn bb-btn-primary"
              disabled={isLoading}
            >
              <Send size={15} aria-hidden="true" />
              Send
            </button>
          </div>
        </form>
      ) : (
        <div className="bb-ended-footer">
          <p>This run is complete. Start a new run anytime to practice again.</p>
          <button
            type="button"
            className="bb-btn bb-btn-primary"
            onClick={() => {
              onStartNewRun();
              setTimeout(() => textareaRef.current?.focus(), 50);
            }}
          >
            <RefreshCw size={15} aria-hidden="true" />
            Start new run
          </button>
        </div>
      )}
    </section>
  );
};
