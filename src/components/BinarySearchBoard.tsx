import React, { useEffect, useState } from 'react';
import { CheckCircle2, Crosshair, Pencil, RotateCcw, X } from 'lucide-react';
import { BoardState, SearchStep } from '../types';

interface BinarySearchBoardProps {
  array: number[];
  target: number;
  isCustomProblem?: boolean;
  boardState: BoardState;
  status: 'active' | 'solved' | 'revealed';
  workedSteps?: SearchStep[];
  foundIndex?: number | null;
  checksCount?: number;
  checkedIndices?: number[];
  isLoading: boolean;
  onSetProblem: (array: number[], target: number) => Promise<void>;
  onResetDefaultProblem: () => Promise<void>;
}

export const BinarySearchBoard: React.FC<BinarySearchBoardProps> = ({
  array,
  target,
  isCustomProblem,
  boardState,
  status,
  workedSteps,
  foundIndex,
  checksCount,
  checkedIndices,
  isLoading,
  onSetProblem,
  onResetDefaultProblem,
}) => {
  const [selectedStepIdx, setSelectedStepIdx] = useState<number | null>(null);
  const [isEditingProblem, setIsEditingProblem] = useState(false);
  const [arrayInput, setArrayInput] = useState(array.join(', '));
  const [targetInput, setTargetInput] = useState(String(target));
  const [problemError, setProblemError] = useState<string | null>(null);

  useEffect(() => {
    setArrayInput(array.join(', '));
    setTargetInput(String(target));
  }, [array, target]);

  useEffect(() => {
    if (status === 'active') {
      setSelectedStepIdx(null);
    } else if (workedSteps && workedSteps.length > 0) {
      setSelectedStepIdx(workedSteps.length);
    }
  }, [status, workedSteps]);

  const handleApplyProblem = async (e: React.FormEvent) => {
    e.preventDefault();
    setProblemError(null);

    const parts = arrayInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    if (parts.length < 3 || parts.length > 15) {
      setProblemError('Enter between 3 and 15 comma-separated integers.');
      return;
    }

    const parsed = parts.map((p) => Number(p));
    if (parsed.some((n) => !Number.isInteger(n))) {
      setProblemError('All array values must be whole integers.');
      return;
    }

    for (let i = 1; i < parsed.length; i++) {
      if (parsed[i] <= parsed[i - 1]) {
        setProblemError('Values must be sorted in strictly ascending order.');
        return;
      }
    }

    const parsedTarget = Number(targetInput.trim());
    if (!Number.isInteger(parsedTarget)) {
      setProblemError('Target must be a whole integer.');
      return;
    }

    try {
      await onSetProblem(parsed, parsedTarget);
      setIsEditingProblem(false);
    } catch (err) {
      setProblemError(err instanceof Error ? err.message : 'Failed to update problem.');
    }
  };

  const activeBoard: BoardState = (() => {
    if (
      status === 'active' ||
      !workedSteps ||
      selectedStepIdx === null ||
      selectedStepIdx >= workedSteps.length
    ) {
      return boardState;
    }
    const step = workedSteps[selectedStepIdx];
    const priorChecked = workedSteps.slice(0, selectedStepIdx + 1).map((s) => s.mid);
    const priorDiscarded = workedSteps
      .slice(0, selectedStepIdx)
      .flatMap((s) => s.discardedIndices);

    return {
      low: step.low,
      high: step.high,
      mid: step.mid,
      checkedIndices: priorChecked,
      discardedIndices: priorDiscarded,
      foundIndex: foundIndex !== undefined && step.mid === foundIndex ? foundIndex : null,
    };
  })();

  const currentStepInfo =
    status !== 'active' &&
    workedSteps &&
    selectedStepIdx !== null &&
    selectedStepIdx < workedSteps.length
      ? workedSteps[selectedStepIdx]
      : null;

  const gridCols = Math.min(Math.max(array.length, 3), 9);

  return (
    <section className="bb-card bb-board-card" aria-labelledby="board-heading">
      <div className="bb-board-header">
        <div>
          <span className="bb-eyebrow">
            Visual Binary Search Board {isCustomProblem ? '· Custom' : ''}
          </span>
          <h2 id="board-heading" className="bb-board-title">
            Find <span className="bb-target-chip">{target}</span> in the sorted array
          </h2>
        </div>

        <div className="bb-board-header-actions">
          <div className="bb-target-summary" aria-label={`Target value is ${target}`}>
            <Crosshair size={16} aria-hidden="true" />
            <span>Target: {target}</span>
          </div>
          <button
            type="button"
            className="bb-btn bb-btn-hint bb-btn-sm"
            onClick={() => {
              setProblemError(null);
              setIsEditingProblem((prev) => !prev);
            }}
            aria-expanded={isEditingProblem}
            disabled={isLoading}
          >
            {isEditingProblem ? (
              <>
                <X size={14} aria-hidden="true" />
                Close editor
              </>
            ) : (
              <>
                <Pencil size={14} aria-hidden="true" />
                Edit problem
              </>
            )}
          </button>
        </div>
      </div>

      {/* Custom problem editor */}
      {isEditingProblem && (
        <form className="bb-problem-editor" onSubmit={handleApplyProblem}>
          <div className="bb-problem-editor-head">
            <span className="bb-problem-editor-title">Set a Custom Binary Search Problem</span>
            {isCustomProblem && (
              <button
                type="button"
                className="bb-link-btn"
                onClick={async () => {
                  setProblemError(null);
                  await onResetDefaultProblem();
                  setIsEditingProblem(false);
                }}
                disabled={isLoading}
              >
                Reset to default (31)
              </button>
            )}
          </div>

          <div className="bb-problem-fields">
            <label className="bb-field">
              <span>Sorted array (3–15 integers, comma-separated)</span>
              <input
                type="text"
                value={arrayInput}
                onChange={(e) => setArrayInput(e.target.value)}
                placeholder="e.g. 2, 5, 9, 14, 20, 27, 35"
                disabled={isLoading}
              />
            </label>
            <label className="bb-field bb-field-target">
              <span>Target</span>
              <input
                type="number"
                value={targetInput}
                onChange={(e) => setTargetInput(e.target.value)}
                disabled={isLoading}
              />
            </label>
          </div>

          <div className="bb-preset-row">
            <span className="bb-preset-label">Presets:</span>
            <button
              type="button"
              className="bb-chip-btn"
              onClick={() => {
                setArrayInput('3, 8, 12, 17, 23, 31, 38, 42, 56');
                setTargetInput('31');
                setProblemError(null);
              }}
            >
              Default (find 31)
            </button>
            <button
              type="button"
              className="bb-chip-btn"
              onClick={() => {
                setArrayInput('4, 10, 16, 22, 29, 34, 41');
                setTargetInput('20');
                setProblemError(null);
              }}
            >
              Missing target (20)
            </button>
            <button
              type="button"
              className="bb-chip-btn"
              onClick={() => {
                setArrayInput('5, 11, 18, 25, 33, 40, 48, 55');
                setTargetInput('11');
                setProblemError(null);
              }}
            >
              Left-half target (11)
            </button>
          </div>

          {problemError && (
            <p className="bb-problem-error" role="alert">
              {problemError}
            </p>
          )}

          <div className="bb-problem-actions">
            <button type="submit" className="bb-btn bb-btn-primary bb-btn-sm" disabled={isLoading}>
              Apply problem
            </button>
          </div>
        </form>
      )}

      {/* Prompt checklist always visible */}
      <div className="bb-checklist-box">
        <p className="bb-checklist-heading">In your explanation, cover:</p>
        <ul className="bb-checklist">
          <li>Starting <code>low</code> and <code>high</code> indexes</li>
          <li>Middle index and value checked in each step</li>
          <li>How the search range changes after each check</li>
          <li>Final index (or not found) and total number of checks</li>
        </ul>
      </div>

      {/* Array tiles */}
      <div
        className="bb-array-grid"
        style={{ '--bb-cols': gridCols } as React.CSSProperties}
        role="group"
        aria-label={`Sorted array of ${array.length} elements`}
      >
        {array.map((value, index) => {
          const isLow = activeBoard.low === index;
          const isHigh = activeBoard.high === index;
          const isMid = activeBoard.mid === index;
          const isDiscarded = activeBoard.discardedIndices.includes(index);
          const isChecked = activeBoard.checkedIndices.includes(index);
          const isFound = activeBoard.foundIndex === index;
          const isInRange = index >= activeBoard.low && index <= activeBoard.high && !isDiscarded;

          const stateClasses = [
            'bb-tile',
            isFound ? 'is-found' : '',
            isMid && !isFound ? 'is-mid' : '',
            isChecked && !isMid && !isFound ? 'is-checked' : '',
            isDiscarded ? 'is-discarded' : '',
            isInRange && !isMid && !isFound ? 'is-active-range' : '',
          ]
            .filter(Boolean)
            .join(' ');

          const pointerTags: string[] = [];
          if (isLow) pointerTags.push('low');
          if (isMid) pointerTags.push('mid');
          if (isHigh) pointerTags.push('high');

          return (
            <div
              key={index}
              className={stateClasses}
              aria-label={`Index ${index}, value ${value}${
                pointerTags.length ? `, ${pointerTags.join(' and ')}` : ''
              }${isFound ? ', target found' : isDiscarded ? ', discarded' : isChecked ? ', checked' : ''}`}
            >
              <div className="bb-tile-pointers" aria-hidden="true">
                {isLow && <span className="bb-ptr bb-ptr-low">low</span>}
                {isMid && <span className="bb-ptr bb-ptr-mid">mid</span>}
                {isHigh && <span className="bb-ptr bb-ptr-high">high</span>}
              </div>

              <div className="bb-tile-box">
                <span className="bb-tile-value">{value}</span>
                {isFound && (
                  <CheckCircle2
                    size={14}
                    className="bb-tile-found-icon"
                    aria-hidden="true"
                  />
                )}
              </div>

              <span className="bb-tile-index">idx {index}</span>
            </div>
          );
        })}
      </div>

      {/* Legend */}
      <div className="bb-legend" aria-label="Board color legend">
        <span className="bb-legend-item">
          <span className="bb-swatch swatch-active" /> Active range
        </span>
        <span className="bb-legend-item">
          <span className="bb-swatch swatch-mid" /> Current mid
        </span>
        <span className="bb-legend-item">
          <span className="bb-swatch swatch-checked" /> Checked
        </span>
        <span className="bb-legend-item">
          <span className="bb-swatch swatch-discarded" /> Discarded
        </span>
        <span className="bb-legend-item">
          <span className="bb-swatch swatch-found" /> Found
        </span>
      </div>

      {/* Step-by-step replay controls once run finishes */}
      {status !== 'active' && workedSteps && workedSteps.length > 0 && (
        <div className="bb-step-replay" aria-label="Trace step inspector">
          <div className="bb-step-replay-header">
            <span className="bb-step-replay-title">Trace Step Replay</span>
            <div className="bb-step-pills" role="tablist" aria-label="Select search step">
              {workedSteps.map((step, idx) => (
                <button
                  key={step.stepNumber}
                  type="button"
                  role="tab"
                  aria-selected={selectedStepIdx === idx}
                  className={`bb-step-pill ${selectedStepIdx === idx ? 'is-selected' : ''}`}
                  onClick={() => setSelectedStepIdx(idx)}
                >
                  Check {step.stepNumber}
                </button>
              ))}
              <button
                type="button"
                role="tab"
                aria-selected={selectedStepIdx === workedSteps.length}
                className={`bb-step-pill ${selectedStepIdx === workedSteps.length ? 'is-selected' : ''}`}
                onClick={() => setSelectedStepIdx(workedSteps.length)}
              >
                <RotateCcw size={12} aria-hidden="true" />
                Final
              </button>
            </div>
          </div>

          <div className="bb-step-detail" aria-live="polite">
            {currentStepInfo ? (
              <p>
                <strong>Check {currentStepInfo.stepNumber}:</strong>{' '}
                <code>low = {currentStepInfo.low}</code>, <code>high = {currentStepInfo.high}</code>{' '}
                → <code>mid = {currentStepInfo.mid}</code> (value{' '}
                <strong>{currentStepInfo.midValue}</strong>, <code>{currentStepInfo.comparison}</code>).{' '}
                {currentStepInfo.nextRangeNote}
              </p>
            ) : (
              <p>
                <strong>Summary:</strong> Checked indexes{' '}
                <strong>{(checkedIndices ?? []).join(', ')}</strong> and{' '}
                {foundIndex !== null && foundIndex !== undefined ? (
                  <>
                    found <strong>{target}</strong> at <strong>index {foundIndex}</strong>
                  </>
                ) : (
                  <>
                    concluded <strong>{target}</strong> is <strong>not in the array</strong>
                  </>
                )}{' '}
                after <strong>{checksCount ?? workedSteps.length}</strong>{' '}
                {(checksCount ?? workedSteps.length) === 1 ? 'check' : 'checks'}.
              </p>
            )}
          </div>
        </div>
      )}
    </section>
  );
};
