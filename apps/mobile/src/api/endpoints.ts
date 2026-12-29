import type {
  AddressDto,
  AdminCreateUserInput,
  AdminOrderDto,
  AdminProductDto,
  AdminUpdateUserInput,
  AdminUserDto,
  AuthTokensDto,
  AddCartItemInput,
  BankDto,
  BroadcastMessageInput,
  CartDto,
  AdminCategoryDto,
  CategoryDto,
  CheckLivenessInput,
  CheckoutInput,
  CreateCategoryInput,
  CreateProductInput,
  CreateSlideInput,
  GatewaySettingsDto,
  GoogleAuthInput,
  GuestCheckoutInput,
  IdentityVerificationResultDto,
  InitiatePaymentInput,
  LivenessCheckResultDto,
  LoginInput,
  NotificationDto,
  OrderDto,
  OrderStatus,
  PaginatedResult,
  PlatformPaymentSettingsDto,
  ProductDto,
  ProductQueryInput,
  RegisterInput,
  RejectWithdrawalInput,
  ReorderCategoriesInput,
  ReviewProductInput,
  ReorderSlidesInput,
  RequestWithdrawalInput,
  SendVendorMessageInput,
  SetPasswordInput,
  SetPayoutAccountInput,
  SettingsDto,
  SlideDto,
  UpdateCartItemInput,
  UpdateCategoryInput,
  UpdateGatewaySettingsInput,
  UpdatePaymentSettingsInput,
  UpdateProductInput,
  UpdateSettingsInput,
  UpdateSlideInput,
  UpdateVendorInput,
  UpdateVendorOrderStatusInput,
  UserDto,
  UserRole,
  VendorMessageDto,
  VendorOrderDto,
  VendorProfileDto,
  VerifyIdNumberInput,
  WalletDto,
  WithdrawalRequestDto,
} from "@ikaystores/shared";
import { apiClient } from "./client";

export const AuthApi = {
  register: (input: RegisterInput) =>
    apiClient.post<AuthTokensDto>("/auth/register", input).then((r) => r.data),
  login: (input: LoginInput) =>
    apiClient.post<AuthTokensDto>("/auth/login", input).then((r) => r.data),
  guestCheckout: (input: GuestCheckoutInput) =>
    apiClient.post<AuthTokensDto>("/auth/guest-checkout", input).then((r) => r.data),
  setPassword: (input: SetPasswordInput) =>
    apiClient.post<void>("/auth/set-password", input).then((r) => r.data),
  googleAuth: (input: GoogleAuthInput) =>
    apiClient.post<AuthTokensDto>("/auth/google", input).then((r) => r.data),
};

export const UsersApi = {
  me: () =>
    apiClient
      .get<
        UserDto & {
          vendorProfile: VendorProfileDto | null;
          referralCode: string | null;
          referralCount: number;
          identityVerified: boolean;
          livenessVerified: boolean;
        }
      >("/users/me")
      .then((r) => r.data),
  listAddresses: () => apiClient.get<AddressDto[]>("/users/me/addresses").then((r) => r.data),
  createAddress: (input: Partial<AddressDto>) =>
    apiClient.post<AddressDto>("/users/me/addresses", input).then((r) => r.data),
  updateAddress: (id: string, input: Partial<AddressDto>) =>
    apiClient.patch<AddressDto>(`/users/me/addresses/${id}`, input).then((r) => r.data),
};

export const AdminUsersApi = {
  list: (params: { search?: string; role?: UserRole; page?: number; pageSize?: number }) =>
    apiClient.get<PaginatedResult<AdminUserDto>>("/users", { params }).then((r) => r.data),
  findOne: (id: string) => apiClient.get<AdminUserDto>(`/users/${id}`).then((r) => r.data),
  create: (input: AdminCreateUserInput) =>
    apiClient.post<AdminUserDto>("/users", input).then((r) => r.data),
  update: (id: string, input: AdminUpdateUserInput) =>
    apiClient.patch<AdminUserDto>(`/users/${id}`, input).then((r) => r.data),
};

