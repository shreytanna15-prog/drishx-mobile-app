/**
 * Stable query/mutation keys for client hooks (drishx-client-api skill).
 * Add entries when introducing feature hooks — keep aligned with real api modules.
 */

export const QUERY_REGISTRY = {
  getOrders: "getOrders",
  getOrderGroup: "getOrderGroup",
  getOrdersOverview: "getOrdersOverview",
  getProcurementOrders: "getProcurementOrders",
  getInvoices: "getInvoices",
  getInvoice: "getInvoice",
  getReturnRequests: "getReturnRequests",
  getReturnRequest: "getReturnRequest",
  getOutstandingReceivables: "getOutstandingReceivables",
  getCatalogPowers: "getCatalogPowers",
  getWholesaleCatalogPowers: "getWholesaleCatalogPowers",
  getWholesaleStorefrontProducts: "getWholesaleStorefrontProducts",
  getCatalogDeliveryServices: "getCatalogDeliveryServices",
  getOrderModifications: "getOrderModifications",
} as const;

export const MUTATION_REGISTRY = {
  createStockIntake: "createStockIntake",
  submitPaymentClaim: "submitPaymentClaim",
  submitNoBillExpense: "submitNoBillExpense",
  sendMobileOtp: "sendMobileOtp",
  verifyMobileOtp: "verifyMobileOtp",
  sendEmailOtp: "sendEmailOtp",
  verifyEmailOtp: "verifyEmailOtp",
  updateCustomerProfile: "updateCustomerProfile",
} as const;

export type QueryRegistryKey =
  (typeof QUERY_REGISTRY)[keyof typeof QUERY_REGISTRY];

export type MutationRegistryKey =
  (typeof MUTATION_REGISTRY)[keyof typeof MUTATION_REGISTRY];
