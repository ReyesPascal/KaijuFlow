// Install (#328, spec #323 story 17): only the manifest link, built from the configured base URL or the address other
// devices on the network reach this machine at, never localhost, with the address it used said in words. It is also
// setup's last screen; while setup can't play yet it is locked with the reason, as Try it and install is.
import { useEffect, useRef, useState } from 'react';
import { Navigate } from 'react-router';
import { Block, MainAndRail, PageHead, box } from '@/components/layout';
import { Button, StateLine } from '@/components/form';
import { useAuth } from '@/auth/auth';
import { SignInForm } from '@/auth/SignIn';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';
import { useSetupState } from '@/setup/useSetupState';
import { lockReason } from '@/setup/lock';
import { Locked } from '@/setup/TryIt';

type Link = { url: string; address: string; from: 'base-url' | 'browser' | 'lan' } | { url: null; why: string };

const FROM: Record<'base-url' | 'browser' | 'lan', string> = {
  'base-url': 'Built from BASE_URL',
  browser: 'Built from the address you opened KaijuFlow at',
  lan: "Built from this machine's network address",
};

function ManifestLink({ link }: { link: Link }) {
  const input = useRef<HTMLInputElement>(null);
  const [copied, setCopied] = useState<string | null>(null);
  if (link.url === null) return <div className="px-4 py-3"><StateLine tone="warn">{link.why}</StateLine></div>;
  const url = link.url;
  const copy = async () => {
    try {
      // The clipboard API needs a secure page; a LAN address over http is not one, so select the text and copy it.
      if (navigator.clipboard && window.isSecureContext) await navigator.clipboard.writeText(url);
      else {
        input.current?.select();
        if (!document.execCommand('copy')) throw new Error('no copy');
      }
      setCopied('Copied.');
    } catch {
      input.current?.select();
      setCopied('Selected: press Ctrl+C to copy it.');
    }
  };
  return (
    <div className="flex flex-col gap-3 px-4 py-3">
      <label htmlFor="manifest-link" className="text-[13px] font-semibold">
        Manifest link
      </label>
      <div className="flex flex-wrap items-center gap-2">
        <input
          id="manifest-link"
          data-search-target="manifest-link"
          ref={input}
          readOnly
          value={url}
          spellCheck={false}
          onFocus={(e) => e.currentTarget.select()}
          aria-describedby="manifest-from"
          className="h-9 min-w-0 flex-1 basis-64 rounded-sm border border-border-strong bg-surface px-3 font-mono text-[13px] text-text"
        />
        <Button kind="primary" onClick={copy}>
          Copy link
        </Button>
      </div>
      <p id="manifest-from" className="m-0 text-[13px] text-text-muted [overflow-wrap:anywhere]">
        {FROM[link.from]}, {link.address}. Other devices on your network open KaijuFlow at this address.
      </p>
      <p className="m-0">In Stremio, paste the link into the add-on search box, then press Install.</p>
      <p role="status" aria-live="polite" className="m-0 min-h-5 text-[13px] text-ok">
        {copied}
      </p>
    </div>
  );
}

export function InstallPage() {
  const { status } = useAuth();
  const { state, error } = useSetupState();
  const [link, setLink] = useState<Link | null>(null);
  const [linkError, setLinkError] = useState<string | null>(null);
  const unlocked = !!state?.installUnlocked;
  useEffect(() => {
    if (!unlocked) return;
    void api<Link & { message?: string }>('/api/install/link').then((r) => {
      if (r.status === 200) setLink(r.body);
      else if (r.status !== 401) setLinkError(r.body?.message ?? `KaijuFlow answered ${r.status}. Reload this page.`);
    });
  }, [unlocked]);

  if (status === 'setup_required') return <Navigate to="/setup/login" replace />;
  const reason = state && lockReason(state);
  return (
    <div className="flex flex-col gap-6">
      <PageHead title="Install" sub="Add KaijuFlow to your player." />
      <MainAndRail
        main={
          status === 'login_required' ? (
            <section aria-label="Sign in" className={cn(box, 'overflow-hidden')}>
              <p className="m-0 px-4 pt-4">Sign in with this KaijuFlow's login to see its manifest link.</p>
              <SignInForm />
            </section>
          ) : status === 'unreachable' ? (
            <StateLine tone="danger">KaijuFlow didn't answer. Check it is running, then reload this page.</StateLine>
          ) : error || linkError ? (
            <StateLine tone="danger">{error ?? linkError}</StateLine>
          ) : !state ? null : reason ? (
            <Locked reason={reason}>
              <p className="m-0 text-text-muted">The manifest link appears once KaijuFlow can play: when the Usenet provider, the TMDB key and an indexer have passed.</p>
            </Locked>
          ) : (
            <Block title="Manifest link" note="One link for every player on your network">
              {link ? (
                <ManifestLink link={link} />
              ) : (
                <p role="status" className="m-0 px-4 py-3 text-text-muted">
                  Making the link…
                </p>
              )}
            </Block>
          )
        }
      />
    </div>
  );
}
