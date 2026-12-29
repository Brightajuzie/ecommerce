import { ProductApprovalStatus, ProductStatus } from "@ikaystores/shared";
import type { ProductDto } from "@ikaystores/shared";
import type { ThemeColors } from "../theme/colors";

export type ListingState = "LIVE" | "IN_REVIEW" | "REJECTED" | "DRAFT" | "ARCHIVED";

// What a product's status means in practice: the vendor's own choice
// (draft/active/archived) combined with the admin's approval.
export function listingState(product: Pick<ProductDto, "status" | "approvalStatus">): ListingState {
  if (product.status === ProductStatus.DRAFT) return "DRAFT";
  if (product.status === ProductStatus.ARCHIVED) return "ARCHIVED";
  if (product.approvalStatus === ProductApprovalStatus.PENDING) return "IN_REVIEW";
  if (product.approvalStatus === ProductApprovalStatus.REJECTED) return "REJECTED";
  return "LIVE";
}

export const LISTING_LABELS: Record<ListingState, string> = {
  LIVE: "Live",
  IN_REVIEW: "In review",
  REJECTED: "Rejected",
  DRAFT: "Draft",
  ARCHIVED: "Archived",
};

export function listingColors(state: ListingState, colors: ThemeColors): { bg: string; fg: string } {
  switch (state) {
    case "LIVE":
      return { bg: colors.successSubtle, fg: colors.success };
    case "IN_REVIEW":
      return { bg: colors.warningSubtle, fg: colors.warning };
    case "REJECTED":
      return { bg: colors.dangerSubtle, fg: colors.danger };
    default:
      return { bg: colors.surfaceAlt, fg: colors.textMuted };
  }
}
