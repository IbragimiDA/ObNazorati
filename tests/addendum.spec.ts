import { describe, expect, it } from 'vitest';
import { createInitialDatabase } from '../src/data/seed';
import {
  addHoursToDushanbeDateTime,
  computeDurationHours,
  validateOutageDraft,
} from '../src/domain/validation';
import { publishOutageVersion } from '../src/domain/versions';
import {
  calculateOutageEconomics,
  computeDeduplicatedAffectedCount,
  getTrainingExampleEconomics,
} from '../src/domain/economics';
import {
  computeAppealAnalytics,
  createResidentAppealRecord,
  getUnreadCountForResident,
} from '../src/domain/appeals';

describe('ObNazorat Addendum Acceptance Tests (Section 5)', () => {
  it('AC-1 & AC-2: 3-hour planned outage and extension to 6 hours preserves V1', () => {
    const db = createInitialDatabase();
    const end3h = addHoursToDushanbeDateTime('20.12.2026', '09:00', 3);
    expect(end3h).toEqual({ date: '20.12.2026', time: '12:00' });

    const draft3h = {
      ...db.outages[0].draft,
      date: '20.12.2026',
      startTime: '09:00',
      restoreDate: end3h!.date,
      restoreTime: end3h!.time,
    };
    expect(validateOutageDraft(draft3h).valid).toBe(true);

    const pub1 = publishOutageVersion({
      outage: db.outages[0],
      draft: draft3h,
      streets: db.streets,
      versions: [],
      recipients: [],
      households: db.households,
      attempts: [],
      acknowledgements: [],
      statusKind: 'initial',
      actor: 'Оператор',
      nowIso: '2026-12-17T10:00:00+05:00',
    });
    expect(pub1.ok).toBe(true);

    const end6h = addHoursToDushanbeDateTime('20.12.2026', '09:00', 6);
    expect(end6h).toEqual({ date: '20.12.2026', time: '15:00' });

    const pub2 = publishOutageVersion({
      outage: pub1.outage,
      draft: { ...draft3h, restoreDate: end6h!.date, restoreTime: end6h!.time },
      streets: db.streets,
      versions: [pub1.newVersion!],
      recipients: pub1.newRecipients,
      households: db.households,
      attempts: [],
      acknowledgements: [],
      statusKind: 'updated',
      actor: 'Оператор',
      nowIso: '2026-12-17T11:00:00+05:00',
    });
    expect(pub2.ok).toBe(true);
    expect(pub1.newVersion!.restoreTime).toBe('12:00');
    expect(pub2.newVersion!.restoreTime).toBe('15:00');
  });

  it('AC-3 & AC-4: 72-hour multi-day outage & pump_stop cause without auto-restoration', () => {
    const db = createInitialDatabase();
    const end72h = addHoursToDushanbeDateTime('20.12.2026', '09:00', 72);
    expect(end72h).toEqual({ date: '23.12.2026', time: '09:00' });
    expect(computeDurationHours('20.12.2026', '09:00', end72h!.date, end72h!.time)).toBe(72);

    const draft72 = {
      ...db.outages[0].draft,
      reason: 'Остановка насоса при отключении электроэнергии',
      causeCategory: 'pump_stop' as const,
      date: '20.12.2026',
      startTime: '09:00',
      restoreDate: end72h!.date,
      restoreTime: end72h!.time,
    };
    expect(validateOutageDraft(draft72).valid).toBe(true);

    const pub = publishOutageVersion({
      outage: { ...db.outages[0], type: 'emergency' },
      draft: draft72,
      streets: db.streets,
      versions: [],
      recipients: [],
      households: db.households,
      attempts: [],
      acknowledgements: [],
      statusKind: 'initial',
      actor: 'Оператор',
      nowIso: '2026-12-17T10:00:00+05:00',
    });
    expect(pub.ok).toBe(true);
    expect(pub.outage.lifecycle).not.toBe('restored');
  });

  it('AC-5: Training economic example (Section 3.4) gives exactly 720 somoni', () => {
    const { result } = getTrainingExampleEconomics();
    expect(result.expectedVolumeM3).toBe(120);
    expect(result.undersuppliedVolumeM3).toBe(120);
    expect(result.estimatedLostRevenue).toBe(300);
    expect(result.totalAdditionalCosts).toBe(500);
    expect(result.savedVariableCost).toBe(80);
    expect(result.preliminaryNetBurden).toBe(720);
  });

  it('AC-6: Fixed-rate tariff or missing data does NOT fabricate lost revenue', () => {
    const fixedCalc = calculateOutageEconomics(
      {
        outageId: 'o-fixed',
        durationHours: 4,
        baselineFlowM3PerHour: 30,
        baselineSource: 'Расчёт',
        actualSuppliedM3: 0,
        tariffSomoniPerM3: 2.5,
        paymentType: 'fixed',
        materialsCost: 100,
        laborCost: 0,
        transportCost: 0,
        otherCost: 0,
        savedVariableCost: 20,
        deferredConsumptionM3: 0,
        marking: 'preliminary',
        updatedAt: '2026-12-17T10:00:00+05:00',
      },
      true,
    );
    expect(fixedCalc.estimatedLostRevenue).toBeNull();
    expect(fixedCalc.preliminaryNetBurden).toBeNull();
    expect(fixedCalc.revenueUnavailableReason).toContain('фиксированной платы');

    const missingCalc = calculateOutageEconomics(
      {
        outageId: 'o-missing',
        durationHours: 4,
        baselineFlowM3PerHour: null,
        baselineSource: '',
        actualSuppliedM3: null,
        tariffSomoniPerM3: null,
        paymentType: 'metered',
        materialsCost: 0,
        laborCost: 0,
        transportCost: 0,
        otherCost: 0,
        savedVariableCost: 0,
        deferredConsumptionM3: 0,
        marking: 'preliminary',
        updatedAt: '2026-12-17T10:00:00+05:00',
      },
      true,
    );
    expect(missingCalc.estimatedLostRevenue).toBeNull();
    expect(missingCalc.confidence).toBe('insufficient');
  });

  it('AC-7..AC-10: Resident appeal registration, idempotent retry, isolation & analytics', () => {
    const { appeal, deduplicated } = createResidentAppealRecord({
      existingAppeals: [],
      clientRequestId: 'req-123',
      householdId: 'H-01',
      districtId: 'ismoili_somoni',
      streetId: 'rudaki',
      address: 'дом 1',
      category: 'no_water',
      description: 'Нет воды с утра',
      nowIso: '2026-12-17T10:00:00+05:00',
    });
    expect(deduplicated).toBe(false);
    expect(appeal.ticketNumber).toBe('OBN-2026-0001');
    expect(appeal.priority).toBe('high');

    // Retry with same clientRequestId must NOT create duplicate
    const retry = createResidentAppealRecord({
      existingAppeals: [appeal],
      clientRequestId: 'req-123',
      householdId: 'H-01',
      districtId: 'ismoili_somoni',
      streetId: 'rudaki',
      address: 'дом 1',
      category: 'no_water',
      description: 'Нет воды с утра',
      nowIso: '2026-12-17T10:01:00+05:00',
    });
    expect(retry.deduplicated).toBe(true);
    expect(retry.appeal.id).toBe(appeal.id);

    // Operator reply unread count is scoped to H-01, NOT H-02
    const withOpReply = {
      ...appeal,
      firstResponseAt: '2026-12-17T10:15:00+05:00',
      messages: [
        ...appeal.messages,
        {
          id: 'msg-op-1',
          senderRole: 'operator' as const,
          senderLabel: 'Оператор',
          text: 'Бригада выехала',
          createdAt: '2026-12-17T10:15:00+05:00',
          readByResident: false,
          readByOperator: true,
        },
      ],
    };
    expect(getUnreadCountForResident([withOpReply], 'H-01')).toBe(1);
    expect(getUnreadCountForResident([withOpReply], 'H-02')).toBe(0);

    const analytics = computeAppealAnalytics([withOpReply]);
    expect(analytics.total).toBe(1);
    expect(analytics.avgFirstResponseMinutes).toBe(15);
  });

  it('Deduplicates affected households across overlapping outage zones', () => {
    const db = createInitialDatabase();
    const o1 = db.outages[0]; // rudaki + somoni = 8 households
    const o2 = { ...o1, id: 'outage-2', draft: { ...o1.draft, streetIds: ['somoni', 'sino'] } }; // somoni + sino = 7 households
    // Combined unique: rudaki(4) + somoni(4) + sino(3) = 11 households (NOT 15)
    expect(computeDeduplicatedAffectedCount([o1, o2], db.households)).toBe(11);
  });
});
