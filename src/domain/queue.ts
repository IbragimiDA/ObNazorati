import {
  Acknowledgement,
  ChannelType,
  DeliveryAttempt,
  Household,
  NotificationVersion,
  Question,
  QueueItem,
  Recipient,
} from './types';
import { getConfirmationStatus } from './coverage';
import { getChannelStatus } from './recipients';
import { parseDushanbeDateTime } from './validation';

function getLatestAttempt(
  householdId: string,
  versionId: string,
  attempts: DeliveryAttempt[],
): DeliveryAttempt | undefined {
  const filtered = attempts
    .filter((a) => a.versionId === versionId && a.householdId === householdId)
    .sort((a, b) => a.at.localeCompare(b.at));
  return filtered[filtered.length - 1];
}

function getBackupChannel(primary: ChannelType): ChannelType {
  if (primary === 'sms' || primary === 'telegram' || primary === 'whatsapp') return 'call';
  if (primary === 'call') return 'mahalla';
  return 'mahalla';
}

/**
 * Builds the "Связаться повторно" queue:
 * - Strictly ONE row per active household in the version
 * - Ordered by priority 1..6 (Section 8.4):
 *   1: channel missing or unverified
 *   2: delivery error
 *   3: confirmed only old scheduleRev (stale)
 *   4: new recipient without attempt
 *   5: no current confirmation
 *   6: open question (status !== 'closed')
 * - If < urgentThresholdHours remain before outage start, marks urgent & recommends 'call'.
 */
