import { ConflictException, NotFoundException } from "@nestjs/common";
import { CategoriesService } from "./categories.service";
import type { PrismaService } from "../prisma/prisma.service";

describe("CategoriesService", () => {
  const category = {
    findUnique: jest.fn(),
    findFirst: jest.fn(),
    aggregate: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
  };
  const product = { count: jest.fn() };
  let service: CategoriesService;

  beforeEach(() => {
    jest.resetAllMocks();
    service = new CategoriesService({
      category,
      product,
    } as unknown as PrismaService);
  });

  it("generates a unique slug and adds the category last", async () => {
    category.findFirst.mockResolvedValue(null);
    category.findUnique
      .mockResolvedValueOnce({ id: "taken" })
      .mockResolvedValueOnce(null);
    category.aggregate.mockResolvedValue({ _max: { sortOrder: 4 } });

    await service.create({ name: "Rice & Grains" });

    expect(category.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ slug: "rice-grains-2", sortOrder: 5 }),
    });
  });

  it("rejects a duplicate name", async () => {
    category.findFirst.mockResolvedValue({ id: "c1" });
    await expect(service.create({ name: "rice" })).rejects.toThrow(
      ConflictException,
    );
    expect(category.create).not.toHaveBeenCalled();
  });

  it("clears the logo when it is set to null", async () => {
    category.findUnique.mockResolvedValue({ id: "c1" });
    await service.update("c1", { logoUrl: null });
    expect(category.update).toHaveBeenCalledWith({
      where: { id: "c1" },
      data: { name: undefined, isActive: undefined, logoUrl: null },
    });
  });

  it("refuses to delete a category that has products", async () => {
    category.findUnique.mockResolvedValue({ id: "c1" });
    product.count.mockResolvedValue(3);
    await expect(service.remove("c1")).rejects.toThrow(/3 products/);
    expect(category.delete).not.toHaveBeenCalled();
  });

  it("404s on an unknown category", async () => {
    category.findUnique.mockResolvedValue(null);
    await expect(service.remove("nope")).rejects.toThrow(NotFoundException);
  });
});
