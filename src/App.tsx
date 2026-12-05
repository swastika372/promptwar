import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { BinarySearchBoard } from './components/BinarySearchBoard';
import { Header } from './components/Header';
import { TutorCard } from './components/TutorCard';
import { SessionResponse } from './types';

export default function App() {
  const [data, setData] = useState<SessionResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [initError, setInitError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const createNewSession = useCallback(async () => {
    setIsLoading(true);
    setInitError(null);
    setActionError(null);
    try {
      const res = await fetch('/api/session', { method: 'POST' });
      if (!res.ok) throw new Error('Could not start tutoring session.');
      const json = (await res.json()) as SessionResponse;
      setData(json);
    } catch (err) {
      setInitError(
        err instanceof Error ? err.message : 'Unable to connect to Binary Buddy server.',
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    createNewSession();
  }, [createNewSession]);

  const handleSendMessage = async (message: string) => {
    if (!data) return;
    setIsLoading(true);
    setActionError(null);
    const turnId = crypto.randomUUID();
    try {
      const res = await fetch(`/api/session/${data.session.id}/message`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(data.token ? { 'X-Session-Token': data.token } : {}),
        },
        body: JSON.stringify({ message, turnId }),
      });
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        throw new Error(errBody.error || 'Failed to send your explanation.');
      }
      const json = (await res.json()) as SessionResponse;
      setData(json);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Network error. Please try again.',
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleRequestHint = async () => {
    if (!data) return;
    setIsLoading(true);
    setActionError(null);
    try {
      const res = await fetch(`/api/session/${data.session.id}/hint`, {
        method: 'POST',
        headers: data.token ? { 'X-Session-Token': data.token } : undefined,
      });
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        throw new Error(errBody.error || 'Could not get a hint.');
      }
      const json = (await res.json()) as SessionResponse;
      setData(json);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Network error. Please try again.',
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleRevealSolution = async () => {
    if (!data) return;
    setIsLoading(true);
    setActionError(null);
    try {
      const res = await fetch(`/api/session/${data.session.id}/reveal`, {
        method: 'POST',
        headers: data.token ? { 'X-Session-Token': data.token } : undefined,
      });
      if (!res.ok) throw new Error('Could not reveal solution.');
      const json = (await res.json()) as SessionResponse;
      setData(json);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Network error. Please try again.',
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleStartNewRun = async () => {
    if (!data) {
      await createNewSession();
      return;
    }
    setIsLoading(true);
    setActionError(null);
    try {
      const res = await fetch(`/api/session/${data.session.id}/reset`, {
        method: 'POST',
        headers: data.token ? { 'X-Session-Token': data.token } : undefined,
      });
      if (!res.ok) throw new Error('Could not reset session.');
      const json = (await res.json()) as SessionResponse;
      setData(json);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Network error. Please try again.',
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleSetProblem = async (array: number[], target: number) => {
    if (!data) return;
    setIsLoading(true);
    setActionError(null);
    try {
      const res = await fetch(`/api/session/${data.session.id}/problem`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(data.token ? { 'X-Session-Token': data.token } : {}),
        },
        body: JSON.stringify({ array, target }),
      });
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        throw new Error(errBody.error || 'Could not update problem.');
      }
      const json = (await res.json()) as SessionResponse;
      setData(json);
    } finally {
      setIsLoading(false);
    }
  };

  const handleResetDefaultProblem = async () => {
    if (!data) return;
    setIsLoading(true);
    setActionError(null);
    try {
      const res = await fetch(`/api/session/${data.session.id}/problem`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(data.token ? { 'X-Session-Token': data.token } : {}),
        },
        body: JSON.stringify({ useDefault: true }),
      });
      if (!res.ok) throw new Error('Could not reset to default problem.');
      const json = (await res.json()) as SessionResponse;
      setData(json);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Network error. Please try again.',
      );
    } finally {
      setIsLoading(false);
    }
  };

  if (initError) {
    return (
      <div className="bb-page">
        <div className="bb-init-error" role="alert">
          <AlertTriangle size={24} aria-hidden="true" />
          <h2>Unable to reach Binary Buddy</h2>
          <p>{initError}</p>
          <button type="button" className="bb-btn bb-btn-primary" onClick={createNewSession}>
            Retry connection
          </button>
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="bb-page">
        <div className="bb-loading-screen" aria-live="polite">
          Loading Binary Buddy…
        </div>
      </div>
    );
  }

  const { session, config, aiConfigured, usedFallback } = data;
  const showFallbackNotice = !aiConfigured || session.usedFallback || usedFallback;

  return (
    <div className="bb-page">
      <Header
        turnCount={session.turnCount}
        maxTurns={config.maxTurns}
        hintCount={session.hintCount}
        maxHints={config.maxHints}
        status={session.status}
      />

      {showFallbackNotice && (
        <div className="bb-fallback-banner" role="status">
          <AlertTriangle size={15} aria-hidden="true" />
          <span>
            <strong>Offline fallback:</strong>{' '}
            {!aiConfigured
              ? 'No server GEMINI_API_KEY is configured, so Binary Buddy is using its temporary local concept-notes evaluator.'
              : 'The AI service encountered a temporary error, so Binary Buddy switched to its temporary offline fallback for this response.'}
          </span>
        </div>
      )}

      <main className="bb-main">
        <TutorCard
          messages={session.messages}
          status={session.status}
          turnCount={session.turnCount}
          maxTurns={config.maxTurns}
          hintCount={session.hintCount}
          maxHints={config.maxHints}
          arrayLength={config.array.length}
          target={config.target}
          understandingLabel={session.understandingLabel}
          evidence={session.evidence}
          nextStep={session.nextStep}
          isLoading={isLoading}
          error={actionError}
          onSendMessage={handleSendMessage}
          onRequestHint={handleRequestHint}
          onRevealSolution={handleRevealSolution}
          onStartNewRun={handleStartNewRun}
        />

        <BinarySearchBoard
          array={config.array}
          target={config.target}
          isCustomProblem={config.isCustomProblem}
          boardState={session.boardState}
          status={session.status}
          workedSteps={config.workedSteps}
          foundIndex={config.foundIndex}
          checksCount={config.checksCount}
          checkedIndices={config.checkedIndices}
          isLoading={isLoading}
          onSetProblem={handleSetProblem}
          onResetDefaultProblem={handleResetDefaultProblem}
        />
      </main>
    </div>
  );
}
