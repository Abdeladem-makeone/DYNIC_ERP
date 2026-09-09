/**
 * Structured logger — stdout (colored) + persistent error.log file.
 * Levels: info | warn | error
 * Failed requests (4xx/5xx) are always written to logs/error.log.
 */
import { appendFileSync, mkdirSync } from 'fs';
import { join, dirname }             from 'path';
import { fileURLToPath }             from 'url';

const ROOT    = join(dirname(fileURLToPath(import.meta.url)), '../../../../logs');
const LOGFILE = join(ROOT, 'error.log');

try { mkdirSync(ROOT, { recursive: true }); } catch { /* already exists */ }

const C = { info: '\x1b[36m', warn: '\x1b[33m', error: '\x1b[31m', reset: '\x1b[0m' };

function toFile(level, msg, meta = {}) {
  const line = JSON.stringify({ ts: new Date().toISOString(), level, msg, ...meta }) + '\n';
  try { appendFileSync(LOGFILE, line); } catch { /* disk full / permission */ }
}

function stdout(color, prefix, msg, meta) {
  const suffix = meta && Object.keys(meta).length ? '  ' + JSON.stringify(meta) : '';
  process.stdout.write(`${color}${prefix}${C.reset}  ${msg}${suffix}\n`);
}

export const logger = {
  info(msg, meta = {})  { stdout(C.info,  '[INFO] ', msg, meta); },
  warn(msg, meta = {})  { stdout(C.warn,  '[WARN] ', msg, meta); toFile('warn',  msg, meta); },
  error(msg, meta = {}) { stdout(C.error, '[ERROR]', msg, meta); toFile('error', msg, meta); },

  /**
   * Called by requestLogger after each response.
   * 4xx → warn level (file), 5xx → error level (file).
   */
  request(method, path, status, ms) {
    const color = status >= 500 ? C.error : status >= 400 ? C.warn : C.info;
    process.stdout.write(`${color}${method} ${path} ${status}${C.reset}  ${ms}ms\n`);
    if (status >= 400) toFile(status >= 500 ? 'error' : 'warn', `${method} ${path} ${status}`, { ms });
  },
};
