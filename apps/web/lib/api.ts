import type {
  StoreProfileInput,
  BlingConnectionOptions,
  BlingPlatformConfiguration,
  BlingPlatformConfigurationPayload,
  BlingSettingsPayload,
  FiscalConfigurationPayload,
  FiscalConfigurationView,
  FiscalDocumentDetail,
  FiscalDocumentPage,
  FiscalDocumentStatus,
  FiscalEmissionPayload,
  FiscalMissingProfiles,
  FiscalProfileAssignments,
  FiscalProfileAssignmentsPayload,
  FiscalProfilePayload,
  FiscalProfileView,
  FiscalUnissuedSale,
  OrderFiscalInfo,
} from "@rrfive/types";
import type {
  AdminOrder,
  AccessProfileSummary,
  AccessStoreSummary,
  AccessUserDetail,
  AccessProfileDetail,
  AccessPermissionGroup,
  AccessAuditEvent,
  DeleteOrderInput,
  DeliveryIntegrationDetail,
  DeliveryProvider,
  DeliveryIntegrationHealth,
  DeliveryIntegrationStatus,
  EditOrderInput,
  BrandingDraftInput,
  BrandingPreview,
  BrandingState,
  CreatedOrder,
  CreatePublicOrderInput,
  CreatePlatformUserInput,
  CreateStoreInput,
  FinancialConfiguration,
  FinancialAccount,
  FinancialAccountInput,
  FinancialCategory,
  FinancialCategoryInput,
  FinancialConfigurationInput,
  FinancialDashboardIndicators,
  FinancialDreSummary,
  FinancialAuditRecord,
  ExportJob,
  ExportJobRequest,
  ImageUploadIntent,
  ImageUploadIntentRequest,
  CashLedgerEntry,
  CashMovement,
  CashMovementInput,
  CashPosition,
  CashStatement,
  Payable,
  PayablesFilters,
  PayableInput,
  PayableOptions,
  PayablePaymentInput,
  PayablesResponse,
  PaymentInstitutionConfiguration,
  PaymentInstitutionConfigurationInput,
  PaymentInstitutionFilters,
  HistoricalOrderImportInput,
  HistoricalOrderImportResult,
  Ingredient,
  IngredientInput,
  InventoryBalance,
  MenuEngineeringReport,
  OrderPlatform,
  OrderPlatformInput,
  OrderMaintenanceRecord,
  OrderStatus,
  PlatformSyncAttemptSummary,
  ProductPricing,
  PurchaseUnit,
  PurchaseUnitInput,
  PublicMenu,
  SalesReportFilters,
  SalesReportResponse,
  SalesIntegrationView,
  SalesImportRunView,
  ProductOption,
  SalesMovementView,
  SalesProviderCapability,
  StoreDetail,
  StoreSetupResult,
  StoreSummary,
  PlatformUserSummary,
  Supplier,
  SupplierInput,
  StockMovementInput,
  TechnicalSheet,
  TechnicalSheetInput,
  TechnicalSheetSummary,
  UpdateStoreInput,
  UpdatePlatformUserInput,
  VisualConfiguration,
  NotificationPage,
  NotificationPageQuery,
  NotificationSummaryResponse,
  OperationalNotification,
  ManagementReportFilters,
  ManagementReportResponse,
  CreatedMcpToken,
  CreateMcpTokenPayload,
  McpConfiguration,
  McpConfigurationPayload,
  McpConnection,
  McpToken,
  McpUsagePage,
  McpUsageQuery,
} from "@rrfive/types";
import type {
  CreateCounterOrderInput,
  CreateServiceTabInput,
  PosCatalog,
  PosOrder,
  KdsOrder,
  OperationalAssignee,
  OperationalAssignment,
  ClaimOperationalAssignmentInput,
  TransferOperationalAssignmentInput,
  ServiceTabDetail,
  ServiceTabStatus,
  ServiceTabSummary,
  ServiceTabTransitionInput,
  UpdateCounterOrderInput,
  UpdateKdsOrderStatusInput,
  UpdateServiceTabInput,
  PaymentTerminal,
  PaymentCharge,
  CreatePaymentChargeInput,
  ManualPaymentOption,
  ConfirmManualPaymentInput,
  CancelManualPaymentInput,
  PendingPaymentOrder,
  PublicOrderQueue,
  PaymentException,
  PaymentExceptionDetail,
  ResolvePaymentExceptionInput,
  ShiftCloseSummary,
  IfoodFinancialReadiness,
} from "@rrfive/types";
import { clearAuthSession, readAuthSession } from "./auth-client";
import { buildSalesReportSearchParams } from "./sales-report-query";

const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:3001";
const AUTH_ACCESS_COOKIE = "rrfive.admin.access_token";
const PUBLIC_MENU_REVALIDATE_SECONDS = 30;
const PUBLIC_MENU_STALE_FALLBACK_MS = 10 * 60 * 1000;
const PUBLIC_MENU_TRANSIENT_STATUSES = new Set([429, 502, 503, 504]);

const publicMenuCache = new Map<
  string,
  {
    menu: PublicMenu;
    updatedAt: number;
  }
>();

export interface AdminCategory {
  id: string;
  name: string;
  sortOrder: number;
  active: boolean;
  productCount?: number;
}

export interface AdminCategoryInput {
  name: string;
  sortOrder?: number;
  active?: boolean;
}

export interface AdminCategoryFilters {
  search?: string;
  active?: string;
}

export interface AdminProduct {
  id: string;
  categoryId: string;
  name: string;
  description: string;
  price: string;
  /** Ready for `<img>`: signed URL for bucket images (spec 030). */
  imageUrl: string | null;
  /** Stored value (bucket key or URL) that the form saves; null for legacy base64. */
  imageAssetKey?: string | null;
  active: boolean;
  externalMappings: AdminProductExternalMapping[];
}

export interface AdminProductExternalMapping {
  id?: string;
  provider: DeliveryProvider;
  externalProductId: string;
}

export interface AdminProductFilters {
  search?: string;
  categoryId?: string;
  active?: string;
  provider?: DeliveryProvider | "";
}

export interface AdminProductInput {
  categoryId: string;
  name: string;
  description?: string;
  price: number;
  imageUrl?: string | null;
  active?: boolean;
  externalMappings?: Array<{
    provider: DeliveryProvider;
    externalProductId: string;
  }>;
}

export interface AdminTenant {
  id: string;
  name: string;
  slug: string;
  isOpen: boolean;
}

export interface DailySummary {
  date: string;
  orderCount: number;
  grossRevenue: string;
}

export interface AccessUsersOptions {
  stores: AccessStoreSummary[];
  profiles: AccessProfileSummary[];
}

export interface AccessUserPayload {
  login: string;
  name: string;
  email: string;
  phone?: string | null;
  isMaster: boolean;
  assignments: Array<{
    storeId: string;
    profileId: string;
    canManageStoreAccess: boolean;
    status: "ACTIVE" | "INACTIVE";
  }>;
}

export interface FirstAccessIssue {
  token: string;
  expiresAt: string;
  setupUrl: string;
}

export interface AccessProfilePayload {
  name: string;
  description?: string | null;
  scope: "GLOBAL" | "STORE";
  storeId?: string | null;
  permissionKeys: string[];
}

export interface DeliveryIntegrationPayload {
  provider: "IFOOD";
  displayName: string;
  externalMerchantId?: string | null;
  orderPlatformId: string;
  pollingEnabled?: boolean;
  webhookEnabled?: boolean;
}

export interface DeliveryCredentialPayload {
  authMode?: "CENTRALIZED" | "DISTRIBUTED";
  clientId: string;
  clientSecret: string;
  authorizationCode?: string | null;
  authorizationCodeVerifier?: string | null;
  refreshToken?: string | null;
}

export interface DeliveryAuthorizationCodePayload {
  clientId: string;
  clientSecret: string;
}

export interface DeliveryAuthorizationCodeResponse {
  userCode: string;
  authorizationCodeVerifier: string;
  verificationUrl: string | null;
  verificationUrlComplete: string | null;
  expiresIn: number | null;
}

export type ApiConflictCode = "VERSION_CONFLICT" | "IDEMPOTENCY_CONFLICT";

export class AdminApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly path: string,
    message: string,
    public readonly code?: string
  ) {
    super(message);
    this.name = "AdminApiError";
  }
}

export function isApiConflict(error: unknown, code?: ApiConflictCode): error is AdminApiError {
  return (
    error instanceof AdminApiError &&
    error.status === 409 &&
    (code === undefined || error.code === code)
  );
}

async function fetchAdmin<T>(token: string, path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${apiUrl}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      ...init?.headers,
    },
    cache: "no-store",
  });

  if (!response.ok) {
    const error = (await response.json().catch(() => null)) as {
      message?: string | string[];
      error?: string;
      code?: string;
    } | null;
    const message = Array.isArray(error?.message)
      ? error.message.join("; ")
      : (error?.message ?? error?.error ?? "Falha na requisicao administrativa");

    console.error("Admin API request failed", {
      path,
      status: response.status,
      message,
    });

    if (response.status === 401) {
      await clearStoredAuthSession();
      await redirectToLogin();
    }

    throw new AdminApiError(response.status, path, message, error?.code);
  }

  const body = await response.text();
  if (!body) {
    return undefined as T;
  }

  return JSON.parse(body) as T;
}

async function fetchPlatform<T>(token: string, path: string, init?: RequestInit): Promise<T> {
  return fetchAdmin<T>(token, path, init);
}

export async function getPublicMenu(slug: string): Promise<PublicMenu | null> {
  const path = `/api/public/tenants/${slug}/menu`;
  const cached = readPublicMenuCache(slug);

  if (cached?.fresh) {
    return cached.menu;
  }

  const response = await fetchPublicMenu(path);

  if (response.status === 404) {
    publicMenuCache.delete(slug);
    return null;
  }

  if (!response.ok) {
    if (PUBLIC_MENU_TRANSIENT_STATUSES.has(response.status) && cached?.menu) {
      console.warn("Serving stale public menu after transient API response", {
        path,
        status: response.status,
      });
      return cached.menu;
    }

    const body = await readErrorBody(response);

    console.error("Public menu API request failed", {
      path,
      status: response.status,
      body,
    });

    throw new Error(`[${response.status}] ${path}: Failed to load public menu`);
  }

  const menu = (await response.json()) as PublicMenu;
  const normalizedMenu = normalizePublicMenuAssets(menu);
  publicMenuCache.set(slug, { menu: normalizedMenu, updatedAt: Date.now() });
  return normalizedMenu;
}

