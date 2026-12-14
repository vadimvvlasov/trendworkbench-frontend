import type { AppServices } from "../contracts";

/** Reserved DTO boundary. This prototype never instantiates an HTTP adapter or makes network calls. */
export type FutureHttpAppServices = AppServices;
export const HTTP_ADAPTER_STATUS =
  "NOT_IMPLEMENTED — mock mode only; see docs/frontend-service-contract.md" as const;
