import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from "@nestjs/common";
import { UserRole } from "@prisma/client";
import { ProductsService } from "./products.service";
import type { PrismaService } from "../prisma/prisma.service";

describe("ProductsService approval", () => {
  const product = {
    findUnique: jest.fn(),
    findMany: jest.fn(),
    count: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    updateMany: jest.fn(),
    delete: jest.fn(),
  };
  const orderItem = { count: jest.fn() };
  const vendorProfile = { findUnique: jest.fn() };
  let service: ProductsService;

  const approved = {
    id: "p1",
    vendorId: "v1",
    title: "Rice",
    description: "Long grain",
    categoryId: "c1",
    images: ["https://x/1.jpg"],
    weight: "5kg",
    brand: null,
    approvalStatus: "APPROVED",
    vendor: { userId: "owner" },
  };
  const updatedAt = "2026-12-29T10:00:00.000Z";
  const viewer = (userId: string, role: UserRole) => ({
    userId,
    email: "x@test.com",
    role,
  });

  beforeEach(() => {
    jest.resetAllMocks();
    vendorProfile.findUnique.mockResolvedValue({
      id: "v1",
      status: "APPROVED",
    });
    service = new ProductsService({
      product,
      vendorProfile,
      orderItem,
      $transaction: (queries: Promise<unknown>[]) => Promise.all(queries),
    } as unknown as PrismaService);
  });

  const updateData = () =>
    (product.update.mock.calls as [{ data: Record<string, unknown> }][])[0][0]
      .data;

  it("only lists approved, active products to buyers", async () => {
    await service.browse({});
    expect(product.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          status: "ACTIVE",
          approvalStatus: "APPROVED",
          vendor: { status: "APPROVED" },
        },
      }),
    );
  });

  it("creates a vendor's product as pending", async () => {
    await service.create("owner", { title: "Rice" } as never);
    expect(product.create).toHaveBeenCalledWith({
      data: { title: "Rice", vendorId: "v1", approvalStatus: "PENDING" },
    });
  });

  it("hides an unapproved product from everyone but its owner and admins", async () => {
    product.findUnique.mockResolvedValue({
      ...approved,
      approvalStatus: "PENDING",
    });
    await expect(service.findOne("p1")).rejects.toBeInstanceOf(
      NotFoundException,
    );
    await expect(
      service.findOne("p1", viewer("other", UserRole.VENDOR)),
    ).rejects.toBeInstanceOf(NotFoundException);
    const own = await service.findOne("p1", viewer("owner", UserRole.VENDOR));
    expect(own).not.toHaveProperty("vendor");
    await expect(
      service.findOne("p1", viewer("admin", UserRole.ADMIN)),
    ).resolves.toBeDefined();
  });

  it("sends an approved product back for review when its content changes", async () => {
    product.findUnique.mockResolvedValue(approved);
    await service.update("owner", "p1", { title: "Something else" });
    expect(updateData()).toMatchObject({ approvalStatus: "PENDING" });
  });

  it("keeps approval when only price and stock change", async () => {
    product.findUnique.mockResolvedValue(approved);
    // The app always sends the whole form, unchanged fields included.
    await service.update("owner", "p1", {
      title: "Rice",
      description: "Long grain",
      images: ["https://x/1.jpg"],
      price: 10,
      stock: 3,
    });
    expect(updateData()).not.toHaveProperty("approvalStatus");
  });

  it("resubmits a rejected product on any vendor save", async () => {
    product.findUnique.mockResolvedValue({
      ...approved,
      approvalStatus: "REJECTED",
    });
    await service.update("owner", "p1", { price: 10 });
    expect(updateData()).toMatchObject({
      approvalStatus: "PENDING",
      rejectionReason: null,
    });
  });

  it("does not change approval when an admin edits", async () => {
    product.findUnique.mockResolvedValue(approved);
    await service.update("admin", "p1", { title: "Fixed" }, UserRole.ADMIN);
    expect(updateData()).toEqual({ title: "Fixed" });
  });

  it("needs a reason to reject", async () => {
    await expect(
      service.review("p1", { decision: "REJECTED", reason: " ", updatedAt }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(product.updateMany).not.toHaveBeenCalled();
  });

  it("refuses to approve a version the admin has not seen", async () => {
    product.updateMany.mockResolvedValue({ count: 0 });
    product.findUnique.mockResolvedValue(approved);
    await expect(
      service.review("p1", { decision: "APPROVED", updatedAt }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it("explains why a product with orders can't be deleted", async () => {
    product.findUnique.mockResolvedValue(approved);
    orderItem.count.mockResolvedValue(1);
    await expect(service.remove("owner", "p1")).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(product.delete).not.toHaveBeenCalled();
  });
});
