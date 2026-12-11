import { describe, it, expect } from 'vitest';
import { validarFechaDispositivo, calcularEstadoOffline, calcularSemaforoOffline } from './semaforo';
import type { Documento, TipoDocumento } from '@/types';

describe('validarFechaDispositivo', () => {
  it('debe retornar válido si la fecha del dispositivo es posterior a la última sync', () => {
    const ultimaSync = new Date(Date.now() - 86400000).toISOString(); // ayer
    const resultado = validarFechaDispositivo(ultimaSync);
    expect(resultado.valido).toBe(true);
  });

  it('debe retornar inválido si la fecha del dispositivo es anterior a la última sync', () => {
    const ultimaSync = new Date(Date.now() + 86400000).toISOString(); // mañana
    const resultado = validarFechaDispositivo(ultimaSync);
    expect(resultado.valido).toBe(false);
    expect(resultado.error).toContain('fecha');
  });
});

describe('calcularEstadoOffline', () => {
  it('debe retornar VENCIDO si la fecha de vencimiento es anterior a hoy', () => {
    const documento: Documento = {
      idDocumento: 1,
      idTipoDocumento: 1,
      tipoNombre: 'Test',
      obligatorio: true,
      tieneVencimiento: true,
      fechaVencimiento: '2020-01-01',
      estado: 'VIGENTE',
      estadoRevision: 'VALIDADO',
      nombreArchivo: 'test.pdf',
      fechaActualizacion: new Date().toISOString(),
    };
    const tipos: TipoDocumento[] = [{ idTipoDocumento: 1, nombre: 'Test', obligatorio: true, diasAviso: 15 }];
    
    const estado = calcularEstadoOffline(documento, tipos);
    expect(estado).toBe('VENCIDO');
  });

  it('debe retornar VIGENTE si no tiene vencimiento', () => {
    const documento: Documento = {
      idDocumento: 1,
      idTipoDocumento: 1,
      tipoNombre: 'Test',
      obligatorio: true,
      tieneVencimiento: false,
      estado: 'VIGENTE',
      estadoRevision: 'VALIDADO',
      nombreArchivo: 'test.pdf',
      fechaActualizacion: new Date().toISOString(),
    };
    const tipos: TipoDocumento[] = [{ idTipoDocumento: 1, nombre: 'Test', obligatorio: true, diasAviso: 15 }];
    
    const estado = calcularEstadoOffline(documento, tipos);
    expect(estado).toBe('VIGENTE');
  });
});

describe('calcularSemaforoOffline', () => {
  it('debe retornar ROJO si el usuario está inactivo', () => {
    const resultado = calcularSemaforoOffline(false, [], []);
    expect(resultado.semaforo).toBe('ROJO');
    expect(resultado.motivo).toContain('INACTIVO');
  });

  it('debe retornar VERDE si todo está vigente', () => {
    const documento: Documento = {
      idDocumento: 1,
      idTipoDocumento: 1,
      tipoNombre: 'Test',
      obligatorio: true,
      tieneVencimiento: true,
      fechaVencimiento: '2030-12-31',
      estado: 'VIGENTE',
      estadoRevision: 'VALIDADO',
      nombreArchivo: 'test.pdf',
      fechaActualizacion: new Date().toISOString(),
    };
    const tipos: TipoDocumento[] = [{ idTipoDocumento: 1, nombre: 'Test', obligatorio: true, diasAviso: 15 }];
    
    const resultado = calcularSemaforoOffline(true, [documento], tipos);
    expect(resultado.semaforo).toBe('VERDE');
  });
});
