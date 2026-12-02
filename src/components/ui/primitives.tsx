import * as React from 'react';
import { cn } from '@/lib/utils';

export function Card({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('rounded-xl border bg-white shadow-sm', className)} {...props} />;
}
export function CardHeader({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('p-4 border-b', className)} {...props} />;
}
export function CardTitle({ className, ...props }: React.HTMLAttributes<HTMLHeadingElement>) {
  return <h3 className={cn('font-semibold text-navy', className)} {...props} />;
}
export function CardContent({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('p-4', className)} {...props} />;
}
export function Button({ className, variant='default', ...props }: React.ButtonHTMLAttributes<HTMLButtonElement> & {variant?:'default'|'secondary'|'danger'|'ghost'}) {
  const base='inline-flex items-center justify-center rounded-md px-3 py-2 text-sm font-medium transition disabled:opacity-50';
  const styles={default:'bg-teal text-white hover:bg-teal/90',secondary:'bg-slate-100 text-slate-800 hover:bg-slate-200',danger:'bg-danger text-white hover:bg-danger/90',ghost:'hover:bg-slate-100'} as any;
  return <button className={cn(base, styles[variant], className)} {...props} />;
}
export function Input(props: React.InputHTMLAttributes<HTMLInputElement>) { return <input {...props} className={cn('w-full rounded-md border px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-teal/30', props.className)} />; }
export function Badge({ className, tone='default', ...props }: React.HTMLAttributes<HTMLSpanElement> & {tone?:'default'|'success'|'warning'|'danger'}) {
  const tones={default:'bg-slate-100 text-slate-700',success:'bg-green/10 text-green',warning:'bg-warning/20 text-amber-700',danger:'bg-danger/10 text-danger'} as any;
  return <span className={cn('inline-flex rounded-full px-2 py-0.5 text-xs font-medium', tones[tone], className)} {...props} />;
}
