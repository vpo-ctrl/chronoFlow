import { format, startOfWeek, addDays, getDay } from "date-fns";

// Hebrew day names (Israeli week: Sunday=0 ... Saturday=6)
const hebrewDays = {
  0: "יום א",
  1: "יום ב",
  2: "יום ג",
  3: "יום ד",
  4: "יום ה",
  5: "יום שישי",
  6: "יום שבת",
};

// =============================================
// CONSTANTS
// =============================================
const DAILY_REGULAR_HOURS_5DAY = 8.6; // 8:36 = 8.6 hours
const DAILY_REGULAR_HOURS_6DAY = 8;   // Sun-Thu: 8 regular hours
const FRIDAY_REGULAR_HOURS_6DAY = 7;  // Friday: 7 regular hours
const DAILY_OT_125_HOURS = 2;         // First 2 daily OT hours at 125%
const WEEKLY_REGULAR_HOURS = 42;
const WEEKLY_OT_125_HOURS = 2;        // First 2 weekly OT hours at 125%

// =============================================
// REST DAY CALCULATION (both 5-day and 6-day)
// =============================================

/**
 * 5-day: rest day — first 8.6h at 150%, next 2h at 175%, rest at 200%
 */
function calcRestDay5Day(totalHours) {
  let remaining = totalHours;
  const result = { rate100: 0, rate125: 0, rate150: 0, rate175: 0, rate200: 0 };

  const at150 = Math.min(remaining, DAILY_REGULAR_HOURS_5DAY);
  result.rate150 = at150;
  remaining -= at150;

  if (remaining > 0) {
    const at175 = Math.min(remaining, 2);
    result.rate175 = at175;
    remaining -= at175;
  }

  if (remaining > 0) {
    result.rate200 = remaining;
  }

  return result;
}

/**
 * 6-day: rest day — first 8h at 150%, next 2h at 175%, rest at 200%
 */
function calcRestDay6Day(totalHours) {
  let remaining = totalHours;
  const result = { rate100: 0, rate125: 0, rate150: 0, rate175: 0, rate200: 0 };

  const at150 = Math.min(remaining, 8);
  result.rate150 = at150;
  remaining -= at150;

  if (remaining > 0) {
    const at175 = Math.min(remaining, 2);
    result.rate175 = at175;
    remaining -= at175;
  }

  if (remaining > 0) {
    result.rate200 = remaining;
  }

  return result;
}

// =============================================
// NON-REST-DAY CALCULATION (with weekly 42h awareness)
// =============================================

/**
 * Calculate a non-rest-day's pay breakdown.
 *
 * @param {number} dayTotalHours - total hours worked this day
 * @param {number} dailyRegularCap - daily regular-hours threshold (8 for 6-day regular, 7 for 6-day Friday, 8.6 for 5-day)
 * @param {number} weeklyRegularBefore - weekly regular hours accumulated BEFORE this day (excludes rest-day and daily-OT hours)
 * @returns {{ rate100, rate125, rate150, rate175, rate200, dailyRegularUsed }}
 *   dailyRegularUsed = how many hours from this day count toward the 42h weekly regular total
 */
function calcNonRestDay(dayTotalHours, dailyRegularCap, weeklyRegularBefore) {
  const result = { rate100: 0, rate125: 0, rate150: 0, rate175: 0, rate200: 0, dailyRegularUsed: 0, _weeklyOTHours: 0 };
  if (dayTotalHours <= 0) return result;

  let remaining = dayTotalHours;

  // Step 1: Daily regular hours (up to dailyRegularCap)
  const dailyRegular = Math.min(remaining, dailyRegularCap);
  remaining -= dailyRegular;

  // Step 2: Daily overtime hours (beyond dailyRegularCap) — never count as weekly regular
  let dailyOT125 = 0;
  let dailyOT150 = 0;
  if (remaining > 0) {
    dailyOT125 = Math.min(remaining, DAILY_OT_125_HOURS);
    remaining -= dailyOT125;
  }
  if (remaining > 0) {
    dailyOT150 = remaining;
  }

  // Step 3: Split dailyRegular into weekly-regular (100%) vs weekly-overtime
  const weeklyRegularRemaining = Math.max(WEEKLY_REGULAR_HOURS - weeklyRegularBefore, 0);
  const asWeeklyRegular = Math.min(dailyRegular, weeklyRegularRemaining);
  const asWeeklyOT = dailyRegular - asWeeklyRegular;

  result.dailyRegularUsed = asWeeklyRegular;
  result.rate100 = asWeeklyRegular;
  result.rate125 = dailyOT125;
  result.rate150 = dailyOT150;
  result._weeklyOTHours = asWeeklyOT; // caller assigns 125%/150% weekly OT rates

  return result;
}

