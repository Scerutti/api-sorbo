/**
 * Puesto de cada producto en el ranking de ventas, por id.
 *
 * - Criterio: unidades vendidas en toda la historia (`soldCount`), de mayor a
 *   menor. Es el mismo dato que usa "Productos Más Vendidos" en web-sorbo.
 * - Empates: comparten puesto y el siguiente salta (1, 2, 2, 4).
 * - Sin ventas (`soldCount` <= 0): no rankean, quedan en `null`.
 * - El stock no influye: un producto agotado conserva su puesto.
 */
export function calcularRankingVentas(
  productos: ReadonlyArray<{ id: string; soldCount?: number | null }>,
): Map<string, number | null> {
  const ranking = new Map<string, number | null>();
  const conVentas: Array<{ id: string; soldCount: number }> = [];

  for (const { id, soldCount } of productos) {
    const vendidos = soldCount ?? 0;
    if (vendidos > 0) {
      conVentas.push({ id, soldCount: vendidos });
    } else {
      ranking.set(id, null);
    }
  }

  conVentas.sort((a, b) => b.soldCount - a.soldCount);

  conVentas.forEach((producto, index) => {
    const anterior = conVentas[index - 1];
    const puesto =
      anterior && anterior.soldCount === producto.soldCount
        ? (ranking.get(anterior.id) as number)
        : index + 1;
    ranking.set(producto.id, puesto);
  });

  return ranking;
}
