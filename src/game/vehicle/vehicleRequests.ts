/**
 * Serialized vehicle-actor replacement, kept apart from the coordinator.
 *
 * One replacement at a time: a load finishes and commits before the next
 * request starts, a mission request is never cancelled once its FSM claim is
 * visible, and a queued HUD selection may be skipped when a newer HUD
 * selection has arrived. The coordinator injects the three ports a
 * replacement needs — loading the actor, committing it, and answering or
 * withdrawing the pending HUD ring — so this module never imports `game.ts`
 * and the queue stays testable apart from the scene it replaces actors in.
 */
import type { MissionTapContext } from '../mission/missionRegistry';
import type { VehicleId } from './vehicleSystem';

/** Which caller owns a serialized actor replacement. */
export type VehicleRequestMode = 'mission' | 'selection' | 'direct';

interface PendingVehicleRequest {
  readonly id: VehicleId;
  readonly mode: VehicleRequestMode;
  readonly generation: number;
  readonly resolve: (committed: boolean) => void;
}

/**
 * The ports a serialized replacement needs from the coordinator: build the
 * next actor, commit it as the live one, and raise or withdraw the pending
 * selection answer. Everything stays a callback so the seam owns only the
 * queue, never the scene, the fleet, or the HUD.
 */
export interface VehicleRequestDeps<Actor> {
  /** Loads the actor for `id`, or `undefined` when none could be built. */
  load(id: VehicleId): Promise<Actor | undefined>;
  /** Commits a loaded actor as the live one; reports whether it landed. */
  commit(next: Actor, id: VehicleId, mode: VehicleRequestMode): boolean;
  /** Answers or withdraws the pending HUD ring; `undefined` withdraws it. */
  setPending(id: VehicleId | undefined): void;
}

export interface VehicleRequests {
  /**
   * Queues a mission or selection replacement behind every earlier one.
   * Resolves whether it committed; a mission caller reports a morph that
   * did not land through `context`.
   */
  requestVehicle(
    id: VehicleId,
    mode: Exclude<VehicleRequestMode, 'direct'>,
    context?: MissionTapContext,
  ): Promise<boolean>;
  /** Queues a direct replacement: serialized, but it never claims the active commit. */
  swapVehicle(id: VehicleId): Promise<void>;
  /** Resolves once no replacement is in flight or queued. */
  waitForVehicleReady(): Promise<void>;
}

export function createVehicleRequests<Actor>(
  deps: VehicleRequestDeps<Actor>,
): VehicleRequests {
  let latestVehicleRequest = 0;
  let latestSelectionGeneration = 0;
  // The generation of the switch tap the HUD is currently answering, if any. It
  // is the same counter the arbitration already stamps, so the pending answer
  // and the intent that supersedes it can never disagree about who is newest.
  let pendingSelectionGeneration: number | undefined;
  let vehicleBusy = false;
  const vehicleQueue: PendingVehicleRequest[] = [];
  const vehicleReadyWaiters: Array<() => void> = [];

  async function runVehicleRequest(request: PendingVehicleRequest): Promise<void> {
    try {
      const next = await deps.load(request.id);
      request.resolve(next !== undefined && deps.commit(next, request.id, request.mode));
    } catch {
      // Keep the queue alive even if a future port grows an unexpected throw.
      request.resolve(false);
    } finally {
      // Every accepted request ends in exactly one of commit or failure, so
      // this is the one place the answer has to be withdrawn from. Arbitration
      // still decides what became active; this only stops claiming otherwise.
      settlePendingSelection(request);
    }
  }

  /**
   * Withdraws the pending answer, but only from the request that raised it. A
   * superseded request settling must leave the newest tap's answer standing, or
   * a fast triple-tap would blink the ring off the vehicle the child last chose.
   */
  function settlePendingSelection(request: PendingVehicleRequest): void {
    if (pendingSelectionGeneration !== request.generation) {
      return;
    }
    pendingSelectionGeneration = undefined;
    deps.setPending(undefined);
  }

  function waitForVehicleReady(): Promise<void> {
    if (!vehicleBusy && vehicleQueue.length === 0) {
      return Promise.resolve();
    }
    return new Promise((resolve) => vehicleReadyWaiters.push(resolve));
  }

  function releaseVehicleReadyWaiters(): void {
    if (vehicleBusy || vehicleQueue.length > 0) {
      return;
    }
    const waiters = vehicleReadyWaiters.splice(0);
    for (const resolve of waiters) {
      resolve();
    }
  }

  function drainVehicleQueue(): void {
    if (vehicleBusy) {
      return;
    }
    const request = vehicleQueue.shift();
    if (request === undefined) {
      releaseVehicleReadyWaiters();
      return;
    }
    if (
      request.mode === 'selection' &&
      request.generation !== latestSelectionGeneration
    ) {
      // Skipped as stale. It is still a terminal outcome for the answer, but
      // only if it is the one holding it — a newer tap has already claimed it.
      settlePendingSelection(request);
      request.resolve(false);
      drainVehicleQueue();
      return;
    }

    // Starting the first accepted request before returning makes it genuinely
    // in-flight; later selections can only wait behind it.
    vehicleBusy = true;
    void runVehicleRequest(request).finally(() => {
      vehicleBusy = false;
      drainVehicleQueue();
      releaseVehicleReadyWaiters();
    });
  }

  /**
   * Queues one actor replacement behind every earlier replacement. A mission
   * request is never cancelled once its FSM claim is visible; a queued HUD
   * selection may be skipped when a newer HUD selection has arrived.
   */
  function enqueueVehicleRequest(
    id: VehicleId,
    mode: VehicleRequestMode,
  ): Promise<boolean> {
    const generation = ++latestVehicleRequest;
    if (mode === 'selection') {
      latestSelectionGeneration = generation;
      // Answer the tap here, in the same synchronous turn as the pointer event:
      // everything below this line may await an actor load, and the button must
      // not sit mute through it. Only a real tap answers — a mission's own morph
      // and a direct swap are things the child did not ask for.
      pendingSelectionGeneration = generation;
      try {
        deps.setPending(id);
      } catch {
        // Same reasoning as the guard in `runVehicleRequest`: a port that throws
        // here would strand the request before it ever reaches the queue, so the
        // tap would neither commit nor resolve. The answer is worth losing.
        pendingSelectionGeneration = undefined;
      }
    }

    let resolveRequest!: (committed: boolean) => void;
    const result = new Promise<boolean>((resolve) => {
      resolveRequest = resolve;
    });
    vehicleQueue.push({ id, mode, generation, resolve: resolveRequest });
    drainVehicleQueue();
    return result;
  }

  async function requestVehicle(
    id: VehicleId,
    mode: Exclude<VehicleRequestMode, 'direct'>,
    context?: MissionTapContext,
  ): Promise<boolean> {
    const committed = await enqueueVehicleRequest(id, mode);
    if (!committed) {
      context?.morphFailed();
    }
    return committed;
  }

  async function swapVehicle(id: VehicleId): Promise<void> {
    // Keep the controller seam serialised even for direct test/helper callers;
    // direct swaps do not claim the active-ID commit owned by mission/HUD paths.
    await enqueueVehicleRequest(id, 'direct');
  }

  return { requestVehicle, swapVehicle, waitForVehicleReady };
}
