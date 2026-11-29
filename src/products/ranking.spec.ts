import { calcularRankingVentas } from './ranking';

describe('calcularRankingVentas', () => {
  it('ordena por unidades vendidas, de mayor a menor', () => {
    const ranking = calcularRankingVentas([
      { id: 'a', soldCount: 3 },
      { id: 'b', soldCount: 10 },
      { id: 'c', soldCount: 5 },
    ]);

    expect(ranking.get('b')).toBe(1);
    expect(ranking.get('c')).toBe(2);
    expect(ranking.get('a')).toBe(3);
  });

  it('los empatados comparten puesto y el siguiente salta (1, 2, 2, 4)', () => {
    const ranking = calcularRankingVentas([
      { id: 'a', soldCount: 9 },
      { id: 'b', soldCount: 4 },
      { id: 'c', soldCount: 4 },
      { id: 'd', soldCount: 1 },
    ]);

    expect([...['a', 'b', 'c', 'd'].map((id) => ranking.get(id))]).toEqual([
      1, 2, 2, 4,
    ]);
  });

  it('los productos sin ventas quedan sin puesto', () => {
    const ranking = calcularRankingVentas([
      { id: 'a', soldCount: 0 },
      { id: 'b', soldCount: 2 },
      { id: 'c' },
      { id: 'd', soldCount: null },
    ]);

    expect(ranking.get('b')).toBe(1);
    expect(ranking.get('a')).toBeNull();
    expect(ranking.get('c')).toBeNull();
    expect(ranking.get('d')).toBeNull();
    expect(ranking.size).toBe(4);
  });

  it('devuelve un mapa vacío si no hay productos', () => {
    expect(calcularRankingVentas([]).size).toBe(0);
  });
});