export const CategoriesApi = {
  list: () => apiClient.get<CategoryDto[]>("/categories").then((r) => r.data),
  listAll: () => apiClient.get<AdminCategoryDto[]>("/categories/all").then((r) => r.data),
  create: (input: CreateCategoryInput) =>
    apiClient.post<CategoryDto>("/categories", input).then((r) => r.data),
  update: (id: string, input: UpdateCategoryInput) =>
    apiClient.patch<CategoryDto>(`/categories/${id}`, input).then((r) => r.data),
  remove: (id: string) => apiClient.delete(`/categories/${id}`).then((r) => r.data),
  reorder: (input: ReorderCategoriesInput) =>
    apiClient.patch<AdminCategoryDto[]>("/categories/reorder", input).then((r) => r.data),
};

export const ProductsApi = {
  browse: (query: Partial<ProductQueryInput>) =>
    apiClient.get<PaginatedResult<ProductDto>>("/products", { params: query }).then((r) => r.data),
  findOne: (id: string) => apiClient.get<ProductDto>(`/products/${id}`).then((r) => r.data),
  listMine: () => apiClient.get<ProductDto[]>("/products/mine").then((r) => r.data),
  create: (input: CreateProductInput) =>
    apiClient.post<ProductDto>("/products", input).then((r) => r.data),
  update: (id: string, input: UpdateProductInput) =>
    apiClient.patch<ProductDto>(`/products/${id}`, input).then((r) => r.data),
  remove: (id: string) => apiClient.delete(`/products/${id}`).then((r) => r.data),
};

export const AdminProductsApi = {
  browse: (params: { search?: string; status?: string; approvalStatus?: string; vendorId?: string; page?: number; pageSize?: number }) =>
    apiClient.get<PaginatedResult<AdminProductDto>>("/products/admin", { params }).then((r) => r.data),
  update: (id: string, input: UpdateProductInput) =>
    apiClient.patch<ProductDto>(`/products/${id}`, input).then((r) => r.data),
  review: (id: string, input: ReviewProductInput) =>
    apiClient.patch<ProductDto>(`/products/${id}/review`, input).then((r) => r.data),
  remove: (id: string) => apiClient.delete(`/products/${id}`).then((r) => r.data),
};

export const CartApi = {
  get: () => apiClient.get<CartDto>("/cart").then((r) => r.data),
  addItem: (input: AddCartItemInput) =>
    apiClient.post<CartDto>("/cart/items", input).then((r) => r.data),
  updateItem: (itemId: string, input: UpdateCartItemInput) =>
    apiClient.patch<CartDto>(`/cart/items/${itemId}`, input).then((r) => r.data),
  removeItem: (itemId: string) => apiClient.delete<CartDto>(`/cart/items/${itemId}`).then((r) => r.data),
};

export const OrdersApi = {
  checkout: (input: CheckoutInput) =>
    apiClient.post<OrderDto>("/orders/checkout", input).then((r) => r.data),
  myOrders: () => apiClient.get<OrderDto[]>("/orders").then((r) => r.data),
  findOne: (id: string) => apiClient.get<OrderDto>(`/orders/${id}`).then((r) => r.data),
  vendorOrders: () => apiClient.get<VendorOrderDto[]>("/orders/vendor").then((r) => r.data),
  updateVendorOrderStatus: (vendorOrderId: string, input: UpdateVendorOrderStatusInput) =>
    apiClient.patch(`/orders/vendor/${vendorOrderId}/status`, input).then((r) => r.data),
};

export interface AdminOrdersQuery {
  status?: OrderStatus;
  search?: string;
  from?: string;
  to?: string;
  page?: number;
  pageSize?: number;
}

