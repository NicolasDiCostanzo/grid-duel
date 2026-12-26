export const limits = [
  ['creations by one identifier', 'create', 'identifier', 5],
  ['creations from one address', 'create', 'address', 20],
  ['joins by one identifier, unknown codes included', 'join', 'identifier', 20],
  ['joins from one address, unknown codes included', 'join', 'address', 60],
] as const;

export const UNKNOWN_CODE = 'ZZZ222';
export const REAL_LIMITS = { RATE_LIMIT_SCALE: '1' };
export const SHORT_WINDOW = {
  ...REAL_LIMITS,
  RATE_WINDOW_MS: '2000',
  MESSAGE_WINDOW_MS: '2000',
};
export const LOST_ALARMS = { ...SHORT_WINDOW, LOST_ALARMS: 'true' };
export const FAILING_DELETIONS = {
  ...REAL_LIMITS,
  RATE_WINDOW_MS: '300',
  FAILED_DELETIONS: '2',
};
export const RATE_LIMITED_CLOSE = 4029;
export const UNSEATED_CAP = 8;
export const JOIN_IDENTIFIER_LIMIT = 20;
export const MESSAGE_LIMIT = 20;
export const AFTER_SHORT_WINDOW_MS = 2200;
export const RETURNS = 25;
export const RETURN_LIMIT = 30;
export const CONNECT_LIMIT = 120;
export const CREATE_ADDRESS_LIMIT = 20;
export const JOIN_ADDRESS_LIMIT = 60;
export const CREATE_IDENTIFIER_LIMIT = 5;

export const token = (n: number) => n.toString(16).padStart(32, '0');
export const address = (group: number, n: number) => `10.0.${group}.${n}`;
