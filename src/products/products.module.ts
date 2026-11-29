
import { forwardRef, Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Product, ProductSchema } from './schemas/product.schema';
import { ProductsController } from './products.controller';
import { ProductsService } from './products.service';
import { CostsModule } from '../costs/costs.module';
import { Sale, SaleSchema } from '../sales/schemas/sale.schema';
import { StockModule } from '../stock/stock.module';
import {
  TipoCosto,
  TipoCostoSchema,
} from '../tipos-costo/schemas/tipo-costo.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Product.name, schema: ProductSchema },
      { name: TipoCosto.name, schema: TipoCostoSchema },
      // Solo lectura: el ranking del catálogo desempata por la última venta.
      { name: Sale.name, schema: SaleSchema },
    ]),
    // forwardRef en ambos extremos: el ciclo
    // Products -> Costs -> Expenses -> Products es tambien un ciclo de require,
    // no solo de inyeccion, asi que la referencia debe evaluarse perezosamente.
    forwardRef(() => CostsModule),
    // StockModule registra el schema de Product directo, no ProductsModule,
    // asi que esta dependencia no cierra ningun ciclo.
    StockModule,
  ],
  controllers: [ProductsController],
  providers: [ProductsService],
  exports: [ProductsService],
})
export class ProductsModule {}
