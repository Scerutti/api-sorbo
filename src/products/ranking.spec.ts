import { calcularRankingVentas, ProductoRankeable } from './ranking';

const producto = (
  id: string,
  soldCount: number | null | undefined,
  extra: Partial<ProductoRankeable> = {},
): ProductoRankeable => ({
  id,
  nombre: id,
  stock: 5,
  ...(soldCount === undefined ? {} : { soldCount }),
  ...extra,
});

const puestos = (ranking: Map<string, number | null>, ids: string[]) =>
  ids.map((id) => ranking.get(id));

describe('calcularRankingVentas', () => {
  it('ordena por unidades vendidas, de mayor a menor', () => {
    const ranking = calcularRankingVentas([
      producto('a', 3),
      producto('b', 10),
      producto('c', 5),
    ]);

    expect(puestos(ranking, ['b', 'c', 'a'])).toEqual([1, 2, 3]);
  });

  it('en un empate va primero el que se vendió más recientemente', () => {
    const ranking = calcularRankingVentas([
      producto('calma', 4, { ultimaVenta: new Date('2026-11-01') }),
      producto('acidez', 4, { ultimaVenta: new Date('2026-11-20') }),
      producto('menta', 9),
    ]);

    expect(puestos(ranking, ['menta', 'acidez', 'calma'])).toEqual([
      1, 2, 3,
    ]);
  });

  it('si también empata la última venta, decide el nombre', () => {
    const fecha = new Date('2026-11-10');
    const ranking = calcularRankingVentas([
      producto('b', 4, { ultimaVenta: fecha }),
      producto('a', 4, { ultimaVenta: fecha }),
    ]);

    expect(puestos(ranking, ['a', 'b'])).toEqual([1, 2]);
  });

  it('los agotados no rankean ni dejan huecos', () => {
    const ranking = calcularRankingVentas([
      producto('manzanilla', 20),
      producto('citric', 15),
      producto('energizante', 10, { stock: 0 }),
      producto('clasico', 10, { stock: 0 }),
      producto('acidez', 8),
      producto('calma', 8),
    ]);

    expect(
      puestos(ranking, [
        'manzanilla',
        'citric',
        'acidez',
        'calma',
        'energizante',
        'clasico',
      ]),
    ).toEqual([1, 2, 3, 4, null, null]);
  });

  it('los productos sin ventas quedan sin puesto', () => {
    const ranking = calcularRankingVentas([
      producto('a', 0),
      producto('b', 2),
      producto('c', undefined),
      producto('d', null),
    ]);

    expect(puestos(ranking, ['b', 'a', 'c', 'd'])).toEqual([
      1,
      null,
      null,
      null,
    ]);
    expect(ranking.size).toBe(4);
  });

  it('devuelve un mapa vacío si no hay productos', () => {
    expect(calcularRankingVentas([]).size).toBe(0);
  });
});
