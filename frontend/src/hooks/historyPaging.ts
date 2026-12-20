export type HistoryPageWindow = {
  targetLimit: number;
  initialLimit: number;
  step: number;
  maxLimit: number;
};

function positiveOr(value: number, fallback: number): number {
  if (Number.isFinite(value) && value > 0) {
    return value;
  }
  return fallback;
}

export function resolveHistoryWindow(configuredTarget: number, configuredInitial: number): HistoryPageWindow {
  const targetLimit = positiveOr(configuredTarget, 3000);
  const initialLimit = Math.min(positiveOr(configuredInitial, 1000), targetLimit);
  return {
    targetLimit,
    initialLimit,
    step: Math.max(500, initialLimit),
    maxLimit: 50_000,
  };
}

export function nextHistoryLimit(
  requestedLimit: number,
  returnedPoints: number,
  totalPoints: number,
  pageWindow: HistoryPageWindow,
): number | null {
  const nextLimit = Math.min(
    pageWindow.maxLimit,
    pageWindow.targetLimit,
    Math.max(requestedLimit + pageWindow.step, returnedPoints + 1),
    totalPoints,
  );
  if (nextLimit <= requestedLimit) {
    return null;
  }
  return nextLimit;
}
