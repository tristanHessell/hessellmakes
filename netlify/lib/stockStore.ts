// The stock store keeps the shop state for each ball.
// It holds the open checkout reservations and the sales that the webhook applied.
// The store runs each update under a lock for the ball.
// Thus 2 functions cannot change the stock of the same ball at the same time.

export interface BallState {
  /** Maps an open Checkout Session ID to its expiry time in milliseconds. */
  holds: Record<string, number>;
  /** The IDs of the latest Checkout Sessions that the webhook counted as sales. */
  applied: string[];
}

export interface StockStore {
  read(ballId: string): Promise<BallState>;
  update<T>(
    ballId: string,
    change: (state: BallState) => Promise<{ state: BallState; result: T }>,
  ): Promise<T>;
}

export const MAX_APPLIED_SESSIONS = 100;

export function emptyBallState(): BallState {
  return { holds: {}, applied: [] };
}

// Remove the reservations that expired.
export function activeHolds(state: BallState, now: number): BallState['holds'] {
  return Object.fromEntries(
    Object.entries(state.holds).filter(([, expiresAt]) => expiresAt > now),
  );
}

// The part of the Netlify Blobs store API that the stock store uses.
export interface BlobStore {
  getWithMetadata(
    key: string,
    options: { type: 'json' },
  ): Promise<{ data: unknown; etag?: string } | null>;
  setJSON(
    key: string,
    data: unknown,
    options?: { onlyIfMatch?: string; onlyIfNew?: boolean },
  ): Promise<{ modified: boolean; etag?: string }>;
}

interface StoredRecord extends BallState {
  lockUntil: number;
}

// A Netlify function stops after 26 seconds at most.
// The lock lasts longer, so an expired lock always belongs to a stopped function.
const LOCK_DURATION_MS = 30_000;
const LOCK_RETRY_MS = 200;
const LOCK_ATTEMPTS = 40;

function toRecord(data: unknown): StoredRecord {
  const value = (data ?? {}) as Partial<StoredRecord>;
  return {
    holds: value.holds ?? {},
    applied: value.applied ?? [],
    lockUntil: value.lockUntil ?? 0,
  };
}

function toState({ holds, applied }: StoredRecord): BallState {
  return { holds, applied };
}

export function createBlobStockStore(
  store: BlobStore,
  options: { now?: () => number; wait?: (ms: number) => Promise<void> } = {},
): StockStore {
  const now = options.now ?? Date.now;
  const wait =
    options.wait ??
    ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));
  const keyFor = (ballId: string) => `ball/${ballId}`;

  return {
    async read(ballId) {
      const entry = await store.getWithMetadata(keyFor(ballId), {
        type: 'json',
      });
      return toState(toRecord(entry?.data));
    },

    async update(ballId, change) {
      const key = keyFor(ballId);

      for (let attempt = 0; attempt < LOCK_ATTEMPTS; attempt += 1) {
        const entry = await store.getWithMetadata(key, { type: 'json' });
        const record = toRecord(entry?.data);

        if (record.lockUntil > now()) {
          await wait(LOCK_RETRY_MS);
          continue;
        }

        // Take the lock with a conditional write.
        // The write fails when another function changed the record first.
        const locked: StoredRecord = {
          ...record,
          lockUntil: now() + LOCK_DURATION_MS,
        };
        const lock = await store.setJSON(
          key,
          locked,
          entry?.etag ? { onlyIfMatch: entry.etag } : { onlyIfNew: true },
        );
        if (!lock.modified) {
          continue;
        }

        let next = toState(record);
        try {
          const { state, result } = await change(toState(record));
          next = state;
          return result;
        } finally {
          await store.setJSON(
            key,
            { ...next, lockUntil: 0 } satisfies StoredRecord,
            lock.etag ? { onlyIfMatch: lock.etag } : undefined,
          );
        }
      }

      throw new Error(`The stock record for ${ballId} stayed locked.`);
    },
  };
}
