// The Account page (spec #323, #338): change the login's password, and the credits TMDB's and TheTVDB's terms require,
// shown here once and nowhere else.
import { useId, useState, type ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { CircleAlert, CircleCheck, LoaderCircle } from 'lucide-react';
import { Block, MainAndRail, PageHead } from '@/components/layout';
import { api, saveToken, useSession } from '@/lib/session';
import { cn } from '@/lib/utils';
import tmdbLogo from '@/assets/tmdb-logo.svg';

// Same minimum as the server's (src/auth/auth.ts MIN_PASSWORD_LENGTH).
const MIN = 4;

const schema = z
  .object({
    currentPassword: z.string().min(1, 'Enter your current password.'),
    newPassword: z.string().min(MIN, `Use at least ${MIN} characters.`),
    again: z.string(),
  })
  .refine((v) => v.again === v.newPassword, { path: ['again'], message: 'The two new passwords differ.' });
type Values = z.infer<typeof schema>;

const link = 'font-medium text-accent-text underline decoration-1 underline-offset-[3px] hover:decoration-2';

function Field({ label, error, ...input }: { label: string; error?: string } & React.ComponentPropsWithRef<'input'>) {
  const id = useId();
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={id} className="text-[13px] font-semibold">{label}</label>
      <input
        id={id}
        type="password"
        spellCheck={false}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-e` : undefined}
        className={cn(
          'h-9 w-full min-w-0 rounded-sm border bg-surface px-3 text-text',
          error ? 'border-danger' : 'border-border-strong',
        )}
        {...input}
      />
      {error && <p id={`${id}-e`} className="m-0 text-[13px] text-danger">{error}</p>}
    </div>
  );
}

type Result = { phase: 'idle' } | { phase: 'busy' } | { phase: 'done'; ok: boolean; text: string };

function ResultLine({ r }: { r: Result }) {
  let body: ReactNode = null;
  if (r.phase === 'busy') body = <><LoaderCircle aria-hidden className="size-4 shrink-0 animate-spin motion-reduce:animate-none" />Changing…</>;
  else if (r.phase === 'done') {
    const Icon = r.ok ? CircleCheck : CircleAlert;
    body = <><Icon aria-hidden className="size-4 shrink-0" />{r.text}</>;
  }
  return (
    <p role="status" aria-live="polite" className={cn('m-0 flex min-h-6 items-center gap-1.5', r.phase === 'done' && (r.ok ? 'text-ok' : 'text-danger'))}>
      {body}
    </p>
  );
}

function PasswordForm({ onSignedOut }: { onSignedOut: () => void }) {
  const [result, setResult] = useState<Result>({ phase: 'idle' });
  const { register, handleSubmit, reset, formState: { errors } } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { currentPassword: '', newPassword: '', again: '' },
  });

  const submit = async (v: Values) => {
    setResult({ phase: 'busy' });
    try {
      const r = await api('/api/account/password', { method: 'POST', body: JSON.stringify({ currentPassword: v.currentPassword, newPassword: v.newPassword }) });
      if (r.status === 401) return onSignedOut();
      const j = await r.json().catch(() => ({}));
      if (!r.ok) return setResult({ phase: 'done', ok: false, text: j.error ?? 'Not changed: KaijuFlow could not save the new password. Try again.' });
      saveToken(j.token);
      reset();
      setResult({ phase: 'done', ok: true, text: 'Password changed. Other browsers signed in with the old one are signed out.' });
    } catch {
      setResult({ phase: 'done', ok: false, text: 'Not changed: KaijuFlow did not answer. Check that it is running, then try again.' });
    }
  };

  return (
    <form noValidate onSubmit={handleSubmit(submit)} className="flex flex-col gap-4 px-4 py-4">
      <div className="grid max-w-[420px] grid-cols-1 gap-4">
        <Field label="Current password" autoComplete="current-password" error={errors.currentPassword?.message} {...register('currentPassword')} />
        <Field label="New password" autoComplete="new-password" error={errors.newPassword?.message} {...register('newPassword')} />
        <Field label="New password again" autoComplete="new-password" error={errors.again?.message} {...register('again')} />
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <button
          type="submit"
          disabled={result.phase === 'busy'}
          className="inline-flex min-h-8 items-center rounded-sm bg-accent px-3 font-semibold text-on-accent hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-45"
        >
          Change password
        </button>
        <ResultLine r={result} />
      </div>
    </form>
  );
}

function Login() {
  const { session, refresh } = useSession();
  if (session.state === 'checking') {
    return <Block title="Login"><p role="status" className="m-0 px-4 py-4 text-text-muted">Checking who is signed in…</p></Block>;
  }
  if (session.state === 'unreachable') {
    return <Block title="Login"><p role="status" className="m-0 px-4 py-4">KaijuFlow did not answer. Check that it is running, then reload this page.</p></Block>;
  }
  if (session.state === 'signed-out') {
    return (
      <Block title="Login">
        <div className="flex flex-col gap-1 px-4 py-4">
          <p className="m-0">You are signed out, so the login can't be changed here.</p>
          {/* A full page load: /old/ is a separate app. Its sign-in carries over to this one. */}
          <p className="m-0">
            <a href="/old/" className={link}>Sign in in the old settings</a>, then come back to this page.
          </p>
        </div>
      </Block>
    );
  }
  return (
    <Block title="Login" note={`Signed in as ${session.username}`}>
      <PasswordForm onSignedOut={refresh} />
    </Block>
  );
}

/** The credits TMDB's API terms (§3, logo and notice) and TheTVDB's API page (a direct link to TheTVDB.com) require. */
function Credits() {
  return (
    <Block title="Credits" note="What TMDB and TheTVDB ask for">
      <div className="flex flex-col gap-4 px-4 py-4">
        <div className="flex flex-col gap-3">
          <a href="https://www.themoviedb.org" className="self-start rounded-sm">
            <img src={tmdbLogo} alt="TMDB" width={108} height={14} className="block h-[14px] w-auto" />
          </a>
          <p className="m-0">KaijuFlow uses TMDB and the TMDB APIs but is not endorsed, certified, or otherwise approved by TMDB.</p>
        </div>
        <p className="m-0">
          Metadata provided by <a href="https://thetvdb.com" className={link}>TheTVDB.com</a>.
        </p>
      </div>
    </Block>
  );
}

export function AccountPage() {
  return (
    <div className="flex flex-col gap-6">
      <PageHead title="Account" sub="Your login, and the credits KaijuFlow owes." />
      <MainAndRail main={<Login />} rail={<Credits />} />
    </div>
  );
}
