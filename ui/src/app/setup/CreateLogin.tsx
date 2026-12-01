// Setup step 1, Create login (#326): the login for this KaijuFlow, made with KaijuFlow's own account creation.
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Block, MainAndRail, PageHead } from '@/components/layout';
import { Button, FormFooter, StateLine, TextField, type SaveResult } from '@/components/form';
import { useAuth } from '@/auth/auth';
import { SignInForm } from '@/auth/SignIn';
import { api } from '@/lib/api';
import { SetupRail } from './SetupRail';
import { useSetupState } from './useSetupState';

const schema = z
  .object({
    username: z.string().trim().min(1, 'Choose a username.'),
    password: z.string().min(4, 'Use at least 4 characters.'),
    again: z.string(),
  })
  .refine((v) => v.password === v.again, {
    path: ['again'],
    message: "The two passwords don't match.",
  });
type Values = z.infer<typeof schema>;

function CreateLoginForm() {
  const { signedIn } = useAuth();
  const navigate = useNavigate();
  const [result, setResult] = useState<SaveResult>({ phase: 'idle' });
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { username: '', password: '', again: '' },
  });
  const submit = handleSubmit(async (v) => {
    setResult({ phase: 'busy' });
    const r = await api<{ token?: string; error?: string; message?: string }>('/api/auth/setup', {
      method: 'POST',
      body: { username: v.username, password: v.password },
    });
    if (r.status === 200 && r.body.token) {
      signedIn(r.body.token);
      navigate('/setup/connect');
      return;
    }
    setResult({
      phase: 'done',
      ok: false,
      text: r.body.error ?? r.body.message ?? `KaijuFlow answered ${r.status}.`,
    });
  });
  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-4 p-4">
      <TextField label="Username" autoComplete="username" wrapClass="sm:max-w-[360px]" error={errors.username?.message} {...register('username')} />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          label="Password"
          type="password"
          autoComplete="new-password"
          hint="At least 4 characters"
          error={errors.password?.message}
          {...register('password')}
        />
        <TextField label="Password again" type="password" autoComplete="new-password" error={errors.again?.message} {...register('again')} />
      </div>
      <FormFooter result={result} busyText="Creating your login…">
        <Button kind="primary" type="submit" disabled={result.phase === 'busy'}>
          Create login
        </Button>
      </FormFooter>
    </form>
  );
}

/** A login exists: say so, and go on (signed in) or sign in first. */
function AlreadyMade() {
  const { status } = useAuth();
  const { state } = useSetupState();
  return (
    <Block title="Your login" note="Already made">
      <div className="flex flex-col gap-3 px-4 pt-3">
        <StateLine tone="ok">This KaijuFlow already has its login.</StateLine>
        {status === 'authenticated' && (
          <Link
            to={state?.next ?? '/setup/connect'}
            className="mb-3 self-start font-medium text-accent-text underline decoration-1 underline-offset-[3px] hover:decoration-2"
          >
            Go on with setup
          </Link>
        )}
        {status === 'login_required' && <p className="m-0 text-text-muted">Sign in with it to go on.</p>}
      </div>
      {status === 'login_required' && <SignInForm />}
    </Block>
  );
}

export function CreateLoginStep() {
  const { status } = useAuth();
  const { state } = useSetupState();
  return (
    <div className="flex flex-col gap-6">
      <PageHead
        title="Create login"
        sub="Setup, step 1 of 3. This is the login for this KaijuFlow: you sign in with it to open these settings from any browser; your player doesn't need it."
      />
      <MainAndRail
        main={
          <>
            {/* The intro is the page's sub line, so the main and rail heads stay level (K). */}
            {status === 'loading' ? null : status === 'setup_required' ? (
              <Block title="Your login" note="Only you will use it">
                <CreateLoginForm />
              </Block>
            ) : status === 'unreachable' ? (
              <StateLine tone="danger">KaijuFlow didn't answer. Check it is running, then reload this page.</StateLine>
            ) : (
              <AlreadyMade />
            )}
          </>
        }
        rail={<SetupRail current={1} state={state} />}
      />
    </div>
  );
}
