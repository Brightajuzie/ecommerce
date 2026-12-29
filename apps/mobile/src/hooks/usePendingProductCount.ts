import { useQuery } from "@tanstack/react-query";
import { ProductApprovalStatus, ProductStatus } from "@ikaystores/shared";
import { AdminProductsApi } from "../api/endpoints";

// Products a vendor has submitted (ACTIVE, not a draft) that still need an
// admin's decision.
export const PENDING_PRODUCTS_FILTER = {
  status: ProductStatus.ACTIVE,
  approvalStatus: ProductApprovalStatus.PENDING,
};

export function usePendingProductCount(): number {
  const query = useQuery({
    queryKey: ["adminPendingProducts"],
    queryFn: () => AdminProductsApi.browse({ ...PENDING_PRODUCTS_FILTER, pageSize: 1 }),
    refetchInterval: 60_000,
  });
  return query.data?.total ?? 0;
}
