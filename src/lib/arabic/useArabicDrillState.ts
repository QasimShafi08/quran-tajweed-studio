'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  applyFsrsReviewToDeck,
  buildInitialFsrsDeck,
  FSRS_UPDATED_EVENT,
  loadFsrsDeck,
  previewFsrsIntervals,
  saveFsrsDeck,
  type FsrsDeckState,
  type FsrsRating,
} from './fsrsEngine';

export interface ArabicDrillQueueSnapshot<T extends { id: string }> {
  deck: FsrsDeckState;
  queue: T[];
  cardIdx: number;
  isFlipped: boolean;
  sessionReviewed: number;
  sessionCorrect: number;
}

export interface DrillAnswerTransitionResult<T extends { id: string }> {
  nextState: ArabicDrillQueueSnapshot<T>;
  needsQueueRebuild: boolean;
}

/**
 * Pure state transition for grading an active drill item against the FSRS deck.
 * Optionally re-queues `'again'` items 2 steps later or advances immediately.
 */
export function applyDrillAnswerOutcome<T extends { id: string }>(
  state: ArabicDrillQueueSnapshot<T>,
  itemId: string,
  rating: FsrsRating,
  nowMs: number = Date.now(),
  options?: {
    advanceImmediately?: boolean;
    requeueOnAgain?: boolean;
    getUpdatedQueueItem?: (updatedDeck: FsrsDeckState, item: T) => T;
  }
): DrillAnswerTransitionResult<T> {
  const updatedDeck = applyFsrsReviewToDeck(state.deck, itemId, rating, nowMs);
  const advanceImmediately = options?.advanceImmediately ?? true;
  const requeueOnAgain = options?.requeueOnAgain ?? false;

  const nextReviewed = state.sessionReviewed + 1;
  const nextCorrect = rating !== 'again' ? state.sessionCorrect + 1 : state.sessionCorrect;

  if (!advanceImmediately) {
    return {
      nextState: {
        ...state,
        deck: updatedDeck,
        sessionReviewed: nextReviewed,
        sessionCorrect: nextCorrect,
      },
      needsQueueRebuild: false,
    };
  }

  let nextQueue = state.queue;
  let nextCardIdx = state.cardIdx;
  let needsQueueRebuild = false;

  const currentItem = state.queue[state.cardIdx];
  if (requeueOnAgain && rating === 'again' && state.queue.length > 1 && currentItem) {
    const reinserted = options?.getUpdatedQueueItem
      ? options.getUpdatedQueueItem(updatedDeck, currentItem)
      : currentItem;
    nextQueue = [...state.queue];
    nextQueue.splice(Math.min(nextQueue.length, state.cardIdx + 3), 0, reinserted);
    nextCardIdx = state.cardIdx + 1;
  } else if (state.cardIdx + 1 < state.queue.length) {
    nextCardIdx = state.cardIdx + 1;
  } else {
    needsQueueRebuild = true;
  }

  return {
    nextState: {
      deck: updatedDeck,
      queue: nextQueue,
      cardIdx: nextCardIdx,
      isFlipped: false,
      sessionReviewed: nextReviewed,
      sessionCorrect: nextCorrect,
    },
    needsQueueRebuild,
  };
}

export interface UseArabicDrillStateOptions<T extends { id: string }> {
  initialQueue?: T[];
  keyboardShortcutsEnabled?: boolean;
  requeueOnAgain?: boolean;
  onBuildQueue?: (deck: FsrsDeckState) => T[];
  onHydrated?: (loadedDeck: FsrsDeckState) => void;
  onCardGraded?: (item: T, rating: FsrsRating, updatedDeck: FsrsDeckState) => void;
  getUpdatedQueueItem?: (updatedDeck: FsrsDeckState, item: T) => T;
}

/**
 * Shared FSRS drill queue, flip/reveal, grading, and keyboard-shortcut hook
 * used across QuranicArabicStudio and HighYieldVocabStudio.
 */