/**
 * Assign weekly OT rates (125%/150%) to a chunk of weekly-overtime hours.
 * @param {number} hours - weekly OT hours to assign
 * @param {number} weeklyOTBefore - how many weekly OT hours were already assigned in this week
 * @returns {{ rate125, rate150, weeklyOTAfter }}
 */
function assignWeeklyOTRates(hours, weeklyOTBefore) {
  let remaining = hours;
  let rate125 = 0;
  let rate150 = 0;

  const already125 = Math.min(weeklyOTBefore, WEEKLY_OT_125_HOURS);
  const slots125Left = WEEKLY_OT_125_HOURS - already125;

  if (slots125Left > 0 && remaining > 0) {
    const use125 = Math.min(remaining, slots125Left);
    rate125 = use125;
    remaining -= use125;
  }

  if (remaining > 0) {
    rate150 = remaining;
  }

  return { rate125, rate150, weeklyOTAfter: weeklyOTBefore + hours };
}

// =============================================
// FRIDAY CALCULATION (both 5-day and 6-day workweeks)
// =============================================
// Friday is now handled inline in Phase 3 of buildEmployeeOvertimeData.
// The calcFridaySlice helper is used for multi-entry distribution.

/**
 * Helper: given cumulative hours on a Friday, return raw buckets.
 * Used for distributing across multiple entries on the same Friday.
 * Works for both 5-day and 6-day workweeks (pass appropriate dailyCap).
 */
function calcFridaySlice(cumulativeHours, weeklyRegularBefore, dailyCap) {
  const remainingWeeklyRegular = Math.max(WEEKLY_REGULAR_HOURS - weeklyRegularBefore, 0);
  const friday100 = Math.min(cumulativeHours, remainingWeeklyRegular, dailyCap);
  
  const fridayOvertimeTotal = Math.max(cumulativeHours - friday100, 0);
  const fridayOT125 = Math.min(fridayOvertimeTotal, DAILY_OT_125_HOURS);
  const fridayOT150 = Math.max(fridayOvertimeTotal - DAILY_OT_125_HOURS, 0);

  return { dailyRegular: friday100, dailyOT125: fridayOT125, dailyOT150: fridayOT150 };
}

// =============================================
// Map rest_day value (string name or legacy number) to JS day-of-week number
// =============================================
const dayNameToNumber = {
  "sunday": 0, "monday": 1, "tuesday": 2, "wednesday": 3,
  "thursday": 4, "friday": 5, "saturday": 6,
  // Legacy capitalized names
  "Sunday": 0, "Monday": 1, "Tuesday": 2, "Wednesday": 3,
  "Thursday": 4, "Friday": 5, "Saturday": 6,
};

function resolveRestDay(value) {
  if (value == null) return 6; // default Saturday
  if (typeof value === "number") return value;
  if (dayNameToNumber[value] !== undefined) return dayNameToNumber[value];
  return 6;
}

function resolveIs6Day(settings) {
  // Support both new workweek_type and legacy contract_type
  const val = settings.workweek_type || settings.contract_type;
  return val === "6_day_workweek" || val === "6_days";
}

/**
 * Build the full export data for one employee in the date range.
 *
 * KEY DESIGN: For 6-day workweek with Sunday rest, the processing order matters.
 * Friday's 100% hours depend on how many regular hours were already accumulated
 * from Mon-Thu AND Saturday. So we must process days in this order:
 *   1. Rest day (Sunday) — does NOT count toward 42h
 *   2. Regular workdays (Mon, Tue, Wed, Thu, Sat) — each up to 8h regular
 *   3. Friday (short day) — 100% capped by min(hours, remaining_to_42, 7)
 *
 * The rows are still OUTPUT in calendar order for the Excel report.
 */
