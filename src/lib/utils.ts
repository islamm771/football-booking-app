import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatTime(minutes: number) {
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;

  const displayHours = hours % 24;
  const period = displayHours >= 12 ? "م" : "ص";
  const display = displayHours % 12 || 12;
  const nextDay = hours >= 24 ? " (اليوم التالي)" : "";

  return `${display}:${String(mins).padStart(2, "0")} ${period}${nextDay}`;
}

export function formatMinutes(minutes: number) {
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;

  const displayHours = hours % 24;
  const period = displayHours >= 12 ? "م" : "ص";
  const formattedHours = displayHours % 12 || 12;

  const nextDay = hours >= 24 ? " (اليوم التالي)" : "";

  return `${formattedHours}:${String(mins).padStart(2, "0")} ${period}${nextDay}`;
}

export const timeFmt = (date: Date,timezone: string) =>
    date.toLocaleTimeString("ar-EG", {
      timeZone: timezone,
      hour: "numeric",
      minute: "2-digit",
    });

export function formatDuration(minutes: number) {
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;

  if (mins === 0) {
    return `${hours} ${hours === 1 ? "ساعة" : "ساعات"}`;
  }

  if (hours === 0) return `${mins} دقيقة`;

  return `${hours} ساعة ونصف`;

}

export function getLocalDate(date: Date, timezone: string) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const values = Object.fromEntries(
    parts.map((part) => [part.type, part.value])
  );

  return `${values.year}-${values.month}-${values.day}`;
}

export function isValidDate(date: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;

  const [year, month, day] = date.split("-").map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));

  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  );
}

export function getZonedDateTimeUtc(
  date: string,
  minutes: number,
  timezone: string
) {
  const [year, month, day] = date.split("-").map(Number);

  const localDate = new Date(
    Date.UTC(year, month - 1, day)
  );

  const targetUtc = Date.UTC(
    localDate.getUTCFullYear(),
    localDate.getUTCMonth(),
    localDate.getUTCDate(),
    Math.floor(minutes / 60),
    minutes % 60
  );

  let result = targetUtc;

  for (let i = 0; i < 4; i++) {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    }).formatToParts(new Date(result));

    const values = Object.fromEntries(
      parts.map((part) => [part.type, Number(part.value)])
    );

    const representedUtc = Date.UTC(
      values.year,
      values.month - 1,
      values.day,
      values.hour,
      values.minute,
      values.second
    );

    result = targetUtc - (representedUtc - result);
  }

  return new Date(result);
}


export const egp = (n: number) => `${n.toLocaleString("ar-EG")} جنيه`;