export const AdminOrdersApi = {
  list: (params: AdminOrdersQuery) =>
    apiClient.get<PaginatedResult<AdminOrderDto>>("/orders/admin", { params }).then((r) => r.data),
  // arraybuffer rather than blob — React Native's networking stack handles
  // ArrayBuffer far more reliably than Blob, and it converts cleanly to
  // both a web Blob (new Blob([buf])) and a Uint8Array for expo-file-system
  // (new Uint8Array(buf)), so one response type covers both platforms. See
  // AdminTransactionsScreen for how each turns it into a saved/shared file.
  export: (params: AdminOrdersQuery & { format: "xlsx" | "pdf" }) =>
    apiClient
      .get<ArrayBuffer>("/orders/admin/export", { params, responseType: "arraybuffer" })
      .then((r) => r.data),
};

export const PaymentsApi = {
  // checkoutUrl is absent for PaymentProvider.COD — that path confirms the
  // order immediately server-side, with no gateway page to redirect to.
  initiate: (input: InitiatePaymentInput) =>
    apiClient
      .post<{ checkoutUrl?: string; reference: string }>("/payments/initiate", input)
      .then((r) => r.data),
  verify: (reference: string) =>
    apiClient.get<{ status: string; orderStatus: string }>(`/payments/verify/${reference}`).then((r) => r.data),
};

export const VendorsApi = {
  listApproved: () => apiClient.get<VendorProfileDto[]>("/vendors").then((r) => r.data),
  apply: (input: { businessName: string; description?: string }) =>
    apiClient.post<VendorProfileDto>("/vendors/apply", input).then((r) => r.data),
  me: () => apiClient.get<VendorProfileDto>("/vendors/me").then((r) => r.data),
  pending: () => apiClient.get<VendorProfileDto[]>("/vendors/pending").then((r) => r.data),
  listAll: () => apiClient.get<VendorProfileDto[]>("/vendors/all").then((r) => r.data),
  approve: (id: string) => apiClient.patch<VendorProfileDto>(`/vendors/${id}/approve`).then((r) => r.data),
  suspend: (id: string) => apiClient.patch<VendorProfileDto>(`/vendors/${id}/suspend`).then((r) => r.data),
  update: (id: string, input: UpdateVendorInput) =>
    apiClient.patch<VendorProfileDto>(`/vendors/${id}`, input).then((r) => r.data),
  remove: (id: string) => apiClient.delete(`/vendors/${id}`).then((r) => r.data),
  setPayoutAccount: (input: SetPayoutAccountInput) =>
    apiClient.patch<VendorProfileDto>("/vendors/me/payout-account", input).then((r) => r.data),
  setDocuments: (input: { businessRegistrationDocUrl?: string; governmentIdDocUrl?: string }) =>
    apiClient.patch<VendorProfileDto>("/vendors/me/documents", input).then((r) => r.data),
  // Admin side of a vendor's chat thread — see VendorMessage in
  // schema.prisma for the shared-thread/read-tracking design.
  getMessages: (id: string) =>
    apiClient.get<VendorMessageDto[]>(`/vendors/${id}/messages`).then((r) => r.data),
  sendMessage: (id: string, input: SendVendorMessageInput) =>
    apiClient.post<VendorMessageDto>(`/vendors/${id}/messages`, input).then((r) => r.data),
  // Vendor's own side of the same thread.
  getMyMessages: () =>
    apiClient.get<VendorMessageDto[]>("/vendors/me/messages").then((r) => r.data),
  sendMyMessage: (input: SendVendorMessageInput) =>
    apiClient.post<VendorMessageDto>("/vendors/me/messages", input).then((r) => r.data),
  // Admin-only: fans one message out to every vendor's thread at once,
  // flagged so the vendor's UI can label it a platform announcement.
  broadcast: (input: BroadcastMessageInput) =>
    apiClient.post<{ count: number }>("/vendors/broadcast", input).then((r) => r.data),
  listBanks: () => apiClient.get<BankDto[]>("/vendors/banks").then((r) => r.data),
};

export const SettingsApi = {
  get: () => apiClient.get<SettingsDto>("/settings").then((r) => r.data),
  update: (input: UpdateSettingsInput) =>
    apiClient.patch<SettingsDto>("/settings", input).then((r) => r.data),
};

