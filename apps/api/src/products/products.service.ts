import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import {
  Prisma,
  Product,
  ProductApprovalStatus,
  ProductStatus,
  UserRole,
  VendorStatus,
} from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { CreateProductRequestDto } from "./dto/create-product.dto";
import { UpdateProductDto } from "./dto/update-product.dto";
import { ProductQueryDto } from "./dto/product-query.dto";
import { AdminProductQueryDto } from "./dto/admin-product-query.dto";
import { ReviewProductDto } from "./dto/review-product.dto";
import type { AuthenticatedUser } from "../auth/types/authenticated-user.type";

// Callers who can update/remove any product, not just their own — matches
// the @Roles list on the controller's update()/remove() routes.
const ADMIN_ROLES = [UserRole.EDITOR, UserRole.ADMIN, UserRole.SUPER_ADMIN] as const;

function isAdminRole(role: UserRole) {
  return ADMIN_ROLES.includes(role as (typeof ADMIN_ROLES)[number]);
}

// What an admin actually checks. A vendor changing any of these on an
// approved product sends it back for review, otherwise an approved listing
// could be swapped for something else. Price, stock, SKU and the vendor's own
// status stay editable without taking the product offline.
const REVIEWED_FIELDS = [
  "title",
  "description",
  "categoryId",
  "images",
  "weight",
  "brand",
] as const;

function needsNewReview(product: Product, dto: UpdateProductDto) {
  // Saving a rejected product is how a vendor resubmits it.
  if (product.approvalStatus === ProductApprovalStatus.REJECTED) return true;
  return REVIEWED_FIELDS.some(
    (field) =>
      dto[field] !== undefined &&
      JSON.stringify(dto[field]) !== JSON.stringify(product[field]),
  );
}

@Injectable()
export class ProductsService {
  constructor(private readonly prisma: PrismaService) {}

  private async getVendorProfileOrThrow(userId: string) {
    const vendorProfile = await this.prisma.vendorProfile.findUnique({
      where: { userId },
    });
    if (!vendorProfile) {
      throw new ForbiddenException(
        "No vendor profile is associated with this account",
      );
    }
    if (vendorProfile.status !== VendorStatus.APPROVED) {
      throw new ForbiddenException("Your vendor account is not yet approved");
    }
    return vendorProfile;
  }

  async browse(query: ProductQueryDto) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;

    const where: Prisma.ProductWhereInput = {
      status: ProductStatus.ACTIVE,
      approvalStatus: ProductApprovalStatus.APPROVED,
      vendor: { status: VendorStatus.APPROVED },
      ...(query.categoryId ? { categoryId: query.categoryId } : {}),
      ...(query.vendorId ? { vendorId: query.vendorId } : {}),
      ...(query.minPrice || query.maxPrice
        ? {
            price: {
              ...(query.minPrice ? { gte: query.minPrice } : {}),
              ...(query.maxPrice ? { lte: query.maxPrice } : {}),
            },
          }
        : {}),
      ...(query.search
        ? {
            OR: [
              { title: { contains: query.search, mode: "insensitive" } },
              { description: { contains: query.search, mode: "insensitive" } },
            ],
          }
        : {}),
    };

    const [data, total] = await this.prisma.$transaction([
      this.prisma.product.findMany({
        where,
        skip: (page - 1) * pageSize,
        take: pageSize,
        orderBy: { createdAt: "desc" },
      }),
      this.prisma.product.count({ where }),
    ]);

