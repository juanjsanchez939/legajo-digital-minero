import type { PadronMetricas } from '@/types';

interface TarjetasPadronProps {
  metricas: PadronMetricas;
}

export function TarjetasPadron({ metricas }: TarjetasPadronProps) {
  const tarjetas = [
    { testid: 'tarjeta-total', etiqueta: 'Total', valor: metricas.total, clase: 'text-slate-800' },
    { testid: 'tarjeta-verde', etiqueta: 'Aptos (Verde)', valor: metricas.totalVerde, clase: 'text-green-600' },
    { testid: 'tarjeta-amarillo', etiqueta: 'En atención (Amarillo)', valor: metricas.totalAmarillo, clase: 'text-amber-500' },
    { testid: 'tarjeta-rojo', etiqueta: 'No aptos (Rojo)', valor: metricas.totalRojo, clase: 'text-red-600' },
  ];

  return (
    <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
      {tarjetas.map((t) => (
        <div
          key={t.testid}
          data-testid={t.testid}
          className="rounded-lg bg-white p-4 shadow"
        >
          <div className={`text-2xl font-bold ${t.clase}`}>{t.valor}</div>
          <div className="text-xs text-slate-500">{t.etiqueta}</div>
          {t.testid === 'tarjeta-rojo' && metricas.totalInactivos > 0 && (
            <div className="mt-1 text-xs text-slate-400">
              ({metricas.totalInactivos} inactivos)
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
