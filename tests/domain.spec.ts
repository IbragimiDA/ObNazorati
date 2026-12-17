import { describe, expect, it } from 'vitest';
import { createInitialDatabase } from '../src/data/seed';
import { computeAffectedHouseholds, getChannelStatus } from '../src/domain/recipients';
import { buildPublishPreview, publishOutageVersion } from '../src/domain/versions';
import { computeCoverage } from '../src/domain/coverage';
import { buildFollowUpQueue, getRemovedNeedCancelNotice } from '../src/domain/queue';
import { parseAndValidateCsv, escapeCsvCell } from '../src/domain/csv';
import { validateOutageDraft } from '../src/domain/validation';
import { buildShortSms } from '../src/domain/templates';
import {
  canCloseEmergency,
  createHydrometWarning,
  createWaterTankerTask,
  evaluateWaterParam,
  registerStationEmergency,
} from '../src/domain/emergency';
import { Acknowledgement, DeliveryAttempt, Question } from '../src/domain/types';

describe('ObNazorat Domain Logic (ТЗ Section 18: T1–T18 & Extensions)', () => {
  it('T1: Выбрать только Рудаки -> 4 семьи', () => {
    const db = createInitialDatabase();
    const list = computeAffectedHouseholds(db.households, ['rudaki']);
    expect(list.map((h) => h.code)).toEqual(['H-01', 'H-02', 'H-03', 'H-04']);
  });

  it('T2: Рудаки и Сомони -> 8 семей без дублей', () => {
    const db = createInitialDatabase();
    const list = computeAffectedHouseholds(db.households, ['rudaki', 'somoni', 'rudaki']);
    expect(list).toHaveLength(8);
    expect(new Set(list.map((h) => h.id)).size).toBe(8);
  });

  it('T3 & T4: V1 (Рудаки + Сомони) без ответов -> метки канала у H-04 и H-08; 3 подтверждения -> 37.5%', () => {
    const db = createInitialDatabase();
    const outage = db.outages[0];
    const pub1 = publishOutageVersion({
      outage,
      draft: outage.draft,
      streets: db.streets,
      versions: db.versions,
      recipients: db.recipients,
      households: db.households,
      attempts: db.deliveryAttempts,
      acknowledgements: db.acknowledgements,
      statusKind: 'initial',
      actor: 'Диспетчер',
      nowIso: '2026-12-17T10:35:00+05:00',
    });
    expect(pub1.ok).toBe(true);
    const v1 = pub1.newVersion!;

    const qEmpty = buildFollowUpQueue({
      version: v1,
      recipients: pub1.newRecipients,
      households: db.households,
      attempts: [],
      acknowledgements: [],
      questions: [],
      allVersions: [v1],
    });
    expect(qEmpty).toHaveLength(8);
    const h04 = qEmpty.find((i) => i.household.code === 'H-04');
    const h08 = qEmpty.find((i) => i.household.code === 'H-08');
    expect(h04?.priority).toBe(1);
    expect(h04?.channelStatus).toBe('missing');
    expect(h08?.priority).toBe(1);
    expect(h08?.channelStatus).toBe('unverified');

    const acks: Acknowledgement[] = ['H-01', 'H-02', 'H-05'].map((hid, i) => ({
      id: `ack-${i}`,
      outageId: outage.id,
      versionId: v1.id,
      scheduleRev: v1.scheduleRev,
      householdId: hid,
      answer: 'received',
      actor: 'Демо',
      at: `2026-12-17T10:4${i}:00+05:00`,
    }));

    const cov = computeCoverage(v1, pub1.newRecipients, acks);
    expect(cov.confirmedCount).toBe(3);
    expect(cov.activeCount).toBe(8);
    expect(cov.percent).toBe(37.5);
  });

  it('T5: Изменение черновика без публикации не меняет текущую версию', () => {
    const db = createInitialDatabase();
    const pub1 = publishOutageVersion({
      outage: db.outages[0],
      draft: db.outages[0].draft,
      streets: db.streets,
      versions: [],
      recipients: [],
      households: db.households,
      attempts: [],
      acknowledgements: [],
      statusKind: 'initial',
      actor: 'Диспетчер',
      nowIso: '2026-12-17T10:35:00+05:00',
    });
    const draftEdited = {
      ...pub1.outage,
      draft: { ...pub1.outage.draft, startTime: '10:00' },
    };
    expect(draftEdited.currentVersionId).toBe(pub1.newVersion!.id);
    expect(pub1.newVersion!.startTime).toBe('09:00');
  });

  it('T6–T11: Полный сценарий V1 -> V2 (смена времени + Фирдавси) -> V3 (+ Айни без смены времени)', () => {
    const db = createInitialDatabase();
    const o0 = db.outages[0];

    // V1
    const pub1 = publishOutageVersion({
      outage: o0,
      draft: o0.draft,
      streets: db.streets,
      versions: [],
      recipients: [],
      households: db.households,
      attempts: [],
      acknowledgements: [],
      statusKind: 'initial',
      actor: 'Диспетчер',
      nowIso: '2026-12-17T10:35:00+05:00',
    });
    const v1 = pub1.newVersion!;
    const versions = [v1];
    const recipients = [...pub1.newRecipients];

    const attempts: DeliveryAttempt[] = [
      {
        id: 'att-err-h07',
        outageId: o0.id,
        versionId: v1.id,
        recipientId: `${v1.id}-H-07`,
        householdId: 'H-07',
        channel: 'sms',
        result: 'error',
        isDemo: true,
        actor: 'Диспетчер',
        at: '2026-12-17T10:36:00+05:00',
      },
    ];

    const acks: Acknowledgement[] = ['H-01', 'H-02', 'H-05'].map((hid, idx) => ({
      id: `ack-v1-${hid}`,
      outageId: o0.id,
      versionId: v1.id,
      scheduleRev: v1.scheduleRev,
      householdId: hid,
      answer: 'received',
      actor: 'Житель',
      at: `2026-12-17T10:37:0${idx}+05:00`,
    }));

    const questions: Question[] = [
      {
        id: 'q-h06',
        outageId: o0.id,
        versionId: v1.id,
        householdId: 'H-06',
        text: 'Будет ли вода вечером?',
        status: 'new',
        createdAt: '2026-12-17T10:38:00+05:00',
        updatedAt: '2026-12-17T10:38:00+05:00',
      },
    ];

    // Preview V2: 11:00–18:00 + Фирдавси
    const draftV2 = {
      ...pub1.outage.draft,
      startTime: '11:00',
      restoreTime: '18:00',
      streetIds: ['rudaki', 'somoni', 'firdavsi'],
    };
    const preview2 = buildPublishPreview({
      outage: pub1.outage,
      draft: draftV2,
      allOutages: [pub1.outage],
      versions,
      recipients,
      households: db.households,
      attempts,
      acknowledgements: acks,
      statusKind: 'updated',
    });
    expect(preview2.totalActiveRecipients).toBe(12);
    expect(preview2.newHouseholdIds).toHaveLength(4);
    expect(preview2.staleConfirmationHouseholdIds).toHaveLength(3);

    // T6: Publish V2
    const pub2 = publishOutageVersion({
      outage: pub1.outage,
      draft: draftV2,
      streets: db.streets,
      versions,
      recipients,
      households: db.households,
      attempts,
      acknowledgements: acks,
      statusKind: 'updated',
      actor: 'Диспетчер',
      nowIso: '2026-12-17T11:00:00+05:00',
    });
    const v2 = pub2.newVersion!;
    versions.push(v2);
    recipients.push(...pub2.newRecipients);

    expect(v2.versionNo).toBe(2);
    expect(v2.scheduleRev).toBe(2);
    expect(computeCoverage(v2, recipients, acks).confirmedCount).toBe(0);

    // T7: Queue at V2 has 12 unique rows
    const qV2 = buildFollowUpQueue({
      version: v2,
      recipients,
      households: db.households,
      attempts,
      acknowledgements: acks,
      questions,
      allVersions: versions,
    });
    expect(qV2).toHaveLength(12);
    expect(new Set(qV2.map((i) => i.household.id)).size).toBe(12);

    // T9: Late answer on V1 (scheduleRev=1) does NOT change V2 coverage
    acks.push({
      id: 'ack-late-h03',
      outageId: o0.id,
      versionId: v1.id,
      scheduleRev: 1,
      householdId: 'H-03',
      answer: 'received',
      actor: 'Запоздалый ответ',
      at: '2026-12-17T11:05:00+05:00',
    });
    expect(computeCoverage(v2, recipients, acks).confirmedCount).toBe(0);

    // T8: Confirm H-01, H-02, H-09 on V2 -> 3/12 = 25%
    for (const hid of ['H-01', 'H-02', 'H-09']) {
      acks.push({
        id: `ack-v2-${hid}`,
        outageId: o0.id,
        versionId: v2.id,
        scheduleRev: v2.scheduleRev,
        householdId: hid,
        answer: 'received',
        actor: 'Житель',
        at: '2026-12-17T11:10:00+05:00',
      });
    }
    const covV2 = computeCoverage(v2, recipients, acks);
    expect(covV2.confirmedCount).toBe(3);
    expect(covV2.percent).toBe(25);

    // T10: Repeat confirmation on H-01 for V2 -> count stays 3
    acks.push({
      id: 'ack-v2-h01-repeat',
      outageId: o0.id,
      versionId: v2.id,
      scheduleRev: v2.scheduleRev,
      householdId: 'H-01',
      answer: 'received',
      actor: 'Житель',
      at: '2026-12-17T11:11:00+05:00',
    });
    expect(computeCoverage(v2, recipients, acks).confirmedCount).toBe(3);

    // T11: Add street Айни WITHOUT changing time -> 15 families, 3 new, coverage 3/15 = 20%
    const draftV3 = {
      ...pub2.outage.draft,
      streetIds: ['rudaki', 'somoni', 'firdavsi', 'aini'],
    };
    const pub3 = publishOutageVersion({
      outage: pub2.outage,
      draft: draftV3,
      streets: db.streets,
      versions,
      recipients,
      households: db.households,
      attempts,
      acknowledgements: acks,
      statusKind: 'updated',
      actor: 'Диспетчер',
      nowIso: '2026-12-17T11:20:00+05:00',
    });
    const v3 = pub3.newVersion!;
    versions.push(v3);
    recipients.push(...pub3.newRecipients);

    expect(v3.versionNo).toBe(3);
    expect(v3.scheduleRev).toBe(2); // scheduleRev stayed 2!
    expect(pub3.newRecipients.filter((r) => r.isNew)).toHaveLength(3);
    const covV3 = computeCoverage(v3, recipients, acks);
    expect(covV3.activeCount).toBe(15);
    expect(covV3.confirmedCount).toBe(3);
    expect(covV3.percent).toBe(20);
  });

  it('T12: Удалить улицу и опубликовать -> исключённые в истории; оповещённым задача «Сообщить об отмене»', () => {
    const db = createInitialDatabase();
    const pub1 = publishOutageVersion({
      outage: db.outages[0],
      draft: db.outages[0].draft, // rudaki + somoni
      streets: db.streets,
      versions: [],
      recipients: [],
      households: db.households,
      attempts: [],
      acknowledgements: [],
      statusKind: 'initial',
      actor: 'Диспетчер',
      nowIso: '2026-12-17T10:35:00+05:00',
    });
    const v1 = pub1.newVersion!;
    // H-05 (Somoni) confirmed V1
    const acks: Acknowledgement[] = [
      {
        id: 'ack-somoni',
        outageId: db.outages[0].id,
        versionId: v1.id,
        scheduleRev: v1.scheduleRev,
        householdId: 'H-05',
        answer: 'received',
        actor: 'Житель',
        at: '2026-12-17T10:36:00+05:00',
      },
    ];

    // Remove Somoni, keep only Rudaki
    const pub2 = publishOutageVersion({
      outage: pub1.outage,
      draft: { ...pub1.outage.draft, streetIds: ['rudaki'] },
      streets: db.streets,
      versions: [v1],
      recipients: pub1.newRecipients,
      households: db.households,
      attempts: [],
      acknowledgements: acks,
      statusKind: 'updated',
      actor: 'Диспетчер',
      nowIso: '2026-12-17T10:40:00+05:00',
    });
    const v2 = pub2.newVersion!;
    const cancelTasks = getRemovedNeedCancelNotice({
      version: v2,
      recipients: pub2.newRecipients,
      households: db.households,
      attempts: [],
      acknowledgements: acks,
    });
    expect(cancelTasks.map((h) => h.code)).toEqual(['H-05']);
    expect(computeCoverage(v2, pub2.newRecipients, acks).activeCount).toBe(4);
  });

  it('T13: Закрыть вопрос H-06 -> снята только причина «вопрос»', () => {
    const db = createInitialDatabase();
    const pub1 = publishOutageVersion({
      outage: db.outages[0],
      draft: db.outages[0].draft,
      streets: db.streets,
      versions: [],
      recipients: [],
      households: db.households,
      attempts: [],
      acknowledgements: [],
      statusKind: 'initial',
      actor: 'Диспетчер',
      nowIso: '2026-12-17T10:35:00+05:00',
    });
    const v1 = pub1.newVersion!;
    const acks: Acknowledgement[] = [
      {
        id: 'ack-h06',
        outageId: db.outages[0].id,
        versionId: v1.id,
        scheduleRev: v1.scheduleRev,
        householdId: 'H-06',
        answer: 'received',
        actor: 'Житель',
        at: '2026-12-17T10:36:00+05:00',
      },
    ];
    const qOpen: Question = {
      id: 'q-1',
      outageId: db.outages[0].id,
      versionId: v1.id,
      householdId: 'H-06',
      text: 'Вопрос',
      status: 'new',
      createdAt: '2026-12-17T10:37:00+05:00',
      updatedAt: '2026-12-17T10:37:00+05:00',
    };

    const qBefore = buildFollowUpQueue({
      version: v1,
      recipients: pub1.newRecipients,
      households: db.households,
      attempts: [],
      acknowledgements: acks,
      questions: [qOpen],
      allVersions: [v1],
    });
    expect(qBefore.find((i) => i.household.code === 'H-06')?.primaryReason).toBe('open_question');

    const qAfter = buildFollowUpQueue({
      version: v1,
      recipients: pub1.newRecipients,
      households: db.households,
      attempts: [],
      acknowledgements: acks,
      questions: [{ ...qOpen, status: 'closed' }],
      allVersions: [v1],
    });
    expect(qAfter.find((i) => i.household.code === 'H-06')).toBeUndefined();
  });

  it('T14: Окончание раньше начала -> публикация запрещена', () => {
    const db = createInitialDatabase();
    const res = validateOutageDraft({
      ...db.outages[0].draft,
      startTime: '18:00',
      restoreTime: '09:00',
    });
    expect(res.valid).toBe(false);
    expect(res.errors.restoreTime).toBeDefined();
  });

  it('T15: CSV с повторным кодом и неизвестной улицей -> ошибки показаны, база цела', () => {
    const db = createInitialDatabase();
    const csv = [
      'code,district,mahalla,street,house,channel,masked_contact,verified',
      'H-01,ismoili_somoni,demo-1,Рудаки,1,telegram,@dup,true',
      'H-99,sino,demo-9,Несуществующая,5,sms,+992 90 000,true',
    ].join('\n');
    const result = parseAndValidateCsv(csv, db.households, db.streets);
    expect(result.errors).toHaveLength(2);
    expect(result.validHouseholds).toHaveLength(0);
    expect(escapeCsvCell('=CMD()')).toBe("'=CMD()");
  });

  it('SMS UCS-2 counter & Channel status', () => {
    const db = createInitialDatabase();
    const pub1 = publishOutageVersion({
      outage: db.outages[0],
      draft: db.outages[0].draft,
      streets: db.streets,
      versions: [],
      recipients: [],
      households: db.households,
      attempts: [],
      acknowledgements: [],
      statusKind: 'initial',
      actor: 'Диспетчер',
      nowIso: '2026-12-17T10:35:00+05:00',
    });
    const sms = buildShortSms(pub1.newVersion!, db.streets, 'ru');
    expect(sms.chars).toBe(sms.text.length);
    expect(sms.segments).toBe(sms.chars <= 70 ? 1 : Math.ceil(sms.chars / 67));
    expect(getChannelStatus(db.households[3])).toBe('missing');
  });

  it('Extensions E1–E4, S1–S2, Q1, H1', () => {
    const db = createInitialDatabase();
    const ns1 = db.stations[0];
    const ns2 = db.stations[1];

    // E1: Failure at НС-01 -> A1: 8 families + 1 social object, eta "уточняется"
    const a1 = registerStationEmergency({
      station: ns1,
      existingEmergencies: [],
      households: db.households,
      socialObjects: db.socialObjects,
      reason: 'Сбой электропитания',
      level: 'orange',
      etaText: 'уточняется',
      offlineSimulated: false,
      nowIso: '2026-12-17T12:00:00+05:00',
    });
    expect(a1.code).toBe('A1');
    expect(a1.affectedHouseholdIds).toHaveLength(8);
    expect(a1.affectedSocialObjectIds).toHaveLength(1); // S1: counted separately
    expect(a1.etaText).toBe('уточняется');

    // E2: Add НС-02 -> A2: 12 families + 2 social objects total across A1+A2
    const a2 = registerStationEmergency({
      station: ns2,
      existingEmergencies: [a1],
      households: db.households,
      socialObjects: db.socialObjects,
      reason: 'Падение давления',
      level: 'red',
      etaText: '18:00',
      offlineSimulated: true, // E4: offline save
      nowIso: '2026-12-17T12:05:00+05:00',
    });
    expect(a2.code).toBe('A2');
    expect(a2.savedOffline).toBe(true);
    const totalAffectedFamilies = new Set([
      ...a1.affectedHouseholdIds,
      ...a2.affectedHouseholdIds,
    ]);
    const totalAffectedSocials = new Set([
      ...a1.affectedSocialObjectIds,
      ...a2.affectedSocialObjectIds,
    ]);
    expect(totalAffectedFamilies.size).toBe(12);
    expect(totalAffectedSocials.size).toBe(2);

    // E3: Power restored, water not flowing -> cannot close emergency
    expect(
      canCloseEmergency({ ...ns1, powerState: 'ok', pumpState: 'ok', waterState: 'off' }),
    ).toBe(false);
    expect(
      canCloseEmergency({ ...ns1, powerState: 'ok', pumpState: 'ok', waterState: 'ok' }),
    ).toBe(true);

    // S2: Assigning tanker sets status 'assigned', not 'delivered'
    const tanker = createWaterTankerTask({
      emergencyId: a1.id,
      targetName: 'Поликлиника №1',
      streetId: 'rudaki',
      scheduledTime: '14:00',
      volumeLiters: 5000,
      assignee: 'Водовоз №3',
      nowIso: '2026-12-17T12:10:00+05:00',
    });
    expect(tanker.status).toBe('assigned');

    // Q1: Removing norm makes status 'not_evaluated' ("не оценено")
    const paramNoNorm = { ...db.waterSamples[0].params[0], normMax: null, normMin: null };
    expect(evaluateWaterParam(paramNoNorm)).toBe('not_evaluated');

    // H1: Hydromet training warning never creates EmergencyEvent
    const hm = createHydrometWarning({
      hazardType: 'heavy_rain',
      source: 'Учебный прогноз Гидромет',
      validUntil: '18.12.2026 20:00',
      affectedDistrictIds: ['ismoili_somoni'],
      affectedIntake: 'Самотёчный водозабор (Варзоб)',
      note: 'Ожидается повышение мутности',
      nowIso: '2026-12-17T12:15:00+05:00',
    });
    expect(hm.isTraining).toBe(true);
  });
});
