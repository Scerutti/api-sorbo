import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Expose, Type } from 'class-transformer';

/**
 * Producto tal como lo ve el catálogo público (web-listado-sorbo).
 *
 * A propósito NO expone datos internos del negocio: ni `soldCount`, ni
 * `precioCosto`, ni `costos`, ni porcentajes de ganancia. Del ranking de
 * ventas solo se publica el puesto.
 */
export class CatalogoProductDto {
  @ApiProperty()
  @Expose()
  id!: string;

  @ApiProperty()
  @Expose()
  nombre!: string;

  @ApiPropertyOptional()
  @Expose()
  descripcion?: string;

  @ApiProperty()
  @Expose()
  tipoNombre!: string;

  @ApiProperty()
  @Expose()
  @Type(() => Number)
  precioVenta!: number;

  @ApiProperty()
  @Expose()
  @Type(() => Number)
  precioVentaMayorista!: number;

  @ApiProperty()
  @Expose()
  @Type(() => Number)
  stock!: number;

  // Puesto por unidades vendidas (1 = más vendido). Los empatados comparten
  // puesto (1, 2, 2, 4). `null` si el producto todavía no tiene ventas.
  @ApiProperty({ type: Number, nullable: true })
  @Expose()
  rankingVentas!: number | null;
}
