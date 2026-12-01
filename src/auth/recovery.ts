/**
 * "Forgot your login?" (owner, 2026-12-01, the review round of spec #323): a locked-out viewer proves they own this
 * KaijuFlow and sets a new login (or turns sign-in off). The settings are never touched. Three proofs:
 *   - the recovery key, shown once when a login is made (stored hashed, src/auth/auth.ts);
 *   - the password of any Usenet provider KaijuFlow holds (main or block/backup, switched on or not);
 *   - the last resort: a one-time code KaijuFlow writes to config/reset-code.txt and its log, valid 15 minutes and once,
 *     so it only works for someone who can open the config folder. A new press replaces it.
 * Wrong answers are said in words and limited: WRONG_TRIES wrong keys or passwords lock those two proofs for LOCK_MS,
 * and WRONG_TRIES wrong codes void the code.
 */

import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { CONFIG_DIR, normaliseCode, randomCode, recoveryKeyMatches } from './auth.js';

export const RESET_CODE_FILE = path.join(CONFIG_DIR, 'reset-code.txt');
/** How long a one-time code works (owner, 2026-12-01). */
export const CODE_LIFETIME_MS = 15 * 60_000;
/** Wrong answers allowed before a lock (picked by the fix-up builder; for the owner to confirm). */
export const WRONG_TRIES = 5;
/** How long the recovery key and provider password are locked after WRONG_TRIES wrong answers (as above). */
export const LOCK_MS = 15 * 60_000;

export type ProofKind = 'recovery-key' | 'provider-password' | 'code';
export interface Proof { kind: ProofKind; value: string }
export type ProofCheck = { ok: true } | { ok: false; status: 403 | 429; error: string };

interface RecoveryDeps {
  /** Every password of every Usenet provider KaijuFlow holds. */
  providerPasswords: () => string[];
  now?: () => number;
  log?: (line: string) => void;
}

const digest = (v: string) => crypto.createHash('sha256').update(v).digest();
const same = (a: string, b: string) => crypto.timingSafeEqual(digest(a), digest(b));
const triesLeft = (n: number) => (n === 1 ? '1 more try' : `${n} more tries`);

export function createRecovery(deps: RecoveryDeps) {
  const now = deps.now ?? Date.now;
  const log = deps.log ?? ((line: string) => console.warn(line));
  let wrong = 0;
  let lockedUntil = 0;
  let code: { value: string; expiresAt: number; wrong: number } | null = null;

  const voidCode = () => {
    code = null;
    fs.rmSync(RESET_CODE_FILE, { force: true });
  };

  return {
    /** What the sign-in page may offer: the provider password only when a provider has one. */
    offers: () => ({ providerPassword: deps.providerPasswords().some(Boolean) }),

    /** "Lost both?": a new one-time code in config/reset-code.txt and the log; it replaces any earlier one. */
    issueCode(): void {
      const value = randomCode(2, 4);
      code = { value: normaliseCode(value), expiresAt: now() + CODE_LIFETIME_MS, wrong: 0 };
      fs.mkdirSync(CONFIG_DIR, { recursive: true });
      fs.writeFileSync(RESET_CODE_FILE, [
        `KaijuFlow login reset code: ${value}`,
        '',
        'Type it on the sign-in page ("Forgot your login?", then "Lost both?") to set a new login.',
        `It works once, until ${new Date(code.expiresAt).toISOString()} (15 minutes). Your settings stay as they are.`,
        '',
      ].join('\n'));
      log(`🔑 Login reset code: ${value} (works once, for 15 minutes; also in config/reset-code.txt)`);
    },

    /** Whether the proof is right. Wrong answers count against the tries; a right one counts nothing. */
    async check(proof: Proof): Promise<ProofCheck> {
      const typed = typeof proof?.value === 'string' ? proof.value : '';
      if (proof?.kind === 'code') {
        if (!code) return { ok: false, status: 403, error: 'No code is waiting. Press "Lost both?" for a new one.' };
        if (now() > code.expiresAt) {
          voidCode();
          return { ok: false, status: 403, error: 'That code ran out: a code works for 15 minutes. Press "Lost both?" for a new one.' };
        }
        if (same(normaliseCode(typed), code.value)) return { ok: true };
        code.wrong += 1;
        if (code.wrong >= WRONG_TRIES) {
          voidCode();
          return { ok: false, status: 429, error: 'Too many wrong codes: that code no longer works. Press "Lost both?" for a new one.' };
        }
        return { ok: false, status: 403, error: `That isn't the code in config/reset-code.txt. ${triesLeft(WRONG_TRIES - code.wrong)}.` };
      }
      if (proof?.kind !== 'recovery-key' && proof?.kind !== 'provider-password') {
        return { ok: false, status: 403, error: 'Choose how to prove this KaijuFlow is yours.' };
      }
      if (now() < lockedUntil) {
        const minutes = Math.ceil((lockedUntil - now()) / 60_000);
        return { ok: false, status: 429, error: `Too many wrong tries. Try again in ${minutes} minute${minutes === 1 ? '' : 's'}, or use "Lost both?".` };
      }
      const right = proof.kind === 'recovery-key'
        ? await recoveryKeyMatches(typed)
        : !!typed && deps.providerPasswords().some(p => !!p && same(typed, p));
      if (right) {
        wrong = 0;
        return { ok: true };
      }
      wrong += 1;
      const what = proof.kind === 'recovery-key' ? 'That isn\'t the recovery key.' : 'That isn\'t the password of any Usenet provider KaijuFlow holds.';
      if (wrong >= WRONG_TRIES) {
        wrong = 0;
        lockedUntil = now() + LOCK_MS;
        return { ok: false, status: 429, error: `${what} Too many wrong tries: try again in 15 minutes, or use "Lost both?".` };
      }
      return { ok: false, status: 403, error: `${what} ${triesLeft(WRONG_TRIES - wrong)}.` };
    },

    /** After a reset made with this proof: a code works once. */
    used(proof: Proof): void {
      if (proof.kind === 'code') voidCode();
    },
  };
}

export type Recovery = ReturnType<typeof createRecovery>;
