import React, { createContext, useContext } from 'react';
import ru from './ru.json';
import tj from './tj.json';
import { Lang } from '../domain/types';

type Dict = typeof ru;

const dictionaries: Record<Lang, Dict> = { ru, tj };

interface I18nContextValue {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: Dict;
}

const I18nContext = createContext<I18nContextValue>({
  lang: 'ru',
  setLang: () => {},
  t: ru,
});

export const I18nProvider: React.FC<{
  lang: Lang;
  setLang: (l: Lang) => void;
  children: React.ReactNode;
}> = ({ lang, setLang, children }) => {
  return (
    <I18nContext.Provider value={{ lang, setLang, t: dictionaries[lang] }}>
      {children}
    </I18nContext.Provider>
  );
};

export function useI18n() {
  return useContext(I18nContext);
}