    return { data, page, pageSize, total };
  }

  async findOne(id: string, viewer?: AuthenticatedUser) {
    const product = await this.prisma.product.findUnique({
      where: { id },
      include: { vendor: { select: { userId: true } } },
    });
    if (!product) {
      throw new NotFoundException("Product not found");
    }
    const { vendor, ...rest } = product;
    const canSeeUnapproved =
      !!viewer && (isAdminRole(viewer.role) || vendor.userId === viewer.userId);
    if (
      product.approvalStatus !== ProductApprovalStatus.APPROVED &&
      !canSeeUnapproved
    ) {
      throw new NotFoundException("Product not found");
    }
    return rest;
  }

  // Approve or reject a listing. updatedAt must match the version the admin
  // was looking at, so an edit made in the meantime can't be approved unseen.
  async review(id: string, dto: ReviewProductDto) {
    const reason = dto.reason?.trim();
    const rejected = dto.decision === ProductApprovalStatus.REJECTED;
    if (rejected && !reason) {
      throw new BadRequestException("Give the vendor a reason for rejecting");
    }
    const { count } = await this.prisma.product.updateMany({
      where: { id, updatedAt: new Date(dto.updatedAt) },
      data: {
        approvalStatus: dto.decision,
        rejectionReason: rejected ? reason : null,
      },
    });
    const product = await this.prisma.product.findUnique({ where: { id } });
    if (!product) {
      throw new NotFoundException("Product not found");
    }
    if (count === 0) {
      throw new ConflictException(
        "This product changed while you were reviewing it. Check the latest version and try again.",
      );
    }
    return product;
  }

  async listMine(userId: string) {
    const vendorProfile = await this.getVendorProfileOrThrow(userId);
    return this.prisma.product.findMany({
      where: { vendorId: vendorProfile.id },
      orderBy: { createdAt: "desc" },
    });
  }

  // Unlike browse(), this isn't filtered to ACTIVE/a single vendor — admin
  // moderation needs to see everything, including inactive/out-of-stock
  // listings from any vendor.
  async browseForAdmin(query: AdminProductQueryDto) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;

    const where: Prisma.ProductWhereInput = {
      ...(query.status ? { status: query.status } : {}),
      ...(query.approvalStatus ? { approvalStatus: query.approvalStatus } : {}),
      ...(query.vendorId ? { vendorId: query.vendorId } : {}),
      ...(query.search
        ? {
            OR: [
              { title: { contains: query.search, mode: "insensitive" } },
              { description: { contains: query.search, mode: "insensitive" } },
            ],
          }
        : {}),
    };

    const [data, total] = await this.prisma.$transaction([
      this.prisma.product.findMany({
        where,
        include: { vendor: { select: { businessName: true } } },
        skip: (page - 1) * pageSize,
        take: pageSize,
        orderBy: { createdAt: "desc" },
      }),
      this.prisma.product.count({ where }),
    ]);

    return { data, page, pageSize, total };
  }

  async create(
    userId: string,
    dto: CreateProductRequestDto,
    callerRole: UserRole = UserRole.VENDOR,
  ) {
    const { vendorId, ...data } = dto;
    if (isAdminRole(callerRole)) {
      return this.createForVendor(vendorId, data);
    }
    const vendorProfile = await this.getVendorProfileOrThrow(userId);
    return this.prisma.product.create({
      data: {
        ...data,
        vendorId: vendorProfile.id,
        approvalStatus: ProductApprovalStatus.PENDING,
      },
    });
  }

  // An admin listing a product on a shop's behalf. No separate approval: the
  // person who would approve it is the one adding it.
  private async createForVendor(
    vendorId: string | undefined,
    data: Omit<CreateProductRequestDto, "vendorId">,
  ) {
    if (!vendorId) {
      throw new BadRequestException("Choose which shop this product is for");
    }
    const vendor = await this.prisma.vendorProfile.findUnique({
      where: { id: vendorId },
    });
    if (vendor?.status !== VendorStatus.APPROVED) {
      throw new BadRequestException("That shop can't list products right now");
    }
    return this.prisma.product.create({
      data: {
        ...data,
        vendorId,
        approvalStatus: ProductApprovalStatus.APPROVED,
      },
    });
  }

  async update(
    userId: string,
    productId: string,
    dto: UpdateProductDto,
    callerRole: UserRole = UserRole.VENDOR,
  ) {
    const product = await this.prisma.product.findUnique({
      where: { id: productId },
    });
    if (!product) {
      throw new NotFoundException("Product not found");
    }
    if (!isAdminRole(callerRole)) {
      const vendorProfile = await this.getVendorProfileOrThrow(userId);
      if (product.vendorId !== vendorProfile.id) {
        throw new NotFoundException("Product not found");
      }
    }
    const resubmit = !isAdminRole(callerRole) && needsNewReview(product, dto);
    return this.prisma.product.update({
      where: { id: productId },
      data: {
        ...dto,
        ...(resubmit
          ? {
              approvalStatus: ProductApprovalStatus.PENDING,
              rejectionReason: null,
            }
          : {}),
      },
    });
  }

  async remove(
    userId: string,
    productId: string,
    callerRole: UserRole = UserRole.VENDOR,
  ) {
    const product = await this.prisma.product.findUnique({
      where: { id: productId },
    });
    if (!product) {
      throw new NotFoundException("Product not found");
    }
    if (!isAdminRole(callerRole)) {
      const vendorProfile = await this.getVendorProfileOrThrow(userId);
      if (product.vendorId !== vendorProfile.id) {
        throw new NotFoundException("Product not found");
      }
    }
    // Past orders keep pointing at the product, so it can't be removed.
    const orderCount = await this.prisma.orderItem.count({
      where: { productId },
    });
    if (orderCount > 0) {
      throw new ConflictException(
        "This product has been ordered, so it can't be deleted. Set it to ARCHIVED to take it off the store.",
      );
    }
    await this.prisma.product.delete({ where: { id: productId } });
    return { success: true };
  }
}
