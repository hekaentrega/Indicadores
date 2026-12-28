export const PICKUP_CARRIERS = ['SERVIENTREGA', 'INTER RAPIDISIMO', 'TCC', 'COORDINADORA'] as const;
export const DISPATCHES = ['1-5', '5-10', '10-15', '15-20', '20+'] as const;
export const SUPPLIES = {
  SERVIENTREGA: ['PAPEL CARTA MICROPERFORADO 3 PARTES', 'PORTA GUIA UN BOLSILLO'],
  'INTER RAPIDISIMO': ['GUIA ADHESIVA ESMALTADA MEDIA CARTA / LOGO'],
} as const;
export type SupplyCarrier = keyof typeof SUPPLIES;
export const BOGOTA = 'BOGOTA / CUNDINAMARCA';
export const LOCALITIES = ['Usaquén', 'Chapinero', 'Santa Fe', 'San Cristóbal', 'Usme', 'Tunjuelo', 'Bosa', 'Kennedy', 'Fontibón', 'Engativá', 'Suba', 'Barrios Unidos', 'Teusaquillo', 'Los Mártires', 'Antonio Nariño', 'Puente Aranda', 'La Candelaria', 'Rafael Uribe Uribe', 'Ciudad Bolívar', 'Sumapaz'];
