import type { AppServices } from "./contracts";
import { MockAppServices } from "./mock/MockAppServices";

export const services: AppServices = new MockAppServices();
export { MockAppServices, MockServiceError } from "./mock/MockAppServices";
export type { MockServiceOptions } from "./mock/MockAppServices";
export type * from "./contracts";
