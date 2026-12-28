import { bogotaDay } from '@/domain/dates';
import { exportRows, type Shipment } from '@/domain/shipments';

export async function downloadExcel(list: readonly Shipment[]): Promise<void> {
  const { default: writeXlsxFile } = await import('write-excel-file/browser');
  await writeXlsxFile(exportRows(list), { sheet: 'Guías' }).toFile(`Heka_Indicadores_${bogotaDay(new Date())}.xlsx`);
}
