const IDLE_DISCONNECT_PATTERNS = [
  'connection terminated unexpectedly',
  'client has encountered a connection error',
  'terminating connection due to administrator command',
  'connection ended unexpectedly',
  'socket hang up',
  'broken pipe',
];

const IDLE_DISCONNECT_CODES = new Set([
  'ECONNRESET',
  'EPIPE',
  'ETIMEDOUT',
  '57P01', // admin_shutdown (Cloud SQL scale-to-zero / maintenance)
  '57P02', // crash_shutdown
  '57P03', // cannot_connect_now
]);

/**
 * Cloud SQL Developer Edition automatically scales to zero when idle and closes
 * pooled backend sockets. `pg.Pool` evicts dead idle clients and opens fresh
 * connections lazily on the next query, so expected idle terminations should
 * not surface as unhandled pool errors.
 */
export function isExpectedIdlePoolDisconnect(error: unknown): boolean {
  if (!error || typeof error !== 'object') {
    return false;
  }

  const record = error as { code?: unknown; message?: unknown };
  const code = typeof record.code === 'string' ? record.code.toUpperCase() : '';
  if (code && IDLE_DISCONNECT_CODES.has(code)) {
    return true;
  }

  const message =
    typeof record.message === 'string' ? record.message.toLowerCase() : '';
  if (!message) {
    return false;
  }

  return IDLE_DISCONNECT_PATTERNS.some((pattern) => message.includes(pattern));
}