export function buildEmployeeOvertimeData(entries, dateRange, employeeSettings = {}) {
  const restDay = resolveRestDay(employeeSettings.weekly_rest_day || employeeSettings.rest_day);
  const is6Day = resolveIs6Day(employeeSettings);
  const calcRest = is6Day ? calcRestDay6Day : calcRestDay5Day;

  // Group entries by date string (yyyy-MM-dd)
  const entriesByDate = {};
  entries.forEach(entry => {
    if (!entry.check_in || !entry.check_out) return;
    const dateKey = format(new Date(entry.check_in), "yyyy-MM-dd");
    if (!entriesByDate[dateKey]) entriesByDate[dateKey] = [];
    entriesByDate[dateKey].push(entry);
  });

  // Generate all dates in range
  const allDates = [];
  let current = new Date(dateRange.start);
  const end = new Date(dateRange.end);
  while (current <= end) {
    allDates.push(new Date(current));
    current = addDays(current, 1);
  }

  // Group dates by week (Israeli week: Sun-Sat)
  const weekGroups = {};
  allDates.forEach(date => {
    const weekKey = format(startOfWeek(date, { weekStartsOn: 0 }), "yyyy-MM-dd");
    if (!weekGroups[weekKey]) weekGroups[weekKey] = [];
    weekGroups[weekKey].push(date);
  });

  // We'll collect all row results keyed by dateKey, then output in calendar order
  const allRowResults = {}; // dateKey -> array of row objects
  const totals = { rate100: 0, rate125: 0, rate150: 0, rate175: 0, rate200: 0, restDay150: 0, restDay175: 0, restDay200: 0 };

  const isRestDayFn = (dayOfWeek) => dayOfWeek === restDay;
  const isFridayFn = (dayOfWeek) => dayOfWeek === 5 && !isRestDayFn(5);

  // Process each week
  Object.keys(weekGroups).sort().forEach(weekKey => {
    const weekDates = weekGroups[weekKey].sort((a, b) => a - b);

    // Build day info for each date in this week
    const dayInfos = weekDates.map(date => {
      const dateKey = format(date, "yyyy-MM-dd");
      const dayOfWeek = getDay(date);
      const dayEntries = (entriesByDate[dateKey] || []).slice().sort(
        (a, b) => new Date(a.check_in) - new Date(b.check_in)
      );
      const dayTotal = dayEntries.reduce((sum, e) => sum + (e.duration_hours || 0), 0);
      return { date, dateKey, dayOfWeek, dayEntries, dayTotal };
    });

    // Determine processing order:
    // Phase 1: Rest days (don't count toward 42h)
    // Phase 2: Regular workdays (NOT Friday short day) — accumulate toward 42h
    // Phase 3: Friday short day — uses remaining weekly regular hours
    const restDays = dayInfos.filter(d => isRestDayFn(d.dayOfWeek));
    const regularDays = dayInfos.filter(d => !isRestDayFn(d.dayOfWeek) && !isFridayFn(d.dayOfWeek));
    const fridayDays = dayInfos.filter(d => isFridayFn(d.dayOfWeek));

    // Sort regular days by calendar order (within the week)
    regularDays.sort((a, b) => a.date - b.date);

    let weeklyRegularAccum = 0;
    let weeklyOTAccum = 0;

    // --- Phase 1: Rest days ---
    restDays.forEach(dayInfo => {
      const { dateKey, dayOfWeek, dayEntries, dayTotal } = dayInfo;
      const hebrewDay = hebrewDays[dayOfWeek];

      if (dayEntries.length === 0) {
        allRowResults[dateKey] = [{
          date: dateKey, dayName: hebrewDay, dayOfWeek,
          checkIn: "", checkOut: "", totalHours: 0,
          rate100: 0, rate125: 0, rate150: 0, rate175: 0, rate200: 0,
          restDay150: 0, restDay175: 0, restDay200: 0,
          isRestDay: true,
        }];
        return;
      }

      const dayRows = [];
      let cumulativeRestHours = 0;

      dayEntries.forEach(entry => {
        const hours = entry.duration_hours || 0;
        const prevCumulative = cumulativeRestHours;
        cumulativeRestHours += hours;

        const beforeOT = calcRest(prevCumulative);
        const afterOT = calcRest(cumulativeRestHours);

        const entryOT = {
          rate100: afterOT.rate100 - beforeOT.rate100,
          rate125: afterOT.rate125 - beforeOT.rate125,
          rate150: afterOT.rate150 - beforeOT.rate150,
          rate175: afterOT.rate175 - beforeOT.rate175,
          rate200: afterOT.rate200 - beforeOT.rate200,
        };

        dayRows.push({
          date: dateKey, dayName: hebrewDay, dayOfWeek,
          checkIn: format(new Date(entry.check_in), "HH:mm:ss"),
          checkOut: format(new Date(entry.check_out), "HH:mm:ss"),
          totalHours: hours, ...entryOT, isRestDay: true,
          restDay150: entryOT.rate150,
          restDay175: entryOT.rate175,
          restDay200: entryOT.rate200,
        });

        totals.rate150 += entryOT.rate150;
        totals.rate175 += entryOT.rate175;
        totals.rate200 += entryOT.rate200;
        totals.restDay150 += entryOT.rate150;
        totals.restDay175 += entryOT.rate175;
        totals.restDay200 += entryOT.rate200;
      });

      allRowResults[dateKey] = dayRows;
      // Rest day hours do NOT count toward weeklyRegularAccum
    });

    // --- Phase 2: Regular workdays (Mon-Thu, Sat for 6-day/Sunday-rest) ---
    regularDays.forEach(dayInfo => {
      const { dateKey, dayOfWeek, dayEntries, dayTotal } = dayInfo;
      const hebrewDay = hebrewDays[dayOfWeek];
      const dailyRegularCap = is6Day ? DAILY_REGULAR_HOURS_6DAY : DAILY_REGULAR_HOURS_5DAY;

      if (dayEntries.length === 0) {
        allRowResults[dateKey] = [{
          date: dateKey, dayName: hebrewDay, dayOfWeek,
          checkIn: "", checkOut: "", totalHours: 0,
          rate100: 0, rate125: 0, rate150: 0, rate175: 0, rate200: 0,
          restDay150: 0, restDay175: 0, restDay200: 0,
          isRestDay: false,
        }];
        return;
      }

      const dayResult = calcNonRestDay(dayTotal, dailyRegularCap, weeklyRegularAccum);
      const weeklyOTPart = assignWeeklyOTRates(dayResult._weeklyOTHours || 0, weeklyOTAccum);

      const weeklyRegBefore = weeklyRegularAccum;
      const weeklyOTBefore = weeklyOTAccum;
      weeklyRegularAccum += dayResult.dailyRegularUsed;
      weeklyOTAccum = weeklyOTPart.weeklyOTAfter;

      const dayRows = [];
      let cumulativeDayHours = 0;
      let entryWeeklyOTRunning = weeklyOTBefore;

      dayEntries.forEach(entry => {
        const hours = entry.duration_hours || 0;
        const prevCumulative = cumulativeDayHours;
        cumulativeDayHours += hours;

        const entryOT = { rate100: 0, rate125: 0, rate150: 0, rate175: 0, rate200: 0 };

        if (dayTotal > 0) {
          const beforeSlice = calcNonRestDaySlice(prevCumulative, dailyRegularCap);
          const afterSlice = calcNonRestDaySlice(cumulativeDayHours, dailyRegularCap);

          const sliceDailyRegular = afterSlice.dailyRegular - beforeSlice.dailyRegular;
          const sliceDailyOT125 = afterSlice.dailyOT125 - beforeSlice.dailyOT125;
          const sliceDailyOT150 = afterSlice.dailyOT150 - beforeSlice.dailyOT150;

          const weeklyRegUsedBefore = weeklyRegBefore + beforeSlice.dailyRegular;
          const weeklyRegRemaining = Math.max(WEEKLY_REGULAR_HOURS - weeklyRegUsedBefore, 0);
          const entryAsWeeklyRegular = Math.min(sliceDailyRegular, weeklyRegRemaining);
          const entryAsWeeklyOT = sliceDailyRegular - entryAsWeeklyRegular;

          entryOT.rate100 = entryAsWeeklyRegular;
          entryOT.rate125 = sliceDailyOT125;
          entryOT.rate150 = sliceDailyOT150;

          if (entryAsWeeklyOT > 0) {
            const entryWOT = assignWeeklyOTRates(entryAsWeeklyOT, entryWeeklyOTRunning);
            entryOT.rate125 += entryWOT.rate125;
            entryOT.rate150 += entryWOT.rate150;
            entryWeeklyOTRunning = entryWOT.weeklyOTAfter;
          }
        }

        dayRows.push({
          date: dateKey, dayName: hebrewDay, dayOfWeek,
          checkIn: format(new Date(entry.check_in), "HH:mm:ss"),
          checkOut: format(new Date(entry.check_out), "HH:mm:ss"),
          totalHours: hours, ...entryOT, isRestDay: false,
          restDay150: 0, restDay175: 0, restDay200: 0,
        });

        totals.rate100 += entryOT.rate100;
        totals.rate125 += entryOT.rate125;
        totals.rate150 += entryOT.rate150;
      });

      allRowResults[dateKey] = dayRows;
    });

    // --- Phase 3: Friday (processed last — needs weekly regular hours from other days) ---
    fridayDays.forEach(dayInfo => {
      const { dateKey, dayOfWeek, dayEntries, dayTotal } = dayInfo;
      const hebrewDay = hebrewDays[dayOfWeek];

      if (dayEntries.length === 0) {
        allRowResults[dateKey] = [{
          date: dateKey, dayName: hebrewDay, dayOfWeek,
          checkIn: "", checkOut: "", totalHours: 0,
          rate100: 0, rate125: 0, rate150: 0, rate175: 0, rate200: 0,
          restDay150: 0, restDay175: 0, restDay200: 0,
          isRestDay: false,
        }];
        return;
      }

      // For 6-day: Friday daily cap is 7h. For 5-day: Friday fills remaining weekly regular hours then OT.
      const fridayDailyCap = is6Day ? FRIDAY_REGULAR_HOURS_6DAY : DAILY_REGULAR_HOURS_5DAY;
      
      // friday_100_hours = min(friday_hours, remaining_weekly_regular, fridayDailyCap)
      const remainingWeeklyRegular = Math.max(WEEKLY_REGULAR_HOURS - weeklyRegularAccum, 0);
      const friday100 = Math.min(dayTotal, remainingWeeklyRegular, fridayDailyCap);
      const fridayOvertimeTotal = Math.max(dayTotal - friday100, 0);
      const friday125 = Math.min(fridayOvertimeTotal, DAILY_OT_125_HOURS);
      const friday150 = Math.max(fridayOvertimeTotal - DAILY_OT_125_HOURS, 0);

      const weeklyRegBefore = weeklyRegularAccum;
      weeklyRegularAccum += friday100;

      const dayRows = [];
      let cumulativeDayHours = 0;

      dayEntries.forEach(entry => {
        const hours = entry.duration_hours || 0;
        const prevCumulative = cumulativeDayHours;
        cumulativeDayHours += hours;

        const entryOT = { rate100: 0, rate125: 0, rate150: 0, rate175: 0, rate200: 0 };

        if (dayTotal > 0) {
          // Slice calculation for distributing across multiple entries on same Friday
          const sliceBefore = calcFridaySlice(prevCumulative, weeklyRegBefore, fridayDailyCap);
          const sliceAfter = calcFridaySlice(cumulativeDayHours, weeklyRegBefore, fridayDailyCap);

          entryOT.rate100 = sliceAfter.dailyRegular - sliceBefore.dailyRegular;
          entryOT.rate125 = sliceAfter.dailyOT125 - sliceBefore.dailyOT125;
          entryOT.rate150 = sliceAfter.dailyOT150 - sliceBefore.dailyOT150;
        }

        dayRows.push({
          date: dateKey, dayName: hebrewDay, dayOfWeek,
          checkIn: format(new Date(entry.check_in), "HH:mm:ss"),
          checkOut: format(new Date(entry.check_out), "HH:mm:ss"),
          totalHours: hours, ...entryOT, isRestDay: false,
          restDay150: 0, restDay175: 0, restDay200: 0,
        });

        totals.rate100 += entryOT.rate100;
        totals.rate125 += entryOT.rate125;
        totals.rate150 += entryOT.rate150;
      });

      allRowResults[dateKey] = dayRows;
    });
  });

  // Output rows in calendar order
  const rows = [];
  allDates.forEach(date => {
    const dateKey = format(date, "yyyy-MM-dd");
    const dayOfWeek = getDay(date);
    const hebrewDay = hebrewDays[dayOfWeek];
    const isRest = isRestDayFn(dayOfWeek);

    if (allRowResults[dateKey]) {
      rows.push(...allRowResults[dateKey]);
    } else {
      rows.push({
        date: dateKey, dayName: hebrewDay, dayOfWeek,
        checkIn: "", checkOut: "", totalHours: 0,
        rate100: 0, rate125: 0, rate150: 0, rate175: 0, rate200: 0,
        restDay150: 0, restDay175: 0, restDay200: 0,
        isRestDay: isRest,
      });
    }
  });

  return { rows, totals };
}

