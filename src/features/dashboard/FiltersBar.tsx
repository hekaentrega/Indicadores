import type { Filters, filterOptions } from '@/domain/shipments';

interface Props {
  value: Filters;
  options: ReturnType<typeof filterOptions>;
  onChange: (patch: Partial<Filters>) => void;
  onApply: () => void;
  onReset: () => void;
}

export function FiltersBar({ value, options, onChange, onApply, onReset }: Props) {
  const input = (key: keyof Filters, label: string, type: 'date' | 'text', placeholder?: string) => (
    <div className="fg">
      <label htmlFor={`f-${key}`}>{label}</label>
      <input id={`f-${key}`} type={type} placeholder={placeholder} value={value[key]} onChange={(e) => onChange({ [key]: e.target.value })} />
    </div>
  );
  const select = (key: keyof Filters, label: string, values: readonly string[], all = 'Todas') => (
    <div className="fg">
      <label htmlFor={`f-${key}`}>{label}</label>
      <select id={`f-${key}`} value={value[key]} onChange={(e) => onChange({ [key]: e.target.value })}>
        <option value="">{all}</option>
        {values.map((v) => (
          <option key={v} value={v}>
            {v}
          </option>
        ))}
      </select>
    </div>
  );

  return (
    <div className="filters-bar">
      {input('inicio', 'Desde', 'date')}
      {input('fin', 'Hasta', 'date')}
      {select('transportadora', 'Transportadora', options.transportadoras)}
      {select('estado', 'Estado', options.estados)}
      {value.estado === 'En Proceso' &&
        select('estadoOriginal', 'Estado original (En Proceso)', options.enProceso, 'Todos los de En Proceso')}
      {select('tipo', 'Tipo Pago', options.tipos)}
      {input('guia', 'Buscar guía', 'text', 'N° guía...')}
      <button className="btn-filter" type="button" onClick={onApply}>
        <i className="fas fa-filter" /> Aplicar
      </button>
      <button className="btn-reset" type="button" onClick={onReset}>
        <i className="fas fa-undo" /> Reset
      </button>
    </div>
  );
}
