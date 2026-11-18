import { format } from "date-fns";

// Validates a check-in / check-out pair.
// Rules:
//   1. Check-out must be after check-in (no negative duration).
//   2. Check-in and check-out must fall on the same calendar day (no cross-midnight shifts).
// Returns { valid: boolean, error: string | null }.
export function validateTimeEntry(checkIn, checkOut) {
  const inDate = checkIn instanceof Date ? checkIn : new Date(checkIn);
  const outDate = checkOut instanceof Date ? checkOut : new Date(checkOut);

  if (isNaN(inDate) || isNaN(outDate)) {
    return { valid: false, error: "Please enter valid check-in and check-out times." };
  }

  if (outDate <= inDate) {
    return {
      valid: false,
      error: "Check-out must be after check-in. This would create negative hours.",
    };
  }

  if (format(inDate, "yyyy-MM-dd") !== format(outDate, "yyyy-MM-dd")) {
    return {
      valid: false,
      error:
        "A shift cannot span across midnight. Check-in and check-out must be on the same day — please correct the times.",
    };
  }

  return { valid: true, error: null };
}