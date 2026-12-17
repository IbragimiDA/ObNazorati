import {
  Lang,
  NotificationVersion,
  OutageDraft,
  Street,
  VersionStatusKind,
} from './types';

function formatStreetsList(streetIds: string[], streets: Street[], lang: Lang): string {
  const map = new Map(streets.map((s) => [s.id, s]));
  return streetIds
    .map((id) => {
      const s = map.get(id);
      if (!s) return id;
      return lang === 'tj' ? s.nameTj : s.nameRu;
    })
    .join(', ');
}

function formatWindow(date: string, start: string, restoreDate: string, restoreTime: string): string {
  if (!restoreDate || restoreDate === date) {
    return `${start}–${restoreTime}`;
  }
  return `${date} ${start} – ${restoreDate} ${restoreTime}`;
}

/**
 * Generates RU & TJ notification messages strictly following Section 10 of ТЗ.
 */
export function buildNotificationTexts(params: {
  draft: OutageDraft;
  streets: Street[];
  versionNo: number;
  statusKind: VersionStatusKind;
  previousVersion?: NotificationVersion | null;
}): { ru: string; tj: string } {
  const { draft, streets, versionNo, statusKind, previousVersion } = params;
  const streetsRu = formatStreetsList(draft.streetIds, streets, 'ru');
  const streetsTj = formatStreetsList(draft.streetIds, streets, 'tj');
  const restoreDate = draft.restoreDate || draft.date;
  const endDisplay =
    restoreDate === draft.date ? draft.restoreTime : `${restoreDate} ${draft.restoreTime}`;

  if (statusKind === 'cancelled') {
    return {
      ru: `Отключение воды, объявленное на ${draft.date} (ул. ${streetsRu}), отменено. Вопросы: ${draft.dispatchContact}. Версия V${versionNo}`,
      tj: `Қатъи об, ки барои санаи ${draft.date} (кӯчаҳои ${streetsTj}) эълон шуда буд, бекор карда шуд. Саволҳо: ${draft.dispatchContact}. Нусхаи V${versionNo}`,
    };
  }

  if (statusKind === 'restored') {
    return {
      ru: `Подача воды на ул. ${streetsRu} восстановлена. Если воды нет, сообщите: ${draft.dispatchContact}. Версия V${versionNo}`,
      tj: `Таъминоти об дар кӯчаҳои ${streetsTj} барқарор шуд. Агар об набошад, ба ${draft.dispatchContact} хабар диҳед. Нусхаи V${versionNo}`,
    };
  }

  const altRu =
    draft.altWaterConfirmed && draft.altWaterLocation
      ? ` Подвоз/альтернативное водоснабжение: ${draft.altWaterLocation}${draft.altWaterSchedule ? ` (${draft.altWaterSchedule})` : ''}${draft.altWaterConfirmedBy ? ` [подтв.: ${draft.altWaterConfirmedBy}]` : ''}.`
      : '';
  const altTj =
    draft.altWaterConfirmed && draft.altWaterLocation
      ? ` Обтаъминкунии алтернативӣ: ${draft.altWaterLocation}${draft.altWaterSchedule ? ` (${draft.altWaterSchedule})` : ''}.`
      : '';

  if (statusKind === 'updated' && previousVersion) {
    const oldWin = formatWindow(
      previousVersion.date,
      previousVersion.startTime,
      previousVersion.restoreDate,
      previousVersion.restoreTime,
    );
    return {
      ru: `ИЗМЕНЕНИЕ ГРАФИКА! Воды не будет ${draft.date} с ${draft.startTime}, ожидаемое возобновление ${endDisplay} на ул. ${streetsRu}. Прежнее время (${oldWin}) больше не действует. Подтвердите ещё раз.${altRu} Вопросы: ${draft.dispatchContact}. Версия V${versionNo}`,
      tj: `ТАҒЙИРИ ҶАДВАЛ! Қатъи об акнун аз ${draft.startTime} то тахминан ${endDisplay}, ${draft.date} дар кӯчаҳои ${streetsTj}. Ҷадвали пештара (${oldWin}) дигар амал намекунад. Лутфан аз нав тасдиқ кунед.${altTj} Саволҳо: ${draft.dispatchContact}. Нусхаи V${versionNo}`,
    };
  }

  return {
    ru: `Уважаемые жители! В связи с ремонтом (${draft.reason}) ${draft.date} с ${draft.startTime} не будет воды на ул. ${streetsRu}. Ожидаемое возобновление: ${endDisplay}. Заранее запаситесь водой.${altRu} Вопросы: ${draft.dispatchContact}. Подтвердите получение. Версия V${versionNo}`,
    tj: `Сокинони муҳтарам! Бинобар корҳои таъмирӣ (${draft.reason}) санаи ${draft.date} аз соати ${draft.startTime} таъминоти об дар кӯчаҳои ${streetsTj} қатъ мегардад. Вақти тахминии барқароршавӣ: ${endDisplay}. Лутфан обро пешакӣ захира кунед.${altTj} Саволҳо: ${draft.dispatchContact}. Гирифтани паёмро тасдиқ кунед. Нусхаи V${versionNo}`,
  };
}

/**
 * FR-18: "Что изменилось" concise diff message only about the change.
 */
