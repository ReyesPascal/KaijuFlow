// The Account page (spec #323, #338): change the login's password, and the credits TMDB's and TheTVDB's terms require,
// shown here once and nowhere else. Signed out, the login part is the app's sign-in (#326).
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Block, MainAndRail, PageHead } from '@/components/layout';
import { Button, FormFooter, StateLine, TextField, type SaveResult } from '@/components/form';
import { useAuth } from '@/auth/auth';
import { SignInForm } from '@/auth/SignIn';
import { api } from '@/lib/api';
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

function PasswordForm() {
  const { signedIn } = useAuth();
  const [result, setResult] = useState<SaveResult>({ phase: 'idle' });
  const { register, handleSubmit, reset, formState: { errors } } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { currentPassword: '', newPassword: '', again: '' },
  });

  const submit = handleSubmit(async (v) => {
    setResult({ phase: 'busy' });
    // A 401 (the sign-in ended meanwhile) signs the app out through api(), and this form gives way to the sign-in.
    const r = await api<{ token?: string; error?: string; message?: string }>('/api/account/password', {
      method: 'POST',
      body: { currentPassword: v.currentPassword, newPassword: v.newPassword },
    });
    if (r.status === 200 && r.body.token) {
      signedIn(r.body.token);
      reset();
      return setResult({ phase: 'done', ok: true, text: 'Password changed. Other browsers signed in with the old one are signed out.' });
    }
    setResult({ phase: 'done', ok: false, text: r.body.error ?? r.body.message ?? `Not changed: KaijuFlow answered ${r.status}.` });
  });

  return (
    <form noValidate onSubmit={submit} data-search-target="password" className="flex flex-col gap-4 p-4">
      <div className="grid max-w-[420px] grid-cols-1 gap-4">
        <TextField label="Current password" type="password" autoComplete="current-password" error={errors.currentPassword?.message} {...register('currentPassword')} />
        <TextField label="New password" type="password" autoComplete="new-password" error={errors.newPassword?.message} {...register('newPassword')} />
        <TextField label="New password again" type="password" autoComplete="new-password" error={errors.again?.message} {...register('again')} />
      </div>
      <FormFooter result={result} busyText="Changing…">
        <Button kind="primary" type="submit" disabled={result.phase === 'busy'}>
          Change password
        </Button>
      </FormFooter>
    </form>
  );
}

/** The signed-in login's name, for the section's summary. */
function useUsername(signedIn: boolean) {
  const [name, setName] = useState<string | null>(null);
  useEffect(() => {
    if (!signedIn) return setName(null);
    void api<{ username?: string }>('/api/auth/status').then((r) => setName(r.body.username ?? null));
  }, [signedIn]);
  return name;
}

function Login() {
  const { status } = useAuth();
  const username = useUsername(status === 'authenticated');
  if (status === 'authenticated') {
    return (
      <Block title="Login" note={username ? `Signed in as ${username}` : 'Signed in'}>
        <PasswordForm />
      </Block>
    );
  }
  if (status === 'login_required') {
    return (
      <Block title="Login" note="Sign in to change the password">
        <SignInForm />
      </Block>
    );
  }
  return (
    <Block title="Login">
      <p role="status" className="m-0 p-4">
        {status === 'loading' ? <StateLine tone="checking">Checking who is signed in…</StateLine>
          : status === 'setup_required' ? 'No login made yet: setup makes it first.'
          : "KaijuFlow didn't answer. Check it is running, then reload this page."}
      </p>
    </Block>
  );
}

/** The credits TMDB's API terms (§3, logo and notice) and TheTVDB's API page (a direct link to TheTVDB.com) require. */
function Credits() {
  return (
    <Block title="Credits" note="What TMDB and TheTVDB ask for">
      <div data-search-target="credits" className="flex flex-col gap-4 px-4 py-4">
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
