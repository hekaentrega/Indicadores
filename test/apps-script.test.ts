import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';

const HEADER = Array(15).fill('');
const supply = (email: string, documento: unknown, seller: string, radicado: string) => {
  const row = Array<unknown>(15).fill('');
  row.splice(0, 4, new Date('2026-11-10T15:00:00Z'), email, documento, seller);
  row[12] = radicado;
  return row;
};

function load(sheets: Record<string, unknown[][]>) {
  const context: Record<string, unknown> = {
    PropertiesService: { getScriptProperties: () => ({ getProperty: (name: string) => name }) },
    SpreadsheetApp: {
      openById: () => ({
        getSheetByName: (name: string) =>
          sheets[name] ? { getDataRange: () => ({ getValues: () => [HEADER, ...sheets[name]!] }) } : null,
      }),
    },
  };
  runInNewContext(readFileSync('apps-script/Code.gs', 'utf8'), context);
  return context as {
    listarSuministros: (a: object) => { rows: { radicado: string }[]; conteo: object };
    listarRecogidas: (a: object) => { rows: unknown[]; conteo: { hojasFaltantes: string[] } };
  };
}

const account = { cedula: '123456', center: 'SellerX', email: 'a@b.co' };

describe('estados desde la hoja', () => {
  it('reconoce la cuenta aunque cambien mayúsculas o puntos, y excluye a otras', () => {
    const script = load({
      Suministros: [
        supply('', '123.456', '', '1'),
        supply('', '', 'sellerx', '2'),
        supply('A@B.CO', '', '', '3'),
        supply('otro@b.co', '999', 'Otro', '4'),
      ],
    });
    const result = script.listarSuministros(account);
    expect(result.rows.map((r) => r.radicado).sort()).toEqual(['1', '2', '3']);
    expect(result.conteo).toMatchObject({ revisadas: 4, porDocumento: 1, porCentro: 1, porCorreo: 1 });
  });

  it('no atribuye filas a una cuenta sin datos', () => {
    const script = load({ Suministros: [supply('', '', '', '1')] });
    expect(script.listarSuministros({ cedula: '', center: '', email: '' }).rows).toEqual([]);
  });

  it('sigue con las demás pestañas si falta una', () => {
    const script = load({ SERVIENTREGA: [] });
    expect(script.listarRecogidas(account).conteo.hojasFaltantes).toContain('TCC');
  });
});
