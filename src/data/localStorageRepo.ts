import { AppDatabase } from '../domain/types';
import { ObNazoratRepository } from './repository';
import { createInitialDatabase } from './seed';

const STORAGE_KEY = 'obnazorat_mvp_db_v2_1';

export class LocalStorageRepository implements ObNazoratRepository {
  load(): AppDatabase {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        const initial = createInitialDatabase();
        this.save(initial);
        return initial;
      }
      const parsed = JSON.parse(raw) as AppDatabase;
      if (!parsed || !Array.isArray(parsed.households) || !Array.isArray(parsed.outages)) {
        const initial = createInitialDatabase();
        this.save(initial);
        return initial;
      }
      const defaults = createInitialDatabase();
      return {
        ...defaults,
        ...parsed,
        residentAppeals: Array.isArray(parsed.residentAppeals) ? parsed.residentAppeals : [],
        appealOverdueHours:
          typeof parsed.appealOverdueHours === 'number' ? parsed.appealOverdueHours : 2,
        economicSettings: parsed.economicSettings ?? defaults.economicSettings,
        outageEconomics: Array.isArray(parsed.outageEconomics)
          ? parsed.outageEconomics
          : defaults.outageEconomics,
      };
    } catch {
      return createInitialDatabase();
    }
  }

  save(db: AppDatabase): void {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
    } catch {
      // Ignore storage quota errors in restricted environments
    }
  }

  reset(): AppDatabase {
    const initial = createInitialDatabase();
    this.save(initial);
    return initial;
  }

  exportJson(): string {
    return JSON.stringify(this.load(), null, 2);
  }

  importJson(json: string): AppDatabase {
    const parsed = JSON.parse(json) as AppDatabase;
    if (!parsed || !Array.isArray(parsed.households) || !Array.isArray(parsed.outages)) {
      throw new Error('Некорректный формат резервной копии JSON');
    }
    this.save(parsed);
    return parsed;
  }
}

export const localRepo = new LocalStorageRepository();
