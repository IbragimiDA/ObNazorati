import { ChannelType, Household, Street } from './types';

export interface CsvImportRowError {
  rowNumber: number;
  raw: string;
  reason: string;
}

export interface CsvImportResult {
  validHouseholds: Household[];
  errors: CsvImportRowError[];
  warnings: string[];
}

const VALID_CHANNELS = new Set<string>([
  'telegram',
  'whatsapp',
  'sms',
  'call',
  'mahalla',
  'none',
  '',
]);

function normalizeChannel(raw: string): ChannelType | null {
  const v = raw.trim().toLowerCase();
  if (v === '' || v === 'нет' || v === 'не указан' || v === 'none') return 'none';
  if (v === 'звонок' || v === 'call') return 'call';
  if (v === 'махалля' || v === 'mahalla') return 'mahalla';
  if (v === 'telegram' || v === 'whatsapp' || v === 'sms') return v;
  if (!VALID_CHANNELS.has(v)) return null;
  return 'none';
}

function parseBool(raw: string): boolean {
  const v = raw.trim().toLowerCase();
  return v === 'true' || v === 'да' || v === '1' || v === 'yes';
}

/**
 * Section 14.2:
 * Format: code,district,mahalla,street,house,channel,masked_contact,verified
 * Validates against existing households and street directory; preserves existing DB on error (T15).
 */
export function parseAndValidateCsv(
  csvText: string,
  existingHouseholds: Household[],
  streets: Street[],
): CsvImportResult {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  const validHouseholds: Household[] = [];
  const errors: CsvImportRowError[] = [];
  const warnings: string[] = [];

  if (lines.length === 0) {
    errors.push({ rowNumber: 1, raw: '', reason: 'CSV-файл пуст' });
    return { validHouseholds, errors, warnings };
  }

  const existingCodes = new Set(existingHouseholds.map((h) => h.code.toUpperCase()));
  const seenCodesInFile = new Set<string>();

  const streetLookup = new Map<string, Street>();
  for (const s of streets) {
    streetLookup.set(s.id.toLowerCase(), s);
    streetLookup.set(s.nameRu.toLowerCase(), s);
    streetLookup.set(s.nameTj.toLowerCase(), s);
  }

  lines.forEach((line, idx) => {
    const rowNumber = idx + 1;
    // Skip header line
    if (idx === 0 && line.toLowerCase().startsWith('code,')) {
      return;
    }

    const parts = line.split(',').map((p) => p.trim());
    if (parts.length < 4) {
      errors.push({
        rowNumber,
        raw: line,
        reason: 'Ожидается минимум 4 колонки (code,district,mahalla,street,...)',
      });
      return;
    }

    const [
      codeRaw,
      _districtRaw,
      _mahallaRaw,
      streetRaw,
      houseRaw = '',
      channelRaw = '',
      maskedContactRaw = '',
      verifiedRaw = 'false',
    ] = parts;

    const code = codeRaw.toUpperCase();
    if (!code) {
      errors.push({ rowNumber, raw: line, reason: 'Не указан код домохозяйства' });
      return;
    }

    if (existingCodes.has(code) || seenCodesInFile.has(code)) {
      errors.push({
        rowNumber,
        raw: line,
        reason: `Дубликат кода домохозяйства: ${code}`,
      });
      return;
    }

    const matchedStreet = streetLookup.get(streetRaw.toLowerCase());
    if (!matchedStreet) {
      errors.push({
        rowNumber,
        raw: line,
        reason: `Неизвестная улица: «${streetRaw}»`,
      });
      return;
    }

    const channel = normalizeChannel(channelRaw);
    if (!channel) {
      errors.push({
        rowNumber,
        raw: line,
        reason: `Недопустимый канал связи: «${channelRaw}»`,
      });
      return;
    }

    const verified = channel === 'none' ? false : parseBool(verifiedRaw);
    if (channel === 'none') {
      warnings.push(`Строка ${rowNumber} (${code}): канал не указан — создана метка «Уточнить канал»`);
    }

    seenCodesInFile.add(code);
    validHouseholds.push({
      id: code,
      code,
      streetId: matchedStreet.id,
      house: houseRaw || '1',
      channel,
      maskedContact: channel === 'none' ? '' : maskedContactRaw,
      verified,
      active: true,
    });
  });

  return { validHouseholds, errors, warnings };
}

/**
 * Section 14.2: Escapes values starting with =, +, -, @ to prevent CSV formula injection.
 */
export function escapeCsvCell(value: string | number | boolean | null | undefined): string {
  const str = value === null || value === undefined ? '' : String(value);
  const needsFormulaGuard = /^[=+\-@]/.test(str);
  const safe = needsFormulaGuard ? `'${str}` : str;
  if (safe.includes(',') || safe.includes('"') || safe.includes('\n')) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function buildCsvString(headers: string[], rows: Array<Array<string | number | boolean | null | undefined>>): string {
  const headerLine = headers.map((h) => escapeCsvCell(h)).join(',');
  const bodyLines = rows.map((row) => row.map((cell) => escapeCsvCell(cell)).join(','));
  return '\uFEFF' + [headerLine, ...bodyLines].join('\r\n');
}
