export enum UserRole {
  BUYER = "BUYER",
  VENDOR = "VENDOR",
  // Content-management role: products, categories, slides/banners, and
  // store branding/settings — same access as ADMIN for those, but no
  // visibility into users, vendors, payments, or wallets, and can't grant
  // ADMIN/SUPER_ADMIN/EDITOR to anyone. See users.service.ts's
  // manageableRolesFor for exactly who can assign this role to whom.
  EDITOR = "EDITOR",
  ADMIN = "ADMIN",
  // Only role that can see/manage the platform wallet and the
  // company/developer/super-admin revenue-split settings — hidden from ADMIN.
  SUPER_ADMIN = "SUPER_ADMIN",
}

export enum VendorStatus {
  PENDING = "PENDING",
  APPROVED = "APPROVED",
  SUSPENDED = "SUSPENDED",
}

// Set by an admin; buyers only see products that are ACTIVE and APPROVED.
export enum ProductApprovalStatus {
  PENDING = "PENDING",
  APPROVED = "APPROVED",
  REJECTED = "REJECTED",
}

export enum ProductStatus {
  DRAFT = "DRAFT",
  ACTIVE = "ACTIVE",
  ARCHIVED = "ARCHIVED",
}

export enum OrderStatus {
  PENDING_PAYMENT = "PENDING_PAYMENT",
  PAID = "PAID",
  FAILED = "FAILED",
  FULFILLING = "FULFILLING",
  COMPLETED = "COMPLETED",
  CANCELLED = "CANCELLED",
}

export enum VendorOrderStatus {
  PENDING = "PENDING",
  ACCEPTED = "ACCEPTED",
  SHIPPED = "SHIPPED",
  DELIVERED = "DELIVERED",
  CANCELLED = "CANCELLED",
}

export enum PaymentProvider {
  FLUTTERWAVE = "FLUTTERWAVE",
  OPAY = "OPAY",
  // Cash/card collected by the vendor at delivery — only offered at
  // checkout when PlatformPaymentSettings.codEnabled is true.
  COD = "COD",
}

export enum PaymentStatus {
  INITIATED = "INITIATED",
  SUCCESSFUL = "SUCCESSFUL",
  FAILED = "FAILED",
}

export enum WalletTransactionType {
  CREDIT = "CREDIT",
  DEBIT = "DEBIT",
}

export enum WithdrawalStatus {
  PENDING = "PENDING",
  APPROVED = "APPROVED",
  PROCESSING = "PROCESSING",
  PAID = "PAID",
  REJECTED = "REJECTED",
  FAILED = "FAILED",
}

export enum NotificationType {
  // Sent to the buyer the moment their order is confirmed (real payment
  // success or "pay on delivery" selected) — see PaymentsService.
  ORDER_CONFIRMED = "ORDER_CONFIRMED",
  // Sent to every admin at the same moment — see Notification.userId.
  NEW_ORDER = "NEW_ORDER",
}
