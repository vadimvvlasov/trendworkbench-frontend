import type { QueryClient } from "@tanstack/react-query";
/** Proposal reservations, lifecycle and journal mutations affect several views. */
export async function refreshDesk(client: QueryClient): Promise<void> {
  await Promise.all(
    [
      "candidates",
      "portfolio",
      "proposals",
      "proposal-calculation",
      "diagnostics",
    ].map(key => client.invalidateQueries({ queryKey: [key] }))
  );
}
