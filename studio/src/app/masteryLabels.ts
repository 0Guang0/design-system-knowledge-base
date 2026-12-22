import type { MasteryLevel } from '../packages/mastery';

export const MASTERY_ORDER: readonly MasteryLevel[] = [
  'unseen',
  'understood',
  'practiced',
];

export const MASTERY_LABELS: Readonly<Record<MasteryLevel, string>> = {
  unseen: '未了解',
  understood: '已懂概念',
  practiced: '已实战用过',
};

export const MASTERY_SHORT_LABELS: Readonly<Record<MasteryLevel, string>> = {
  unseen: '未了解',
  understood: '已懂',
  practiced: '已实战',
};