export async function getPublicMenuByDomain(domain: string): Promise<PublicMenu | null> {
  const normalizedDomain = domain
    .trim()
    .toLowerCase()
    .replace(/\.$/, "")
    .replace(/^www\./, "");
  const cacheKey = `domain:${normalizedDomain}`;
  const path = `/api/public/domains/${encodeURIComponent(normalizedDomain)}/menu`;
  const cached = readPublicMenuCache(cacheKey);

  if (cached?.fresh) return cached.menu;

  const response = await fetchPublicMenu(path);
  if (response.status === 404) {
    publicMenuCache.delete(cacheKey);
    return null;
  }
  if (!response.ok) {
    const body = await readErrorBody(response);
    throw new Error(`[${response.status}] ${path}: ${body || "Failed to load public menu"}`);
  }

  const menu = normalizePublicMenuAssets((await response.json()) as PublicMenu);
  publicMenuCache.set(cacheKey, { menu, updatedAt: Date.now() });
  return menu;
}

export function getPublicOrderQueue(
  slug: string,
  signal?: AbortSignal
): Promise<PublicOrderQueue | null> {
  return fetchPublicOrderQueue(
    `/api/public/tenants/${encodeURIComponent(slug)}/order-queue`,
    signal
  );
}

export function getPublicOrderQueueByDomain(
  domain: string,
  signal?: AbortSignal
): Promise<PublicOrderQueue | null> {
  const normalized = domain
    .trim()
    .toLowerCase()
    .replace(/:\d+$/, "")
    .replace(/\.$/, "")
    .replace(/^www\./, "");
  return fetchPublicOrderQueue(
    `/api/public/domains/${encodeURIComponent(normalized)}/order-queue`,
    signal
  );
}

async function fetchPublicOrderQueue(
  path: string,
  signal?: AbortSignal
): Promise<PublicOrderQueue | null> {
  const response = await fetch(`${apiUrl}${path}`, {
    headers: { Accept: "application/json" },
    cache: "no-store",
    signal,
  });
  if (response.status === 404) return null;
  if (!response.ok) {
    throw new Error(`[${response.status}] ${path}: Failed to load public order queue`);
  }
  return response.json() as Promise<PublicOrderQueue>;
}

async function fetchPublicMenu(path: string): Promise<Response> {
  let lastError: unknown;

  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      const response = await fetch(`${apiUrl}${path}`, {
        headers: {
          Accept: "application/json",
        },
        next: {
          revalidate: PUBLIC_MENU_REVALIDATE_SECONDS,
        },
      });

      if (!PUBLIC_MENU_TRANSIENT_STATUSES.has(response.status) || attempt === 3) {
        return response;
      }

      lastError = new Error(`Transient public menu status ${response.status}`);
      await delay(retryDelayMs(response, attempt));
      continue;
    } catch (error) {
      lastError = error;

      if (attempt === 3) {
        throw error;
      }
    }

    await delay(500 * attempt);
  }

  throw lastError instanceof Error ? lastError : new Error("Failed to load public menu");
}

function readPublicMenuCache(slug: string): { menu: PublicMenu; fresh: boolean } | null {
  const cached = publicMenuCache.get(slug);

  if (!cached) {
    return null;
  }

  const ageMs = Date.now() - cached.updatedAt;

  if (ageMs > PUBLIC_MENU_STALE_FALLBACK_MS) {
    publicMenuCache.delete(slug);
    return null;
  }

  return {
    menu: cached.menu,
    fresh: ageMs <= PUBLIC_MENU_REVALIDATE_SECONDS * 1000,
  };
}

function retryDelayMs(response: Response, attempt: number): number {
  const retryAfter = response.headers.get("retry-after");
  const fallbackMs = 500 * attempt;

  if (!retryAfter) {
    return fallbackMs;
  }

  const retryAfterSeconds = Number(retryAfter);

  if (Number.isFinite(retryAfterSeconds)) {
    return Math.min(Math.max(retryAfterSeconds * 1000, fallbackMs), 2_000);
  }

  const retryAfterDate = Date.parse(retryAfter);

  if (Number.isFinite(retryAfterDate)) {
    return Math.min(Math.max(retryAfterDate - Date.now(), fallbackMs), 2_000);
  }

  return fallbackMs;
}

async function readErrorBody(response: Response): Promise<string> {
  const body = await response.text().catch(() => "");
  return body.length > 500 ? `${body.slice(0, 500)}...` : body;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function normalizePublicMenuAssets(menu: PublicMenu): PublicMenu {
  const branding = menu.tenant.branding;

  return {
    ...menu,
    tenant: {
      ...menu.tenant,
      branding: branding
        ? {
            ...branding,
            logoUrl: toPublicAssetUrl(menu.tenant.slug, branding.logoUrl, "branding/logo"),
            headerImageUrl: toPublicAssetUrl(
              menu.tenant.slug,
              branding.headerImageUrl,
              "branding/header"
            ),
            bodyImageUrl: toPublicAssetUrl(
              menu.tenant.slug,
              branding.bodyImageUrl,
              "branding/body"
            ),
            footerImageUrl: toPublicAssetUrl(
              menu.tenant.slug,
              branding.footerImageUrl,
              "branding/footer"
            ),
          }
        : branding,
    },
    categories: menu.categories.map((category) => ({
      ...category,
      products: category.products.map((product) => ({
        ...product,
        imageUrl: toPublicAssetUrl(
          menu.tenant.slug,
          product.imageUrl,
          `products/${product.id}/image`
        ),
      })),
    })),
  };
}

function toPublicAssetUrl(slug: string, value: string | null, path: string): string | null {
  if (!value?.startsWith("data:image/")) {
    return value;
  }

  return `${apiUrl}/api/public/tenants/${slug}/${path}`;
}

export async function createPublicOrder(
  slug: string,
  payload: CreatePublicOrderInput
): Promise<CreatedOrder> {
  const response = await fetch(`${apiUrl}/api/public/tenants/${slug}/orders`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
    cache: "no-store",
  });

  if (!response.ok) {
    const error = (await response.json().catch(() => null)) as { message?: string } | null;
    throw new Error(error?.message ?? "Nao foi possivel finalizar o pedido");
  }

  return response.json() as Promise<CreatedOrder>;
}

export async function loginAdmin(email: string, password: string): Promise<string> {
  const response = await fetch(`${apiUrl}/api/auth/login`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ email, password }),
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error("Failed to login admin");
  }

  const data = (await response.json()) as { accessToken: string };
  return data.accessToken;
}

export async function loginPlatformAdmin(email: string, password: string): Promise<string> {
  const response = await fetch(`${apiUrl}/api/auth/platform/login`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ email, password }),
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error("Failed to login platform admin");
  }

  const data = (await response.json()) as { accessToken: string };
  return data.accessToken;
}

export async function getAdminToken(): Promise<string> {
  return requireSessionAccessToken();
}

export async function getPlatformAdminToken(): Promise<string> {
  return requireSessionAccessToken();
}

export interface MercadoPagoPlatformConfigurationView {
  apiBaseUrl: string;
  clientIdConfigured: boolean;
  clientSecretConfigured: boolean;
  webhookSecretConfigured: boolean;
  redirectUri: string | null;
  postCallbackUrl: string | null;
  source: "DATABASE" | "ENVIRONMENT";
  oauthReady: boolean;
  webhookReady: boolean;
}

export function getMercadoPagoPlatformConfiguration(
  token: string
): Promise<MercadoPagoPlatformConfigurationView> {
  return fetchPlatform(token, "/api/platform/integrations/mercado-pago/configuration");
}

