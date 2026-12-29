'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { InstrumentSearch } from '@/components/market/InstrumentSearch';
import type { InstrumentSummary } from '@/types';

export default function FundsAndEtfsPage() {
  const router = useRouter();

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-6 py-10">
      <FundsPageHeader />
      <div className="rounded-2xl border border-amber-500/20 bg-amber-500/10 p-4 text-sm text-amber-100">
        NAV history and MF ledger analytics require a licensed NAV feed (AMFI or third party). Until
        connected, search below finds listed instruments in the equity universe; many ETFs trade as
        equities on NSE/BSE and open on the stock detail page.
      </div>
      <InstrumentSearch
        onSelect={(item: InstrumentSummary) => {
          router.push(`/stocks/${encodeURIComponent(item.exchange)}/${encodeURIComponent(item.symbol)}`);
        }}
      />
      <p className="text-xs text-slate-500">
        Need equity ETFs only? Use the{' '}
        <Link href="/screener" className="text-sky-400 hover:underline">
          screener
        </Link>{' '}
        with exchange filters or browse{' '}
        <Link href="/stocks" className="text-sky-400 hover:underline">
          stocks
        </Link>
        .
      </p>
    </main>
  );
}

function FundsPageHeader() {
  return (
    <div>
      <h1 className="text-3xl font-bold text-white">Mutual funds &amp; ETFs</h1>
      <p className="mt-1 text-sm text-slate-400">
        Instrument discovery is live; mutual fund NAV performance remains provider-dependent.
      </p>
    </div>
  );
}