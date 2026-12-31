import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  Param,
  Patch,
  Post,
  Query,
  Res,
  UseGuards,
} from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { UserRole } from "@prisma/client";
import type { Response } from "express";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard";
import { OptionalJwtAuthGuard } from "../auth/guards/optional-jwt-auth.guard";
import { RolesGuard } from "../common/guards/roles.guard";
import { Roles } from "../common/decorators/roles.decorator";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import type { AuthenticatedUser } from "../auth/types/authenticated-user.type";
import { ProductsService } from "./products.service";
import { CreateProductRequestDto } from "./dto/create-product.dto";
import { UpdateProductDto } from "./dto/update-product.dto";
import { ProductQueryDto } from "./dto/product-query.dto";
import { AdminProductQueryDto } from "./dto/admin-product-query.dto";
import { ReviewProductDto } from "./dto/review-product.dto";

@ApiTags("products")
@Controller("products")
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  // Public, unauthenticated, and identical for every visitor at a given
  // moment — a short browser cache (with stale-while-revalidate so a
  // slightly-stale list still paints instantly while a fresh one loads in
  // the background) meaningfully speeds up repeat navigation without ever
  // showing data older than ~90s.
  @Get()
  @Header("Cache-Control", "public, max-age=30, stale-while-revalidate=60")
  browse(@Query() query: ProductQueryDto) {
    return this.productsService.browse(query);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.VENDOR)
  @Get("mine")
  listMine(@CurrentUser() user: AuthenticatedUser) {
    return this.productsService.listMine(user.userId);
  }

  // Unfiltered by status/vendor (unlike the public browse() above) — admin
  // moderation needs to see everything. Declared before ":id" so "admin"
  // isn't swallowed as a product id.
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.EDITOR, UserRole.ADMIN, UserRole.SUPER_ADMIN)
  @Get("admin")
  browseForAdmin(@Query() query: AdminProductQueryDto) {
    return this.productsService.browseForAdmin(query);
  }

  // Public, but a signed-in owner or admin can also open a product that is
  // still waiting for approval — so only signed-out responses are cacheable.
  @UseGuards(OptionalJwtAuthGuard)
  @Get(":id")
  async findOne(
    @Param("id") id: string,
    @CurrentUser() user: AuthenticatedUser | undefined,
    @Res({ passthrough: true }) res: Response,
  ) {
    const product = await this.productsService.findOne(id, user);
    res.vary("Authorization");
    res.setHeader(
      "Cache-Control",
      user
        ? "private, no-cache"
        : "public, max-age=30, stale-while-revalidate=60",
    );
    return product;
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.EDITOR, UserRole.ADMIN, UserRole.SUPER_ADMIN)
  @Patch(":id/review")
  review(@Param("id") id: string, @Body() dto: ReviewProductDto) {
    return this.productsService.review(id, dto);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(
    UserRole.VENDOR,
    UserRole.EDITOR,
    UserRole.ADMIN,
    UserRole.SUPER_ADMIN,
  )
  @Post()
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateProductRequestDto,
  ) {
    return this.productsService.create(user.userId, dto, user.role);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.VENDOR, UserRole.EDITOR, UserRole.ADMIN, UserRole.SUPER_ADMIN)
  @Patch(":id")
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id") id: string,
    @Body() dto: UpdateProductDto,
  ) {
    return this.productsService.update(user.userId, id, dto, user.role);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.VENDOR, UserRole.EDITOR, UserRole.ADMIN, UserRole.SUPER_ADMIN)
  @Delete(":id")
  remove(@CurrentUser() user: AuthenticatedUser, @Param("id") id: string) {
    return this.productsService.remove(user.userId, id, user.role);
  }
}
