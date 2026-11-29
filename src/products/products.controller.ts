
import {
  Body,
  ClassSerializerInterceptor,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  UseInterceptors,
} from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { CatalogoProductDto } from './dto/catalogo-product.dto';
import { CreateProductDto } from './dto/create-product.dto';
import { ProductResponseDto } from './dto/product-response.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { ProductsService } from './products.service';

@ApiTags('products')
@Controller('products')
@UseInterceptors(ClassSerializerInterceptor)
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @Post()
  @ApiOperation({ summary: 'Crear un nuevo producto' })
  @ApiResponse({ status: HttpStatus.CREATED, type: ProductResponseDto })
  async create(
    @Body() createProductDto: CreateProductDto,
  ): Promise<ProductResponseDto> {
    return this.productsService.create(createProductDto);
  }

  @Get()
  @ApiOperation({ summary: 'Listar productos' })
  @ApiResponse({
    status: HttpStatus.OK,
    type: ProductResponseDto,
    isArray: true,
  })
  async findAll(): Promise<ProductResponseDto[]> {
    return this.productsService.findAll();
  }

  // Declarado antes de `:id` para que "catalogo" no se tome como un id.
  @Get('catalogo')
  @ApiOperation({
    summary: 'Listado público del catálogo con ranking de ventas',
    description:
      'Solo campos visibles para clientes. `rankingVentas` es el puesto por unidades vendidas (único y sin huecos; en un empate va primero el vendido más recientemente; null = sin ventas o agotado). No expone soldCount ni costos.',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    type: CatalogoProductDto,
    isArray: true,
  })
  async findCatalogo(): Promise<CatalogoProductDto[]> {
    return this.productsService.findCatalogo();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Obtener un producto por ID' })
  @ApiResponse({ status: HttpStatus.OK, type: ProductResponseDto })
  async findOne(@Param('id') id: string): Promise<ProductResponseDto> {
    return this.productsService.findOne(id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Actualizar un producto' })
  @ApiResponse({ status: HttpStatus.OK, type: ProductResponseDto })
  async update(
    @Param('id') id: string,
    @Body() updateProductDto: UpdateProductDto,
  ): Promise<ProductResponseDto> {
    return this.productsService.update(id, updateProductDto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Eliminar un producto' })
  @ApiResponse({
    status: HttpStatus.NO_CONTENT,
    description: 'Producto eliminado correctamente',
  })
  async remove(@Param('id') id: string): Promise<void> {
    await this.productsService.remove(id);
  }
}
