import { Outage, OutageDraft } from './types';

export interface ValidationResult {
  valid: boolean;
  errors: Record<string, string>;
}

/**
 * Parses DD.MM.YYYY and HH:MM into a comparable timestamp (Asia/Dushanbe UTC+5).
 */
export function parseDushanbeDateTime(dateStr: string, timeStr: string): number | null {
  const dateMatch = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(dateStr.trim());
  const timeMatch = /^(\d{2}):(\d{2})$/.exec(timeStr.trim());
  if (!dateMatch || !timeMatch) return null;

  const day = Number(dateMatch[1]);
  const month = Number(dateMatch[2]);
  const year = Number(dateMatch[3]);
  const hour = Number(timeMatch[1]);
  const minute = Number(timeMatch[2]);

  if (month < 1 || month > 12 || day < 1 || day > 31 || hour > 23 || minute > 59) {
    return null;
  }

  const iso = `${year.toString().padStart(4, '0')}-${month
    .toString()
    .padStart(2, '0')}-${day.toString().padStart(2, '0')}T${hour
    .toString()
    .padStart(2, '0')}:${minute.toString().padStart(2, '0')}:00+05:00`;
  const ts = Date.parse(iso);
  return Number.isNaN(ts) ? null : ts;
}

/**
 * Formats an ISO timestamp to DD.MM.YYYY HH:MM in Asia/Dushanbe timezone.
 */
export function formatDushanbeDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const parts = new Intl.DateTimeFormat('ru-RU', {
    timeZone: 'Asia/Dushanbe',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(d);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
  return `${get('day')}.${get('month')}.${get('year')} ${get('hour')}:${get('minute')}`;
}

export function validateOutageDraft(draft: OutageDraft): ValidationResult {
  const errors: Record<string, string> = {};

  if (!draft.reason.trim()) {
    errors.reason = 'Укажите причину отключения';
  }
  if (!draft.dispatchContact.trim()) {
    errors.dispatchContact = 'Укажите контакт диспетчерской для вопросов';
  }
  if (draft.streetIds.length === 0) {
    errors.streetIds = 'Выберите хотя бы одну улицу';
  }

  const startTs = parseDushanbeDateTime(draft.date, draft.startTime);
  if (startTs === null) {
    errors.startTime = 'Неверный формат даты или времени начала (ДД.ММ.ГГГГ и ЧЧ:ММ)';
  }

  const effectiveRestoreDate = draft.restoreDate.trim() || draft.date.trim();
  const endTs = parseDushanbeDateTime(effectiveRestoreDate, draft.restoreTime);
  if (endTs === null) {
    errors.restoreTime = 'Неверный формат даты или времени окончания (ДД.ММ.ГГГГ и ЧЧ:ММ)';
  }

  if (startTs !== null && endTs !== null && endTs <= startTs) {
    errors.restoreTime =
      'Ожидаемое окончание должно быть позже начала (для перехода через полночь укажите следующую дату окончания)';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

/**
 * Adds a number of hours (e.g. 3, 6, 12, 24, 48, 72 or custom) to DD.MM.YYYY HH:MM in Asia/Dushanbe (UTC+5).
 */
export function addHoursToDushanbeDateTime(
  dateStr: string,
  timeStr: string,
  hours: number,
): { date: string; time: string } | null {
  const startTs = parseDushanbeDateTime(dateStr, timeStr);
  if (startTs === null || !Number.isFinite(hours) || hours <= 0) return null;
  const endTs = startTs + Math.round(hours * 3600 * 1000);
  const formatted = formatDushanbeDateTime(new Date(endTs).toISOString());
  const parts = formatted.split(' ');
  if (parts.length !== 2) return null;
  return { date: parts[0], time: parts[1] };
}

/**
 * Computes duration in hours between start and restore date/time in Asia/Dushanbe.
 */
export function computeDurationHours(
  dateStr: string,
  startTimeStr: string,
  restoreDateStr: string,
  restoreTimeStr: string,
): number | null {
  const startTs = parseDushanbeDateTime(dateStr, startTimeStr);
  const endTs = parseDushanbeDateTime(restoreDateStr || dateStr, restoreTimeStr);
  if (startTs === null || endTs === null || endTs <= startTs) return null;
  return Math.round(((endTs - startTs) / 3600000) * 100) / 100;
}

/**
 * FR-20: Finds other active outages that overlap on at least one street and time window.
 */
export function findConflictingOutages(
  outageId: string,
  draft: OutageDraft,
  allOutages: Outage[],
): Outage[] {
  const startA = parseDushanbeDateTime(draft.date, draft.startTime);
  const endA = parseDushanbeDateTime(draft.restoreDate || draft.date, draft.restoreTime);
  if (startA === null || endA === null) return [];

  const streetSet = new Set(draft.streetIds);

  return allOutages.filter((other) => {
    if (other.id === outageId) return false;
    if (other.lifecycle === 'restored' || other.lifecycle === 'cancelled') return false;
    if (!other.currentVersionId && other.lifecycle === 'draft') return false;

    const sharesStreet = other.draft.streetIds.some((s) => streetSet.has(s));
    if (!sharesStreet) return false;

    const startB = parseDushanbeDateTime(other.draft.date, other.draft.startTime);
    const endB = parseDushanbeDateTime(
      other.draft.restoreDate || other.draft.date,
      other.draft.restoreTime,
    );
    if (startB === null || endB === null) return false;

    return startA < endB && startB < endA;
  });
}
