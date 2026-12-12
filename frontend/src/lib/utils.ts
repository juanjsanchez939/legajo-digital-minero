import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

const TIMEZONE_NEGOCIO = 'America/Argentina/San_Juan'

/** ISO datetime → "dd/MM/yyyy HH:mm" en hora de San Juan. */
export function formatearFechaHora(iso: string): string {
  return new Date(iso).toLocaleString('es-AR', {
    timeZone: TIMEZONE_NEGOCIO,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

/** "YYYY-MM-DD" → "dd/MM/yyyy" (sin conversión de zona horaria). */
export function formatearFecha(fecha: string): string {
  const [anio, mes, dia] = fecha.split('-')
  return `${dia}/${mes}/${anio}`
}
