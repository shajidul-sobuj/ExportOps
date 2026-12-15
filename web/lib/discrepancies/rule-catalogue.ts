/** Size of the deterministic rule catalogue run by the worker (R01–R23 core spec + R24–R28 B/L & UD). */
export const RULE_COUNT = 28;
export const RULE_IDS: readonly string[] = Array.from({ length: RULE_COUNT }, (_, i) => `R${String(i + 1).padStart(2, '0')}`);
/** "R01–R28" */
export const RULE_RANGE = `${RULE_IDS[0]}–${RULE_IDS[RULE_IDS.length - 1]}`;
