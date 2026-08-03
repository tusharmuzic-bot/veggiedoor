// Delivery scheduling utilities. Deterministic per-day availability so the
// UI has "real-time" feedback without a backend, and slot cutoffs so
// customers can edit or cancel before the rider is dispatched.

export type Slot = {
  id: string; // "10:00-10:20"
  label: string; // "10:00 – 10:20 AM"
  startHour: number; // 10
  startMin: number; // 0
  endHour: number;
  endMin: number;
};

export const SLOTS: Slot[] = [
  { id: "08:00-08:20", label: "8:00 – 8:20 AM", startHour: 8, startMin: 0, endHour: 8, endMin: 20 },
  { id: "09:00-09:20", label: "9:00 – 9:20 AM", startHour: 9, startMin: 0, endHour: 9, endMin: 20 },
  {
    id: "10:00-10:20",
    label: "10:00 – 10:20 AM",
    startHour: 10,
    startMin: 0,
    endHour: 10,
    endMin: 20,
  },
  {
    id: "12:00-12:20",
    label: "12:00 – 12:20 PM",
    startHour: 12,
    startMin: 0,
    endHour: 12,
    endMin: 20,
  },
  {
    id: "14:00-14:20",
    label: "2:00 – 2:20 PM",
    startHour: 14,
    startMin: 0,
    endHour: 14,
    endMin: 20,
  },
  {
    id: "16:00-16:20",
    label: "4:00 – 4:20 PM",
    startHour: 16,
    startMin: 0,
    endHour: 16,
    endMin: 20,
  },
  {
    id: "18:00-18:20",
    label: "6:00 – 6:20 PM",
    startHour: 18,
    startMin: 0,
    endHour: 18,
    endMin: 20,
  },
  {
    id: "20:00-20:20",
    label: "8:00 – 8:20 PM",
    startHour: 20,
    startMin: 0,
    endHour: 20,
    endMin: 20,
  },
];

export function toISODate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function nextDays(count = 5): { iso: string; date: Date; label: string; weekday: string }[] {
  const days = [];
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  for (let i = 0; i < count; i++) {
    const d = new Date(today);
    d.setDate(today.getDate() + i);
    const label =
      i === 0
        ? "Today"
        : i === 1
          ? "Tomorrow"
          : d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
    days.push({
      iso: toISODate(d),
      date: d,
      label,
      weekday: d.toLocaleDateString("en-IN", { weekday: "short" }),
    });
  }
  return days;
}

// Deterministic seat availability per (date, slot). Roughly matches capacity
// so users see a realistic mix of "12 seats left", "3 left", "Sold out".
export function seatsAvailable(iso: string, slot: Slot): number {
  const hash = [...(iso + slot.id)].reduce((s, c) => (s * 31 + c.charCodeAt(0)) >>> 0, 7);
  const capacity = 24;
  const taken = hash % capacity;
  return Math.max(0, capacity - taken);
}

// Earliest allowed slot for `iso` = at least 60 min from now on same day; any slot on later dates.
export function isSlotAvailable(iso: string, slot: Slot): boolean {
  if (seatsAvailable(iso, slot) <= 0) return false;
  const now = new Date();
  const today = toISODate(now);
  if (iso !== today) return true;
  const slotStart = new Date();
  slotStart.setHours(slot.startHour, slot.startMin, 0, 0);
  return slotStart.getTime() - now.getTime() >= 60 * 60 * 1000;
}

export function slotCutoff(iso: string, slot: Slot): number {
  // 30 min before slot starts.
  const d = new Date(`${iso}T00:00:00`);
  d.setHours(slot.startHour, slot.startMin - 30, 0, 0);
  return d.getTime();
}

export function canEditOrCancel(cutoffAt: number | undefined): boolean {
  if (!cutoffAt) return false;
  return Date.now() < cutoffAt;
}

export function minutesUntil(ts: number): number {
  return Math.max(0, Math.round((ts - Date.now()) / 60000));
}
