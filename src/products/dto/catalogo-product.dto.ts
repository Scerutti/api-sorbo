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

  // Puesto por unidades vendidas (1 = más vendido), único y sin huecos. En un
  // empate va primero el vendido más recientemente. `null` si el producto no
  // tiene ventas o está agotado.
  @ApiProperty({ type: Number, nullable: true })
  @Expose()
  rankingVentas!: number | null;
}
