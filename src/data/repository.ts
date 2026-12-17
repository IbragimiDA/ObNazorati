import { AppDatabase } from '../domain/types';

export interface ObNazoratRepository {
  load(): AppDatabase;
  save(db: AppDatabase): void;
  reset(): AppDatabase;
  exportJson(): string;
  importJson(json: string): AppDatabase;
}