export function updateMercadoPagoPlatformConfiguration(
  token: string,
  payload: {
    clientId?: string;
    apiBaseUrl?: string;
    clientSecret?: string;
    webhookSecret?: string;
    redirectUri?: string;
    postCallbackUrl?: string;
  }
): Promise<MercadoPagoPlatformConfigurationView> {
  return fetchPlatform(token, "/api/platform/integrations/mercado-pago/configuration", {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export interface PagBankPlatformConfigurationView {
  apiBaseUrl: string;
  ediVersion: string;
  source: "DATABASE" | "ENVIRONMENT";
}

export function getPagBankPlatformConfiguration(
  token: string
): Promise<PagBankPlatformConfigurationView> {
  return fetchPlatform(token, "/api/platform/integrations/pagbank/configuration");
}

export function updatePagBankPlatformConfiguration(
  token: string,
  payload: { apiBaseUrl?: string; ediVersion?: string }
): Promise<PagBankPlatformConfigurationView> {
  return fetchPlatform(token, "/api/platform/integrations/pagbank/configuration", {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

async function readSessionAccessToken(): Promise<string | null> {
  if (typeof window !== "undefined") {
    return readAuthSession()?.accessToken ?? null;
  }

  try {
    const { cookies } = await import("next/headers");
    return cookies().get(AUTH_ACCESS_COOKIE)?.value ?? null;
  } catch {
    return null;
  }
}

async function requireSessionAccessToken(): Promise<string> {
  const sessionToken = await readSessionAccessToken();

  if (sessionToken) {
    return sessionToken;
  }

  await redirectToLogin();
  throw new Error("Sessao administrativa ausente");
}

async function redirectToLogin(): Promise<void> {
  if (typeof window !== "undefined") {
    window.location.assign("/login");
    return;
  }

  const { redirect } = await import("next/navigation");
  redirect("/login");
}

async function clearStoredAuthSession(): Promise<void> {
  if (typeof window !== "undefined") {
    clearAuthSession();
    return;
  }

  try {
    const { cookies } = await import("next/headers");
    cookies().set(AUTH_ACCESS_COOKIE, "", {
      path: "/",
      maxAge: 0,
      sameSite: "lax",
    });
  } catch {
    // Server components may be rendered in contexts where cookies cannot be mutated.
  }
}

export async function getAccessUsers(): Promise<{
  token: string;
  users: AccessUserDetail[];
  options: AccessUsersOptions;
}> {
  const token = await getAdminToken();
  const [users, options] = await Promise.all([
    fetchAdmin<AccessUserDetail[]>(token, "/api/admin/access/users"),
    fetchAdmin<AccessUsersOptions>(token, "/api/admin/access/users/options"),
  ]);

  return { token, users, options };
}

export async function createAccessUser(
  token: string,
  payload: AccessUserPayload
): Promise<AccessUserDetail> {
  return fetchAdmin<AccessUserDetail>(token, "/api/admin/access/users", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updateAccessUser(
  token: string,
  id: string,
  payload: Partial<AccessUserPayload> & { status?: "INVITED" | "ACTIVE" | "INACTIVE" | "LOCKED" }
): Promise<AccessUserDetail> {
  return fetchAdmin<AccessUserDetail>(token, `/api/admin/access/users/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export async function issueFirstAccessLink(token: string, id: string): Promise<FirstAccessIssue> {
  return fetchAdmin<FirstAccessIssue>(token, `/api/admin/access/users/${id}/first-access`, {
    method: "POST",
  });
}

export async function confirmPasswordReset(token: string, newPassword: string): Promise<void> {
  const response = await fetch(`${apiUrl}/api/auth/password-reset/confirm`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ token, newPassword }),
    cache: "no-store",
  });

  if (!response.ok) {
    const error = (await response.json().catch(() => null)) as { message?: string } | null;
    throw new Error(error?.message ?? "Link invalido, expirado ou senha fora do padrao.");
  }
}

export async function getAccessProfiles(): Promise<{
  token: string;
  profiles: AccessProfileDetail[];
  permissions: AccessPermissionGroup[];
  stores: AccessStoreSummary[];
}> {
  const token = await getAdminToken();
  const [profiles, permissions, userOptions] = await Promise.all([
    fetchAdmin<AccessProfileDetail[]>(token, "/api/admin/access/profiles"),
    fetchAdmin<AccessPermissionGroup[]>(token, "/api/admin/access/permissions"),
    fetchAdmin<AccessUsersOptions>(token, "/api/admin/access/users/options"),
  ]);

  return { token, profiles, permissions, stores: userOptions.stores };
}

export async function createAccessProfile(
  token: string,
  payload: AccessProfilePayload
): Promise<AccessProfileDetail> {
  return fetchAdmin<AccessProfileDetail>(token, "/api/admin/access/profiles", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updateAccessProfile(
  token: string,
  id: string,
  payload: Partial<AccessProfilePayload> & { status?: "ACTIVE" | "INACTIVE" }
): Promise<AccessProfileDetail> {
  return fetchAdmin<AccessProfileDetail>(token, `/api/admin/access/profiles/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export async function duplicateAccessProfile(
  token: string,
  id: string,
  payload: { name: string; storeId?: string | null }
): Promise<AccessProfileDetail> {
  return fetchAdmin<AccessProfileDetail>(token, `/api/admin/access/profiles/${id}/duplicate`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function getAccessAudit(
  filters: {
    storeId?: string;
    eventType?: string;
    targetUserId?: string;
    start?: string;
    end?: string;
  } = {}
): Promise<{
  token: string;
  events: AccessAuditEvent[];
  stores: AccessStoreSummary[];
}> {
  const token = await getAdminToken();
  const params = new URLSearchParams();

  Object.entries(filters).forEach(([key, value]) => {
    if (value) {
      params.set(key, value);
    }
  });

  const query = params.toString();
  const [events, userOptions] = await Promise.all([
    fetchAdmin<AccessAuditEvent[]>(token, `/api/admin/access/audit${query ? `?${query}` : ""}`),
    fetchAdmin<AccessUsersOptions>(token, "/api/admin/access/users/options"),
  ]);

  return { token, events, stores: userOptions.stores };
}

export async function listPlatformStores(
  token: string,
  filters: { search?: string; active?: string } = {}
): Promise<StoreSummary[]> {
  const params = new URLSearchParams();

  if (filters.search) {
    params.set("search", filters.search);
  }

  if (filters.active) {
    params.set("active", filters.active);
  }

  const query = params.toString();
  return fetchPlatform<StoreSummary[]>(token, `/api/platform/stores${query ? `?${query}` : ""}`);
}

export async function createPlatformStore(
  token: string,
  payload: CreateStoreInput
): Promise<StoreSetupResult> {
  return fetchPlatform<StoreSetupResult>(token, "/api/platform/stores", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function getPlatformStore(token: string, storeId: string): Promise<StoreDetail> {
  return fetchPlatform<StoreDetail>(token, `/api/platform/stores/${storeId}`);
}

export async function updatePlatformStore(
  token: string,
  storeId: string,
  payload: UpdateStoreInput
): Promise<StoreDetail> {
  return fetchPlatform<StoreDetail>(token, `/api/platform/stores/${storeId}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export async function listPlatformUsers(
  token: string,
  filters: { search?: string; active?: string; role?: string } = {}
): Promise<PlatformUserSummary[]> {
  const params = new URLSearchParams();

  if (filters.search) {
    params.set("search", filters.search);
  }

  if (filters.active) {
    params.set("active", filters.active);
  }

  if (filters.role) {
    params.set("role", filters.role);
  }

  const query = params.toString();
  return fetchPlatform<PlatformUserSummary[]>(
    token,
    `/api/platform/users${query ? `?${query}` : ""}`
  );
}

export async function createPlatformUser(
  token: string,
  payload: CreatePlatformUserInput
): Promise<PlatformUserSummary> {
  return fetchPlatform<PlatformUserSummary>(token, "/api/platform/users", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updatePlatformUser(
  token: string,
  userId: string,
  payload: UpdatePlatformUserInput
): Promise<PlatformUserSummary> {
  return fetchPlatform<PlatformUserSummary>(token, `/api/platform/users/${userId}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export async function getBrandingState(token: string): Promise<BrandingState> {
  return fetchAdmin<BrandingState>(token, "/api/admin/store/branding");
}

export async function saveBrandingDraft(
  token: string,
  payload: BrandingDraftInput
): Promise<BrandingState["draft"]> {
  return fetchAdmin<BrandingState["draft"]>(token, "/api/admin/store/branding", {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export async function previewBranding(
  token: string,
  payload: BrandingDraftInput
): Promise<BrandingPreview> {
  return fetchAdmin<BrandingPreview>(token, "/api/admin/store/branding/preview", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function publishBranding(token: string): Promise<VisualConfiguration> {
  return fetchAdmin<VisualConfiguration>(token, "/api/admin/store/branding/publish", {
    method: "POST",
  });
}

export async function getBrandingHistory(token: string): Promise<VisualConfiguration[]> {
  return fetchAdmin<VisualConfiguration[]>(token, "/api/admin/store/branding/history");
}

export async function restoreBranding(token: string): Promise<VisualConfiguration> {
  return fetchAdmin<VisualConfiguration>(token, "/api/admin/store/branding/restore", {
    method: "POST",
  });
}

export async function createAdminCategory(
  token: string,
  payload: AdminCategoryInput
): Promise<AdminCategory> {
  return fetchAdmin<AdminCategory>(token, "/api/admin/categories", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updateAdminCategory(
  token: string,
  categoryId: string,
  payload: AdminCategoryInput
): Promise<AdminCategory> {
  return fetchAdmin<AdminCategory>(token, `/api/admin/categories/${categoryId}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export async function deleteAdminCategory(token: string, categoryId: string): Promise<void> {
  await fetchAdmin<{ deleted: boolean }>(token, `/api/admin/categories/${categoryId}`, {
    method: "DELETE",
  });
}

export async function listAdminCategories(
  token: string,
  filters: AdminCategoryFilters = {}
): Promise<AdminCategory[]> {
  const params = new URLSearchParams();

  Object.entries(filters).forEach(([key, value]) => {
    if (Array.isArray(value)) {
      const queryKey =
        (
          {
            paymentInstitutions: "paymentInstitution",
            paymentMethods: "paymentMethod",
            orderPlatformIds: "orderPlatformId",
            statuses: "status",
          } as Record<string, string>
        )[key] ?? key;
      value.forEach((item) => params.append(queryKey, String(item)));
    } else if (value !== undefined && value !== null && value !== "") {
      params.set(key, String(value));
    }
  });

  const query = params.toString();
  return fetchAdmin<AdminCategory[]>(token, `/api/admin/categories${query ? `?${query}` : ""}`);
}

export async function createAdminProduct(
  token: string,
  payload: AdminProductInput
): Promise<AdminProduct> {
  return fetchAdmin<AdminProduct>(token, "/api/admin/products", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updateAdminProduct(
  token: string,
  productId: string,
  payload: AdminProductInput
): Promise<AdminProduct> {
  return fetchAdmin<AdminProduct>(token, `/api/admin/products/${productId}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export async function listAdminProducts(
  token: string,
  filters: AdminProductFilters = {}
): Promise<AdminProduct[]> {
  const params = new URLSearchParams();

  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") {
      params.set(key, String(value));
    }
  });

  const query = params.toString();
  return fetchAdmin<AdminProduct[]>(token, `/api/admin/products${query ? `?${query}` : ""}`);
}

export async function getAdminCatalog(): Promise<{
  token: string;
  categories: AdminCategory[];
  products: AdminProduct[];
  technicalSheets: TechnicalSheetSummary[];
}> {
  const token = await getAdminToken();

  const [categories, products, technicalSheets] = await Promise.all([
    listAdminCategories(token),
    listAdminProducts(token),
    fetchAdmin<TechnicalSheetSummary[]>(token, "/api/admin/technical-sheets"),
  ]);

  return {
    token,
    categories,
    products,
    technicalSheets,
  };
}

export async function getPosCatalog(): Promise<PosCatalog> {
  const token = await requireSessionAccessToken();
  return fetchAdmin<PosCatalog>(token, "/api/admin/pos/catalog");
}

export async function createCounterOrder(
  input: CreateCounterOrderInput,
  idempotencyKey: string
): Promise<PosOrder> {
  const token = await requireSessionAccessToken();
  return fetchAdmin<PosOrder>(token, "/api/admin/pos/orders", {
    method: "POST",
    headers: { "Idempotency-Key": idempotencyKey },
    body: JSON.stringify(input),
  });
}

export async function getCounterOrder(orderId: string): Promise<PosOrder> {
  const token = await requireSessionAccessToken();
  return fetchAdmin<PosOrder>(token, `/api/admin/pos/orders/${orderId}`);
}

export async function getPendingPaymentOrders(): Promise<PendingPaymentOrder[]> {
  const token = await requireSessionAccessToken();
  return fetchAdmin<PendingPaymentOrder[]>(token, "/api/admin/pos/orders/pending-payment");
}

export async function updateCounterOrder(
  orderId: string,
  input: UpdateCounterOrderInput
): Promise<PosOrder> {
  const token = await requireSessionAccessToken();
  return fetchAdmin<PosOrder>(token, `/api/admin/pos/orders/${orderId}`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

export async function getKdsOrders(signal?: AbortSignal): Promise<KdsOrder[]> {
  const token = await requireSessionAccessToken();
  return fetchAdmin<KdsOrder[]>(token, "/api/admin/kds/orders", { signal });
}

export async function updateKdsOrderStatus(
  orderId: string,
  input: UpdateKdsOrderStatusInput
): Promise<KdsOrder> {
  const token = await requireSessionAccessToken();
  return fetchAdmin<KdsOrder>(token, `/api/admin/kds/orders/${orderId}/status`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

export interface OperationalAssignmentResult {
  target: "order" | "tab";
  targetId: string;
  version: number;
  assignment: OperationalAssignment;
}

export async function getOperationalAssignees(): Promise<OperationalAssignee[]> {
  const token = await requireSessionAccessToken();
  return fetchAdmin<OperationalAssignee[]>(token, "/api/admin/operational-assignments/assignees");
}

export async function claimOperationalAssignment(
  target: "orders" | "tabs",
  targetId: string,
  input: ClaimOperationalAssignmentInput
): Promise<OperationalAssignmentResult> {
  const token = await requireSessionAccessToken();
  return fetchAdmin<OperationalAssignmentResult>(
    token,
    `/api/admin/operational-assignments/${target}/${targetId}/claim`,
    { method: "POST", body: JSON.stringify(input) }
  );
}

export async function transferOperationalAssignment(
  target: "orders" | "tabs",
  targetId: string,
  input: TransferOperationalAssignmentInput
): Promise<OperationalAssignmentResult> {
  const token = await requireSessionAccessToken();
  return fetchAdmin<OperationalAssignmentResult>(
    token,
    `/api/admin/operational-assignments/${target}/${targetId}/transfer`,
    { method: "POST", body: JSON.stringify(input) }
  );
}

export async function getServiceTabs(status?: ServiceTabStatus): Promise<ServiceTabSummary[]> {
  const token = await requireSessionAccessToken();
  const query = status ? `?status=${status}` : "";
  return fetchAdmin<ServiceTabSummary[]>(token, `/api/admin/tabs${query}`);
}

export async function getServiceTab(tabId: string): Promise<ServiceTabDetail> {
  const token = await requireSessionAccessToken();
  return fetchAdmin<ServiceTabDetail>(token, `/api/admin/tabs/${tabId}`);
}

export async function openServiceTab(
  input: CreateServiceTabInput,
  idempotencyKey: string
): Promise<ServiceTabDetail> {
  const token = await requireSessionAccessToken();
  return fetchAdmin<ServiceTabDetail>(token, "/api/admin/tabs", {
    method: "POST",
    headers: { "Idempotency-Key": idempotencyKey },
    body: JSON.stringify(input),
  });
}

export async function updateServiceTab(
  tabId: string,
  input: UpdateServiceTabInput
): Promise<ServiceTabDetail> {
  const token = await requireSessionAccessToken();
  return fetchAdmin<ServiceTabDetail>(token, `/api/admin/tabs/${tabId}`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

export async function checkoutServiceTab(
  tabId: string,
  input: ServiceTabTransitionInput
): Promise<ServiceTabDetail> {
  const token = await requireSessionAccessToken();
  return fetchAdmin<ServiceTabDetail>(token, `/api/admin/tabs/${tabId}/checkout`, {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function reopenServiceTab(
  tabId: string,
  input: ServiceTabTransitionInput
): Promise<ServiceTabDetail> {
  const token = await requireSessionAccessToken();
  return fetchAdmin<ServiceTabDetail>(token, `/api/admin/tabs/${tabId}/reopen`, {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function getPaymentTerminals(): Promise<PaymentTerminal[]> {
  const token = await requireSessionAccessToken();
  return fetchAdmin<PaymentTerminal[]>(token, "/api/admin/payment-terminals");
}

export async function syncPaymentTerminals(): Promise<PaymentTerminal[]> {
  const token = await requireSessionAccessToken();
  return fetchAdmin<PaymentTerminal[]>(token, "/api/admin/payment-terminals/sync", {
    method: "POST",
  });
}

export async function setPaymentTerminalEnabled(
  terminalId: string,
  enabled: boolean
): Promise<PaymentTerminal> {
  const token = await requireSessionAccessToken();
  return fetchAdmin<PaymentTerminal>(token, `/api/admin/payment-terminals/${terminalId}/enabled`, {
    method: "PATCH",
    body: JSON.stringify({ enabled }),
  });
}

export async function createPaymentCharge(
  input: CreatePaymentChargeInput,
  idempotencyKey: string
): Promise<PaymentCharge> {
  const token = await requireSessionAccessToken();
  return fetchAdmin<PaymentCharge>(token, "/api/admin/payment-charges", {
    method: "POST",
    headers: { "Idempotency-Key": idempotencyKey },
    body: JSON.stringify(input),
  });
}

export async function getPaymentCharge(chargeId: string): Promise<PaymentCharge> {
  const token = await requireSessionAccessToken();
  return fetchAdmin<PaymentCharge>(token, `/api/admin/payment-charges/${chargeId}`);
}

export async function getActivePaymentCharge(
  targetType: "ORDER" | "SERVICE_TAB",
  targetId: string
): Promise<PaymentCharge | null> {
  const token = await requireSessionAccessToken();
  const query = new URLSearchParams({ targetType, targetId });
  return fetchAdmin<PaymentCharge | null>(
    token,
    `/api/admin/payment-charges/active?${query.toString()}`
  );
}

export async function refreshPaymentCharge(
  chargeId: string,
  signal?: AbortSignal
): Promise<PaymentCharge> {
  const token = await requireSessionAccessToken();
  return fetchAdmin<PaymentCharge>(token, `/api/admin/payment-charges/${chargeId}/refresh`, {
    method: "POST",
    signal,
  });
}

export async function cancelPaymentCharge(chargeId: string): Promise<PaymentCharge> {
  const token = await requireSessionAccessToken();
  return fetchAdmin<PaymentCharge>(token, `/api/admin/payment-charges/${chargeId}/cancel`, {
    method: "POST",
    headers: { "Idempotency-Key": crypto.randomUUID() },
  });
}

export async function getPaymentExceptions(
  status?: "OPEN" | "RESOLVED" | "DISMISSED"
): Promise<PaymentException[]> {
  const token = await requireSessionAccessToken();
  const query = status ? `?status=${encodeURIComponent(status)}` : "";
  return fetchAdmin<PaymentException[]>(token, `/api/admin/payment-exceptions${query}`);
}

export async function getPaymentException(id: string): Promise<PaymentExceptionDetail> {
  const token = await requireSessionAccessToken();
  return fetchAdmin<PaymentExceptionDetail>(token, `/api/admin/payment-exceptions/${id}`);
}

export async function finishPaymentException(
  id: string,
  action: "resolve" | "dismiss",
  input: ResolvePaymentExceptionInput
): Promise<PaymentException> {
  const token = await requireSessionAccessToken();
  return fetchAdmin<PaymentException>(token, `/api/admin/payment-exceptions/${id}/${action}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
}

export async function getShiftCloseSummary(): Promise<ShiftCloseSummary> {
  const token = await requireSessionAccessToken();
  return fetchAdmin<ShiftCloseSummary>(token, "/api/admin/shift-close/summary");
}

export async function getManualPaymentOptions(): Promise<ManualPaymentOption[]> {
  const token = await requireSessionAccessToken();
  return fetchAdmin<ManualPaymentOption[]>(token, "/api/admin/manual-payments/options");
}

export async function confirmManualPayment(
  input: ConfirmManualPaymentInput,
  idempotencyKey: string
): Promise<PaymentCharge> {
  const token = await requireSessionAccessToken();
  return fetchAdmin<PaymentCharge>(token, "/api/admin/manual-payments", {
    method: "POST",
    headers: { "Idempotency-Key": idempotencyKey },
    body: JSON.stringify(input),
  });
}

export async function cancelManualPayment(
  chargeId: string,
  input: CancelManualPaymentInput
): Promise<PaymentCharge> {
  const token = await requireSessionAccessToken();
  return fetchAdmin<PaymentCharge>(token, `/api/admin/manual-payments/${chargeId}/cancel`, {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function getAdminOrderQueue(): Promise<{
  token: string;
  apiUrl: string;
  tenant: AdminTenant;
  activeOrders: AdminOrder[];
  historyOrders: AdminOrder[];
}> {
  const token = await getAdminToken();
  const headers = {
    Authorization: `Bearer ${token}`,
  };

  const [tenantResponse, activeResponse, historyResponse] = await Promise.all([
    fetch(`${apiUrl}/api/admin/tenant`, { headers, cache: "no-store" }),
    fetch(`${apiUrl}/api/admin/orders`, { headers, cache: "no-store" }),
    fetch(`${apiUrl}/api/admin/orders?history=true`, { headers, cache: "no-store" }),
  ]);

  if (!tenantResponse.ok || !activeResponse.ok || !historyResponse.ok) {
    throw new Error("Failed to load admin orders");
  }

  return {
    token,
    apiUrl,
    tenant: (await tenantResponse.json()) as AdminTenant,
    activeOrders: (await activeResponse.json()) as AdminOrder[],
    historyOrders: (await historyResponse.json()) as AdminOrder[],
  };
}

export async function updateAdminOrderStatus(
  token: string,
  orderId: string,
  status: OrderStatus
): Promise<AdminOrder> {
  const response = await fetch(`${apiUrl}/api/admin/orders/${orderId}/status`, {
    method: "PATCH",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ status }),
    cache: "no-store",
  });

  if (!response.ok) {
    const error = (await response.json().catch(() => null)) as { message?: string } | null;
    throw new Error(error?.message ?? "Nao foi possivel atualizar o pedido");
  }

  return response.json() as Promise<AdminOrder>;
}

export async function confirmPlatformOrder(token: string, orderId: string): Promise<AdminOrder> {
  return fetchAdmin<AdminOrder>(token, `/api/admin/orders/${orderId}/platform-actions/confirm`, {
    method: "POST",
  });
}

export async function refusePlatformOrder(
  token: string,
  orderId: string,
  payload: { providerReasonId: string; reason?: string }
): Promise<AdminOrder> {
  return fetchAdmin<AdminOrder>(token, `/api/admin/orders/${orderId}/platform-actions/refuse`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function getPlatformCancellationReasons(
  token: string,
  orderId: string
): Promise<Array<{ id: string; description: string }>> {
  return fetchAdmin<Array<{ id: string; description: string }>>(
    token,
    `/api/admin/orders/${orderId}/platform-actions/cancellation-reasons`
  );
}

export async function getPlatformSyncAttempts(
  token: string,
  orderId: string
): Promise<PlatformSyncAttemptSummary[]> {
  return fetchAdmin<PlatformSyncAttemptSummary[]>(
    token,
    `/api/admin/orders/${orderId}/platform-sync`
  );
}

export async function editAdminOrder(
  token: string,
  orderId: string,
  payload: EditOrderInput
): Promise<AdminOrder> {
  return fetchAdmin<AdminOrder>(token, `/api/admin/orders/${orderId}/maintenance`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export async function deleteAdminOrder(
  token: string,
  orderId: string,
  payload: DeleteOrderInput
): Promise<{ orderId: string; deletedAt: string; reason: string }> {
  return fetchAdmin(token, `/api/admin/orders/${orderId}/maintenance`, {
    method: "DELETE",
    body: JSON.stringify(payload),
  });
}

export async function getOrderMaintenanceHistory(
  token: string,
  orderId: string
): Promise<OrderMaintenanceRecord[]> {
  return fetchAdmin<OrderMaintenanceRecord[]>(
    token,
    `/api/admin/orders/${orderId}/maintenance-history`
  );
}

export async function getOrderMaintenanceSearch(filters: {
  start?: string;
  end?: string;
  status?: OrderStatus;
  includeDeleted?: boolean;
  search?: string;
}): Promise<{ token: string; orders: AdminOrder[] }> {
  const token = await getAdminToken();
  const params = new URLSearchParams();
  if (filters.start) params.set("start", filters.start);
  if (filters.end) params.set("end", filters.end);
  if (filters.status) params.set("status", filters.status);
  if (filters.includeDeleted) params.set("includeDeleted", "true");
  if (filters.search) params.set("search", filters.search);
  const query = params.toString();
  const orders = await fetchAdmin<AdminOrder[]>(
    token,
    `/api/admin/orders/maintenance${query ? `?${query}` : ""}`
  );
  return { token, orders };
}

export async function importHistoricalOrders(
  token: string,
  payload: HistoricalOrderImportInput
): Promise<HistoricalOrderImportResult> {
  return fetchAdmin<HistoricalOrderImportResult>(token, "/api/admin/orders/import", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function getAdminDailySummary(): Promise<DailySummary> {
  const token = await getAdminToken();
  return fetchAdmin<DailySummary>(token, "/api/admin/reports/daily-summary");
}

export async function getAdminTenantSummary(): Promise<AdminTenant> {
  const token = await getAdminToken();
  return fetchAdmin<AdminTenant>(token, "/api/admin/tenant");
}

export async function getFinancialDashboard(): Promise<FinancialDashboardIndicators> {
  const token = await getAdminToken();
  return fetchAdmin<FinancialDashboardIndicators>(token, "/api/admin/reports/financial/dashboard");
}

export async function getFinancialDre(competence?: string): Promise<FinancialDreSummary> {
  const token = await getAdminToken();
  const query = competence ? `?competence=${encodeURIComponent(competence)}` : "";
  return fetchAdmin<FinancialDreSummary>(token, `/api/admin/reports/financial/dre${query}`);
}

export async function getMenuEngineeringReport(
  dateFrom?: string,
  dateTo?: string
): Promise<MenuEngineeringReport> {
  const token = await getAdminToken();
  const params = new URLSearchParams();

  if (dateFrom) {
    params.set("dateFrom", dateFrom);
  }

  if (dateTo) {
    params.set("dateTo", dateTo);
  }

  const query = params.toString();
  return fetchAdmin<MenuEngineeringReport>(
    token,
    `/api/admin/reports/menu-engineering${query ? `?${query}` : ""}`
  );
}

export async function getSalesReport(
  filters: SalesReportFilters = {},
  tokenOverride?: string
): Promise<SalesReportResponse> {
  const token = tokenOverride ?? (await getAdminToken());
  const params = buildSalesReportSearchParams(filters);

  const query = params.toString();
  return fetchAdmin<SalesReportResponse>(
    token,
    `/api/admin/reports/sales${query ? `?${query}` : ""}`
  );
}

export async function getManagementReport(
  filters: ManagementReportFilters = {}
): Promise<{ token: string; report: ManagementReportResponse }> {
  const token = await getAdminToken();
  const params = new URLSearchParams();

  Object.entries(filters).forEach(([key, value]) => {
    if (value) {
      params.set(key, value);
    }
  });

  const query = params.toString();
  const report = await fetchAdmin<ManagementReportResponse>(
    token,
    `/api/admin/reports/management${query ? `?${query}` : ""}`
  );

  return { token, report };
}

export async function getFinancialConfiguration(): Promise<FinancialConfiguration> {
  const token = await getAdminToken();
  return fetchAdmin<FinancialConfiguration>(token, "/api/admin/financial/config");
}

export async function updateFinancialConfiguration(
  token: string,
  payload: FinancialConfigurationInput
): Promise<FinancialConfiguration> {
  return fetchAdmin<FinancialConfiguration>(token, "/api/admin/financial/config", {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export async function listFinancialAccounts(token: string): Promise<FinancialAccount[]> {
  return fetchAdmin<FinancialAccount[]>(token, "/api/admin/financial/accounts");
}

export async function listPaymentInstitutions(
  token: string,
  filters: PaymentInstitutionFilters = {}
): Promise<PaymentInstitutionConfiguration[]> {
  const params = new URLSearchParams();

  Object.entries(filters).forEach(([key, value]) => {
    if (value) {
      params.set(key, value);
    }
  });

  const query = params.toString();
  return fetchAdmin<PaymentInstitutionConfiguration[]>(
    token,
    `/api/admin/financial/institutions${query ? `?${query}` : ""}`
  );
}

export async function getPaymentInstitutions(
  filters: PaymentInstitutionFilters = {}
): Promise<{ token: string; institutions: PaymentInstitutionConfiguration[] }> {
  const token = await getAdminToken();
  const institutions = await listPaymentInstitutions(token, filters);
  return { token, institutions };
}

export async function createPaymentInstitution(
  token: string,
  payload: PaymentInstitutionConfigurationInput
): Promise<PaymentInstitutionConfiguration> {
  return fetchAdmin<PaymentInstitutionConfiguration>(token, "/api/admin/financial/institutions", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updatePaymentInstitution(
  token: string,
  id: string,
  payload: PaymentInstitutionConfigurationInput
): Promise<PaymentInstitutionConfiguration> {
  return fetchAdmin<PaymentInstitutionConfiguration>(
    token,
    `/api/admin/financial/institutions/${id}`,
    {
      method: "PATCH",
      body: JSON.stringify(payload),
    }
  );
}

export async function createFinancialAccount(
  token: string,
  payload: FinancialAccountInput
): Promise<FinancialAccount> {
  return fetchAdmin<FinancialAccount>(token, "/api/admin/financial/accounts", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updateFinancialAccount(
  token: string,
  id: string,
  payload: FinancialAccountInput
): Promise<FinancialAccount> {
  return fetchAdmin<FinancialAccount>(token, `/api/admin/financial/accounts/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export async function listFinancialCategories(token: string): Promise<FinancialCategory[]> {
  return fetchAdmin<FinancialCategory[]>(token, "/api/admin/financial/categories");
}

export async function getCashFlowSetup(): Promise<{
  token: string;
  accounts: FinancialAccount[];
  categories: FinancialCategory[];
}> {
  const token = await getAdminToken();
  const [accounts, categories] = await Promise.all([
    listFinancialAccounts(token),
    listFinancialCategories(token),
  ]);

  return { token, accounts, categories };
}

export async function createFinancialCategory(
  token: string,
  payload: FinancialCategoryInput
): Promise<FinancialCategory> {
  return fetchAdmin<FinancialCategory>(token, "/api/admin/financial/categories", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updateFinancialCategory(
  token: string,
  id: string,
  payload: FinancialCategoryInput
): Promise<FinancialCategory> {
  return fetchAdmin<FinancialCategory>(token, `/api/admin/financial/categories/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export async function getCashPosition(
  filters: {
    asOf?: string;
    projectionEnd?: string;
    financialAccountIds?: string[];
  } = {}
): Promise<{
  token: string;
  position: CashPosition;
  accounts: FinancialAccount[];
  categories: FinancialCategory[];
}> {
  const token = await getAdminToken();
  const params = new URLSearchParams();

  appendCashFlowFilters(params, filters);

  const query = params.toString();
  const [position, accounts, categories] = await Promise.all([
    fetchAdmin<CashPosition>(
      token,
      `/api/admin/financial/cash-flow/position${query ? `?${query}` : ""}`
    ),
    listFinancialAccounts(token),
    listFinancialCategories(token),
  ]);

  return { token, position, accounts, categories };
}

export async function getCashLedger(
  token: string,
  filters: { asOf?: string; financialAccountIds?: string[] } = {}
): Promise<CashLedgerEntry[]> {
  const params = new URLSearchParams();

  appendCashFlowFilters(params, filters);

  const query = params.toString();
  return fetchAdmin<CashLedgerEntry[]>(
    token,
    `/api/admin/financial/cash-flow/ledger${query ? `?${query}` : ""}`
  );
}

export async function getCashStatement(
  token: string,
  filters: { start?: string; end?: string; financialAccountIds?: string[] } = {}
): Promise<CashStatement> {
  const params = new URLSearchParams();

  appendCashFlowFilters(params, filters);

  const query = params.toString();
  return fetchAdmin<CashStatement>(
    token,
    `/api/admin/financial/cash-flow/statement${query ? `?${query}` : ""}`
  );
}

export async function listCashMovements(
  token: string,
  filters: { start?: string; end?: string } = {}
): Promise<CashMovement[]> {
  const params = new URLSearchParams();

  Object.entries(filters).forEach(([key, value]) => {
    if (value) {
      params.set(key, value);
    }
  });

  const query = params.toString();
  return fetchAdmin<CashMovement[]>(
    token,
    `/api/admin/financial/cash-flow/movements${query ? `?${query}` : ""}`
  );
}

function appendCashFlowFilters(
  params: URLSearchParams,
  filters: Record<string, string | string[] | undefined>
) {
  Object.entries(filters).forEach(([key, value]) => {
    if (key === "financialAccountIds") {
      [...new Set(value ?? [])].forEach((id) => id && params.append("financialAccountId", id));
    } else if (typeof value === "string" && value) {
      params.set(key, value);
    }
  });
}

export async function createCashMovement(
  token: string,
  payload: CashMovementInput
): Promise<CashMovement> {
  return fetchAdmin<CashMovement>(token, "/api/admin/financial/cash-flow/movements", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function reverseCashMovement(
  token: string,
  movementId: string,
  payload: { reason: string }
): Promise<CashMovement> {
  return fetchAdmin<CashMovement>(
    token,
    `/api/admin/financial/cash-flow/movements/${movementId}/reverse`,
    {
      method: "POST",
      body: JSON.stringify(payload),
    }
  );
}

export async function getPayables(
  filters: PayablesFilters = {}
): Promise<{ token: string; payables: PayablesResponse; options: PayableOptions }> {
  const token = await getAdminToken();
  const params = new URLSearchParams();

  Object.entries(filters).forEach(([key, value]) => {
    if (Array.isArray(value)) {
      const queryKey =
        (
          { statuses: "status", categoryIds: "categoryId", supplierIds: "supplierId" } as Record<
            string,
            string
          >
        )[key] ?? key;
      value.forEach((item) => params.append(queryKey, String(item)));
    } else if (value) {
      params.set(key, String(value));
    }
  });

  const query = params.toString();
  const [payables, options] = await Promise.all([
    fetchAdmin<PayablesResponse>(token, `/api/admin/financial/payables${query ? `?${query}` : ""}`),
    fetchAdmin<PayableOptions>(token, "/api/admin/financial/payables/options"),
  ]);

  return { token, payables, options };
}

export async function createPayable(
  token: string,
  payload: PayableInput
): Promise<PayablesResponse> {
  return fetchAdmin<PayablesResponse>(token, "/api/admin/financial/payables", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updatePayable(
  token: string,
  id: string,
  payload: PayableInput
): Promise<Payable> {
  return fetchAdmin<Payable>(token, `/api/admin/financial/payables/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export async function cancelPayable(
  token: string,
  id: string,
  payload: { reason: string }
): Promise<Payable> {
  return fetchAdmin<Payable>(token, `/api/admin/financial/payables/${id}/cancel`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function addPayablePayment(
  token: string,
  id: string,
  payload: PayablePaymentInput
): Promise<Payable> {
  return fetchAdmin<Payable>(token, `/api/admin/financial/payables/${id}/payments`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function reversePayablePayment(
  token: string,
  paymentId: string,
  payload: { reason: string }
): Promise<Payable> {
  return fetchAdmin<Payable>(token, `/api/admin/financial/payables/payments/${paymentId}/reverse`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function getPayableAuditHistory(
  token: string,
  payableId: string
): Promise<FinancialAuditRecord[]> {
  return fetchAdmin<FinancialAuditRecord[]>(
    token,
    `/api/admin/financial/payables/${payableId}/audit`
  );
}

export async function requestExportJob(
  token: string,
  payload: ExportJobRequest
): Promise<ExportJob> {
  return fetchAdmin<ExportJob>(token, "/api/admin/exports", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function getExportJob(token: string, exportId: string): Promise<ExportJob> {
  return fetchAdmin<ExportJob>(token, `/api/admin/exports/${exportId}`);
}

export function createImageUploadIntent(
  token: string,
  payload: ImageUploadIntentRequest
): Promise<ImageUploadIntent> {
  return fetchAdmin<ImageUploadIntent>(token, "/api/admin/assets/upload-intents", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export interface LegacyImageMigrationStatus {
  status: "IDLE" | "QUEUED" | "RUNNING" | "COMPLETED" | "FAILED";
  pending: number;
  migrated: number;
  failed: number;
}

/** Moves the legacy base64 images of the store to the bucket (spec 030, US4). */
export function requestLegacyImageMigration(token: string): Promise<{ jobId: string; status: "QUEUED" | "RUNNING" }> {
  return fetchAdmin(token, "/api/admin/assets/legacy-images/migrate", { method: "POST" });
}

export function getLegacyImageMigration(token: string): Promise<LegacyImageMigrationStatus> {
  return fetchAdmin<LegacyImageMigrationStatus>(token, "/api/admin/assets/legacy-images/migrate");
}

export function confirmImageUpload(token: string, assetKey: string): Promise<{ assetKey: string }> {
  return fetchAdmin(
    token,
    `/api/admin/assets/upload-intents/${encodeURIComponent(assetKey)}/confirm`,
    {
      method: "POST",
    }
  );
}

export async function getNotifications(
  token: string,
  params: NotificationPageQuery = {},
  signal?: AbortSignal
): Promise<NotificationPage> {
  const query = new URLSearchParams();

  Object.entries(params).forEach(([key, value]) => {
    if (value) {
      query.set(key, String(value));
    }
  });

  return fetchAdmin<NotificationPage>(
    token,
    `/api/admin/notifications${query.toString() ? `?${query.toString()}` : ""}`,
    { signal }
  );
}

export async function getNotificationSummary(
  token: string,
  etag?: string,
  signal?: AbortSignal
): Promise<NotificationSummaryResponse> {
  const response = await fetch(`${apiUrl}/api/admin/notifications/summary`, {
    headers: {
      Authorization: `Bearer ${token}`,
      ...(etag ? { "If-None-Match": etag } : {}),
    },
    cache: "no-store",
    signal,
  });
  const nextEtag = response.headers.get("etag") ?? etag ?? "";
  if (response.status === 304) {
    return { data: null, etag: nextEtag, notModified: true };
  }
  if (!response.ok) {
    if (response.status === 401) {
      await clearStoredAuthSession();
      await redirectToLogin();
    }
    throw new AdminApiError(
      response.status,
      "/api/admin/notifications/summary",
      "Falha ao consultar notificacoes"
    );
  }
  return {
    data: await response.json(),
    etag: nextEtag,
    notModified: false,
  };
}

export async function markNotificationRead(
  token: string,
  notificationId: string
): Promise<OperationalNotification> {
  return fetchAdmin<OperationalNotification>(
    token,
    `/api/admin/notifications/${notificationId}/read`,
    {
      method: "POST",
    }
  );
}

export async function getPurchaseUnits(): Promise<{
  token: string;
  purchaseUnits: PurchaseUnit[];
}> {
  const token = await getAdminToken();
  const purchaseUnits = await fetchAdmin<PurchaseUnit[]>(token, "/api/admin/purchase-units");
  return { token, purchaseUnits };
}

export async function createPurchaseUnit(
  token: string,
  payload: PurchaseUnitInput
): Promise<PurchaseUnit> {
  return fetchAdmin<PurchaseUnit>(token, "/api/admin/purchase-units", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updatePurchaseUnit(
  token: string,
  id: string,
  payload: PurchaseUnitInput
): Promise<PurchaseUnit> {
  return fetchAdmin<PurchaseUnit>(token, `/api/admin/purchase-units/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export async function getSuppliers(): Promise<{
  token: string;
  suppliers: Supplier[];
}> {
  const token = await getAdminToken();
  const suppliers = await fetchAdmin<Supplier[]>(token, "/api/admin/suppliers");
  return { token, suppliers };
}

export async function createSupplier(token: string, payload: SupplierInput): Promise<Supplier> {
  return fetchAdmin<Supplier>(token, "/api/admin/suppliers", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updateSupplier(
  token: string,
  id: string,
  payload: SupplierInput
): Promise<Supplier> {
  return fetchAdmin<Supplier>(token, `/api/admin/suppliers/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export async function getOrderPlatforms(): Promise<{
  token: string;
  orderPlatforms: OrderPlatform[];
}> {
  const token = await getAdminToken();
  const orderPlatforms = await fetchAdmin<OrderPlatform[]>(token, "/api/admin/order-platforms");
  return { token, orderPlatforms };
}

export async function createOrderPlatform(
  token: string,
  payload: OrderPlatformInput
): Promise<OrderPlatform> {
  return fetchAdmin<OrderPlatform>(token, "/api/admin/order-platforms", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updateOrderPlatform(
  token: string,
  id: string,
  payload: OrderPlatformInput
): Promise<OrderPlatform> {
  return fetchAdmin<OrderPlatform>(token, `/api/admin/order-platforms/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export async function getDeliveryIntegrations(): Promise<{
  token: string;
  integrations: DeliveryIntegrationDetail[];
  orderPlatforms: OrderPlatform[];
}> {
  const token = await getAdminToken();
  const [integrations, orderPlatforms] = await Promise.all([
    fetchAdmin<DeliveryIntegrationDetail[]>(token, "/api/admin/integrations/delivery"),
    fetchAdmin<OrderPlatform[]>(token, "/api/admin/order-platforms"),
  ]);

  return { token, integrations, orderPlatforms };
}

export async function createDeliveryIntegration(
  token: string,
  payload: DeliveryIntegrationPayload
): Promise<DeliveryIntegrationDetail> {
  return fetchAdmin<DeliveryIntegrationDetail>(token, "/api/admin/integrations/delivery", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updateDeliveryIntegration(
  token: string,
  id: string,
  payload: Partial<DeliveryIntegrationPayload>
): Promise<DeliveryIntegrationDetail> {
  return fetchAdmin<DeliveryIntegrationDetail>(token, `/api/admin/integrations/delivery/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export async function saveDeliveryIntegrationCredentials(
  token: string,
  id: string,
  payload: DeliveryCredentialPayload
): Promise<void> {
  await fetchAdmin<unknown>(token, `/api/admin/integrations/delivery/${id}/credentials`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function requestDeliveryIntegrationAuthorizationCode(
  token: string,
  id: string,
  payload: DeliveryAuthorizationCodePayload
): Promise<DeliveryAuthorizationCodeResponse> {
  return fetchAdmin<DeliveryAuthorizationCodeResponse>(
    token,
    `/api/admin/integrations/delivery/${id}/authorization-code`,
    {
      method: "POST",
      body: JSON.stringify(payload),
    }
  );
}

export async function validateDeliveryIntegration(
  token: string,
  id: string
): Promise<{ valid: boolean; status: DeliveryIntegrationStatus; checks: unknown[] }> {
  return fetchAdmin(token, `/api/admin/integrations/delivery/${id}/validate`, {
    method: "POST",
  });
}

export async function activateDeliveryIntegration(
  token: string,
  id: string
): Promise<DeliveryIntegrationDetail> {
  return fetchAdmin<DeliveryIntegrationDetail>(
    token,
    `/api/admin/integrations/delivery/${id}/activate`,
    {
      method: "POST",
    }
  );
}

export async function pauseDeliveryIntegration(
  token: string,
  id: string
): Promise<DeliveryIntegrationDetail> {
  return fetchAdmin<DeliveryIntegrationDetail>(
    token,
    `/api/admin/integrations/delivery/${id}/pause`,
    {
      method: "POST",
    }
  );
}

export async function getDeliveryIntegrationHealth(
  token: string,
  id: string
): Promise<DeliveryIntegrationHealth> {
  return fetchAdmin<DeliveryIntegrationHealth>(
    token,
    `/api/admin/integrations/delivery/${id}/health`
  );
}

export async function getIngredients(): Promise<{
  token: string;
  ingredients: Ingredient[];
  purchaseUnits: PurchaseUnit[];
  suppliers: Supplier[];
}> {
  const token = await getAdminToken();
  const [ingredients, purchaseUnits, suppliers] = await Promise.all([
    fetchAdmin<Ingredient[]>(token, "/api/admin/ingredients"),
    fetchAdmin<PurchaseUnit[]>(token, "/api/admin/purchase-units"),
    fetchAdmin<Supplier[]>(token, "/api/admin/suppliers"),
  ]);

  return { token, ingredients, purchaseUnits, suppliers };
}

export async function createIngredient(
  token: string,
  payload: IngredientInput
): Promise<Ingredient> {
  return fetchAdmin<Ingredient>(token, "/api/admin/ingredients", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updateIngredient(
  token: string,
  id: string,
  payload: IngredientInput
): Promise<Ingredient> {
  return fetchAdmin<Ingredient>(token, `/api/admin/ingredients/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export async function getTechnicalSheet(token: string, productId: string): Promise<TechnicalSheet> {
  return fetchAdmin<TechnicalSheet>(token, `/api/admin/products/${productId}/technical-sheet`);
}

export async function replaceTechnicalSheet(
  token: string,
  productId: string,
  payload: TechnicalSheetInput
): Promise<TechnicalSheet> {
  return fetchAdmin<TechnicalSheet>(token, `/api/admin/products/${productId}/technical-sheet`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export async function getPricingAnalysis(platformId?: string): Promise<{
  orderPlatforms: OrderPlatform[];
  selectedPlatformId: string;
  products: ProductPricing[];
}> {
  const token = await getAdminToken();
  const orderPlatforms = await fetchAdmin<OrderPlatform[]>(token, "/api/admin/order-platforms");
  const selectedPlatformId =
    platformId ?? orderPlatforms.find((platform) => platform.active)?.id ?? "";
  const query = selectedPlatformId ? `?platformId=${selectedPlatformId}` : "";
  const products = await fetchAdmin<ProductPricing[]>(token, `/api/admin/pricing/products${query}`);

  return {
    orderPlatforms,
    selectedPlatformId,
    products,
  };
}

export async function getInventoryBalances(): Promise<{
  token: string;
  balances: InventoryBalance[];
  ingredients: Ingredient[];
}> {
  const token = await getAdminToken();
  const [balances, ingredients] = await Promise.all([
    fetchAdmin<InventoryBalance[]>(token, "/api/admin/inventory/balances"),
    fetchAdmin<Ingredient[]>(token, "/api/admin/ingredients"),
  ]);

  return { token, balances, ingredients };
}

export async function createStockMovement(
  token: string,
  payload: StockMovementInput
): Promise<void> {
  await fetchAdmin<unknown>(token, "/api/admin/inventory/movements", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function listSalesProviders(token: string): Promise<SalesProviderCapability[]> {
  return fetchAdmin(token, "/api/admin/sales-integrations/providers");
}

export function listSalesIntegrations(token: string): Promise<SalesIntegrationView[]> {
  return fetchAdmin(token, "/api/admin/sales-integrations");
}

export function listDeliveryIntegrations(token: string): Promise<DeliveryIntegrationDetail[]> {
  return fetchAdmin(token, "/api/admin/integrations/delivery");
}

export function createSalesIntegration(
  token: string,
  payload: {
    provider: "PAGBANK" | "MERCADO_PAGO" | "IFOOD";
    channel: "API";
    displayName: string;
    externalMerchantId?: string;
    environment?: "TEST" | "PRODUCTION";
    credentialMode?: "PROVIDER_TOKEN" | "OAUTH" | "FIXED_TOKEN";
    deliveryIntegrationId?: string;
  }
): Promise<SalesIntegrationView> {
  return fetchAdmin(token, "/api/admin/sales-integrations", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function updateSalesIntegration(
  token: string,
  integrationId: string,
  payload: {
    provider: "PAGBANK" | "MERCADO_PAGO" | "IFOOD";
    channel: "API";
    displayName: string;
    externalMerchantId?: string;
    environment?: "TEST" | "PRODUCTION";
    credentialMode?: "PROVIDER_TOKEN" | "OAUTH" | "FIXED_TOKEN";
    deliveryIntegrationId?: string;
  }
): Promise<SalesIntegrationView> {
  return fetchAdmin(token, `/api/admin/sales-integrations/${integrationId}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export function startMercadoPagoOAuth(
  token: string,
  integrationId: string,
  initialLoadDays: 30 | 60 | 90
): Promise<{ authorizationUrl: string; expiresAt: string }> {
  return fetchAdmin(
    token,
    `/api/admin/sales-integrations/${integrationId}/mercado-pago/oauth/connect`,
    { method: "POST", body: JSON.stringify({ initialLoadDays }) }
  );
}

export function connectMercadoPagoFixedToken(
  token: string,
  integrationId: string,
  accessToken: string
): Promise<SalesIntegrationView> {
  return fetchAdmin(
    token,
    `/api/admin/sales-integrations/${integrationId}/mercado-pago/fixed-token`,
    { method: "POST", body: JSON.stringify({ mode: "FIXED_TOKEN", accessToken }) }
  );
}

export function disconnectMercadoPago(
  token: string,
  integrationId: string
): Promise<SalesIntegrationView> {
  return fetchAdmin(token, `/api/admin/sales-integrations/${integrationId}/mercado-pago`, {
    method: "DELETE",
  });
}

export function syncMercadoPago(
  token: string,
  integrationId: string,
  payload: {
    startDate: string;
    endDate: string;
    initialPeriodDays?: 30 | 60 | 90;
    strategy: "PRICE_WEIGHTED" | "FIXED_PRODUCT";
    fixedProductId?: string;
  }
): Promise<SalesImportRunView> {
  return fetchAdmin(token, `/api/admin/sales-integrations/${integrationId}/mercado-pago/sync`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function saveSalesCredential(
  token: string,
  integrationId: string,
  credential: string
): Promise<void> {
  await fetchAdmin(token, `/api/admin/sales-integrations/${integrationId}/credentials`, {
    method: "PUT",
    body: JSON.stringify({ token: credential }),
  });
}

export function setSalesIntegrationStatus(
  token: string,
  integrationId: string,
  status: "ACTIVE" | "PAUSED" | "DISABLED"
): Promise<SalesIntegrationView> {
  return fetchAdmin(token, `/api/admin/sales-integrations/${integrationId}/status`, {
    method: "PATCH",
    body: JSON.stringify({ status }),
  });
}

export function createSalesImportRun(
  token: string,
  payload: {
    integrationId: string;
    startDate: string;
    endDate: string;
    strategy: "PRICE_WEIGHTED" | "FIXED_PRODUCT";
    fixedProductId?: string;
  }
): Promise<SalesImportRunView> {
  return fetchAdmin(token, "/api/admin/sales-import-runs", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function getSalesImportRun(token: string, runId: string): Promise<SalesImportRunView> {
  return fetchAdmin(token, `/api/admin/sales-import-runs/${runId}`);
}

export function confirmSalesImportRun(token: string, runId: string): Promise<SalesImportRunView> {
  return fetchAdmin(token, `/api/admin/sales-import-runs/${runId}/confirm`, { method: "POST" });
}

export type SalesRunHistoryTrigger = "MANUAL" | "AUTOMATIC" | "INITIAL_LOAD";

export function listSalesImportRuns(
  token: string,
  page = 1,
  trigger?: SalesRunHistoryTrigger
): Promise<{ items: SalesImportRunView[]; page: number; pageSize: number; total: number }> {
  const params = new URLSearchParams({ page: String(page) });
  if (trigger) params.set("trigger", trigger);
  return fetchAdmin(token, `/api/admin/sales-import-runs?${params.toString()}`);
}

/** Lean product list for selectors: id, name, price and active, without images (spec 030). */
export function listProductOptions(
  token: string,
  filters: { active?: boolean } = {}
): Promise<ProductOption[]> {
  const query = filters.active === undefined ? "" : `?active=${String(filters.active)}`;
  return fetchAdmin<ProductOption[]>(token, `/api/admin/products/options${query}`);
}

export function listSalesImportMovements(
  token: string,
  runId: string,
  page = 1,
  pageSize = 20
): Promise<{ items: SalesMovementView[]; page: number; pageSize: number; total: number }> {
  return fetchAdmin(
    token,
    `/api/admin/sales-import-runs/${runId}/movements?page=${page}&pageSize=${pageSize}`
  );
}

export interface IfoodFinancialReconciliationRunView {
  id: string;
  status: "PENDING" | "FETCHING" | "COMPLETED" | "PARTIAL" | "FAILED";
  trigger: "MANUAL" | "DAILY" | "HOMOLOGATION";
  startDate: string;
  endDate: string;
  counts: { sales: number; events: number; settlements: number; divergent: number };
  errorCode: string | null;
  errorMessage: string | null;
}

export interface IfoodReconciliationFileView {
  requestId: string;
  competence: string;
  status: "REQUESTED" | "PROCESSING" | "READY" | "EXPIRED" | "FAILED";
  reused: boolean;
  orderCount: number | null;
  lineCount: number | null;
  expiresAt: string | null;
  errorCode: string | null;
  errorMessage: string | null;
}

export function createIfoodFinancialReconciliation(
  token: string,
  integrationId: string,
  startDate: string,
  endDate: string
): Promise<IfoodFinancialReconciliationRunView> {
  return fetchAdmin(
    token,
    `/api/admin/sales-integrations/${integrationId}/financial-reconciliations`,
    { method: "POST", body: JSON.stringify({ startDate, endDate }) }
  );
}
export function listIfoodFinancialReconciliations(
  token: string,
  integrationId: string
): Promise<{ items: IfoodFinancialReconciliationRunView[] }> {
  return fetchAdmin(
    token,
    `/api/admin/sales-integrations/${integrationId}/financial-reconciliations`
  );
}
export function getIfoodFinancialReconciliation(
  token: string,
  integrationId: string,
  runId: string
): Promise<IfoodFinancialReconciliationRunView> {
  return fetchAdmin(
    token,
    `/api/admin/sales-integrations/${integrationId}/financial-reconciliations/${runId}`
  );
}
export function requestIfoodReconciliationFile(
  token: string,
  integrationId: string,
  competence: string
): Promise<IfoodReconciliationFileView> {
  return fetchAdmin(token, `/api/admin/sales-integrations/${integrationId}/reconciliation-files`, {
    method: "POST",
    body: JSON.stringify({ competence }),
  });
}
export function getIfoodReconciliationFile(
  token: string,
  integrationId: string,
  requestId: string
): Promise<IfoodReconciliationFileView> {
  return fetchAdmin(
    token,
    `/api/admin/sales-integrations/${integrationId}/reconciliation-files/${encodeURIComponent(requestId)}`
  );
}
export function getIfoodReconciliationFileDownloadUrl(
  integrationId: string,
  requestId: string
): string {
  return `/api/admin/sales-integrations/${integrationId}/reconciliation-files/${encodeURIComponent(requestId)}/download`;
}

export function getIfoodFinancialReadiness(
  token: string,
  integrationId: string
): Promise<IfoodFinancialReadiness> {
  return fetchAdmin(token, `/api/admin/sales-integrations/${integrationId}/ifood/readiness`);
}
export function revalidateIfoodFinancialReadiness(
  token: string,
  integrationId: string
): Promise<IfoodFinancialReadiness> {
  return fetchAdmin(token, `/api/admin/sales-integrations/${integrationId}/ifood/readiness`, {
    method: "POST",
  });
}

export async function getMcpConfiguration(token: string): Promise<McpConfiguration> {
  return fetchAdmin<McpConfiguration>(token, "/api/admin/mcp/configuration");
}

export async function updateMcpConfiguration(
  token: string,
  payload: McpConfigurationPayload
): Promise<McpConfiguration> {
  return fetchAdmin<McpConfiguration>(token, "/api/admin/mcp/configuration", {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export async function listMcpTokens(token: string): Promise<McpToken[]> {
  return fetchAdmin<McpToken[]>(token, "/api/admin/mcp/tokens");
}

export async function createMcpToken(
  token: string,
  payload: CreateMcpTokenPayload
): Promise<CreatedMcpToken> {
  return fetchAdmin<CreatedMcpToken>(token, "/api/admin/mcp/tokens", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function revokeMcpToken(token: string, id: string): Promise<McpToken> {
  return fetchAdmin<McpToken>(token, `/api/admin/mcp/tokens/${id}/revoke`, { method: "POST" });
}

export async function getMcpUsage(token: string, query: McpUsageQuery = {}): Promise<McpUsagePage> {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") params.set(key, String(value));
  }
  const search = params.toString();
  return fetchAdmin<McpUsagePage>(token, `/api/admin/mcp/usage${search ? `?${search}` : ""}`);
}

export async function listMcpConnections(token: string): Promise<McpConnection[]> {
  return fetchAdmin<McpConnection[]>(token, "/api/admin/mcp/connections");
}

export async function revokeMcpConnection(token: string, id: string): Promise<McpConnection> {
  return fetchAdmin<McpConnection>(token, `/api/admin/mcp/connections/${id}/revoke`, { method: "POST" });
}

// Fiscal (NFC-e) — spec 029

export async function getFiscalConfiguration(token: string): Promise<FiscalConfigurationView> {
  return fetchAdmin<FiscalConfigurationView>(token, "/api/admin/fiscal/configuration");
}

export async function updateFiscalConfiguration(
  token: string,
  payload: FiscalConfigurationPayload
): Promise<FiscalConfigurationView> {
  return fetchAdmin<FiscalConfigurationView>(token, "/api/admin/fiscal/configuration", {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export async function startBlingAuthorization(
  token: string
): Promise<{ authorizationUrl: string; expiresAt: string }> {
  return fetchAdmin(token, "/api/admin/fiscal/connections/bling/authorize", { method: "POST" });
}

export async function getBlingConnectionOptions(token: string): Promise<BlingConnectionOptions> {
  return fetchAdmin<BlingConnectionOptions>(token, "/api/admin/fiscal/connections/bling/options");
}

export async function updateBlingSettings(
  token: string,
  payload: BlingSettingsPayload
): Promise<BlingSettingsPayload> {
  return fetchAdmin<BlingSettingsPayload>(token, "/api/admin/fiscal/connections/bling/settings", {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export async function disconnectBling(token: string): Promise<void> {
  await fetchAdmin<void>(token, "/api/admin/fiscal/connections/bling", { method: "DELETE" });
}

export async function listFiscalProfiles(token: string): Promise<FiscalProfileView[]> {
  return fetchAdmin<FiscalProfileView[]>(token, "/api/admin/fiscal/profiles");
}

export async function createFiscalProfile(
  token: string,
  payload: FiscalProfilePayload
): Promise<FiscalProfileView> {
  return fetchAdmin<FiscalProfileView>(token, "/api/admin/fiscal/profiles", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updateFiscalProfile(
  token: string,
  id: string,
  payload: FiscalProfilePayload
): Promise<FiscalProfileView> {
  return fetchAdmin<FiscalProfileView>(token, `/api/admin/fiscal/profiles/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export async function deleteFiscalProfile(token: string, id: string): Promise<void> {
  await fetchAdmin<void>(token, `/api/admin/fiscal/profiles/${id}`, { method: "DELETE" });
}

export async function assignFiscalProfiles(
  token: string,
  payload: FiscalProfileAssignmentsPayload
): Promise<{ updated: number }> {
  return fetchAdmin<{ updated: number }>(token, "/api/admin/fiscal/profile-assignments", {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export async function getFiscalProfileAssignments(token: string): Promise<FiscalProfileAssignments> {
  return fetchAdmin<FiscalProfileAssignments>(token, "/api/admin/fiscal/profile-assignments");
}

export async function getMissingFiscalProfiles(token: string): Promise<FiscalMissingProfiles> {
  return fetchAdmin<FiscalMissingProfiles>(token, "/api/admin/fiscal/profile-assignments/missing");
}

export interface FiscalDocumentQuery {
  status?: FiscalDocumentStatus[];
  from?: string;
  to?: string;
  orderId?: string;
  serviceTabId?: string;
  pendingOnly?: boolean;
  page?: number;
  pageSize?: number;
}

export async function listFiscalDocuments(
  token: string,
  query: FiscalDocumentQuery = {}
): Promise<FiscalDocumentPage> {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "") continue;
    params.set(key, Array.isArray(value) ? value.join(",") : String(value));
  }
  const search = params.toString();
  return fetchAdmin<FiscalDocumentPage>(token, `/api/admin/fiscal/documents${search ? `?${search}` : ""}`);
}

export async function getFiscalDocument(token: string, id: string): Promise<FiscalDocumentDetail> {
  return fetchAdmin<FiscalDocumentDetail>(token, `/api/admin/fiscal/documents/${id}`);
}

export async function emitFiscalDocument(
  token: string,
  payload: FiscalEmissionPayload
): Promise<FiscalDocumentDetail> {
  return fetchAdmin<FiscalDocumentDetail>(token, "/api/admin/fiscal/emissions", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function reprocessFiscalDocument(
  token: string,
  id: string,
  confirmRetroactive = false
): Promise<FiscalDocumentDetail> {
  return fetchAdmin<FiscalDocumentDetail>(token, `/api/admin/fiscal/documents/${id}/reprocess`, {
    method: "POST",
    body: JSON.stringify({ confirmRetroactive }),
  });
}

export async function cancelFiscalDocument(
  token: string,
  id: string,
  reason: string
): Promise<FiscalDocumentDetail> {
  return fetchAdmin<FiscalDocumentDetail>(token, `/api/admin/fiscal/documents/${id}/cancel`, {
    method: "POST",
    body: JSON.stringify({ reason }),
  });
}

export async function syncFiscalDocument(token: string, id: string): Promise<FiscalDocumentDetail> {
  return fetchAdmin<FiscalDocumentDetail>(token, `/api/admin/fiscal/documents/${id}/sync`, { method: "POST" });
}

/** Spec 030: downloads again from the provider the XML copies missing from the storage. */
export async function requestFiscalFileRecovery(token: string): Promise<{ jobId: string; status: "QUEUED" | "RUNNING" }> {
  return fetchAdmin(token, "/api/admin/fiscal/files/recovery", { method: "POST" });
}

/** Queues the accountant ZIP; the download link arrives in the notifications. */
export async function requestFiscalXmlExport(
  token: string,
  payload: { from: string; to: string; environment: "PRODUCTION" | "HOMOLOGATION" }
): Promise<{ id: string; status: string; created: boolean }> {
  return fetchAdmin(token, "/api/admin/fiscal/exports/xml", { method: "POST", body: JSON.stringify(payload) });
}

export async function reviewFiscalTaxDivergence(token: string, id: string): Promise<FiscalDocumentDetail> {
  return fetchAdmin<FiscalDocumentDetail>(token, `/api/admin/fiscal/documents/${id}/tax-divergence/review`, { method: "POST" });
}

export async function updateSalesAutoImport(
  token: string,
  integrationId: string,
  payload: { enabled: boolean; strategy: "PRICE_WEIGHTED" | "FIXED_PRODUCT"; fixedProductId: string | null }
): Promise<SalesIntegrationView> {
  return fetchAdmin<SalesIntegrationView>(token, `/api/admin/sales-integrations/${integrationId}/auto-import`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export async function listUnissuedSales(token: string, date?: string): Promise<FiscalUnissuedSale[]> {
  return fetchAdmin<FiscalUnissuedSale[]>(token, `/api/admin/fiscal/unissued${date ? `?date=${encodeURIComponent(date)}` : ""}`);
}

export async function getOrdersFiscalStatus(
  token: string,
  orderIds: string[]
): Promise<Record<string, OrderFiscalInfo>> {
  if (!orderIds.length) return {};
  return fetchAdmin<Record<string, OrderFiscalInfo>>(
    token,
    `/api/admin/fiscal/order-status?ids=${encodeURIComponent(orderIds.slice(0, 200).join(","))}`
  );
}

/** Raw fetch for the XML/DANFE proxy route (the DANFE may answer with a redirect). */
export async function fetchFiscalDocumentFile(
  token: string,
  id: string,
  kind: "xml" | "danfe"
): Promise<Response> {
  return fetch(`${apiUrl}/api/admin/fiscal/documents/${id}/${kind}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
    redirect: "manual",
  });
}

export async function getBlingPlatformConfiguration(token: string): Promise<BlingPlatformConfiguration> {
  return fetchPlatform(token, "/api/platform/integrations/bling/configuration");
}

export async function updateBlingPlatformConfiguration(
  token: string,
  payload: BlingPlatformConfigurationPayload
): Promise<BlingPlatformConfiguration> {
  return fetchPlatform(token, "/api/platform/integrations/bling/configuration", {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

// Store registration seen by the store admin ("Dados da loja")

export async function getStoreProfile(token: string): Promise<StoreDetail> {
  return fetchAdmin<StoreDetail>(token, "/api/admin/store-profile");
}

export async function updateStoreProfile(token: string, payload: StoreProfileInput): Promise<StoreDetail> {
  return fetchAdmin<StoreDetail>(token, "/api/admin/store-profile", {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

/** Version of the running API (public health endpoint), or null when it does not answer. */
export async function getApiVersion(): Promise<import("./app-version").ApiVersion | null> {
  try {
    const response = await fetch(`${apiUrl}/api/health`, { cache: "no-store" });
    if (!response.ok) return null;
    const body = (await response.json()) as { version?: import("./app-version").ApiVersion };
    return body.version ?? null;
  } catch {
    return null;
  }
}
