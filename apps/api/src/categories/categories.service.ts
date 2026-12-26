import {
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import type { Prisma } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { CreateCategoryDto } from "./dto/create-category.dto";
import { UpdateCategoryDto } from "./dto/update-category.dto";
import { ReorderCategoriesDto } from "./dto/reorder-categories.dto";

// Name breaks ties, so categories nobody has reordered stay alphabetical.
const ORDER: Prisma.CategoryOrderByWithRelationInput[] = [
  { sortOrder: "asc" },
  { name: "asc" },
];

@Injectable()
export class CategoriesService {
  constructor(private readonly prisma: PrismaService) {}

  async list() {
    return this.prisma.category.findMany({
      where: { isActive: true },
      orderBy: ORDER,
    });
  }

  async listAll() {
    const categories = await this.prisma.category.findMany({
      orderBy: ORDER,
      include: { _count: { select: { products: true } } },
    });
    return categories.map(({ _count, ...category }) => ({
      ...category,
      productCount: _count.products,
    }));
  }

  async create(dto: CreateCategoryDto) {
    await this.assertNameFree(dto.name);
    const slug = await this.uniqueSlug(dto.slug ?? dto.name);
    const last = await this.prisma.category.aggregate({
      _max: { sortOrder: true },
    });
    return this.prisma.category.create({
      data: {
        name: dto.name,
        slug,
        parentId: dto.parentId,
        logoUrl: dto.logoUrl,
        isActive: dto.isActive ?? undefined,
        sortOrder: (last._max.sortOrder ?? 0) + 1,
      },
    });
  }

  async update(id: string, dto: UpdateCategoryDto) {
    await this.findOrThrow(id);
    if (dto.name) await this.assertNameFree(dto.name, id);
    return this.prisma.category.update({
      where: { id },
      data: {
        // Only the logo can be cleared; an explicit null elsewhere is ignored.
        name: dto.name ?? undefined,
        isActive: dto.isActive ?? undefined,
        logoUrl: dto.logoUrl,
      },
    });
  }

  async remove(id: string) {
    await this.findOrThrow(id);
    const productCount = await this.prisma.product.count({
      where: { categoryId: id },
    });
    if (productCount > 0) {
      throw new ConflictException(
        `This category still has ${productCount} product${productCount === 1 ? "" : "s"}. Move them to another category first, or hide this one instead.`,
      );
    }
    await this.prisma.category.delete({ where: { id } });
    return { success: true };
  }

  async reorder(dto: ReorderCategoriesDto) {
    // updateMany, so a category deleted meanwhile is skipped rather than
    // failing the whole reorder.
    await this.prisma.$transaction(
      dto.orderedIds.map((id, index) =>
        this.prisma.category.updateMany({
          where: { id },
          data: { sortOrder: index },
        }),
      ),
    );
    return this.listAll();
  }

  private async findOrThrow(id: string) {
    const category = await this.prisma.category.findUnique({ where: { id } });
    if (!category) {
      throw new NotFoundException("Category not found");
    }
    return category;
  }

  private async assertNameFree(name: string, exceptId?: string) {
    const existing = await this.prisma.category.findFirst({
      where: {
        name: { equals: name, mode: "insensitive" },
        ...(exceptId ? { id: { not: exceptId } } : {}),
      },
    });
    if (existing) {
      throw new ConflictException("A category with this name already exists");
    }
  }

  private async uniqueSlug(source: string) {
    const base =
      source
        .normalize("NFKD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "") || "category";
    let slug = base;
    for (
      let n = 2;
      await this.prisma.category.findUnique({ where: { slug } });
      n++
    ) {
      slug = `${base}-${n}`;
    }
    return slug;
  }
}
