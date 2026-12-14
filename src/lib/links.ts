import type { Release } from './types.ts';

/** Enlaces de compra. Se construyen siempre aquí; nunca se aceptan de otra persona ni de la IA. */
export function buyLinks(r: Release): { store: string; detail: string; url: string }[] {
  const q = encodeURIComponent(`${r.artist} ${r.title}`);
  const discogs = r.id.startsWith('d:')
    ? { detail: 'Copias a la venta de esta edición', url: `https://www.discogs.com/sell/release/${r.id.slice(2)}` }
    : r.id.startsWith('dm:')
      ? { detail: 'Vinilos a la venta de este álbum', url: `https://www.discogs.com/sell/list?master_id=${r.id.slice(3)}&format=Vinyl` }
      : { detail: 'Vinilos a la venta', url: `https://www.discogs.com/sell/list?format=Vinyl&q=${q}` };
  const slug = `vinilo ${r.artist} ${r.title}`.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return [
    { store: 'Discogs', ...discogs },
    { store: 'Mercado Libre Chile', detail: 'Buscar el vinilo', url: `https://listado.mercadolibre.cl/${slug}` },
    { store: 'Amazon', detail: 'Buscar el vinilo', url: `https://www.amazon.com/s?k=${q}%20vinyl` },
  ];
}