export function buildFollowUpQueue(params: {
  version: NotificationVersion;
  recipients: Recipient[];
  households: Household[];
  attempts: DeliveryAttempt[];
  acknowledgements: Acknowledgement[];
  questions: Question[];
  allVersions: NotificationVersion[];
  nowIso?: string;
  urgentThresholdHours?: number;
}): QueueItem[] {
  const {
    version,
    recipients,
    households,
    attempts,
    acknowledgements,
    questions,
    allVersions,
    nowIso,
    urgentThresholdHours = 3,
  } = params;

  const hhMap = new Map(households.map((h) => [h.id, h]));
  const activeRecipients = recipients.filter(
    (r) => r.versionId === version.id && !r.isRemoved,
  );

  // Determine urgency (< 3 hours before start)
  let isUrgent = false;
  if (nowIso) {
    const startTs = parseDushanbeDateTime(version.date, version.startTime);
    const nowTs = Date.parse(nowIso);
    if (startTs !== null && !Number.isNaN(nowTs)) {
      const diffHours = (startTs - nowTs) / (1000 * 60 * 60);
      if (diffHours >= 0 && diffHours < urgentThresholdHours) {
        isUrgent = true;
      }
    }
  }

  const queue: QueueItem[] = [];

  for (const r of activeRecipients) {
    const household = hhMap.get(r.householdId);
    if (!household) continue;

    const channelStatus = getChannelStatus(household);
    const latestAttempt = getLatestAttempt(household.id, version.id, attempts);
    const { status: confirmationStatus, staleVersionNo } = getConfirmationStatus(
      household.id,
      version,
      acknowledgements,
      allVersions,
    );
    const openQuestions = questions.filter(
      (q) =>
        q.outageId === version.outageId &&
        q.householdId === household.id &&
        q.status !== 'closed',
    );

    const reasons: string[] = [];
    let bestPriority: QueueItem['priority'] | null = null;
    let primaryReason: QueueItem['primaryReason'] | null = null;
    let recommendedAction = '';
    let recommendedChannel: ChannelType = household.channel;

    const register = (
      p: QueueItem['priority'],
      key: QueueItem['primaryReason'],
      label: string,
      action: string,
      recChan: ChannelType,
    ) => {
      reasons.push(label);
      if (bestPriority === null || p < bestPriority) {
        bestPriority = p;
        primaryReason = key;
        recommendedAction = action;
        recommendedChannel = recChan;
      }
    };

    if (channelStatus === 'missing' || channelStatus === 'unverified' || channelStatus === 'unavailable') {
      const label =
        channelStatus === 'missing'
          ? 'Канал не указан'
          : channelStatus === 'unverified'
            ? 'Канал не проверен'
            : 'Канал недоступен';
      const action =
        channelStatus === 'missing' ? 'Уточнить через махаллю' : 'Проверить номер / махалля';
      register(1, 'channel_missing_or_unverified', label, action, 'mahalla');
    }

    if (latestAttempt?.result === 'error') {
      register(
        2,
        'delivery_error',
        `Ошибка отправки (${household.channel.toUpperCase()})`,
        'Использовать резервный канал',
        getBackupChannel(household.channel),
      );
    }

    if (confirmationStatus === 'stale') {
      register(
        3,
        'stale_confirmation',
        `Подтверждение относится к V${staleVersionNo ?? '?'}`,
        `Сообщить V${version.versionNo}`,
        isUrgent && (household.channel === 'telegram' || household.channel === 'whatsapp' || household.channel === 'sms')
          ? 'call'
          : household.channel === 'none'
            ? 'mahalla'
            : household.channel,
      );
    }

    if (r.isNew && (!latestAttempt || latestAttempt.result === 'not_sent') && confirmationStatus !== 'confirmed') {
      register(
        4,
        'new_recipient',
        'Новый получатель',
        'Первое оповещение',
        isUrgent && (household.channel === 'telegram' || household.channel === 'whatsapp')
          ? 'call'
          : household.channel === 'none'
            ? 'mahalla'
            : household.channel,
      );
    }

    if (confirmationStatus !== 'confirmed' && confirmationStatus !== 'stale') {
      const label =
        confirmationStatus === 'no_answer'
          ? 'Нет ответа'
          : confirmationStatus === 'not_received'
            ? 'Не получил сообщение'
            : confirmationStatus === 'needs_clarification'
              ? 'Нужно уточнение'
              : 'Нет актуального подтверждения';
      const action =
        channelStatus === 'missing'
          ? 'Через махаллю'
          : isUrgent
            ? 'Срочно позвонить'
            : 'Повторить контакт';
      register(
        5,
        'no_current_confirmation',
        label,
        action,
        isUrgent ? 'call' : household.channel === 'none' ? 'mahalla' : household.channel,
      );
    }

    if (openQuestions.length > 0) {
      register(
        6,
        'open_question',
        `Открытый вопрос (${openQuestions.length})`,
        'Ответить на вопрос',
        household.channel === 'none' ? 'call' : household.channel,
      );
    }

    if (bestPriority !== null && primaryReason !== null) {
      if (isUrgent && (recommendedChannel === 'telegram' || recommendedChannel === 'whatsapp')) {
        recommendedChannel = 'call';
      }
      queue.push({
        household,
        recipient: r,
        priority: bestPriority,
        primaryReason,
        allReasons: reasons,
        recommendedAction,
        recommendedChannel,
        isUrgent,
        channelStatus,
        latestAttempt,
        confirmationStatus,
        staleVersionNo,
        openQuestions,
      });
    }
  }

  // Sort strictly by priority, then urgent, then household code
  return queue.sort((a, b) => {
    if (a.priority !== b.priority) return a.priority - b.priority;
    if (a.isUrgent !== b.isUrgent) return a.isUrgent ? -1 : 1;
    return a.household.code.localeCompare(b.household.code);
  });
}

/**
 * Returns excluded households that were previously notified and now need a cancellation notice (FR-12, Section 8.4).
 */
export function getRemovedNeedCancelNotice(params: {
  version: NotificationVersion;
  recipients: Recipient[];
  households: Household[];
  attempts: DeliveryAttempt[];
  acknowledgements: Acknowledgement[];
}): Household[] {
  const { version, recipients, households, attempts, acknowledgements } = params;
  const hhMap = new Map(households.map((h) => [h.id, h]));

  const removed = recipients.filter((r) => r.versionId === version.id && r.isRemoved);
  const result: Household[] = [];

  for (const r of removed) {
    const h = hhMap.get(r.householdId);
    if (!h) continue;
    const wasNotified =
      attempts.some(
        (a) =>
          a.outageId === version.outageId &&
          a.householdId === h.id &&
          a.result !== 'not_sent' &&
          a.result !== 'error',
      ) ||
      acknowledgements.some(
        (ack) => ack.outageId === version.outageId && ack.householdId === h.id && ack.answer === 'received',
      );
    if (wasNotified) {
      result.push(h);
    }
  }

  return result.sort((a, b) => a.code.localeCompare(b.code));
}
