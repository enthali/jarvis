// Implementation: SPEC_AUT_HEARTBEAT_RESOLVER_REUSE, SPEC_ACTOR_SCANNER
// Requirements: REQ_AUT_HEARTBEAT_RESOLVER_REUSE, REQ_ACTOR_SCHEMA, REQ_ACTOR_ADDRESS

type AddressedActor = { address?: string; worktree?: string };

// Shared destination validator: the canonical address of every Actor that resolves uniquely, plus
// `name@` for a root Actor. An address carried by several Actors is excluded, as resolveAddress()
// rejects it; an Actor without address (its name or worktree contains "@") is not addressable.
export function getValidDestinations(
    scanner?: { actors: (AddressedActor & { name: string })[] }
): string[] {
    return combineValidDestinations(scanner);
}

export function combineValidDestinations(
    scanner?: { actors: (AddressedActor & { name: string })[] }
): string[] {
    const counts = new Map<string, number>();
    const rootSpelling = new Map<string, string>();
    for (const actor of scanner?.actors ?? []) {
        if (!actor.address) { continue; }
        counts.set(actor.address, (counts.get(actor.address) ?? 0) + 1);
        if (!actor.worktree) { rootSpelling.set(actor.address, `${actor.name}@`); }
    }
    const unique = [...counts.entries()].filter(([, count]) => count === 1).map(([address]) => address);
    return [...unique, ...unique.filter(a => rootSpelling.has(a)).map(a => rootSpelling.get(a)!)];
}