export const SlidesApi = {
  listActive: () => apiClient.get<SlideDto[]>("/slides").then((r) => r.data),
  listAll: () => apiClient.get<SlideDto[]>("/slides/all").then((r) => r.data),
  create: (input: CreateSlideInput) => apiClient.post<SlideDto>("/slides", input).then((r) => r.data),
  update: (id: string, input: UpdateSlideInput) =>
    apiClient.patch<SlideDto>(`/slides/${id}`, input).then((r) => r.data),
  remove: (id: string) => apiClient.delete(`/slides/${id}`).then((r) => r.data),
  reorder: (input: ReorderSlidesInput) =>
    apiClient.patch<SlideDto[]>("/slides/reorder", input).then((r) => r.data),
};

export const KycApi = {
  verifyIdNumber: (input: VerifyIdNumberInput) =>
    apiClient
      .post<IdentityVerificationResultDto>("/kyc/verify-id-number", input)
      .then((r) => r.data),
  checkLiveness: (input: CheckLivenessInput) =>
    apiClient
      .post<LivenessCheckResultDto>("/kyc/check-liveness", input)
      .then((r) => r.data),
};

export const WalletApi = {
  me: () => apiClient.get<WalletDto>("/wallets/me").then((r) => r.data),
  buyer: () => apiClient.get<WalletDto>("/wallets/buyer").then((r) => r.data),
  requestWithdrawal: (input: RequestWithdrawalInput) =>
    apiClient.post<WithdrawalRequestDto>("/wallets/withdraw", input).then((r) => r.data),
  myWithdrawals: () => apiClient.get<WithdrawalRequestDto[]>("/wallets/withdrawals").then((r) => r.data),
  pendingWithdrawals: () =>
    apiClient.get<WithdrawalRequestDto[]>("/wallets/withdrawals/pending").then((r) => r.data),
  approveWithdrawal: (id: string) =>
    apiClient.patch<WithdrawalRequestDto>(`/wallets/withdrawals/${id}/approve`).then((r) => r.data),
  rejectWithdrawal: (id: string, input: RejectWithdrawalInput) =>
    apiClient.patch<WithdrawalRequestDto>(`/wallets/withdrawals/${id}/reject`, input).then((r) => r.data),
  platform: () => apiClient.get<WalletDto>("/wallets/platform").then((r) => r.data),
  withdrawFromPlatform: (input: RequestWithdrawalInput) =>
    apiClient.post<WithdrawalRequestDto>("/wallets/platform/withdraw", input).then((r) => r.data),
};

export const NotificationsApi = {
  listMine: () => apiClient.get<NotificationDto[]>("/notifications").then((r) => r.data),
  unreadCountMine: () => apiClient.get<number>("/notifications/unread-count").then((r) => r.data),
  listForAdmin: () => apiClient.get<NotificationDto[]>("/notifications/admin").then((r) => r.data),
  unreadCountForAdmin: () =>
    apiClient.get<number>("/notifications/admin/unread-count").then((r) => r.data),
  markRead: (id: string) =>
    apiClient.patch<NotificationDto>(`/notifications/${id}/read`).then((r) => r.data),
};

export const PaymentSettingsApi = {
  get: () => apiClient.get<PlatformPaymentSettingsDto>("/payment-settings").then((r) => r.data),
  update: (input: UpdatePaymentSettingsInput) =>
    apiClient.patch<PlatformPaymentSettingsDto>("/payment-settings", input).then((r) => r.data),
  setPayoutAccount: (input: SetPayoutAccountInput) =>
    apiClient
      .patch<PlatformPaymentSettingsDto>("/payment-settings/payout-account", input)
      .then((r) => r.data),
  getGateway: () => apiClient.get<GatewaySettingsDto>("/payment-settings/gateway").then((r) => r.data),
  updateGateway: (input: UpdateGatewaySettingsInput) =>
    apiClient.patch<GatewaySettingsDto>("/payment-settings/gateway", input).then((r) => r.data),
  sendTestEmail: () =>
    apiClient.post<{ sent: boolean }>("/payment-settings/gateway/test-email").then((r) => r.data),
};
