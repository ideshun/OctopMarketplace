import {
  calendarDaysAgo,
  formatServerHourMinute,
  formatServerMonthDay,
  formatServerYmd,
} from "../../utils/formatMessageTime";

/**
 * Format a Bot's last active timestamp (Unix seconds or milliseconds) using
 * the server timezone so contact-list timestamps stay compact and consistent.
 */
export function formatBotLastActive(
  rawTimestamp: number | null | undefined,
  serverTimezone: string | undefined,
  yesterdayLabel: string,
): string {
  if (!rawTimestamp || !Number.isFinite(rawTimestamp) || rawTimestamp <= 0) {
    return "";
  }
  // Backend agent.last_active is Unix seconds; thread updatedAt may be ms or sec.
  const ms = rawTimestamp > 1e12 ? rawTimestamp : rawTimestamp * 1000;
  const daysAgo = calendarDaysAgo(ms, serverTimezone);
  if (!Number.isFinite(daysAgo)) return "";
  if (daysAgo <= 0) {
    return formatServerHourMinute(ms, serverTimezone);
  }
  if (daysAgo === 1) {
    return yesterdayLabel;
  }
  const nowYmd = formatServerYmd(Date.now(), serverTimezone);
  const thenYmd = formatServerYmd(ms, serverTimezone);
  if (nowYmd.slice(0, 4) === thenYmd.slice(0, 4)) {
    return formatServerMonthDay(ms, serverTimezone);
  }
  return thenYmd.replace(/-/g, "/");
}
