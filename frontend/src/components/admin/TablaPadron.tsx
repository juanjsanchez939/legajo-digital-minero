import { Link } from 'react-router-dom';
import type { TrabajadorPadron } from '@/types';
import { MarcaSemaforo } from './MarcaSemaforo';

function iniciales(nombre: string): string {
  return nombre
    .split(' ')
    .slice(0, 2)
    .map((parte) => parte[0] ?? '')
    .join('')
    .toUpperCase();
}

interface TablaPadronProps {
  items: TrabajadorPadron[];
}

export function TablaPadron({ items }: TablaPadronProps) {
  if (items.length === 0) {
    return (
      <p className="mt-4 rounded-lg bg-white p-6 text-center text-sm text-slate-500 shadow">
        No hay trabajadores con esos filtros.
      </p>
    );
  }

  return (
    <div className="mt-4 overflow-x-auto rounded-lg bg-white shadow">
      <table className="w-full min-w-[760px] text-left text-sm">
        <thead className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-400">
          <tr>
            <th className="px-3 py-2">Trabajador</th>
            <th className="px-3 py-2">DNI</th>
            <th className="px-3 py-2">Especialidad</th>
            <th className="px-3 py-2">Semáforo</th>
            <th className="px-3 py-2">Documentos</th>
            <th className="px-3 py-2">Estado</th>
            <th className="px-3 py-2" />
          </tr>
        </thead>
        <tbody>
          {items.map((trabajador) => (
            <tr
              key={trabajador.idUsuario}
              data-testid="fila-padron"
              className="border-b border-slate-100 last:border-0"
            >
              <td className="px-3 py-2">
                <div className="flex items-center gap-2">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#0f2e5a] text-xs font-semibold text-white">
                    {iniciales(trabajador.nombreCompleto)}
                  </span>
                  <span className="font-medium">{trabajador.nombreCompleto}</span>
                </div>
              </td>
              <td className="px-3 py-2">{trabajador.dni}</td>
              <td className="px-3 py-2">{trabajador.especialidad ?? '—'}</td>
              <td className="px-3 py-2">
                <MarcaSemaforo semaforo={trabajador.semaforo} />
              </td>
              <td className="px-3 py-2 text-xs text-slate-600">
                {trabajador.contadores.vigentes} / {trabajador.contadores.pendientes} /{' '}
                {trabajador.contadores.vencidos}
              </td>
              <td className="px-3 py-2">
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                    trabajador.activo
                      ? 'bg-green-100 text-green-700'
                      : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {trabajador.activo ? 'Activo' : 'Baja'}
                </span>
              </td>
              <td className="px-3 py-2">
                <Link
                  to={`/admin/trabajadores/${trabajador.idUsuario}`}
                  className="text-xs font-semibold text-blue-700 hover:underline"
                >
                  Ver legajo
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