export function useArabicDrillState<T extends { id: string }>(
  options: UseArabicDrillStateOptions<T> = {}
) {
  const {
    initialQueue = [],
    keyboardShortcutsEnabled = false,
    requeueOnAgain = false,
    onBuildQueue,
    onHydrated,
    onCardGraded,
    getUpdatedQueueItem,
  } = options;

  const [deck, setDeck] = useState<FsrsDeckState>(() => buildInitialFsrsDeck(0));
  const [queue, setQueue] = useState<T[]>(initialQueue);
  const [cardIdx, setCardIdx] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [sessionReviewed, setSessionReviewed] = useState(0);
  const [sessionCorrect, setSessionCorrect] = useState(0);

  useEffect(() => {
    const loaded = loadFsrsDeck();
    setDeck(loaded);
    if (onBuildQueue) {
      setQueue(onBuildQueue(loaded));
    }
    onHydrated?.(loaded);

    const onUpdated = () => {
      setDeck(loadFsrsDeck());
    };
    window.addEventListener(FSRS_UPDATED_EVENT, onUpdated);
    return () => {
      window.removeEventListener(FSRS_UPDATED_EVENT, onUpdated);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const currentItem: T | null = queue[cardIdx] ?? null;

  const currentFsrsCard = useMemo(
    () => (currentItem ? deck.cards[currentItem.id] ?? null : null),
    [currentItem, deck.cards]
  );

  const intervalPreviews = useMemo(
    () => (currentFsrsCard ? previewFsrsIntervals(currentFsrsCard) : []),
    [currentFsrsCard]
  );

  const replaceQueue = useCallback((nextQueue: T[]) => {
    setQueue(nextQueue);
    setCardIdx(0);
    setIsFlipped(false);
  }, []);

  const gradeItem = useCallback(
    (
      item: T,
      rating: FsrsRating,
      opts?: { advanceImmediately?: boolean; rebuildQueue?: (updatedDeck: FsrsDeckState) => T[] }
    ) => {
      const result = applyDrillAnswerOutcome(
        {
          deck,
          queue,
          cardIdx,
          isFlipped,
          sessionReviewed,
          sessionCorrect,
        },
        item.id,
        rating,
        Date.now(),
        {
          advanceImmediately: opts?.advanceImmediately ?? true,
          requeueOnAgain,
          getUpdatedQueueItem,
        }
      );

      saveFsrsDeck(result.nextState.deck);
      setDeck(result.nextState.deck);
      setSessionReviewed(result.nextState.sessionReviewed);
      setSessionCorrect(result.nextState.sessionCorrect);

      if (opts?.advanceImmediately ?? true) {
        setIsFlipped(false);
        if (result.needsQueueRebuild) {
          const builder = opts?.rebuildQueue ?? onBuildQueue;
          if (builder) {
            setQueue(builder(result.nextState.deck));
            setCardIdx(0);
          }
        } else {
          setQueue(result.nextState.queue);
          setCardIdx(result.nextState.cardIdx);
        }
      }

      onCardGraded?.(item, rating, result.nextState.deck);
      return result.nextState.deck;
    },
    [
      cardIdx,
      deck,
      getUpdatedQueueItem,
      isFlipped,
      onBuildQueue,
      onCardGraded,
      queue,
      requeueOnAgain,
      sessionCorrect,
      sessionReviewed,
    ]
  );

  const advanceToNextCard = useCallback(
    (rebuildQueue?: (currentDeck: FsrsDeckState) => T[]) => {
      setIsFlipped(false);
      if (cardIdx + 1 < queue.length) {
        setCardIdx((i) => i + 1);
      } else {
        const builder = rebuildQueue ?? onBuildQueue;
        if (builder) {
          setQueue(builder(deck));
          setCardIdx(0);
        }
      }
    },
    [cardIdx, deck, onBuildQueue, queue.length]
  );

  useEffect(() => {
    if (!keyboardShortcutsEnabled || !currentItem) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.code === 'Space') {
        e.preventDefault();
        setIsFlipped((f) => !f);
      } else if (isFlipped) {
        if (e.key === '1') gradeItem(currentItem, 'again');
        else if (e.key === '2') gradeItem(currentItem, 'hard');
        else if (e.key === '3') gradeItem(currentItem, 'good');
        else if (e.key === '4') gradeItem(currentItem, 'easy');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [currentItem, gradeItem, isFlipped, keyboardShortcutsEnabled]);

  return {
    deck,
    setDeck,
    queue,
    setQueue,
    cardIdx,
    setCardIdx,
    isFlipped,
    setIsFlipped,
    sessionReviewed,
    sessionCorrect,
    currentItem,
    currentFsrsCard,
    intervalPreviews,
    replaceQueue,
    gradeItem,
    advanceToNextCard,
  };
}
