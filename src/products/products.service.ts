
import {
  BadRequestException,
  ConflictException,
  forwardRef,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { plainToInstance } from 'class-transformer';
import { Model, Types } from 'mongoose';
import { CatalogoProductDto } from './dto/catalogo-product.dto';
import { CreateProductDto } from './dto/create-product.dto';
import { ProductResponseDto } from './dto/product-response.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { calcularRankingVentas } from './ranking';
import { Product, ProductDocument } from './schemas/product.schema';
import { ProductContract } from '../shared/types/product.types';
import { CostsService } from '../costs/costs.service';
import { Sale, SaleDocument } from '../sales/schemas/sale.schema';
import { StockService } from '../stock/stock.service';
import {
  TipoCosto,
  TipoCostoDocument,
} from '../tipos-costo/schemas/tipo-costo.schema';

/**
 * Contexto de precios resuelto una sola vez por request para no hacer
 * una consulta de costos por producto.
 */
export interface PricingContext {
  // Suma de los costos cuyos tipos tienen aplicaATodos = true.
  costosGlobales: number;
  // Suma de costos por tipo, solo para tipos asignables (aplicaATodos = false).
  costosPorTipo: Map<string, number>;
  tipoNombres: Map<string, string>;
}

@Injectable()
export class ProductsService {
  constructor(
    @InjectModel(Product.name)
    private readonly productModel: Model<ProductDocument>,
    @InjectModel(TipoCosto.name)
    private readonly tipoCostoModel: Model<TipoCostoDocument>,
    @InjectModel(Sale.name)
    private readonly saleModel: Model<SaleDocument>,
    @Inject(forwardRef(() => CostsService))
    private readonly costsService: CostsService,
    private readonly stockService: StockService,
  ) {}

  async create(
    createProductDto: CreateProductDto,
  ): Promise<ProductResponseDto> {
    try {
      await this.assertTipoExists(createProductDto.tipoId);

      // Sin stock: un producto nace en cero en todos los sectores. Las
      // unidades entran despues con un movimiento, que dice a que sector van.
      const createdProduct = await this.productModel.create({
        nombre: createProductDto.nombre,
        descripcion: createProductDto.descripcion,
        tipoId: new Types.ObjectId(createProductDto.tipoId),
        precioCosto: createProductDto.precioCosto,
        porcentajeGanancia: createProductDto.porcentajeGanancia,
        porcentajeGananciaMayorista:
          createProductDto.porcentajeGananciaMayorista ?? 0,
        soldCount: createProductDto.soldCount ?? 0,
      });

      // Un producto recien creado no tiene saldos: no hace falta sumarlos.
      return this.mapToDto(
        createdProduct,
        await this.buildPricingContext(),
        new Map<string, number>(),
      );
    } catch (error) {
      if (error instanceof HttpException) {
        throw error;
      }
      throw new HttpException(
        this.extractMessage(error, 'No se pudo crear el producto'),
        HttpStatus.BAD_REQUEST,
      );
    }
  }

  async findAll(): Promise<ProductResponseDto[]> {
    const [products, pricing, stockTotales] = await Promise.all([
      this.productModel.find().exec(),
      this.buildPricingContext(),
      this.stockService.sumByProduct(),
    ]);
    return products.map((product) =>
      this.mapToDto(product, pricing, stockTotales),
    );
  }

  /**
   * Listado público del catálogo: solo los campos que puede ver un cliente,
   * más el puesto de cada producto en el ranking de ventas.
   */
  async findCatalogo(): Promise<CatalogoProductDto[]> {
    const [productos, ultimasVentas] = await Promise.all([
      this.findAll(),
      this.ultimaVentaPorProducto(),
    ]);
    const ranking = calcularRankingVentas(
      productos.map((producto) => ({
        id: producto.id,
        nombre: producto.nombre,
        soldCount: producto.soldCount,
        stock: producto.stock,
        ultimaVenta: ultimasVentas.get(producto.id) ?? null,
      })),
    );

    return productos.map((producto) =>
      plainToInstance(
        CatalogoProductDto,
        { ...producto, rankingVentas: ranking.get(producto.id) ?? null },
        { excludeExtraneousValues: true },
      ),
    );
  }

  /**
   * Fecha de la venta más reciente de cada producto. Desempata el ranking:
   * entre dos productos con las mismas unidades, va primero el último vendido.
   */
  private async ultimaVentaPorProducto(): Promise<Map<string, Date>> {
    const filas = await this.saleModel
      .aggregate<{ _id: Types.ObjectId; ultimaVenta: Date }>([
        { $unwind: '$items' },
        { $group: { _id: '$items.productId', ultimaVenta: { $max: '$fecha' } } },
      ])
      .exec();

    return new Map(filas.map((fila) => [fila._id.toString(), fila.ultimaVenta]));
  }

  async findOne(id: string): Promise<ProductResponseDto> {
    const [product, pricing, stockTotales] = await Promise.all([
      this.productModel.findById(id).exec(),
      this.buildPricingContext(),
      this.stockService.sumByProduct(id),
    ]);

    if (!product) {
      throw new NotFoundException('Producto no encontrado');
    }

    return this.mapToDto(product, pricing, stockTotales);
  }

  async update(
    id: string,
    updateProductDto: UpdateProductDto,
  ): Promise<ProductResponseDto> {
    try {
      const payload: Record<string, unknown> = { ...updateProductDto };

      if (typeof updateProductDto.tipoId !== 'undefined') {
        await this.assertTipoExists(updateProductDto.tipoId);
        payload.tipoId = new Types.ObjectId(updateProductDto.tipoId);
      }

      // Costos y stock no dependen de lo que se guarda: se leen a la vez que
      // la escritura en lugar de esperar uno detras del otro.
      const [updatedProduct, pricing, stockTotales] = await Promise.all([
        this.productModel
          .findByIdAndUpdate(id, payload, {
            new: true,
            runValidators: true,
          })
          .exec(),
        this.buildPricingContext(),
        this.stockService.sumByProduct(id),
      ]);

      if (!updatedProduct) {
        throw new NotFoundException('Producto no encontrado');
      }

      return this.mapToDto(updatedProduct, pricing, stockTotales);
    } catch (error) {
      if (error instanceof HttpException) {
        throw error;
      }

      throw new HttpException(
        this.extractMessage(error, 'No se pudo actualizar el producto'),
        HttpStatus.BAD_REQUEST,
      );
    }
  }

  async remove(id: string): Promise<void> {
    // Borrar un producto con stock haria desaparecer unidades sin dejar
    // rastro en el libro. Primero hay que llevarlo a cero con un ajuste o una
    // salida, igual que un sector se vacia antes de borrarlo.
    const total = (await this.stockService.sumByProduct(id)).get(id) ?? 0;
    if (total > 0) {
      throw new ConflictException(
        `No se puede eliminar: el producto tiene ${total} unidad(es) en stock. Dejalo en cero con un ajuste o una salida primero.`,
      );
    }

    const deletedProduct = await this.productModel.findByIdAndDelete(id).exec();
    if (!deletedProduct) {
      throw new NotFoundException('Producto no encontrado');
    }

    await this.stockService.eliminarSaldosDeProducto(id);
  }

  /**
   * Costos aplicables a un producto:
   *   costos globales (tipos con aplicaATodos) + costos del tipo del producto.
   */
  async buildPricingContext(): Promise<PricingContext> {
    const [costs, tipos] = await Promise.all([
      this.costsService.findAll(),
      this.tipoCostoModel.find().select('nombre aplicaATodos').lean().exec(),
    ]);

    const tipoNombres = new Map<string, string>();
    const tiposGlobales = new Set<string>();

    for (const tipo of tipos) {
      const tipoId = tipo._id.toString();
      tipoNombres.set(tipoId, tipo.nombre);
      if (tipo.aplicaATodos) {
        tiposGlobales.add(tipoId);
      }
    }

    let costosGlobales = 0;
    const costosPorTipo = new Map<string, number>();

    for (const cost of costs) {
      const tipoId = cost.tipoId;
      const valor = cost.valor ?? 0;

      if (tiposGlobales.has(tipoId)) {
        costosGlobales += valor;
      } else {
        costosPorTipo.set(tipoId, (costosPorTipo.get(tipoId) ?? 0) + valor);
      }
    }

    return { costosGlobales, costosPorTipo, tipoNombres };
  }

  /**
   * Costos aplicables a un tipo dado, usando un contexto ya construido.
   * Lo usa SalesService para congelar el snapshot de la venta.
   */
  computeCostos(tipoId: string, pricing: PricingContext): number {
    return this.round2(
      pricing.costosGlobales + (pricing.costosPorTipo.get(tipoId) ?? 0),
    );
  }

  private async assertTipoExists(tipoId: string): Promise<void> {
    const exists = await this.tipoCostoModel.exists({
      _id: new Types.ObjectId(tipoId),
    });
    if (!exists) {
      throw new BadRequestException('El tipo de costo indicado no existe.');
    }
  }

  private mapToDto(
    product: ProductDocument,
    pricing: PricingContext,
    stockTotales: Map<string, number>,
  ): ProductResponseDto {
    const plainProduct = product.toObject();
    const tipoId = product.tipoId ? product.tipoId.toString() : '';

    const costos = this.computeCostos(tipoId, pricing);

    const base = (plainProduct.precioCosto ?? 0) + costos;
    const precioVenta = this.round2(
      base * (1 + (plainProduct.porcentajeGanancia ?? 0) / 100),
    );
    const precioVentaMayorista = this.round2(
      base * (1 + (plainProduct.porcentajeGananciaMayorista ?? 0) / 100),
    );

    const source: ProductContract = {
      id: product.id as string,
      nombre: plainProduct.nombre,
      descripcion: plainProduct.descripcion,
      tipoId,
      tipoNombre: pricing.tipoNombres.get(tipoId) ?? '',
      precioCosto: plainProduct.precioCosto,
      porcentajeGanancia: plainProduct.porcentajeGanancia,
      porcentajeGananciaMayorista: plainProduct.porcentajeGananciaMayorista,
      costos,
      precioVenta,
      precioVentaMayorista,
      // El total del emprendimiento es la suma de los saldos por sector.
      // Product.stock quedo como dato historico y ya no se lee.
      stock: stockTotales.get(product.id as string) ?? 0,
      soldCount: plainProduct.soldCount,
      createdAt: (plainProduct as { createdAt?: Date }).createdAt,
      updatedAt: (plainProduct as { updatedAt?: Date }).updatedAt,
    };

    return plainToInstance(ProductResponseDto, source, {
      excludeExtraneousValues: true,
    });
  }

  private round2(value: number): number {
    return Math.round((value + Number.EPSILON) * 100) / 100;
  }

  private extractMessage(error: unknown, fallback: string): string {
    if (error instanceof Error && error.message) {
      return error.message;
    }

    return fallback;
  }
}
