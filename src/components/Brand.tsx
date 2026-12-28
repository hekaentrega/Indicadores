/** Logo de Heka: la H es el símbolo y el texto completa el nombre. */
export function Brand() {
  return (
    <span className="brand-lockup" role="img" aria-label="Heka Entrega">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/img/heka-logo.png" alt="" />
      <span aria-hidden="true">
        <b>eka</b>
        <small>ENTREGA</small>
      </span>
    </span>
  );
}
