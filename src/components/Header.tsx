import React from 'react';

interface HeaderProps {
  turnCount: number;
  maxTurns: number;
  hintCount: number;
  maxHints: number;
  status: 'active' | 'solved' | 'revealed';
}

export const Header: React.FC<HeaderProps> = ({
  turnCount,
  maxTurns,
  hintCount,
  maxHints,
  status,
}) => {
  const displayTurn = status === 'active' ? Math.min(turnCount + 1, maxTurns) : turnCount;
  const progressPercent =
    status === 'active'
      ? Math.round((turnCount / maxTurns) * 100)
      : 100;

  return (
    <header className="bb-header">
      <div className="bb-header-inner">
        <div className="bb-brand">
          <div className="bb-logo" aria-hidden="true">
            <svg width="28" height="28" viewBox="0 0 32 32" fill="none">
              <rect width="32" height="32" rx="9" fill="#4F46E5" />
              <rect x="5.5" y="12" width="5.5" height="8" rx="1.75" fill="#C7D2FE" />
              <rect x="13.25" y="8.5" width="5.5" height="15" rx="1.75" fill="#FFFFFF" />
              <rect x="21" y="12" width="5.5" height="8" rx="1.75" fill="#C7D2FE" />
            </svg>
          </div>
          <div>
            <h1 className="bb-title">Binary Buddy</h1>
            <p className="bb-subtitle">Guided Binary Search Coach</p>
          </div>
        </div>

        <div className="bb-progress-group" aria-label="Session progress">
          <div className="bb-progress-meta">
            <span className="bb-turn-badge">
              {status === 'active'
                ? `Turn ${displayTurn} of ${maxTurns}`
                : status === 'solved'
                  ? `Solved in ${turnCount} ${turnCount === 1 ? 'turn' : 'turns'}`
                  : 'Solution revealed'}
            </span>
            <span className="bb-hint-pill">
              Hints {hintCount}/{maxHints}
            </span>
          </div>

          <div
            className="bb-progress-track"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={maxTurns}
            aria-valuenow={turnCount}
            aria-label={`Turn progress: ${turnCount} of ${maxTurns} turns used`}
          >
            <div
              className="bb-progress-fill"
              style={{ width: `${progressPercent}%` }}
            />
          </div>

          <div className="bb-step-dots" aria-hidden="true">
            {Array.from({ length: maxTurns }, (_, i) => {
              const stepNum = i + 1;
              const isDone = stepNum <= turnCount || status !== 'active';
              const isCurrent = status === 'active' && stepNum === turnCount + 1;
              return (
                <span
                  key={stepNum}
                  className={`bb-dot ${isDone ? 'is-done' : ''} ${isCurrent ? 'is-current' : ''}`}
                />
              );
            })}
          </div>
        </div>
      </div>
    </header>
  );
};