/**
 * Helper: given cumulative hours on a non-rest day, return raw buckets
 * (dailyRegular, dailyOT125, dailyOT150) without weekly-OT assignment.
 */
function calcNonRestDaySlice(cumulativeHours, dailyRegularCap) {
  const dailyRegular = Math.min(cumulativeHours, dailyRegularCap);
  let remaining = Math.max(cumulativeHours - dailyRegularCap, 0);
  const dailyOT125 = Math.min(remaining, DAILY_OT_125_HOURS);
  remaining -= dailyOT125;
  const dailyOT150 = remaining;
  return { dailyRegular, dailyOT125, dailyOT150 };
}

/**
 * Generate and download an Excel file for one employee
 */
export async function generateAndDownloadEmployeeExcel(rows, totals, filename) {
  const ExcelJS = (await import("exceljs")).default;
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("דוח שעות", {
    views: [{ rightToLeft: true, state: "frozen", xSplit: 1, ySplit: 1 }],
  });

  // RTL headers — separate overtime columns from rest-day columns
  const headers = ["תאריך", "יום בשבוע", "שעת כניסה", "שעת יציאה", "סהכ שעות", "100%", "125%", "150%", "שבתון 150%", "שבתון 175%", "שבתון 200%"];
  const headerRow = sheet.addRow(headers);

  // Style header row
  headerRow.eachCell(cell => {
    cell.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 12 };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF4338CA" } };
    cell.alignment = { horizontal: "center", vertical: "middle" };
    cell.border = {
      bottom: { style: "medium", color: { argb: "FF312E81" } },
    };
  });

  // Weekend highlight colors
  const fridayFill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFF3CD" } }; // warm yellow
  const restDayFill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE8DAEF" } }; // soft purple

  const fmt = (n) => Math.round((n || 0) * 10) / 10;

  rows.forEach(row => {
    const isFriday = row.dayOfWeek === 5;
    const isRest = row.isRestDay;

    const dataRow = sheet.addRow([
      row.date,
      row.dayName,
      row.checkIn,
      row.checkOut,
      fmt(row.totalHours),
      fmt(row.rate100),
      fmt(row.rate125),
      fmt(isRest ? 0 : row.rate150),
      fmt(row.restDay150 || 0),
      fmt(row.restDay175 || 0),
      fmt(row.restDay200 || 0),
    ]);

    dataRow.eachCell(cell => {
      cell.alignment = { horizontal: "center" };
      if (isRest) {
        cell.fill = restDayFill;
        cell.font = { bold: true, color: { argb: "FF6C3483" } };
      } else if (isFriday) {
        cell.fill = fridayFill;
        cell.font = { bold: true, color: { argb: "FF7C6F00" } };
      }
    });
  });

  // Totals row
  const totalHours = rows.reduce((sum, r) => sum + (r.totalHours || 0), 0);
  const otOnly150 = Math.max((totals.rate150 || 0) - (totals.restDay150 || 0), 0);
  const totalsRow = sheet.addRow([
    "סה״כ", "", "", "",
    fmt(totalHours),
    fmt(totals.rate100),
    fmt(totals.rate125),
    fmt(otOnly150),
    fmt(totals.restDay150 || 0),
    fmt(totals.restDay175 || 0),
    fmt(totals.restDay200 || 0),
  ]);
  totalsRow.eachCell(cell => {
    cell.font = { bold: true, size: 12 };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE5E7EB" } };
    cell.alignment = { horizontal: "center" };
    cell.border = { top: { style: "medium", color: { argb: "FF6B7280" } } };
  });

  // Weighted totals row
  const weightedRow = sheet.addRow([
    "שעות משוקללות", "", "", "",
    "",
    fmt(totals.rate100 * 1),
    fmt(totals.rate125 * 1.25),
    fmt(otOnly150 * 1.5),
    fmt((totals.restDay150 || 0) * 1.5),
    fmt((totals.restDay175 || 0) * 1.75),
    fmt((totals.restDay200 || 0) * 2),
  ]);
  weightedRow.eachCell(cell => {
    cell.font = { bold: true, italic: true };
    cell.alignment = { horizontal: "center" };
  });

  // Auto-fit column widths
  sheet.columns.forEach((col, i) => {
    col.width = i === 0 ? 14 : i === 1 ? 12 : 12;
  });

  // Download
  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

