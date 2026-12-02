export function AuthFrame({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#0b3a73] p-4" style={{ backgroundImage: 'radial-gradient(circle at 20% 20%, rgba(255,255,255,0.08), transparent 28%), radial-gradient(circle at 80% 80%, rgba(255,255,255,0.06), transparent 26%)' }}>
      <div className="w-full max-w-md rounded-2xl bg-[#132033] px-8 py-8 text-slate-100 shadow-2xl">
        <div className="mb-6 text-center">
          <div className="text-2xl font-bold tracking-wide text-white">LOGICS MEDIA</div>
          <h1 className="mt-4 text-xl font-semibold">{title}</h1>
          <p className="mt-2 text-sm text-slate-400">{subtitle}</p>
        </div>
        {children}
      </div>
    </div>
  );
}
