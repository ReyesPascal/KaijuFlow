// A page whose ticket hasn't built it yet: it says what will be there, and where the old settings still are.
import { Link } from 'react-router';
import { Block, MainAndRail, PageHead, row } from '@/components/layout';
import { setupSteps, type Coming as ComingItem, type Page, type SetupStep } from '@/pages';
import { cn } from '@/lib/utils';

function Coming({ items }: { items: ComingItem[] }) {
  return (
    <Block title="Coming to this page" note="Being built">
      <ul className="m-0 list-none p-0">
        {items.map((c) => (
          <li
            key={typeof c === 'string' ? c : c.text}
            data-search-target={typeof c === 'string' ? undefined : c.target}
            tabIndex={typeof c === 'string' ? undefined : -1}
            className={cn(row, 'flex items-center')}
          >
            {typeof c === 'string' ? c : c.text}
          </li>
        ))}
      </ul>
    </Block>
  );
}

function Meanwhile() {
  return (
    <Block title="Meanwhile">
      <div className="flex flex-col gap-1 px-4 py-3">
        <p className="m-0">The settings you have today are still in the old settings app.</p>
        {/* A full page load: /old/ is a separate app, not a route of this one. */}
        <a href="/old/" className="self-start font-medium text-accent-text underline decoration-1 underline-offset-[3px] hover:decoration-2">
          Open the old settings
        </a>
      </div>
    </Block>
  );
}

export function StubPage({ page }: { page: Page }) {
  return (
    <div className="flex flex-col gap-6">
      <PageHead title={page.title} sub={page.summary} />
      <MainAndRail main={<Coming items={page.coming} />} rail={<Meanwhile />} />
    </div>
  );
}

/** A setup step: the step in the main column, the three steps in the rail. */
export function SetupStepStub({ step }: { step: SetupStep }) {
  return (
    <div className="flex flex-col gap-6">
      <PageHead title={step.title} sub={`Setup, step ${step.n} of ${setupSteps.length}`} />
      <MainAndRail
        main={<Coming items={step.coming} />}
        rail={
          <Block title="Setup steps">
            <ol className="m-0 list-none p-0">
              {setupSteps.map((s) => (
                <li key={s.path} className={cn(row, 'flex items-center gap-3')}>
                  <span className="w-5 shrink-0 text-text-muted tabular-nums">{s.n}.</span>
                  <Link
                    to={s.path}
                    aria-current={s.n === step.n ? 'step' : undefined}
                    className={cn(
                      'underline-offset-[3px]',
                      s.n === step.n ? 'font-semibold text-text no-underline' : 'text-accent-text underline decoration-1 hover:decoration-2',
                    )}
                  >
                    {s.title}
                  </Link>
                </li>
              ))}
            </ol>
          </Block>
        }
      />
    </div>
  );
}

export function NotFoundPage() {
  return (
    <div className="flex flex-col gap-6">
      <PageHead title="No page here" sub="This address isn't a page of KaijuFlow's settings." />
      <p className="m-0">
        <Link to="/status" className="font-medium text-accent-text underline decoration-1 underline-offset-[3px] hover:decoration-2">
          Go to Status
        </Link>
      </p>
    </div>
  );
}
