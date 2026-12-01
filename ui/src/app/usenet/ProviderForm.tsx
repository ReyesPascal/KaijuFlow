// The Usenet provider form (#326), used by setup's Connect step and the Usenet page (#331): server, port, TLS,
// username, password and connections, then one Save and test. KaijuFlow logs in to the provider and says what happened
// in words beside the button; only a login that works is saved (for the Play-time check, and in the built-in AltMount).
// What was typed stays in the form when the test fails, so only the wrong part needs fixing.
import { useEffect, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button, FormFooter, StateLine, TextField, Toggle, type SaveResult } from '@/components/form';
import { loadProvider, saveProvider, type ProviderView } from './provider';

const whole = (min: number, max: number, say: string) =>
  z
    .string()
    .trim()
    .refine((v) => /^\d+$/.test(v) && Number(v) >= min && Number(v) <= max, say);

const schema = z.object({
  host: z.string().trim().min(1, "Enter the server address from your provider's welcome email."),
  port: whole(1, 65535, 'A number from 1 to 65535: usually 563 with TLS, 119 without.'),
  useTLS: z.boolean(),
  username: z.string().trim(),
  password: z.string(),
  connections: whole(1, 1000, 'A whole number from 1 to 1000: how many your plan allows.'),
});
type Values = z.infer<typeof schema>;

const BLANK: Values = {
  host: '',
  port: '563',
  useTLS: true,
  username: '',
  password: '',
  connections: '20',
};

/** `onResult` hears each Save and test's outcome (true: saved). */
export function ProviderForm({ onResult }: { onResult?: (passed: boolean) => void }) {
  const [saved, setSaved] = useState<ProviderView | null>(null);
  const [loading, setLoading] = useState<string | null>('Loading what you saved…');
  const [result, setResult] = useState<SaveResult>({ phase: 'idle' });
  const {
    register,
    control,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: BLANK });

  useEffect(() => {
    let live = true;
    void loadProvider().then((r) => {
      if (!live) return;
      if ('error' in r) return setLoading(r.error);
      setLoading(null);
      setSaved(r.provider);
      // A saved provider passed its test when it was saved: the footer says so until the next Save and test.
      if (r.provider) setResult({ phase: 'done', ok: true, text: 'Saved after a passing test' });
      if (r.provider) {
        const p = r.provider;
        reset({
          host: p.host,
          port: String(p.port),
          useTLS: p.useTLS,
          username: p.username,
          password: '',
          connections: String(p.connections ?? 20),
        });
      }
    });
    return () => {
      live = false;
    };
  }, [reset]);

  const submit = handleSubmit(async (v) => {
    if (v.username && !v.password && !(saved?.hasPassword && saved.host === v.host && saved.username === v.username)) {
      setError('password', { message: 'Enter the password for this account.' });
      return;
    }
    setResult({ phase: 'busy' });
    const r = await saveProvider({
      host: v.host,
      port: Number(v.port),
      useTLS: v.useTLS,
      username: v.username,
      password: v.password,
      connections: Number(v.connections),
    });
    setResult({ phase: 'done', ok: r.ok, text: r.message, warning: r.warning });
    if (r.ok && r.provider) setSaved(r.provider);
    onResult?.(r.ok);
  });

  if (loading) {
    return (
      <div role="status" className="py-1">
        <StateLine tone={loading.startsWith('Loading') ? 'checking' : 'danger'}>{loading}</StateLine>
      </div>
    );
  }

  const keepsPassword = saved?.hasPassword;
  return (
    <form noValidate className="flex flex-col gap-4" onSubmit={submit}>
      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_120px]">
        <TextField label="Server address" placeholder="news.yourprovider.com" autoComplete="off" error={errors.host?.message} {...register('host')} />
        <TextField label="Port" inputMode="numeric" className="tabular-nums" error={errors.port?.message} {...register('port')} />
      </div>
      <Controller
        control={control}
        name="useTLS"
        render={({ field }) => (
          <Toggle
            label="Encrypted connection (TLS)"
            note={field.value ? 'Keep on; 563 is the usual TLS port' : 'Off: your login goes over the network unencrypted'}
            checked={field.value}
            onChange={field.onChange}
          />
        )}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="Username" autoComplete="off" error={errors.username?.message} {...register('username')} />
        <TextField
          label="Password"
          type="password"
          autoComplete="new-password"
          placeholder={keepsPassword ? 'Saved; type to change it' : undefined}
          error={errors.password?.message}
          {...register('password')}
        />
      </div>
      <TextField
        label="Connections"
        inputMode="numeric"
        className="tabular-nums"
        wrapClass="max-w-[360px]"
        hint="How many your plan allows"
        error={errors.connections?.message}
        {...register('connections')}
      />
      <FormFooter result={result} busyText="Logging in to your provider…">
        <Button kind="primary" type="submit" disabled={result.phase === 'busy'}>
          Save and test
        </Button>
      </FormFooter>
    </form>
  );
}