/**
 * Generate and download a multi-sheet Excel file for all employees
 */
export async function generateAndDownloadAllEmployeesExcel(employeeDataList, filename) {
  const ExcelJS = (await import("exceljs")).default;
  const workbook = new ExcelJS.Workbook();

  const fridayFill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFF3CD" } };
  const restDayFill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE8DAEF" } };
  const fmt = (n) => Math.round((n || 0) * 10) / 10;

  employeeDataList.forEach(({ name, rows, totals }) => {
    const safeName = (name || "Employee").substring(0, 31).replace(/[\\/*?[\]:]/g, "_");
    const sheet = workbook.addWorksheet(safeName, {
      views: [{ rightToLeft: true, state: "frozen", xSplit: 1, ySplit: 1 }],
    });

    const headers = ["תאריך", "יום בשבוע", "שעת כניסה", "שעת יציאה", "סהכ שעות", "100%", "125%", "150%", "שבתון 150%", "שבתון 175%", "שבתון 200%"];
    const headerRow = sheet.addRow(headers);
    headerRow.eachCell(cell => {
      cell.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 12 };
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF4338CA" } };
      cell.alignment = { horizontal: "center", vertical: "middle" };
      cell.border = { bottom: { style: "medium", color: { argb: "FF312E81" } } };
    });

    rows.forEach(row => {
      const isFriday = row.dayOfWeek === 5;
      const isRest = row.isRestDay;
      const dataRow = sheet.addRow([
        row.date, row.dayName, row.checkIn, row.checkOut,
        fmt(row.totalHours), fmt(row.rate100), fmt(row.rate125), fmt(isRest ? 0 : row.rate150), fmt(row.restDay150 || 0), fmt(row.restDay175 || 0), fmt(row.restDay200 || 0),
      ]);
      dataRow.eachCell(cell => {
        cell.alignment = { horizontal: "center" };
        if (isRest) {
          cell.fill = restDayFill;
          cell.font = { bold: true, color: { argb: "FF6C3483" } };
        } else if (isFriday) {
          cell.fill = fridayFill;
          cell.font = { bold: true, color: { argb: "FF7C6F00" } };
        }
      });
    });

    const totalHours = rows.reduce((sum, r) => sum + (r.totalHours || 0), 0);
    const otOnly150 = Math.max((totals.rate150 || 0) - (totals.restDay150 || 0), 0);
    const totalsRow = sheet.addRow(["סה״כ", "", "", "", fmt(totalHours), fmt(totals.rate100), fmt(totals.rate125), fmt(otOnly150), fmt(totals.restDay150 || 0), fmt(totals.restDay175 || 0), fmt(totals.restDay200 || 0)]);
    totalsRow.eachCell(cell => {
      cell.font = { bold: true, size: 12 };
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE5E7EB" } };
      cell.alignment = { horizontal: "center" };
      cell.border = { top: { style: "medium", color: { argb: "FF6B7280" } } };
    });

    const weightedRow = sheet.addRow(["שעות משוקללות", "", "", "", "", fmt(totals.rate100 * 1), fmt(totals.rate125 * 1.25), fmt(otOnly150 * 1.5), fmt((totals.restDay150 || 0) * 1.5), fmt((totals.restDay175 || 0) * 1.75), fmt((totals.restDay200 || 0) * 2)]);
    weightedRow.eachCell(cell => {
      cell.font = { bold: true, italic: true };
      cell.alignment = { horizontal: "center" };
    });

    sheet.columns.forEach((col, i) => { col.width = i === 0 ? 14 : 12; });
  });

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}