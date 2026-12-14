import type { DwellTimelineDisplayRow } from "./dwellSortingModel";

type TimelineDisplayRowWithArea = DwellTimelineDisplayRow & { areaId?: string };

export function mergeConsecutiveAreaVisits(visits: TimelineDisplayRowWithArea[]): TimelineDisplayRowWithArea[] {
  if (visits.length === 0) {
    return [];
  }

  const merged: TimelineDisplayRowWithArea[] = [];

  visits.forEach((visit) => {
    const prev = merged[merged.length - 1];
    const sameAreaAsPrevious =
      prev &&
      visit.locationKind === "area" &&
      prev.locationKind === "area" &&
      Boolean(visit.areaId) &&
      visit.areaId === prev.areaId;

    if (!sameAreaAsPrevious || !prev) {
      merged.push({ ...visit });
      return;
    }

    const combinedSamples = prev.samples + visit.samples;
    prev.endObservedAt = visit.endObservedAt;
    prev.minutesSpent += visit.minutesSpent;
    prev.latitude = (prev.latitude * prev.samples + visit.latitude * visit.samples) / combinedSamples;
    prev.longitude = (prev.longitude * prev.samples + visit.longitude * visit.samples) / combinedSamples;
    prev.samples = combinedSamples;
  });

  return merged;
}

function mergeVisitRows(
  first: TimelineDisplayRowWithArea,
  second: TimelineDisplayRowWithArea,
): TimelineDisplayRowWithArea {
  const combinedSamples = first.samples + second.samples;
  return {
    ...first,
    endObservedAt: second.endObservedAt,
    minutesSpent: first.minutesSpent + second.minutesSpent,
    samples: combinedSamples,
    latitude: (first.latitude * first.samples + second.latitude * second.samples) / combinedSamples,
    longitude: (first.longitude * first.samples + second.longitude * second.samples) / combinedSamples,
  };
}

function sharesAreaBounds(first: TimelineDisplayRowWithArea, last: TimelineDisplayRowWithArea): boolean {
  return (
    first.locationKind === "area" &&
    last.locationKind === "area" &&
    Boolean(first.areaId) &&
    first.areaId === last.areaId
  );
}

function isTransientBridge(
  middle: TimelineDisplayRowWithArea,
  areaId: string | undefined,
  transientVisitMaxMinutes: number,
): boolean {
  if (middle.locationKind === "area" && middle.areaId === areaId) {
    return false;
  }
  return middle.minutesSpent <= transientVisitMaxMinutes;
}

export function suppressTransientAreaTransitions(
  visits: TimelineDisplayRowWithArea[],
  transientVisitMaxMinutes: number,
): TimelineDisplayRowWithArea[] {
  if (visits.length < 3 || transientVisitMaxMinutes <= 0) {
    return visits;
  }

  const smoothed = visits.map((visit) => ({ ...visit }));
  let changed = true;

  while (changed) {
    changed = false;

    for (let index = 0; index <= smoothed.length - 3; index += 1) {
      const first = smoothed[index];
      const middle = smoothed[index + 1];
      const last = smoothed[index + 2];
      if (!sharesAreaBounds(first, last) || !isTransientBridge(middle, first.areaId, transientVisitMaxMinutes)) {
        continue;
      }

      const mergedFirstLast = mergeVisitRows(first, middle);
      const mergedAll = mergeVisitRows(mergedFirstLast, last);
      smoothed.splice(index, 3, mergedAll);
      changed = true;
      break;
    }
  }

  return smoothed;
}

