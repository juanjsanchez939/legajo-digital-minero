import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from './table';

describe('Table', () => {
  it('renderiza encabezados, filas y caption semántico', () => {
    render(
      <Table>
        <TableCaption>Listado de trabajadores activos</TableCaption>
        <TableHeader>
          <TableRow>
            <TableHead>Trabajador</TableHead>
            <TableHead>DNI</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableRow>
            <TableCell>Juan Pérez</TableCell>
            <TableCell>30123456</TableCell>
          </TableRow>
        </TableBody>
      </Table>
    );

    expect(screen.getByRole('table')).toBeDefined();
    expect(
      screen.getByRole('columnheader', { name: 'Trabajador' })
    ).toBeDefined();
    expect(screen.getByRole('cell', { name: 'Juan Pérez' })).toBeDefined();
    expect(screen.getByText('Listado de trabajadores activos')).toBeDefined();
  });
});
