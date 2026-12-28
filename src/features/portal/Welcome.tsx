/* eslint-disable @next/next/no-img-element */
const PARTNERS = [
  ['servientrega', 'Servientrega'],
  ['inter', 'Inter Rapidísimo'],
  ['tcc', 'TCC'],
  ['coordinadora', 'Coordinadora'],
] as const;

export function Welcome() {
  return (
    <section className="welcome">
      <p className="welcome-sub">Bienvenido a</p>
      <h1>Heka</h1>
      <p>Gestión Integral de Recogidas y Suministros</p>
      <div className="welcome-line" />
      <div className="partners-label">Empresas aliadas</div>
      <div className="partners">
        {PARTNERS.map(([file, name]) => (
          <div className="partner" key={file}>
            <img src={`/img/${file}.png`} alt={name} />
          </div>
        ))}
      </div>
      <img className="welcome-robot" src="/img/robot.png" alt="Asistente Heka" />
    </section>
  );
}
