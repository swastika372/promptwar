export const PROBLEM_ARRAY: number[] = [3, 8, 12, 17, 23, 31, 38, 42, 56];
export const PROBLEM_TARGET = 31;

export const MAX_TURNS = 3;
export const MAX_HINTS = 2;

export type UnderstandingLabel =
  | 'Demonstrated Understanding'
  | 'Developing'
  | 'Getting Started';

export interface SearchStep {
  stepNumber: number;
  low: number;
  high: number;
  mid: number;
  midValue: number;
  comparison: string;
  nextRangeNote: string;
  discardedIndices: number[];
}

export interface BinarySearchTrace {
  array: number[];
  target: number;
  steps: SearchStep[];
  foundIndex: number | null;
  checksCount: number;
  checkedIndices: number[];
  discardedIndices: number[];
  workedSolutionText: string;
  conceptNotesForProblem: string;
}

export const BINARY_SEARCH_CONCEPT_NOTES = `
BINARY SEARCH CONCEPT NOTES (SOLE TEACHING SOURCE):
1. Precondition: Binary Search works on a sorted array by repeatedly dividing the search range in half.
2. Initial bounds: Start with low = 0 (first index) and high = array.length - 1 (last index).
3. Middle index formula: Compute mid = Math.floor((low + high) / 2) (integer division rounding down).
4. Compare arr[mid] with target:
   - If arr[mid] === target: Target is found at index mid. Stop searching.
   - If arr[mid] < target: The target cannot be in the left half or at mid, so discard indexes <= mid by setting low = mid + 1.
   - If arr[mid] > target: The target cannot be in the right half or at mid, so discard indexes >= mid by setting high = mid - 1.
5. Loop condition: Repeat while low <= high, counting each middle inspection as 1 check. If low > high, the target is not in the array.
`.trim();

export function computeBinarySearchTrace(array: number[], target: number): BinarySearchTrace {
  const steps: SearchStep[] = [];
  const checkedIndices: number[] = [];
  const allDiscarded = new Set<number>();

  let low = 0;
  let high = array.length - 1;
  let foundIndex: number | null = null;
  let stepNumber = 1;

  while (low <= high) {
    const mid = Math.floor((low + high) / 2);
    const midValue = array[mid];
    checkedIndices.push(mid);

    if (midValue === target) {
      foundIndex = mid;
      steps.push({
        stepNumber,
        low,
        high,
        mid,
        midValue,
        comparison: `${midValue} == ${target}`,
        nextRangeNote: `Match found at index ${mid} after ${stepNumber} ${stepNumber === 1 ? 'check' : 'checks'}!`,
        discardedIndices: [],
      });
      break;
    } else if (midValue < target) {
      const discarded: number[] = [];
      for (let i = low; i <= mid; i++) {
        discarded.push(i);
        allDiscarded.add(i);
      }
      const nextLow = mid + 1;
      steps.push({
        stepNumber,
        low,
        high,
        mid,
        midValue,
        comparison: `${midValue} < ${target}`,
        nextRangeNote: `Target ${target} is greater than ${midValue}, so discard indexes ${low}–${mid} and set low = ${nextLow}.`,
        discardedIndices: discarded,
      });
      low = nextLow;
    } else {
      const discarded: number[] = [];
      for (let i = mid; i <= high; i++) {
        discarded.push(i);
        allDiscarded.add(i);
      }
      const nextHigh = mid - 1;
      steps.push({
        stepNumber,
        low,
        high,
        mid,
        midValue,
        comparison: `${midValue} > ${target}`,
        nextRangeNote: `Target ${target} is less than ${midValue}, so discard indexes ${mid}–${high} and set high = ${nextHigh}.`,
        discardedIndices: discarded,
      });
      high = nextHigh;
    }
    stepNumber += 1;
  }

  const checksCount = steps.length;
  const arrayStr = `[${array.join(', ')}]`;
  const stepLines = steps.map((s) => {
    return `${s.stepNumber + 1}. **Check ${s.stepNumber}:** \`low = ${s.low}\`, \`high = ${s.high}\` → \`mid = floor((${s.low} + ${s.high}) / 2) = ${s.mid}\` → value is **${s.midValue}**. ${s.nextRangeNote}`;
  });

  const resultLine =
    foundIndex !== null
      ? `**Result:** Found **${target}** at **index ${foundIndex}** after **${checksCount} ${checksCount === 1 ? 'check' : 'checks'}** (checking indexes **${checkedIndices.join(', ')}**).`
      : `**Result:** **${target}** is **not in the array** (\`low > high\`) after **${checksCount} ${checksCount === 1 ? 'check' : 'checks'}** (checking indexes **${checkedIndices.join(', ')}**).`;

  const workedSolutionText = [
    `Here is the complete worked solution for finding **${target}** in \`${arrayStr}\`:`,
    '',
    `1. **Start:** \`low = 0\`, \`high = ${array.length - 1}\`.`,
    ...stepLines,
    '',
    resultLine,
  ].join('\n');

  const conceptNotesForProblem = `${BINARY_SEARCH_CONCEPT_NOTES}

WORKED SOLUTION FOR THIS EXERCISE (Target = ${target} in ${arrayStr}):
- Start: low = 0, high = ${array.length - 1}.
${steps.map((s) => `- Check ${s.stepNumber}: low = ${s.low}, high = ${s.high} -> mid = ${s.mid} (value ${s.midValue}, ${s.comparison}). ${s.nextRangeNote}`).join('\n')}
- ${foundIndex !== null ? `Result: ${target} is found at index ${foundIndex} after ${checksCount} checks (indexes checked: ${checkedIndices.join(', ')}).` : `Result: ${target} is not in the array after ${checksCount} checks (indexes checked: ${checkedIndices.join(', ')}).`}`;

  return {
    array,
    target,
    steps,
    foundIndex,
    checksCount,
    checkedIndices,
    discardedIndices: Array.from(allDiscarded).sort((a, b) => a - b),
    workedSolutionText,
    conceptNotesForProblem,
  };
}

export const DEFAULT_TRACE = computeBinarySearchTrace(PROBLEM_ARRAY, PROBLEM_TARGET);
export const WORKED_STEPS = DEFAULT_TRACE.steps;
export const WORKED_SOLUTION_TEXT = DEFAULT_TRACE.workedSolutionText;
