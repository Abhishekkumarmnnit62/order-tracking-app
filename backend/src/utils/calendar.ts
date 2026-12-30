import "dotenv/config";
import type { Stage, Service } from "@prisma/client";

export const today = process.env.APP_TODAY ?? "2027-01-11";
const iso = (date: Date) => date.toISOString().slice(0, 10);
if (iso(new Date(today)) !== today) throw new Error("Invalid APP_TODAY");
export const targets: Record<Service, number> = {
  POLICE_CERT: 10,
  APOSTILLE: 7,
  FINGERPRINT: 3,
};

function tick(date: Date) {
  date.setUTCDate(date.getUTCDate() + 1);
  return date.getUTCDay() % 6 !== 0;
}
export function addWorkingDays(start: string, count: number) {
  const date = new Date(start);
  while (count > 0) if (tick(date)) count--;
  return iso(date);
}
export function elapsed(start: string, end: string) {
  const cursor = new Date(start),
    stop = new Date(end);
  let days = 0;
  while (cursor < stop) if (tick(cursor)) days++;
  return days;
}
// Audit timestamps stay on the simulated business date while keeping the real time of day.
export function simulatedNow(clock = new Date()) {
  const pad = (value: number, length = 2) =>
    String(value).padStart(length, "0");
  const time = [clock.getHours(), clock.getMinutes(), clock.getSeconds()]
    .map((part) => pad(part))
    .join(":");
  return new Date(today + "T" + time + "." + pad(clock.getMilliseconds(), 3));
}
export const risks = ["LATE", "AT_RISK", "ON_TRACK", "COMPLETED"] as const;
export function classify(
  stage: Stage,
  due: string,
  now = today,
): (typeof risks)[number] {
  if (stage === "DELIVERED") return "COMPLETED";
  if (due < now) return "LATE";
  return due <= addWorkingDays(now, 2) ? "AT_RISK" : "ON_TRACK";
}
