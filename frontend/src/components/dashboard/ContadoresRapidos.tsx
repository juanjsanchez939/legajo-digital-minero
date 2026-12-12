interface ContadoresRapidosProps {
  vigentes: number;
  proximosRevision: number;
  vencidosFaltantes: number;
}

export function ContadoresRapidos({
  vigentes,
  proximosRevision,
  vencidosFaltantes,
}: ContadoresRapidosProps) {
  return (
    <div className="mt-4 grid grid-cols-3 gap-3">
      <div
        className="rounded-lg bg-white p-3 text-center shadow"
        data-testid="contador-vigentes"
      >
        <div className="text-2xl font-bold text-green-600">{vigentes}</div>
        <div className="text-xs text-slate-500">Vigentes</div>
      </div>
      <div
        className="rounded-lg bg-white p-3 text-center shadow"
        data-testid="contador-proximos"
      >
        <div className="text-2xl font-bold text-amber-500">{proximosRevision}</div>
        <div className="text-xs text-slate-500">Próximos / En revisión</div>
      </div>
      <div
        className="rounded-lg bg-white p-3 text-center shadow"
        data-testid="contador-vencidos"
      >
        <div className="text-2xl font-bold text-red-600">{vencidosFaltantes}</div>
        <div className="text-xs text-slate-500">Vencidos / Faltantes</div>
      </div>
    </div>
  );
}
