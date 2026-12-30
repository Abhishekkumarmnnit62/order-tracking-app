import type { Summary } from "../../../backend/src/services/orders";
import type { prioritize } from "../../../backend/src/services/priority";
import type { OrderHistory } from "@prisma/client";
export type Order = Omit<Summary, "createdAt" | "updatedAt">;
export type HistoryItem = Omit<OrderHistory, "changedAt"> & {
  changedAt: string;
};
type Recommendation = Omit<
  ReturnType<typeof prioritize>["queue"][number],
  "createdAt" | "updatedAt"
>;
export type Queue = { queue: Recommendation[]; holds: Recommendation[] };
export type PublicOrder = Pick<
  Order,
  "stage" | "service" | "reference" | "due"
> & { progress?: Order["stage"] | null };
export async function api<T>(path: string, body?: object) {
  const response = await fetch(
    "/api/" + path,
    body
      ? {
          method: path === "track" ? "POST" : "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : undefined,
  );
  const result = await response.json().catch(() => null);
  if (!response.ok || !result)
    throw Error(result?.error || "Service unavailable. Try again.");
  return result.data as T;
}
export const message = (error: unknown) =>
  error instanceof Error ? error.message : "Request failed";
