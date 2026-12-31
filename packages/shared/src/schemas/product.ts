import { z } from "zod";
import { ProductApprovalStatus, ProductStatus } from "../enums";

export const createProductSchema = z.object({
  title: z.string().min(2).max(200),
  description: z.string().min(1).max(5000),
  price: z.number().positive(),
  currency: z.string().length(3).default("NGN"),
  stock: z.number().int().min(0),
  categoryId: z.string().uuid(),
  // Vendor product photos: at least 1 so a listing is never imageless, capped
  // at 4 to keep listings quick to browse/upload — see CreateProductDto for
  // the matching API-side check.
  images: z.array(z.string().url()).min(1).max(4),
  status: z
    .enum([ProductStatus.DRAFT, ProductStatus.ACTIVE, ProductStatus.ARCHIVED])
    .default(ProductStatus.DRAFT),
  weight: z.string().max(50).optional(),
  brand: z.string().max(100).optional(),
  sku: z.string().max(100).optional(),
});
// vendorId: admins only, whose shop the product is for.
export type CreateProductInput = z.infer<typeof createProductSchema> & { vendorId?: string };

export const updateProductSchema = createProductSchema.partial();
export type UpdateProductInput = z.infer<typeof updateProductSchema>;

export const reviewProductSchema = z.object({
  decision: z.enum([ProductApprovalStatus.APPROVED, ProductApprovalStatus.REJECTED]),
  reason: z.string().max(500).optional(),
  // The version the admin looked at — see ProductsService.review().
  updatedAt: z.string().datetime(),
});
export type ReviewProductInput = z.infer<typeof reviewProductSchema>;

export const productQuerySchema = z.object({
  search: z.string().optional(),
  categoryId: z.string().uuid().optional(),
  minPrice: z.coerce.number().nonnegative().optional(),
  maxPrice: z.coerce.number().positive().optional(),
  vendorId: z.string().uuid().optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});
export type ProductQueryInput = z.infer<typeof productQuerySchema>;
