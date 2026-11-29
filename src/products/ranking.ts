export interface ProductoRankeable {
  id: string;
  nombre: string;
  soldCount?: number | null;
  stock: number;
  /** Fecha de la venta más reciente que incluye al producto, si hay. */
  ultimaVenta?: Date | null;
}

/**
 * Puesto de cada producto en el ranking de ventas del catálogo, por id.
 *
 * - Criterio: unidades vendidas en toda la historia (`soldCount`), de mayor a
 *   menor. Es el mismo dato que usa "Productos Más Vendidos" en web-sorbo.
 * - Solo rankean productos con ventas y con stock: el catálogo no muestra los
 *   agotados, y si ocuparan un puesto el cliente vería huecos (1, 2, 5...).
 *   Los demás quedan en `null`.
 * - Puestos únicos y correlativos (1, 2, 3...). Si dos productos vendieron lo
 *   mismo, va primero el que se vendió más recientemente. Si también empatan
 *   ahí, decide el nombre para que el orden sea estable.
 */
export function calcularRankingVentas(
  productos: ReadonlyArray<ProductoRankeable>,
): Map<string, number | null> {
  const ranking = new Map<string, number | null>();
  const rankeables: ProductoRankeable[] = [];

  for (const producto of productos) {
    if ((producto.soldCount ?? 0) > 0 && producto.stock > 0) {
      rankeables.push(producto);
    } else {
      ranking.set(producto.id, null);
    }
  }

  rankeables.sort(
    (a, b) =>
      (b.soldCount ?? 0) - (a.soldCount ?? 0) ||
      (b.ultimaVenta?.getTime() ?? 0) - (a.ultimaVenta?.getTime() ?? 0) ||
      a.nombre.localeCompare(b.nombre, 'es'),
  );

  rankeables.forEach((producto, index) => ranking.set(producto.id, index + 1));

  return ranking;
}