export function buildWhatsChangedText(
  prev: NotificationVersion | null | undefined,
  current: NotificationVersion,
  streets: Street[],
  lang: Lang,
): string {
  const streetsList = formatStreetsList(current.streetIds, streets, lang);
  if (!prev) {
    return lang === 'tj'
      ? `Нусхаи аввал V${current.versionNo}: ${current.date}, ${current.startTime}–${current.restoreTime}, кӯчаҳои ${streetsList}.`
      : `Первая публикация V${current.versionNo}: ${current.date}, ${current.startTime}–${current.restoreTime}, ул. ${streetsList}.`;
  }

  const oldWin = `${prev.date} ${prev.startTime}–${prev.restoreTime}`;
  const newWin = `${current.date} ${current.startTime}–${current.restoreTime}`;
  const timeChanged = oldWin !== newWin;
  const addedStreets = current.streetIds.filter((s) => !prev.streetIds.includes(s));
  const addedText = formatStreetsList(addedStreets, streets, lang);

  if (lang === 'tj') {
    const parts = [`Тағйирот ба V${current.versionNo}:`];
    if (timeChanged) parts.push(`вақт аз ${oldWin} ба ${newWin} иваз шуд`);
    if (addedText) parts.push(`кӯчаҳои нав: ${addedText}`);
    if (!timeChanged && !addedText) parts.push(`тафсилоти эълон нав шуд`);
    return parts.join(' ') + '.';
  }

  const parts = [`Изменение к V${current.versionNo}:`];
  if (timeChanged) parts.push(`время перенесено с ${oldWin} на ${newWin}`);
  if (addedText) parts.push(`добавлены улицы: ${addedText}`);
  if (!timeChanged && !addedText) parts.push(`обновлены условия отключения`);
  return parts.join('; ') + '.';
}

/**
 * Section 10.6: Short SMS template + UCS-2 (Cyrillic) character and segment calculator.
 */
export function buildShortSms(
  version: NotificationVersion,
  streets: Street[],
  lang: Lang,
): { text: string; chars: number; segments: number } {
  const streetsList = formatStreetsList(version.streetIds, streets, lang);
  const text =
    lang === 'tj'
      ? `ОБ: ${version.date} ${version.startTime}-${version.restoreTime}, ${streetsList}. 1-гирифтам 2-савол. V${version.versionNo}`
      : `ВОДА: ${version.date} ${version.startTime}-${version.restoreTime}, ${streetsList}. 1-получил 2-вопрос. V${version.versionNo}`;

  const chars = text.length;
  // UCS-2 Cyrillic SMS limits: 70 chars for single part, 67 chars per part for multi-part
  const segments = chars <= 70 ? 1 : Math.ceil(chars / 67);
  return { text, chars, segments };
}

/**
 * Section 10.4: 5-step phone call script.
 */
export function buildCallScript(
  version: NotificationVersion,
  previousVersion: NotificationVersion | null | undefined,
  streets: Street[],
  lang: Lang,
): string[] {
  const streetsList = formatStreetsList(version.streetIds, streets, lang);
  const isChanged =
    previousVersion &&
    (previousVersion.date !== version.date ||
      previousVersion.startTime !== version.startTime ||
      previousVersion.restoreTime !== version.restoreTime);

  if (lang === 'tj') {
    const steps = [
      `1. «Ассалому алайкум! Мо аз водоканал занг мезанем (дар намоиш — занги таълимӣ).»`,
      `2. Кӯча, сана ва вақтро гӯед: кӯчаҳои ${streetsList}, ${version.date}, аз ${version.startTime} то ${version.restoreTime}.`,
    ];
    if (isChanged && previousVersion) {
      steps.push(
        `3. Агар вақт тағйир ёфта бошад: «Вақти корҳо тағйир ёфт! Пештар ${previousVersion.startTime}–${previousVersion.restoreTime} буд, акнун ${version.startTime}–${version.restoreTime}.»`,
      );
    } else {
      steps.push(`3. Сабаб: ${version.reason}. Тавсия диҳед, ки обро пешакӣ захира кунанд.`);
    }
    steps.push(`4. Пурсед: «Шумо фаҳмидед? Ягон савол доред? Барои об кӯмак лозим аст?»`);
    steps.push(`5. Натиҷаро дар система қайд кунед: тасдиқ кард, савол, ҷавоб надод ё рақам нодуруст.`);
    return steps;
  }

  const steps = [
    `1. «Ассалому алейкум! Здравствуйте, звоним из водоканала» (в демо — учебный звонок).`,
    `2. Назвать улицу, дату, начало и ожидаемое окончание: ул. ${streetsList}, ${version.date}, с ${version.startTime} до ${version.restoreTime}.`,
  ];
  if (isChanged && previousVersion) {
    steps.push(
      `3. Обязательно сказать: «Время изменилось! Раньше было ${previousVersion.startTime}–${previousVersion.restoreTime}, теперь ${version.startTime}–${version.restoreTime}.»`,
    );
  } else {
    steps.push(`3. Назвать причину (${version.reason}) и напомнить запастись водой.`);
  }
  steps.push(`4. Спросить: «Вы поняли? Есть ли вопросы? Нужна ли помощь с водой?»`);
  steps.push(`5. Отметить результат в системе: подтвердил, вопрос, не ответил, неверный номер.`);
  return steps;
}

export function buildBoilWaterNotice(
  lang: Lang,
  p: { zone: string; until: string; contact: string },
): string {
  if (lang === 'tj') {
    const until = p.until ? ` то ${p.until}` : '';
    return `Сокинони муҳтарам! Сифати об дар минтақаи ${p.zone} муваққатан паст шудааст. Лутфан обро пеш аз истеъмол${until} ҷӯшонед. Ҳангоми тағйир ёфтани вазъ иловатан хабар медиҳем. Саволҳо: ${p.contact}.`;
  }
  const until = p.until ? ` до ${p.until}` : '';
  return `Уважаемые жители! Качество воды в зоне ${p.zone} временно снижено. Пожалуйста, кипятите воду перед употреблением${until}. При изменении ситуации мы сообщим дополнительно. Вопросы: ${p.contact}.`;
}
