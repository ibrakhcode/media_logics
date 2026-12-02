import type { ReactNode } from 'react';

export function StatGrid({ items }: { items: { label: string; value: string }[] }) {
  return (
    <section className={`grid gap-3 ${items.length > 3 ? 'md:grid-cols-4' : 'md:grid-cols-3'}`}>
      {items.map(item => (
        <div key={item.label} className="rounded-2xl border border-slate-700 bg-[#0f1c33] p-4">
          <div className="text-xs text-slate-400">{item.label}</div>
          <div className="mt-1 text-2xl font-semibold text-slate-100">{item.value}</div>
        </div>
      ))}
    </section>
  );
}

export function ListPanel({
  title,
  description,
  query,
  onQuery,
  onSearch,
  onRefresh,
  placeholder,
  notice,
  empty,
  children,
}: {
  title: string;
  description: string;
  query: string;
  onQuery: (value: string) => void;
  onSearch: () => void;
  onRefresh: () => void;
  placeholder: string;
  notice?: string;
  empty: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-slate-700 bg-[#0f1c33] p-5 text-slate-100">
      <h1 className="text-lg font-semibold">{title}</h1>
      <p className="text-sm text-slate-400">{description}</p>
      <form className="mt-4 flex gap-2" onSubmit={event => { event.preventDefault(); onSearch(); }}>
        <input className="w-full rounded-lg border border-slate-600 bg-[#0b1628] px-3 py-2 text-sm" placeholder={placeholder} value={query} onChange={event => onQuery(event.target.value)} />
        <button type="submit" className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold">Search</button>
        <button type="button" onClick={onRefresh} className="rounded-lg border border-slate-600 px-4 py-2 text-sm">Refresh</button>
      </form>
      {notice ? <p className="mt-3 text-sm text-amber-200">{notice}</p> : null}
      <div className="mt-4 overflow-x-auto">{children}</div>
      {empty ? <p className="px-2 py-8 text-center text-sm text-slate-400">{empty}</p> : null}
    </section>
  );
}
