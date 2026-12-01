import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  supabase,
  isSupabaseConfigured,
  getSupabaseToken,
  signInWithGoogle,
  signOut,
} from "../lib/supabaseClient";
import {
  uploadMultipleFilesDirectly,
  UploadedR2Image,
} from "../lib/r2Upload";
import { compressImageFile } from "../lib/imageCompression";
import {
  getDataSourceMode,
  setDataSourceMode,
  DataSourceMode,
  resolveImageUrl,
  invalidateClientCache,
  isSandboxEnabled,
  setSandboxEnabled,
  setSandboxOverrides,
  clearSandboxOverrides,
} from "../lib/dbService";
import {
  ShieldAlert,
  ShieldCheck,
  UploadCloud,
  CheckCircle2,
  Clock,
  Sparkles,
  LogOut,
  Plus,
  Trash2,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
  FileImage,
  RefreshCw,
  Store,
  KeyRound,
  Users,
  Layers,
  UserCheck,
  UserX,
  Send,
  Inbox,
  ExternalLink,
  XCircle,
  Check,
  CheckSquare,
  Eye,
  X,
  ArrowLeft,
  ArrowUp,
  ArrowDown,
  Image as ImageIcon,
  MapPin,
  Mail,
  FileText,
  Globe,
  Save,
  Upload,
  Link2,
  Heart,
  EyeOff,
  ChevronDown,
  ChevronUp,
  Edit3,
  ClipboardList,
  Package,
  PackageCheck,
  PackageX,
  RotateCcw,
  Lock,
  BarChart3,
} from "lucide-react";
import AnalyticsDashboard from "../components/admin/AnalyticsDashboard";
import PlatformGlyph from "../components/PlatformGlyph";
import { ArcTopRight, RibbonLoop } from "../components/BrandShapes";
import ImageCropDialog from "../components/ImageCropDialog";
import { ShopView } from "./ShopDisplay";
import type { StoreProfile, Product } from "../types";

import { TAXONOMY, findCategory, getCategoryDisplayName } from "../lib/taxonomy";

// Standard taxonomy categories mapped from single source of truth
const CATEGORIES = TAXONOMY.map((g) => ({
  group: g.name,
  items: g.items.map((i) => ({
    id: i.slug,
    uuid: i.id,
    name: i.name,
    legacyId: i.legacyId,
  })),
}));

function getCategoryName(catId: string): string {
  return getCategoryDisplayName(catId);
}

interface PortalShop {
  id: string;
  name: string;
  slug: string;
  status: string;
  tagline_vi?: string;
  story_vi?: string;
  logo_url?: string;
  cover_url?: string;
  address?: string;
  area_tag?: string;
  contact_email?: string;
  socials?: any;
}

interface PortalProduct {
  id: string;
  name_vi: string;
  name_en?: string;
  category_id?: string;
  price_vnd?: number;
  dimensions?: string;
  material?: string;
  short_desc_vi?: string;
  story_vi?: string;
  variants?: any[];
  status: "draft" | "pending_review" | "published" | "rejected";
  reject_reason?: string | null;
  product_hidden?: boolean;
  shop_hidden?: boolean;
  is_out_of_stock?: boolean;
  created_at: string;
  updated_at: string;
  product_images?: Array<{
    id: string;
    url: string;
    is_cover: boolean;
    sort_order: number;
    alt_vi?: string;
  }>;
}

interface ImageUploadItem {
  id: string;
  url: string;
  isCover: boolean;
  sortOrder: number;
  altVi?: string;
  previewUrl?: string;
  isUploading?: boolean;
  progress?: number;
  error?: string;
}

function slugify(str: string): string {
  return str
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[đĐ]/g, "d")
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-");
}

interface PartnerRequest {
  id: string;
  shop_name: string;
  applicant_email: string;
  applicant_name?: string;
  phone_or_zalo?: string;
  social_link?: string;
  category?: string;
  description?: string;
  notes?: string | null;
  status: "pending" | "approved" | "rejected" | "withdrawn" | "superseded";
  created_at: string;
}

interface ProfileUpdateRequestPayload {
  type: "profile_update";
  shop_id: string;
  name?: string;
  tagline_vi?: string | null;
  story_vi?: string | null;
  address?: string | null;
  area_tag?: string | null;
  contact_email?: string | null;
  logo_url?: string | null;
  cover_url?: string | null;
  socials?: Record<string, string>;
}

interface PendingProfileRequest {
  id: string;
  created_at: string;
}

function parseProfileUpdateRequest(notes?: string | null): ProfileUpdateRequestPayload | null {
  if (!notes) return null;

  try {
    const payload = JSON.parse(notes);
    if (payload?.type === "profile_update" && typeof payload.shop_id === "string") {
      return payload as ProfileUpdateRequestPayload;
    }
  } catch {
    return null;
  }

  return null;
}

function ProfileRequestDetails({ request }: { request: PartnerRequest }) {
  const payload = parseProfileUpdateRequest(request.notes);
  if (!payload) return null;

  const fields: Array<[string, string | null | undefined]> = [
    ["Tên shop", payload.name],
    ["Khẩu hiệu", payload.tagline_vi],
    ["Địa chỉ", payload.address],
    ["Khu vực", payload.area_tag],
    ["Email liên hệ", payload.contact_email],
    ["Câu chuyện", payload.story_vi],
  ];
  const socials = Object.entries(payload.socials || {}).filter(([, url]) => Boolean(url));

  return (
    <div className="bg-[#12081f] p-3.5 rounded-xl border border-[#2e2344] mb-4 space-y-3">
      <div>
        <span className="font-medium text-white block mb-2">Nội dung hồ sơ mới nhất</span>
        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2 text-xs">
          {fields.map(([label, value]) => (
            <div key={label}>
              <dt className="text-[#7b7194]">{label}</dt>
              <dd className="text-[#faf8ff] break-words">{value || "—"}</dd>
            </div>
          ))}
          {socials.length > 0 && (
            <div className="sm:col-span-2">
              <dt className="text-[#7b7194]">Mạng xã hội</dt>
              <dd className="flex flex-wrap gap-x-3 gap-y-1">
                {socials.map(([platform, url]) => (
                  <a
                    key={platform}
                    href={url.startsWith("http") ? url : `https://${url}`}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[#39d6cf] hover:underline"
                  >
                    {platform}
                  </a>
                ))}
              </dd>
            </div>
          )}
        </dl>
      </div>
      {(payload.logo_url || payload.cover_url) && (
        <div className="flex flex-wrap gap-3 border-t border-[#2e2344] pt-3">
          {payload.logo_url && (
            <div>
              <span className="text-[10px] text-[#7b7194] block mb-1">Ảnh đại diện</span>
              <img
                src={resolveImageUrl(payload.logo_url)}
                alt="Ảnh đại diện đề xuất"
                className="w-16 h-16 rounded-full object-cover border border-[#3b2a60]"
              />
            </div>
          )}
          {payload.cover_url && (
            <div>
              <span className="text-[10px] text-[#7b7194] block mb-1">Ảnh bìa</span>
              <img
                src={resolveImageUrl(payload.cover_url)}
                alt="Ảnh bìa đề xuất"
                className="w-40 aspect-[2.5/1] rounded-lg object-cover border border-[#3b2a60]"
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}

interface ShopInvitation {
  id: string;
  invited_email: string;
  shop_role: string;
  status: "pending" | "accepted" | "revoked";
  created_at: string;
  shops?: {
    id: string;
    name: string;
    slug: string;
  };
}

interface StaffMember {
  user_id?: string;
  email: string;
  full_name: string;
  role: "admin" | "moderator" | "viewer";
  is_active: boolean;
}

/**
 * Lấy URL ảnh bìa đồng nhất cho sản phẩm ở mọi nơi:
 * Ưu tiên ảnh có is_cover (hoặc isCover) = true, sau đó đến sort_order nhỏ nhất.
 */
function getProductCoverUrl(images?: any[] | null): string | null {
  if (!images || !Array.isArray(images) || images.length === 0) return null;
  const sorted = images.slice().sort((a: any, b: any) => {
    const aCover = a.is_cover || a.isCover ? 1 : 0;
    const bCover = b.is_cover || b.isCover ? 1 : 0;
    const aOrder = typeof a.sort_order === "number" ? a.sort_order : (typeof a.sortOrder === "number" ? a.sortOrder : 0);
    const bOrder = typeof b.sort_order === "number" ? b.sort_order : (typeof b.sortOrder === "number" ? b.sortOrder : 0);
    return bCover - aCover || aOrder - bOrder;
  });
  return sorted[0]?.url ? resolveImageUrl(sorted[0].url) : null;
}

export default function Portal() {
  const [sessionLoading, setSessionLoading] = useState(true);
  const [currentUser, setCurrentUser] = useState<any | null>(null);
  const [shop, setShop] = useState<PortalShop | null>(null);
  const [role, setRole] = useState<string>("owner");
  const [isAdmin, setIsAdmin] = useState(false);
  const [dataMode, setDataMode] = useState<DataSourceMode>(() => getDataSourceMode());
  const [sandboxMode, setSandboxMode] = useState<boolean>(() => isSandboxEnabled());
  const [adminTab, setAdminTab] = useState<"analytics" | "requests" | "reviews" | "shops" | "staff">("analytics");
  const [pendingReviews, setPendingReviews] = useState<any[]>([]);
  const [reviewFilter, setReviewFilter] = useState<"pending_review" | "edit_requests" | "published" | "all">("pending_review");
  const [productEditRequests, setProductEditRequests] = useState<any[]>([]);
  const [adminPreviewProduct, setAdminPreviewProduct] = useState<any | null>(null);
  const [products, setProducts] = useState<PortalProduct[]>([]);
  const [authError, setAuthError] = useState<string | null>(null);
  const [bypassToken, setBypassToken] = useState(import.meta.env.VITE_ADMIN_TOKEN || "");
  const [sessionToken, setSessionToken] = useState<string | null>(null);

  // Admin Management State
  const [partnerRequests, setPartnerRequests] = useState<PartnerRequest[]>([]);
  const [invitations, setInvitations] = useState<ShopInvitation[]>([]);
  const [staffList, setStaffList] = useState<StaffMember[]>([]);
  const [adminShops, setAdminShops] = useState<any[]>([]);
  const [expandedShopId, setExpandedShopId] = useState<string | null>(null);
  const [newShopEmail, setNewShopEmail] = useState("");
  const [newShopName, setNewShopName] = useState("");
  const [newStaffEmail, setNewStaffEmail] = useState("");
  const [newStaffRole, setNewStaffRole] = useState<"admin" | "moderator" | "viewer">("admin");
  const [adminFeedback, setAdminFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [isSubmittingAdmin, setIsSubmittingAdmin] = useState(false);
  const [activePreviewImg, setActivePreviewImg] = useState<number>(0);

  // Approval Mode & Bulk Review State for Admin
  const [requireApproval, setRequireApproval] = useState<boolean>(true);
  const [isUpdatingApprovalMode, setIsUpdatingApprovalMode] = useState(false);
  const [selectedReviewProductIds, setSelectedReviewProductIds] = useState<string[]>([]);
  const [selectedReviewEditIds, setSelectedReviewEditIds] = useState<string[]>([]);
  const [isBulkApproving, setIsBulkApproving] = useState(false);

  // Bulk Selection & Product Actions for Shop
  const [selectedProductIds, setSelectedProductIds] = useState<string[]>([]);
  const [isBulkSubmitting, setIsBulkSubmitting] = useState(false);
  const [isBulkDeleting, setIsBulkDeleting] = useState(false);

  // Meta Admin Shop Impersonation / Debug Mode State
  const [impersonatedShop, setImpersonatedShop] = useState<any | null>(null);
  const [isLoadingShopPortal, setIsLoadingShopPortal] = useState(false);

  // Active view for products: "list" | "edit"
  const [activeView, setActiveView] = useState<"list" | "edit">("list");
  const [editingProductId, setEditingProductId] = useState<string | null>(null);

  // Form State
  const [nameVi, setNameVi] = useState("");
  const [nameEn, setNameEn] = useState("");
  const [categoryId, setCategoryId] = useState("do-gom");
  const [priceVnd, setPriceVnd] = useState<number | "">("");
  const [material, setMaterial] = useState("");
  const [dimensions, setDimensions] = useState("");
  const [shortDescVi, setShortDescVi] = useState("");
  const [storyVi, setStoryVi] = useState("");
  const [images, setImages] = useState<ImageUploadItem[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const isSubmittingReviewRef = useRef(false);
  const [formFeedback, setFormFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Shop Partner Tabs & Profile Form State
  const [partnerTab, setPartnerTab] = useState<"storefront" | "products" | "reviews">("products");
  const [isTogglingVisibility, setIsTogglingVisibility] = useState<string | null>(null);
  const [isTogglingStock, setIsTogglingStock] = useState<string | null>(null);
  const [shopName, setShopName] = useState("");
  const [shopTaglineVi, setShopTaglineVi] = useState("");
  const [shopStoryVi, setShopStoryVi] = useState("");
  const [shopAddress, setShopAddress] = useState("");
  const [shopAreaTag, setShopAreaTag] = useState("");
  const [shopContactEmail, setShopContactEmail] = useState("");
  const [shopLogoUrl, setShopLogoUrl] = useState("");
  const [shopCoverUrl, setShopCoverUrl] = useState("");
  const [shopHeroImageUrl, setShopHeroImageUrl] = useState("");
  const [shopSocials, setShopSocials] = useState<Record<string, string>>({});
  const [isSavingShop, setIsSavingShop] = useState(false);
  const [shopFeedback, setShopFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [isUploadingLogo, setIsUploadingLogo] = useState(false);
  const [isUploadingCover, setIsUploadingCover] = useState(false);
  const [isUploadingHeroImage, setIsUploadingHeroImage] = useState(false);
  const [pendingProfileRequest, setPendingProfileRequest] = useState<PendingProfileRequest | null>(null);
  const [isWithdrawingProfileRequest, setIsWithdrawingProfileRequest] = useState(false);
  const [profileImageCrop, setProfileImageCrop] = useState<{
    kind: "logo" | "cover" | "hero";
    file: File;
  } | null>(null);

  // Preview Modal State ("store" | "product" | null)
  const [previewModal, setPreviewModal] = useState<"store" | "product" | null>(null);

  // Admin Reject Reason Modal State
  const [rejectModal, setRejectModal] = useState<{
    isOpen: boolean;
    type: "product" | "edit_request";
    id: string;
    name: string;
    request?: any;
    reason: string;
  } | null>(null);

  const newProductsPending = useMemo(
    () => products.filter((p) => p.status === "pending_review" || p.status === "rejected"),
    [products]
  );
  const editRequestsPending = useMemo(
    () => productEditRequests.filter((r) => r.status === "pending"),
    [productEditRequests]
  );
  const totalPendingReviewsCount =
    products.filter((p) => p.status === "pending_review").length + editRequestsPending.length;

  const currentEditingProduct = useMemo(
    () => products.find((p) => p.id === editingProductId),
    [products, editingProductId]
  );
  const currentEditingPendingEditReq = useMemo(
    () => productEditRequests.find((r) => r.product_id === editingProductId && r.status === "pending"),
    [productEditRequests, editingProductId]
  );
  const isCurrentEditingLocked = Boolean(
    currentEditingProduct?.status === "pending_review" || currentEditingPendingEditReq
  );

  const previewStore = useMemo<StoreProfile>(() => {
    return {
      id: shop?.id || "preview-shop",
      userId: currentUser?.id || "",
      name: shopName || shop?.name || "Tên shop",
      logoUrl: shopLogoUrl ? resolveImageUrl(shopLogoUrl) : (shop?.logo_url ? resolveImageUrl(shop?.logo_url) : ""),
      coverUrl: shopCoverUrl ? resolveImageUrl(shopCoverUrl) : (shop?.cover_url ? resolveImageUrl(shop?.cover_url) : ""),
      heroImageUrl: shopHeroImageUrl ? resolveImageUrl(shopHeroImageUrl) : (shop?.hero_image_url || shop?.story_en ? resolveImageUrl(shop?.hero_image_url || shop?.story_en) : undefined),
      story: shopStoryVi || shop?.story_vi || "",
      vibe: shopTaglineVi || shop?.tagline_vi || "",
      description: shopStoryVi || shop?.story_vi || "",
      phone: "",
      email: shopContactEmail || shop?.contact_email || "",
      address: shopAddress || shop?.address || "",
      taxId: "",
      socials: shopSocials || shop?.socials || {},
      socialToggles: {
        facebook: true,
        instagram: true,
        tiktok: true,
        threads: true,
        website: true,
        zalo: true,
      },
      registered: true,
      createdAt: (shop as any)?.created_at || new Date().toISOString(),
    };
  }, [shop, currentUser, shopName, shopLogoUrl, shopCoverUrl, shopStoryVi, shopTaglineVi, shopContactEmail, shopAddress, shopSocials]);

  const previewProducts = useMemo<Product[]>(() => {
    return products.map((p) => {
      const images = (p.product_images || [])
        .slice()
        .sort((a, b) => (b.is_cover ? 1 : 0) - (a.is_cover ? 1 : 0) || a.sort_order - b.sort_order)
        .map((img) => resolveImageUrl(img.url));

      return {
        id: p.id,
        storeId: shop?.id || "preview-shop",
        storeName: shopName || shop?.name || "Tên shop",
        storeLogo: shopLogoUrl ? resolveImageUrl(shopLogoUrl) : (shop?.logo_url ? resolveImageUrl(shop?.logo_url) : ""),
        name: p.name_vi,
        price: p.price_vnd || 0,
        currency: "VND",
        description: p.short_desc_vi || p.story_vi || "",
        images: images.length > 0 ? images : ["https://placehold.co/600x600/f7f4fb/7520f7?text=Sản+phẩm"],
        category: getCategoryName(p.category_id || "do-gom"),
        categorySlug: p.category_id || "do-gom",
        categoryGroup: "Thủ công",
        categoryGroupSlug: "thu-cong",
        featured: false,
        order: 0,
        createdAt: p.created_at || new Date().toISOString(),
      };
    });
  }, [products, shop, shopName, shopLogoUrl]);

  // Enforce noindex, nofollow
  useEffect(() => {
    let meta = document.querySelector('meta[name="robots"]') as HTMLMetaElement;
    if (!meta) {
      meta = document.createElement("meta");
      meta.name = "robots";
      document.head.appendChild(meta);
    }
    const originalContent = meta.content;
    meta.content = "noindex, nofollow";

    return () => {
      meta.content = originalContent || "index, follow";
    };
  }, []);

  function getInitialRequests(): PartnerRequest[] {
    const local = localStorage.getItem("ti_partner_requests");
    if (local) {
      try {
        const parsed = JSON.parse(local);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      } catch {}
    }
    return [
      {
        id: "req-1",
        shop_name: "Gốm Đất Đỏ",
        applicant_email: "gomdatdo.craft@gmail.com",
        applicant_name: "Nguyễn Văn Đất",
        phone_or_zalo: "0901234567",
        social_link: "instagram.com/gomdatdo",
        category: "Đồ gốm",
        description: "Shop gốm thủ công đất đỏ Sa Huỳnh nung củi truyền thống.",
        status: "pending",
        created_at: new Date(Date.now() - 3600000 * 2).toISOString(),
      },
      {
        id: "req-2",
        shop_name: "Tiệm Da Thật Khâu Tay",
        applicant_email: "tiemdathat.sg@gmail.com",
        applicant_name: "Trần Thị Thu Thảo",
        phone_or_zalo: "0987654321",
        social_link: "instagram.com/tiemdathat",
        category: "Phụ kiện & Đồ da",
        description: "Ví, túi xách, bao passport da bò sáp may tay bằng chỉ sáp Ý.",
        status: "pending",
        created_at: new Date(Date.now() - 3600000 * 12).toISOString(),
      },
      {
        id: "req-3",
        shop_name: "Mây Tre Đan Xứ Quảng",
        applicant_email: "maytredan.craft@gmail.com",
        applicant_name: "Lê Quang Huy",
        phone_or_zalo: "0912888999",
        social_link: "tiktok.com/@maytredan",
        category: "Trang trí",
        description: "Đèn lồng mây tre đan thủ công mỹ nghệ xuất khẩu.",
        status: "pending",
        created_at: new Date(Date.now() - 3600000 * 24).toISOString(),
      },
    ];
  }

  useEffect(() => {
    if (!isAdmin || adminTab !== "requests" || sandboxMode) return;

    let active = true;
    const refreshRequests = async () => {
      try {
        const token = (await getSupabaseToken()) || "dev-token";
        const response = await fetch("/api/admin/requests", {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await response.json();
        if (!response.ok || !data.success || !Array.isArray(data.requests)) {
          throw new Error(data.error || "Không thể làm mới danh sách yêu cầu.");
        }
        if (active) setPartnerRequests(data.requests);
      } catch (err) {
        if (active) console.warn("[portal] Failed to refresh partner requests:", err);
      }
    };

    const intervalId = window.setInterval(() => {
      void refreshRequests();
    }, 20000);
    return () => {
      active = false;
      window.clearInterval(intervalId);
    };
  }, [isAdmin, adminTab, sandboxMode]);

  // Listen to Supabase session & fetch portal data
  useEffect(() => {
    async function initSession() {
      setSessionLoading(true);
      setAuthError(null);

      // 0. ADMIN_TOKEN Bypass Check (Dev Mode only)
      if (import.meta.env.DEV) {
        const urlParams = new URLSearchParams(window.location.search);
        const urlToken = urlParams.get("admin_token");
        const storedToken = typeof localStorage !== "undefined" ? localStorage.getItem("ti_admin_bypass_token") : null;
        const validToken = import.meta.env.VITE_ADMIN_TOKEN;
        if (!validToken) return;

        if ((urlToken && urlToken.trim() === validToken) || (storedToken && storedToken.trim() === validToken)) {
          localStorage.setItem("ti_admin_bypass_token", validToken);
          const adminUser: any = {
            id: "00000000-0000-0000-0000-000000000001",
            email: "admin@ti-coolture.local",
            user_metadata: { full_name: "Super Admin (Bypass)" },
          };
          setCurrentUser(adminUser);
          setIsAdmin(true);
          setRole("admin");
          await loadAdminData();
          setSessionLoading(false);
          return;
        }
      }

      if (supabase) {
        const { data } = await supabase.auth.getSession();
        if (data.session) {
          setSessionToken(data.session.access_token);
          setCurrentUser(data.session.user);
          await loadPortalMe(data.session.access_token, data.session.user);
          setSessionLoading(false);
          return;
        }

        const { data: authListener } = supabase.auth.onAuthStateChange(
          async (_event, session) => {
            if (session) {
              setSessionToken(session.access_token);
              setCurrentUser(session.user);
              await loadPortalMe(session.access_token, session.user);
            } else {
              setSessionToken(null);
              setCurrentUser(null);
              setShop(null);
              setIsAdmin(false);
            }
          }
        );

        setSessionLoading(false);
        return () => {
          authListener.subscription.unsubscribe();
        };
      }

      setSessionLoading(false);
    }

    initSession();
  }, []);

  function populateShopState(shopData: any) {
    if (!shopData) return;
    setShopName(shopData.name || "");
    setShopTaglineVi(shopData.tagline_vi || "");
    setShopStoryVi(shopData.story_vi || "");
    setShopAddress(shopData.address || shopData.area_tag || "");
    setShopAreaTag(shopData.area_tag || "");
    setShopContactEmail(shopData.contact_email || "");
    setShopLogoUrl(shopData.logo_url || "");
    setShopCoverUrl(shopData.cover_url || "");
    setShopHeroImageUrl(shopData.hero_image_url || shopData.story_en || "");
    if (shopData.socials && Array.isArray(shopData.socials)) {
      const socMap: Record<string, string> = {};
      shopData.socials.forEach((s: any) => {
        if (s.platform && s.url) socMap[s.platform] = s.url;
      });
      setShopSocials(socMap);
    } else if (shopData.socials && typeof shopData.socials === "object") {
      setShopSocials(shopData.socials);
    }
  }

  async function loadPendingProfileRequest(token: string) {
    try {
      const response = await fetch("/api/portal/save-shop", {
        headers: {
          Authorization: `Bearer ${token}`,
          ...(impersonatedShop ? { "x-target-shop-id": impersonatedShop.id } : {}),
        },
      });
      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.error || "Không thể tải trạng thái yêu cầu hồ sơ.");
      }
      setPendingProfileRequest(data.request || null);
    } catch (err: any) {
      console.error("[portal] Failed to load pending profile request:", err);
      setShopFeedback({
        type: "error",
        text: err.message || "Không thể tải trạng thái yêu cầu hồ sơ.",
      });
    }
  }

  async function handleEnterShopPortal(targetShop: any) {
    if (!targetShop) return;
    setIsLoadingShopPortal(true);
    setAdminFeedback(null);
    setShopFeedback(null);
    try {
      const token = (await getSupabaseToken()) || (typeof localStorage !== "undefined" ? localStorage.getItem("ti_admin_bypass_token") : null) || "dev-token";
      const res = await fetch("/api/portal/me", {
        headers: {
          Authorization: `Bearer ${token}`,
          "x-target-shop-id": targetShop.id,
        },
      });

      if (res.ok) {
        const data = await res.json();
        if (data.success && data.shop) {
          setShop(data.shop);
          populateShopState(data.shop);
          setRole("owner");
          setProducts(data.products || []);
          setProductEditRequests(data.productEditRequests || []);
          setPendingProfileRequest(data.pendingProfileRequest || null);
          setImpersonatedShop(data.shop);
          setActiveView("list");
          setPartnerTab("storefront");
          return;
        }
      }

      // Fallback nếu kết nối backend cục bộ thất bại
      if (supabase) {
        const { data: sData } = await supabase
          .from("shops")
          .select("*")
          .eq("id", targetShop.id)
          .single();
        if (sData) {
          setShop(sData);
          populateShopState(sData);
          setRole("owner");
          const { data: dbProds } = await supabase
            .from("products")
            .select("*, product_images(*)")
            .eq("shop_id", targetShop.id)
            .order("updated_at", { ascending: false });
          if (dbProds) setProducts(dbProds as any);

          const { data: dbEditReqs } = await supabase
            .from("product_edit_requests")
            .select("*, products(id, name_vi, price_vnd, status, category_id, product_images(*))")
            .eq("shop_id", targetShop.id)
            .order("created_at", { ascending: false });
          if (dbEditReqs) setProductEditRequests(dbEditReqs as any);

          const { data: dbSocs } = await supabase
            .from("shop_socials")
            .select("platform, url")
            .eq("shop_id", targetShop.id);
          if (dbSocs) {
            const sm: Record<string, string> = {};
            dbSocs.forEach((s: any) => {
              if (s.platform && s.url) sm[s.platform] = s.url;
            });
            setShopSocials(sm);
          }
          setImpersonatedShop(sData);
          setActiveView("list");
          setPartnerTab("storefront");
        }
      }
    } catch (err: any) {
      console.error("[portal] Failed to enter shop portal:", err);
      setAdminFeedback({
        type: "error",
        text: "Không thể truy cập portal của shop: " + (err.message || "Lỗi máy chủ"),
      });
    } finally {
      setIsLoadingShopPortal(false);
    }
  }

  function handleExitShopPortal() {
    setImpersonatedShop(null);
    loadAdminData();
  }

  async function loadPortalMe(token: string, userObj?: any) {
    try {
      setAuthError(null);
      setSessionToken(token);
      const email = (userObj?.email || currentUser?.email || "").toLowerCase().trim();

      // Super admin / Meta Admin email check
      const isSuperAdminEmail =
        email === "locle30092004@gmail.com" ||
        email === "vinhhung3205@gmail.com" ||
        email === "creativespace.ticoolture@gmail.com";

      // 1. Try Backend API
      try {
        const res = await fetch("/api/portal/me", {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });
        const contentType = res.headers.get("content-type");
        if (res.ok && contentType && contentType.includes("application/json")) {
          const data = await res.json();
          if (data.success) {
            setShop(data.shop);
            populateShopState(data.shop);
            setRole(data.role || "owner");
            setProducts(data.products || []);
            setProductEditRequests(data.productEditRequests || []);
            setPendingProfileRequest(data.pendingProfileRequest || null);
            setIsAdmin(Boolean(data.isAdmin || isSuperAdminEmail));
            if (data.isAdmin || isSuperAdminEmail) {
              await loadAdminData();
            }
            return;
          }
        }
      } catch (e) {
        console.warn("Backend API not reachable locally, querying Supabase directly.");
      }

      // 2. Direct Supabase Query
      if (supabase) {
        const { data: staffMember } = await supabase
          .from("staff_members")
          .select("role, full_name, is_active")
          .eq("email", email)
          .eq("is_active", true)
          .maybeSingle();

        if (staffMember || isSuperAdminEmail) {
          setIsAdmin(true);
          setRole(staffMember?.role || "admin");
          await loadAdminData();
          return;
        }

        // Check existing shop membership
        const { data: shopMember } = await supabase
          .from("shop_members")
          .select("shop_role, shops(*)")
          .eq("user_id", userObj?.id)
          .maybeSingle();

        if (shopMember && shopMember.shops) {
          const shopData = shopMember.shops as any;
          setShop(shopData);
          populateShopState(shopData);
          setRole(shopMember.shop_role);
          setIsAdmin(false);

          // Fetch products of this shop
          const { data: dbProds } = await supabase
            .from("products")
            .select("*, product_images(*)")
            .eq("shop_id", shopData.id)
            .order("updated_at", { ascending: false });
          if (dbProds) setProducts(dbProds as any);

          const { data: dbEditReqs } = await supabase
            .from("product_edit_requests")
            .select("*, products(id, name_vi, price_vnd, status, category_id, product_images(*))")
            .eq("shop_id", shopData.id)
            .order("created_at", { ascending: false });
          if (dbEditReqs) setProductEditRequests(dbEditReqs as any);

          // Fetch socials of this shop
          const { data: dbSocs } = await supabase
            .from("shop_socials")
            .select("platform, url")
            .eq("shop_id", shopData.id);
          if (dbSocs) {
            const sm: Record<string, string> = {};
            dbSocs.forEach((s: any) => {
              if (s.platform && s.url) sm[s.platform] = s.url;
            });
            setShopSocials(sm);
          }
          await loadPendingProfileRequest(token);
          return;
        }

        // Auto-linking: Check if partner has an active invitation by email
        const { data: invite } = await supabase
          .from("shop_invitations")
          .select("id, shop_id, shop_role, status, shops(*)")
          .eq("invited_email", email)
          .eq("status", "pending")
          .maybeSingle();

        if (invite && invite.shops) {
          // 1. Create shop_members row
          await supabase.from("shop_members").insert({
            user_id: userObj.id,
            shop_id: invite.shop_id,
            shop_role: invite.shop_role,
          });

          // 2. Mark invitation accepted
          await supabase
            .from("shop_invitations")
            .update({ status: "accepted", accepted_at: new Date().toISOString() })
            .eq("id", invite.id);

          const shopData = invite.shops as any;
          setShop(shopData);
          populateShopState(shopData);
          setRole(invite.shop_role);
          setIsAdmin(false);
          return;
        }
      }

      // 3. Super Admin bypass
      if (isSuperAdminEmail) {
        setIsAdmin(true);
        setRole("admin");
        await loadAdminData();
        return;
      }

      setAuthError("Email chưa được cấp quyền quản lý shop nào trên Tí Coolture.");
      setShop(null);
      setIsAdmin(false);
    } catch (err: any) {
      setAuthError(err.message || "Lỗi kết nối máy chủ.");
    }
  }

  async function loadAdminData() {
    const token = (await getSupabaseToken()) || (typeof localStorage !== "undefined" ? localStorage.getItem("ti_admin_bypass_token") : null) || "dev-token";

    // 1. Try Backend API first for Reviews & Shops (uses service role key, works on both Localhost & Production)
    let apiReviewsLoaded = false;
    try {
      const res = await fetch("/api/admin/reviews", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        if (data.success) {
          if (Array.isArray(data.products)) setPendingReviews(data.products);
          if (Array.isArray(data.shops)) setAdminShops(data.shops);
          if (Array.isArray(data.productEditRequests)) setProductEditRequests(data.productEditRequests);
          if (typeof data.requireApproval !== "undefined") setRequireApproval(data.requireApproval);
          apiReviewsLoaded = true;
        }
      }
    } catch (e) {
      console.warn("Could not load reviews from /api/admin/reviews:", e);
    }

    // 2. Try Backend API for Partner Requests
    let requests = getInitialRequests();
    let apiRequestsLoaded = false;
    try {
      const res = await fetch("/api/admin/requests", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        if (data.success && Array.isArray(data.requests)) {
          requests = data.requests;
          apiRequestsLoaded = true;
        }
      }
    } catch (e) {
      console.warn("Could not load requests from /api/admin/requests:", e);
    }

    if (!apiRequestsLoaded && supabase) {
      try {
        const { data: dbReqs } = await supabase
          .from("partner_requests")
          .select("*")
          .order("created_at", { ascending: false });
        requests = dbReqs || [];
      } catch (e) {
        console.warn("Could not fetch partner_requests from Supabase:", e);
      }
    }
    setPartnerRequests(requests);

    // 2. Load Invitations
    let invs: ShopInvitation[] = [
      {
        id: "inv-1",
        invited_email: "gommocchan@gmail.com",
        shop_role: "owner",
        status: "accepted",
        created_at: new Date(Date.now() - 86400000 * 2).toISOString(),
        shops: { id: "s-1", name: "Gốm Mộc Chân", slug: "gom-moc-chan" },
      },
      {
        id: "inv-2",
        invited_email: "gaconstudios@gmail.com",
        shop_role: "owner",
        status: "pending",
        created_at: new Date(Date.now() - 86400000 * 1).toISOString(),
        shops: { id: "s-2", name: "Gà con Studios", slug: "ga-con-studios" },
      },
    ];
    if (supabase) {
      try {
        const { data: dbInvs } = await supabase
          .from("shop_invitations")
          .select("id, invited_email, shop_role, status, created_at, shops(id, name, slug)")
          .order("created_at", { ascending: false });
        if (dbInvs && dbInvs.length > 0) {
          invs = dbInvs as any;
        }
      } catch (e) {
        console.warn("Could not fetch shop_invitations from Supabase:", e);
      }
    }
    setInvitations(invs);

    // 3. Load Staff
    let staff: StaffMember[] = [
      {
        user_id: "u-loc",
        email: "locle30092004@gmail.com",
        full_name: "Lộc Lê (Super Admin)",
        role: "admin",
        is_active: true,
      },
      {
        user_id: "u-creative",
        email: "creativespace.ticoolture@gmail.com",
        full_name: "Meta Admin (Creative Space)",
        role: "admin",
        is_active: true,
      },
    ];
    if (supabase) {
      try {
        const { data: dbStaff } = await supabase
          .from("staff_members")
          .select("user_id, email, full_name, role, is_active")
          .order("created_at", { ascending: true });
        if (dbStaff && dbStaff.length > 0) {
          staff = dbStaff as any;
        }
      } catch (e) {
        console.warn("Could not fetch staff_members from Supabase:", e);
      }
    }
    setStaffList(staff);

    // 4. Load Products for Review (Fallback)
    if (!apiReviewsLoaded && supabase) {
      try {
        const { data: revData } = await supabase
          .from("products")
          .select("*, shops(id, name, slug, contact_email), product_images(*), categories(name_vi)")
          .order("created_at", { ascending: false });
        if (revData) {
          setPendingReviews(revData);
        }
      } catch (e) {
        console.warn("Could not fetch products for review from Supabase:", e);
      }
    }

    // 5. Load All Shops & their Products for Admin Visibility Management (Fallback)
    if (!apiReviewsLoaded && supabase) {
      try {
        const { data: dbShops } = await supabase
          .from("shops")
          .select(`
            id,
            name,
            slug,
            status,
            contact_email,
            address,
            area_tag,
            logo_url,
            cover_url,
            created_at,
            products (
              id,
              name_vi,
              price_vnd,
              status,
              category_id,
              product_images (
                id,
                url,
                is_cover
              )
            )
          `)
          .order("created_at", { ascending: false });

        if (dbShops) {
          setAdminShops(dbShops);
        }
      } catch (e) {
        console.warn("Could not fetch shops with products for admin:", e);
      }
    }
  }

  function handleToggleDataMode(mode: DataSourceMode) {
    setDataMode(mode);
    setDataSourceMode(mode);
    setAdminFeedback({
      type: "success",
      text: mode === "real"
        ? "ĐÃ BẬT CHẾ ĐỘ DỮ LIỆU THẬT (Supabase DB). Website chính đang hiển thị các shop và hình ảnh thật đã duyệt!"
        : "ĐÃ BẬT CHẾ ĐỘ DỮ LIỆU DEMO (MOCK 13 SHOP). Website chính đang hiển thị dữ liệu demo mẫu.",
    });
  }

  async function postAdminReviewAction(payload: Record<string, unknown>) {
    const token =
      (await getSupabaseToken()) ||
      (typeof localStorage !== "undefined" ? localStorage.getItem("ti_admin_bypass_token") : null) ||
      "dev-token";
    const response = await fetch("/api/admin/reviews", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    const data = await response.json();
    if (!response.ok || !data.success) {
      throw new Error(data.error || "API quản trị không thể xử lý yêu cầu.");
    }
    return data;
  }

  async function handleToggleApprovalMode(enabled: boolean) {
    setIsUpdatingApprovalMode(true);
    try {
      const data = await postAdminReviewAction({
        action: "toggle_approval_mode",
        enabled,
      });
      setRequireApproval(enabled);
      setAdminFeedback({
        type: "success",
        text: data.message || "Cập nhật chế độ kiểm duyệt thành công.",
      });
    } catch (err: any) {
      setAdminFeedback({
        type: "error",
        text: err.message || "Không thể cập nhật chế độ kiểm duyệt.",
      });
    } finally {
      setIsUpdatingApprovalMode(false);
    }
  }

  async function handleAdminBulkApprove() {
    if (selectedReviewProductIds.length === 0 && selectedReviewEditIds.length === 0) return;
    const totalCount = selectedReviewProductIds.length + selectedReviewEditIds.length;
    const confirmed = window.confirm(
      `Bạn có chắc chắn muốn duyệt và xuất bản đồng loạt ${totalCount} sản phẩm/yêu cầu đã chọn?`
    );
    if (!confirmed) return;

    setIsBulkApproving(true);
    try {
      const data = await postAdminReviewAction({
        action: "bulk_approve",
        productIds: selectedReviewProductIds,
        editRequestIds: selectedReviewEditIds,
      });

      if (selectedReviewProductIds.length > 0) {
        setPendingReviews((prev) =>
          prev.map((p) =>
            selectedReviewProductIds.includes(p.id)
              ? { ...p, status: "published", product_hidden: false }
              : p
          )
        );
      }

      if (selectedReviewEditIds.length > 0) {
        setProductEditRequests((prev) =>
          prev.filter((r) => !selectedReviewEditIds.includes(r.id))
        );
      }

      setSelectedReviewProductIds([]);
      setSelectedReviewEditIds([]);
      setAdminFeedback({
        type: "success",
        text: data.message || `Đã duyệt thành công ${totalCount} mục.`,
      });
    } catch (err: any) {
      setAdminFeedback({
        type: "error",
        text: err.message || "Không thể duyệt hàng loạt.",
      });
    } finally {
      setIsBulkApproving(false);
    }
  }

  async function handleProductEditReview(
    request: any,
    action: "approve_edit" | "reject_edit",
    rejectReason?: string
  ) {
    const productName = request.proposed_data?.name_vi || request.products?.name_vi || "sản phẩm";
    if (action === "approve_edit") {
      if (!window.confirm(`Bạn có chắc muốn duyệt cập nhật "${productName}" và áp dụng lên website?`)) {
        return;
      }
    }

    setIsSubmittingAdmin(true);
    setAdminFeedback(null);
    try {
      await postAdminReviewAction({
        action,
        editRequestId: request.id,
        rejectReason: rejectReason?.trim() || undefined,
      });
      await loadAdminData();
      setAdminFeedback({
        type: "success",
        text: action === "approve_edit"
          ? `Đã duyệt yêu cầu chỉnh sửa "${productName}".`
          : `Đã từ chối yêu cầu chỉnh sửa "${productName}" kèm lý do cho shop.`,
      });
    } catch (err: any) {
      setAdminFeedback({
        type: "error",
        text: "Không thể xử lý yêu cầu chỉnh sửa: " + err.message,
      });
    } finally {
      setIsSubmittingAdmin(false);
    }
  }

  async function handleReviewAction(
    productId: string,
    action: "approve" | "reject",
    productName: string,
    rejectReason?: string
  ) {
    if (action === "approve") {
      if (!window.confirm(`Bạn có chắc muốn DUYỆT và xuất bản sản phẩm "${productName}" lên website chính?`)) {
        return;
      }
    }

    setIsSubmittingAdmin(true);
    setAdminFeedback(null);

    // Sandbox Mode Check
    if (sandboxMode) {
      const newStatus = action === "approve" ? "published" : "rejected";
      setSandboxOverrides({ products: { [productId]: newStatus } });
      setPendingReviews((prev) =>
        prev.map((p) =>
          p.id === productId
            ? { ...p, status: newStatus, reject_reason: rejectReason || null }
            : p
        )
      );
      setAdminFeedback({
        type: "success",
        text: `[SANDBOX LOCAL] Đã ${action === "approve" ? "duyệt" : "từ chối"} thử nghiệm sản phẩm "${productName}" (chỉ lưu trên localhost, không chạm database thật)!`,
      });
      setIsSubmittingAdmin(false);
      return;
    }

    try {
      await postAdminReviewAction({
        productId,
        action,
        rejectReason: rejectReason?.trim() || undefined,
      });
      await loadAdminData();
      setAdminFeedback({
        type: "success",
        text: action === "approve"
          ? `Đã duyệt và xuất bản sản phẩm "${productName}" lên website!`
          : `Đã từ chối xét duyệt sản phẩm "${productName}" kèm lý do cho shop.`,
      });
    } catch (err: any) {
      setAdminFeedback({ type: "error", text: "Lỗi duyệt sản phẩm: " + err.message });
    } finally {
      setIsSubmittingAdmin(false);
    }
    return;

    const token = (await getSupabaseToken()) || "dev-token";

    // 1. Try serverless API
    try {
      const res = await fetch("/api/admin/reviews", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ productId, action }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setPendingReviews((prev) =>
          prev.map((p) => (p.id === productId ? { ...p, status: action === "approve" ? "published" : "rejected" } : p))
        );
        setAdminFeedback({
          type: "success",
          text: action === "approve"
            ? `Đã duyệt và xuất bản sản phẩm "${productName}" lên website!`
            : `Đã từ chối xét duyệt sản phẩm "${productName}".`,
        });
        setIsSubmittingAdmin(false);
        return;
      }
    } catch (e) {
      console.warn("Backend API not reachable locally, trying direct Supabase:", e);
    }

    // 2. Direct Supabase
    if (supabase) {
      try {
        const newStatus = action === "approve" ? "published" : "rejected";
        const nowIso = new Date().toISOString();
        const { error: prodErr } = await supabase
          .from("products")
          .update({
            status: newStatus,
            published_at: action === "approve" ? nowIso : null,
            updated_at: nowIso,
          })
          .eq("id", productId);

        if (prodErr) throw prodErr;

        if (action === "approve") {
          const prod = pendingReviews.find((p) => p.id === productId);
          if (prod?.shop_id) {
            await supabase.from("shops").update({ status: "published", updated_at: nowIso }).eq("id", prod.shop_id);
          }
        }

        setPendingReviews((prev) =>
          prev.map((p) => (p.id === productId ? { ...p, status: newStatus } : p))
        );
        setAdminFeedback({
          type: "success",
          text: action === "approve"
            ? `Đã duyệt và xuất bản sản phẩm "${productName}" lên website!`
            : `Đã từ chối xét duyệt sản phẩm "${productName}".`,
        });
      } catch (err: any) {
        setAdminFeedback({ type: "error", text: "Lỗi duyệt sản phẩm: " + err.message });
      }
    }

    setIsSubmittingAdmin(false);
  }

  // Shop visibility is independent from each product's own visibility flag.
  async function handleToggleShopStatus(shopId: string, currentStatus: string, shopName: string) {
    const isCurrentlyPublished = currentStatus === "published";
    const newStatus = isCurrentlyPublished ? "hidden" : "published";

    const confirmMsg = isCurrentlyPublished
      ? `Bạn có chắc muốn ẨN shop "${shopName}"?\nThao tác này sẽ tự động ẨN TOÀN BỘ sản phẩm của shop trên website chính.`
      : `Bạn có chắc muốn HIỂN THỊ lại shop "${shopName}" trên website chính?`;

    if (!window.confirm(confirmMsg)) return;

    setIsSubmittingAdmin(true);
    setAdminFeedback(null);

    if (sandboxMode) {
      setSandboxOverrides({ shops: { [shopId]: newStatus as any } });
      setAdminShops((prev) =>
        prev.map((s) => {
          if (s.id !== shopId) return s;
          const updatedProds = (s.products || []).map((p: any) => ({
            ...p,
            shop_hidden: newStatus === "hidden",
          }));
          return { ...s, status: newStatus, products: updatedProds };
        })
      );
      setPendingReviews((prev) =>
        prev.map((p) => {
          if (p.shop_id === shopId) {
            return { ...p, shop_hidden: newStatus === "hidden" };
          }
          return p;
        })
      );
      setAdminFeedback({
        type: "success",
        text: isCurrentlyPublished
          ? `[SANDBOX LOCAL] Đã ẩn shop "${shopName}" trên localhost!`
          : `[SANDBOX LOCAL] Đã mở hiển thị shop "${shopName}" trên localhost!`,
      });
      setIsSubmittingAdmin(false);
      return;
    }

    try {
      await postAdminReviewAction({ action: "toggle_shop", shopId, visible: !isCurrentlyPublished });
      await loadAdminData();
      setAdminFeedback({
        type: "success",
        text: isCurrentlyPublished
          ? `Đã ẩn shop "${shopName}" khỏi website!`
          : `Đã mở hiển thị lại shop "${shopName}" trên website!`,
      });
    } catch (err: any) {
      setAdminFeedback({
        type: "error",
        text: "Lỗi cập nhật trạng thái shop: " + err.message,
      });
    } finally {
      setIsSubmittingAdmin(false);
    }
    return;

    try {
      const now = new Date().toISOString();
      if (supabase) {
        // 1. Update shop status
        const { error: sErr } = await supabase
          .from("shops")
          .update({ status: newStatus, updated_at: now })
          .eq("id", shopId);
        if (sErr) throw sErr;

        // 2. If hiding shop, hide ALL products of this shop!
        if (newStatus === "hidden") {
          const { error: pErr } = await supabase
            .from("products")
            .update({ status: "hidden", updated_at: now })
            .eq("shop_id", shopId);
          if (pErr) throw pErr;
        }
      }

      // Update local admin state
      setAdminShops((prev) =>
        prev.map((s) => {
          if (s.id !== shopId) return s;
          const updatedProds =
            newStatus === "hidden"
              ? (s.products || []).map((p: any) => ({ ...p, status: "hidden" }))
              : s.products;
          return { ...s, status: newStatus, products: updatedProds };
        })
      );

      // Also update pendingReviews
      setPendingReviews((prev) =>
        prev.map((p) => {
          if (p.shop_id === shopId && newStatus === "hidden") {
            return { ...p, status: "hidden" };
          }
          return p;
        })
      );

      setAdminFeedback({
        type: "success",
        text: isCurrentlyPublished
          ? `Đã ẩn shop "${shopName}" và toàn bộ sản phẩm của shop khỏi website!`
          : `Đã mở hiển thị lại shop "${shopName}" trên website chính!`,
      });
    } catch (err: any) {
      setAdminFeedback({
        type: "error",
        text: "Lỗi cập nhật trạng thái shop: " + (err.message || ""),
      });
    } finally {
      setIsSubmittingAdmin(false);
    }
  }

  // Admin Action: Toggle Show/Hide Individual Product
  async function handleToggleProductStatus(productId: string, isProductHidden: boolean, productName: string) {
    const newStatus = isProductHidden ? "published" : "hidden";

    const confirmMsg = isProductHidden
      ? `Bạn có chắc muốn bật hiển thị riêng cho sản phẩm "${productName}"? Sản phẩm vẫn ẩn nếu shop đang bị ẩn.`
      : `Bạn có chắc muốn ẨN riêng sản phẩm "${productName}" khỏi website chính?`;

    if (!window.confirm(confirmMsg)) return;

    setIsSubmittingAdmin(true);
    setAdminFeedback(null);

    if (sandboxMode) {
      setSandboxOverrides({ products: { [productId]: newStatus as any } });
      setPendingReviews((prev) =>
        prev.map((p) => (p.id === productId ? { ...p, product_hidden: !isProductHidden } : p))
      );
      setAdminShops((prev) =>
        prev.map((s) => ({
          ...s,
          products: (s.products || []).map((p: any) =>
            p.id === productId ? { ...p, product_hidden: !isProductHidden } : p
          ),
        }))
      );
      setAdminFeedback({
        type: "success",
        text: isProductHidden
          ? `[SANDBOX LOCAL] Đã bật hiển thị riêng cho sản phẩm "${productName}"!`
          : `[SANDBOX LOCAL] Đã ẩn riêng sản phẩm "${productName}" trên localhost!`,
      });
      setIsSubmittingAdmin(false);
      return;
    }

    try {
      await postAdminReviewAction({ action: "toggle_product", productId, visible: isProductHidden });
      await loadAdminData();
      setAdminFeedback({
        type: "success",
        text: isProductHidden
          ? `Đã bật hiển thị riêng cho sản phẩm "${productName}". Sản phẩm vẫn chịu trạng thái ẩn của shop.`
          : `Đã ẩn riêng sản phẩm "${productName}" khỏi website!`,
      });
    } catch (err: any) {
      setAdminFeedback({
        type: "error",
        text: "Lỗi cập nhật trạng thái sản phẩm: " + err.message,
      });
    } finally {
      setIsSubmittingAdmin(false);
    }
    return;

    try {
      const now = new Date().toISOString();
      if (supabase) {
        const { error: pErr } = await supabase
          .from("products")
          .update({
            status: newStatus,
            published_at: newStatus === "published" ? now : null,
            updated_at: now,
          })
          .eq("id", productId);
        if (pErr) throw pErr;
      }

      // Update pendingReviews list
      setPendingReviews((prev) =>
        prev.map((p) => (p.id === productId ? { ...p, status: newStatus } : p))
      );

      // Update adminShops list
      setAdminShops((prev) =>
        prev.map((s) => ({
          ...s,
          products: (s.products || []).map((p: any) =>
            p.id === productId ? { ...p, status: newStatus } : p
          ),
        }))
      );

      setAdminFeedback({
        type: "success",
        text: !isProductHidden
          ? `Đã ẩn sản phẩm "${productName}" khỏi website!`
          : `Đã hiển thị sản phẩm "${productName}" lên website!`,
      });
    } catch (err: any) {
      setAdminFeedback({
        type: "error",
        text: "Lỗi cập nhật trạng thái sản phẩm: " + (err.message || ""),
      });
    } finally {
      setIsSubmittingAdmin(false);
    }
  }

  const visibleReviewProducts = reviewFilter === "edit_requests"
    ? productEditRequests.map((request) => ({
        ...request.products,
        ...request.proposed_data,
        id: request.product_id,
        status: "pending_edit",
        review_request_id: request.id,
        product_images: (request.proposed_data?.images || []).map((image: any, index: number) => ({
          ...image,
          id: `edit-${request.id}-${index}`,
          is_cover: image.is_cover ?? index === 0,
          url: image.url,
        })),
        original_product: request.products,
      }))
    : pendingReviews.filter((product) =>
        reviewFilter === "all" ? true : product.status === reviewFilter
      );

  // Handle Google Login
  async function handleGoogleLogin() {
    setAuthError(null);
    try {
      if (isSupabaseConfigured) {
        await signInWithGoogle();
      } else {
        setAuthError("Chưa có biến môi trường VITE_SUPABASE_URL trong .env.local.");
      }
    } catch (err: any) {
      setAuthError(err.message || "Lỗi khi kích hoạt Google OAuth.");
    }
  }

  async function handleBypassLogin(tokenInput?: string) {
    const input = (tokenInput || bypassToken || "").trim();
    const validAdminToken = import.meta.env.VITE_ADMIN_TOKEN;

    if (!validAdminToken || input !== validAdminToken) {
      setAuthError("Admin Token không chính xác. Vui lòng kiểm tra biến ADMIN_TOKEN trong .env.local.");
      return;
    }

    localStorage.setItem("ti_admin_bypass_token", validAdminToken);
    const adminUser: any = {
      id: "00000000-0000-0000-0000-000000000001",
      email: "admin@ti-coolture.local",
      user_metadata: { full_name: "Super Admin (Bypass)" },
    };
    setCurrentUser(adminUser);
    setIsAdmin(true);
    setRole("admin");
    setAuthError(null);
    await loadAdminData();
  }

  async function handleLogout() {
    if (typeof localStorage !== "undefined") {
      localStorage.removeItem("ti_admin_bypass_token");
    }
    await signOut();
    setCurrentUser(null);
    setShop(null);
    setIsAdmin(false);
    setProducts([]);
    setAuthError(null);
  }

  // Admin Action: Approve Partner Request from Main Website (Enforcing 1 Gmail = 1 Role)
  async function handleApproveRequest(reqItem: PartnerRequest) {
    const email = reqItem.applicant_email.toLowerCase().trim();
    const isProfileUpdate = Boolean(parseProfileUpdateRequest(reqItem.notes));

    if (!isProfileUpdate) {
      // Check 1 Gmail = 1 Role: Không được là Admin
      if (staffList.some((s) => s.email.toLowerCase() === email && s.is_active)) {
        setAdminFeedback({
          type: "error",
          text: `Email ${email} đã được đăng ký vai trò Ban Quản Trị (Admin). Mỗi tài khoản Gmail chỉ được đăng ký duy nhất 1 vai trò!`,
        });
        return;
      }

      // Check 1 Gmail = 1 Shop
      if (invitations.some((inv) => inv.invited_email.toLowerCase() === email && inv.status !== "revoked")) {
        setAdminFeedback({
          type: "error",
          text: `Email ${email} đã được cấp quyền quản lý cho một shop khác. Mỗi tài khoản Gmail chỉ được mở 1 shop duy nhất theo quy định!`,
        });
        return;
      }
    }

    setIsSubmittingAdmin(true);
    setAdminFeedback(null);

    if (sandboxMode) {
      setPartnerRequests((prev) =>
        prev.map((r) => (r.id === reqItem.id ? { ...r, status: "approved" } : r))
      );
      setAdminFeedback({
        type: "success",
        text: isProfileUpdate
          ? `[SANDBOX LOCAL] Đã duyệt thử nghiệm cập nhật hồ sơ "${reqItem.shop_name}".`
          : `[SANDBOX LOCAL] Đã duyệt thử nghiệm yêu cầu "${reqItem.shop_name}" (chỉ lưu trên localhost, không thay đổi database thật)!`,
      });
      setIsSubmittingAdmin(false);
      return;
    }

    const token = (await getSupabaseToken()) || "dev-token";

    // 1. Try Backend API
    let adminRequestError: string | null = null;
    try {
      const res = await fetch("/api/admin/requests", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          requestId: reqItem.id,
          action: "approve",
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "API quản trị không thể xử lý yêu cầu.");
      }
      if (data.success) {
        setPartnerRequests((prev) =>
          prev.map((r) => (r.id === reqItem.id ? { ...r, status: "approved" } : r))
        );
        await loadAdminData();
        setAdminFeedback({
          type: "success",
          text: data.message || (isProfileUpdate
            ? `Đã duyệt cập nhật hồ sơ shop "${reqItem.shop_name}".`
            : `Đã duyệt và cấp quyền mở shop "${reqItem.shop_name}" cho ${email} thành công!`),
        });
        setIsSubmittingAdmin(false);
        return;
      }
    } catch (e) {
      adminRequestError = e instanceof Error ? e.message : "API quản trị không phản hồi.";
      console.warn("Backend API not reachable, falling back to direct Supabase or local state:", e);
    }

    if (isProfileUpdate) {
      setAdminFeedback({
        type: "error",
        text: "Không thể duyệt cập nhật hồ sơ: " + (adminRequestError || "API quản trị không phản hồi."),
      });
      setIsSubmittingAdmin(false);
      return;
    }

    // 2. Direct Supabase
    if (supabase) {
      try {
        const slug = slugify(reqItem.shop_name) + "-" + Math.random().toString(36).substring(2, 6);
        const { data: newShop } = await supabase
          .from("shops")
          .insert({
            name: reqItem.shop_name.trim(),
            slug,
            contact_email: email,
            story_vi: reqItem.description,
            status: "published",
          })
          .select("id, name, slug")
          .single();

        if (newShop) {
          const { data: newInv } = await supabase
            .from("shop_invitations")
            .insert({
              shop_id: newShop.id,
              invited_email: email,
              shop_role: "owner",
              status: "pending",
            })
            .select("id, invited_email, shop_role, status, created_at")
            .single();

          await supabase
            .from("partner_requests")
            .update({ status: "approved", reviewed_at: new Date().toISOString() })
            .eq("id", reqItem.id);

          setPartnerRequests((prev) =>
            prev.map((r) => (r.id === reqItem.id ? { ...r, status: "approved" } : r))
          );
          if (newInv) {
            setInvitations((prev) => [{ ...newInv, shops: newShop }, ...prev]);
          }
          setAdminFeedback({
            type: "success",
            text: `Đã duyệt yêu cầu và cấp quyền mở shop "${reqItem.shop_name}" cho ${email} (1 Gmail = 1 Shop)!`,
          });
          setIsSubmittingAdmin(false);
          return;
        }
      } catch (err: any) {
        console.warn("Direct Supabase approve error:", err);
      }
    }

    // 3. Local fallback
    setPartnerRequests((prev) =>
      prev.map((r) => (r.id === reqItem.id ? { ...r, status: "approved" } : r))
    );
    setInvitations((prev) => [
      {
        id: `inv-${Date.now()}`,
        invited_email: email,
        shop_role: "owner",
        status: "pending",
        created_at: new Date().toISOString(),
        shops: {
          id: `shop-${Date.now()}`,
          name: reqItem.shop_name.trim(),
          slug: slugify(reqItem.shop_name),
        },
      },
      ...prev,
    ]);
    setAdminFeedback({
      type: "success",
      text: `Đã duyệt yêu cầu và cấp quyền mở shop "${reqItem.shop_name}" cho ${email} (1 Gmail = 1 Shop)!`,
    });
    setIsSubmittingAdmin(false);
  }

  // Admin Action: Reject Partner Request
  async function handleRejectRequest(reqItem: PartnerRequest) {
    const isProfileUpdate = Boolean(parseProfileUpdateRequest(reqItem.notes));
    if (!window.confirm(
      isProfileUpdate
        ? `Bạn có chắc muốn từ chối cập nhật hồ sơ của "${reqItem.shop_name}"?`
        : `Bạn có chắc chắn muốn từ chối yêu cầu mở shop của "${reqItem.shop_name}"?`
    )) return;

    if (sandboxMode) {
      setPartnerRequests((prev) =>
        prev.map((request) =>
          request.id === reqItem.id ? { ...request, status: "rejected" } : request
        )
      );
      setAdminFeedback({
        type: "success",
        text: `[SANDBOX LOCAL] Đã từ chối thử nghiệm yêu cầu "${reqItem.shop_name}".`,
      });
      return;
    }

    setIsSubmittingAdmin(true);
    setAdminFeedback(null);
    try {
      const token = (await getSupabaseToken()) || "dev-token";
      const response = await fetch("/api/admin/requests", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ requestId: reqItem.id, action: "reject" }),
      });
      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.error || "Không thể từ chối yêu cầu.");
      }

      setPartnerRequests((prev) =>
        prev.map((r) => (r.id === reqItem.id ? { ...r, status: "rejected" } : r))
      );
      await loadAdminData();
      setAdminFeedback({ type: "success", text: data.message });
    } catch (err: any) {
      setAdminFeedback({
        type: "error",
        text: err.message || "Không thể từ chối yêu cầu.",
      });
    } finally {
      setIsSubmittingAdmin(false);
    }
  }

  // Admin Action: Grant Shop Permission to Gmail (1 Gmail = 1 Shop)
  async function handleGrantShop(e: React.FormEvent) {
    e.preventDefault();
    if (!newShopEmail.trim() || !newShopName.trim()) {
      setAdminFeedback({ type: "error", text: "Vui lòng nhập đầy đủ Email và Tên shop." });
      return;
    }

    const email = newShopEmail.toLowerCase().trim();

    // Check 1 Gmail = 1 Role: Không được là Admin
    if (staffList.some((s) => s.email.toLowerCase() === email && s.is_active)) {
      setAdminFeedback({
        type: "error",
        text: `Email ${email} đã được đăng ký vai trò Ban Quản Trị (Admin). Mỗi tài khoản Gmail chỉ được đăng ký duy nhất 1 vai trò!`,
      });
      return;
    }

    // Check 1 Gmail = 1 Shop rule locally
    if (invitations.some((inv) => inv.invited_email.toLowerCase() === email && inv.status !== "revoked")) {
      setAdminFeedback({
        type: "error",
        text: `Email ${email} đã được cấp quyền mở shop. Mỗi tài khoản Gmail chỉ được mở 1 shop duy nhất theo quy định!`,
      });
      return;
    }

    setIsSubmittingAdmin(true);
    setAdminFeedback(null);

    const token = (await getSupabaseToken()) || "dev-token";

    // 1. Try Backend API
    try {
      const res = await fetch("/api/admin/portal/invite", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          email,
          shopName: newShopName.trim(),
          role: "owner",
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setAdminFeedback({ type: "success", text: `Đã cấp quyền shop "${newShopName}" cho ${email} thành công!` });
        setNewShopEmail("");
        setNewShopName("");
        await loadAdminData();
        setIsSubmittingAdmin(false);
        return;
      }
    } catch (err: any) {
      console.warn("Backend API not reachable, falling back to direct Supabase or local state:", err);
    }

    // 2. Direct Supabase
    if (supabase) {
      try {
        const slug = slugify(newShopName) + "-" + Math.random().toString(36).substring(2, 6);
        const { data: newShop } = await supabase
          .from("shops")
          .insert({
            name: newShopName.trim(),
            slug,
            contact_email: email,
            status: "published",
          })
          .select("id, name, slug")
          .single();

        if (newShop) {
          const { data: newInv } = await supabase
            .from("shop_invitations")
            .insert({
              shop_id: newShop.id,
              invited_email: email,
              shop_role: "owner",
              status: "pending",
            })
            .select("id, invited_email, shop_role, status, created_at")
            .single();

          if (newInv) {
            setInvitations((prev) => [{ ...newInv, shops: newShop }, ...prev]);
          }
          setAdminFeedback({
            type: "success",
            text: `Đã cấp quyền shop "${newShopName}" cho ${email} (1 Gmail = 1 Shop)!`,
          });
          setNewShopEmail("");
          setNewShopName("");
          setIsSubmittingAdmin(false);
          return;
        }
      } catch (e) {
        console.warn("Direct Supabase grant shop error:", e);
      }
    }

    // 3. Local state fallback
    setInvitations((prev) => [
      {
        id: `inv-${Date.now()}`,
        invited_email: email,
        shop_role: "owner",
        status: "pending",
        created_at: new Date().toISOString(),
        shops: {
          id: `shop-${Date.now()}`,
          name: newShopName.trim(),
          slug: slugify(newShopName),
        },
      },
      ...prev,
    ]);
    setAdminFeedback({
      type: "success",
      text: `Đã cấp quyền shop "${newShopName}" cho ${email} (1 Gmail = 1 Shop)!`,
    });
    setNewShopEmail("");
    setNewShopName("");
    setIsSubmittingAdmin(false);
  }

  // Admin Action: Revoke Shop Permission
  async function handleRevokeShop(inviteId: string, email: string) {
    if (!window.confirm(`Bạn có chắc chắn muốn thu hồi quyền mở shop của ${email}?`)) return;

    const token = (await getSupabaseToken()) || "dev-token";
    try {
      await fetch("/api/admin/portal/invite", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ action: "revoke", inviteId, email }),
      });
    } catch (e) {
      console.warn("Revoke API fallback:", e);
    }

    if (supabase) {
      try {
        await supabase
          .from("shop_invitations")
          .update({ status: "revoked" })
          .eq("id", inviteId);
      } catch (e) {}
    }

    setInvitations((prev) =>
      prev.map((inv) => (inv.id === inviteId ? { ...inv, status: "revoked" } : inv))
    );
    setAdminFeedback({ type: "success", text: `Đã thu hồi quyền shop của ${email}.` });
  }

  // Admin Action: Resend Portal Link Email
  async function handleResendEmail(email: string, requestId?: string) {
    setIsSubmittingAdmin(true);
    setAdminFeedback(null);
    try {
      const token = (await getSupabaseToken()) || "dev-token";
      const url = requestId ? "/api/admin/requests" : "/api/admin/portal/invite";
      const payload = requestId
        ? { requestId, action: "resend_email" }
        : { action: "resend_email", email };

      const res = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || data.message || "Gửi email thất bại.");
      }
      setAdminFeedback({
        type: "success",
        text: data.message || `Đã gửi lại link Portal tới ${email}!`,
      });
    } catch (e: any) {
      setAdminFeedback({
        type: "error",
        text: "Lỗi gửi email: " + (e.message || "Không thể gửi email."),
      });
    } finally {
      setIsSubmittingAdmin(false);
    }
  }

  // Admin Action: Add New Admin / Staff
  async function handleAddStaff(e: React.FormEvent) {
    e.preventDefault();
    if (!newStaffEmail.trim()) {
      setAdminFeedback({ type: "error", text: "Vui lòng nhập Email Google cần cấp quyền admin." });
      return;
    }

    const email = newStaffEmail.toLowerCase().trim();

    // Check 1 Gmail = 1 Role: Không được là Shop
    if (invitations.some((inv) => inv.invited_email.toLowerCase() === email && inv.status !== "revoked")) {
      setAdminFeedback({
        type: "error",
        text: `Email ${email} đã được đăng ký vai trò Đối tác Shop. Mỗi tài khoản Gmail chỉ được đăng ký duy nhất 1 vai trò!`,
      });
      return;
    }

    setIsSubmittingAdmin(true);
    setAdminFeedback(null);

    const token = (await getSupabaseToken()) || "dev-token";

    // 1. Try Backend API
    try {
      const res = await fetch("/api/admin/staff", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          email,
          role: newStaffRole,
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setAdminFeedback({ type: "success", text: `Đã cấp quyền ${newStaffRole} cho ${email}!` });
        setNewStaffEmail("");
        await loadAdminData();
        setIsSubmittingAdmin(false);
        return;
      }
    } catch (err: any) {
      console.warn("Backend API not reachable, falling back to direct Supabase or local state:", err);
    }

    // 2. Direct Supabase
    if (supabase) {
      try {
        const { error } = await supabase
          .from("staff_members")
          .upsert(
            {
              email,
              full_name: email.split("@")[0],
              role: newStaffRole,
              is_active: true,
            },
            { onConflict: "email" }
          );

        if (!error) {
          setStaffList((prev) => {
            const exists = prev.some((s) => s.email.toLowerCase() === email);
            if (exists) {
              return prev.map((s) => (s.email.toLowerCase() === email ? { ...s, role: newStaffRole, is_active: true } : s));
            }
            return [
              ...prev,
              {
                user_id: "",
                email,
                full_name: email.split("@")[0],
                role: newStaffRole,
                is_active: true,
              },
            ];
          });
          setAdminFeedback({ type: "success", text: `Đã cấp quyền ${newStaffRole} cho ${email} thành công!` });
          setNewStaffEmail("");
          setIsSubmittingAdmin(false);
          return;
        }
      } catch (e) {
        console.warn("Direct Supabase add staff error:", e);
      }
    }

    // 3. Local state fallback
    setStaffList((prev) => [
      ...prev,
      {
        user_id: `u-${Date.now()}`,
        email,
        full_name: email.split("@")[0],
        role: newStaffRole,
        is_active: true,
      },
    ]);
    setAdminFeedback({ type: "success", text: `Đã cấp quyền ${newStaffRole} cho ${email} thành công!` });
    setNewStaffEmail("");
    setIsSubmittingAdmin(false);
  }

  // Admin Action: Revoke Admin / Staff Privileges
  async function handleRevokeStaff(targetEmail: string) {
    if (targetEmail.toLowerCase() === currentUser?.email?.toLowerCase()) {
      alert("Không thể tự tước quyền admin của chính mình!");
      return;
    }

    if (!window.confirm(`Bạn có chắc chắn muốn tước quyền admin của ${targetEmail}?`)) return;

    const token = (await getSupabaseToken()) || "dev-token";
    try {
      await fetch("/api/admin/staff", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ action: "revoke", targetEmail }),
      });
    } catch (e) {
      console.warn("Revoke staff API fallback:", e);
    }

    if (supabase) {
      try {
        await supabase
          .from("staff_members")
          .update({ is_active: false })
          .eq("email", targetEmail.toLowerCase().trim());
      } catch (e) {}
    }

    setStaffList((prev) => prev.filter((s) => s.email.toLowerCase() !== targetEmail.toLowerCase()));
    setAdminFeedback({ type: "success", text: `Đã tước quyền quản trị của ${targetEmail}.` });
  }

  // Reset & Open Form
  function openCreateForm() {
    setEditingProductId(null);
    setNameVi("");
    setNameEn("");
    setCategoryId("do-gom");
    setPriceVnd("");
    setMaterial("");
    setDimensions("");
    setShortDescVi("");
    setStoryVi("");
    setImages([]);
    setFormFeedback(null);
    setActiveView("edit");
  }

  // Open Form for Editing
  function openEditForm(prod: PortalProduct) {
    setEditingProductId(prod.id);
    setNameVi(prod.name_vi);
    setNameEn(prod.name_en || "");
    const matched = findCategory(prod.category_id || (prod as any).categorySlug || (prod as any).category);
    setCategoryId(matched ? matched.slug : "do-gom");
    setPriceVnd(typeof prod.price_vnd === "number" ? prod.price_vnd : "");
    const matVal = prod.material || (Array.isArray(prod.variants) ? prod.variants.find((v: any) => v.type === "material")?.value : "") || "";
    setMaterial(matVal);
    setDimensions(prod.dimensions || "");
    setShortDescVi(prod.short_desc_vi || "");
    setStoryVi(prod.story_vi || "");
    setImages(
      (prod.product_images || []).map((img, idx) => ({
        id: img.id || `img-${idx}`,
        url: img.url,
        isCover: img.is_cover,
        sortOrder: img.sort_order,
        altVi: img.alt_vi,
        previewUrl: resolveImageUrl(img.url),
      }))
    );
    setFormFeedback(null);
    setActiveView("edit");
  }

  // Open Edit Form pre-filled from an Edit Request's proposed_data
  function openEditRequestForm(reqItem: any) {
    const proposal = reqItem.proposed_data || {};
    setEditingProductId(reqItem.product_id);
    setNameVi(proposal.name_vi || "");
    setNameEn(proposal.name_en || "");
    const matched = findCategory(proposal.category_id);
    setCategoryId(matched ? matched.slug : "do-gom");
    setPriceVnd(typeof proposal.price_vnd === "number" ? proposal.price_vnd : "");
    const matVal = (Array.isArray(proposal.variants) ? proposal.variants.find((v: any) => v.type === "material")?.value : "") || "";
    setMaterial(matVal);
    setDimensions(proposal.dimensions || "");
    setShortDescVi(proposal.short_desc_vi || "");
    setStoryVi(proposal.story_vi || "");
    setImages(
      (proposal.images || []).map((img: any, idx: number) => ({
        id: `prop-img-${idx}`,
        url: img.url,
        isCover: img.is_cover || idx === 0,
        sortOrder: typeof img.sort_order === "number" ? img.sort_order : idx,
        altVi: img.alt_vi || proposal.name_vi || "Sản phẩm",
        previewUrl: resolveImageUrl(img.url),
      }))
    );
    setFormFeedback(null);
    setActiveView("edit");
    setPartnerTab("products");
  }

  // Preview an Edit Request in Product Detail modal
  function previewEditRequest(reqItem: any) {
    openEditRequestForm(reqItem);
    setPreviewModal("product");
  }

  // Shop Partner Action: Toggle Show/Hide Product
  async function handleShopToggleProductVisibility(productId: string, currentHidden: boolean, prodName: string) {
    const targetHidden = !currentHidden;
    const confirmMsg = targetHidden
      ? `Bạn có chắc muốn ẨN sản phẩm "${prodName}" khỏi website chính? Khách hàng sẽ không nhìn thấy sản phẩm này trên catalogue nữa.`
      : `Bạn có chắc muốn HIỂN THỊ lại sản phẩm "${prodName}" trên website chính?`;

    if (!window.confirm(confirmMsg)) return;

    setIsTogglingVisibility(productId);
    // Optimistic UI update
    setProducts((prev) =>
      prev.map((p) => (p.id === productId ? { ...p, product_hidden: targetHidden } : p))
    );

    const token = (await getSupabaseToken()) || "dev-token";
    try {
      const res = await fetch("/api/portal/product-actions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
          ...(impersonatedShop ? { "x-target-shop-id": impersonatedShop.id } : {}),
        },
        body: JSON.stringify({ action: "toggle_visibility", productId, hidden: targetHidden }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Không thể cập nhật trạng thái hiển thị.");
      }
    } catch (err: any) {
      console.warn("API toggle failed, falling back to direct Supabase:", err);
      if (supabase) {
        await supabase
          .from("products")
          .update({ product_hidden: targetHidden, updated_at: new Date().toISOString() })
          .eq("id", productId);
      }
    } finally {
      setIsTogglingVisibility(null);
    }
  }

  // Shop Partner Action: Toggle Out of Stock Status (Còn hàng / Tạm hết hàng)
  async function handleShopToggleStock(productId: string, currentOutOfStock: boolean, prodName: string) {
    const targetOutOfStock = !currentOutOfStock;
    const confirmMsg = targetOutOfStock
      ? `Đánh dấu sản phẩm "${prodName}" là TẠM HẾT HÀNG?\nSản phẩm vẫn hiển thị trên catalogue nhưng sẽ gắn nhãn hết hàng và đổi nút nhắn shop để hỏi.`
      : `Đánh dấu sản phẩm "${prodName}" là CÒN HÀNG?`;

    if (!window.confirm(confirmMsg)) return;

    setIsTogglingStock(productId);
    // Optimistic UI update
    setProducts((prev) =>
      prev.map((p) => (p.id === productId ? { ...p, is_out_of_stock: targetOutOfStock } : p))
    );

    const token = (await getSupabaseToken()) || "dev-token";
    try {
      const res = await fetch("/api/portal/product-actions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
          ...(impersonatedShop ? { "x-target-shop-id": impersonatedShop.id } : {}),
        },
        body: JSON.stringify({ action: "toggle_stock", productId, isOutOfStock: targetOutOfStock }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Không thể cập nhật trạng thái kho hàng.");
      }
      invalidateClientCache("products");
    } catch (err: any) {
      console.warn("API toggle stock failed, falling back to direct Supabase:", err);
      // Rollback optimistic update
      setProducts((prev) =>
        prev.map((p) => (p.id === productId ? { ...p, is_out_of_stock: currentOutOfStock } : p))
      );
      if (supabase) {
        try {
          await supabase
            .from("products")
            .update({ is_out_of_stock: targetOutOfStock, updated_at: new Date().toISOString() })
            .eq("id", productId);
          setProducts((prev) =>
            prev.map((p) => (p.id === productId ? { ...p, is_out_of_stock: targetOutOfStock } : p))
          );
          invalidateClientCache("products");
        } catch (dbErr: any) {
          alert("Lỗi khi cập nhật trạng thái kho: " + (dbErr.message || ""));
        }
      } else {
        alert("Lỗi khi cập nhật trạng thái kho: " + (err.message || ""));
      }
    } finally {
      setIsTogglingStock(null);
    }
  }

  // Shop Partner Action: Cancel / Withdraw Edit Request
  async function handleCancelEditRequest(requestId: string, prodName: string) {
    const confirmMsg = `Bạn có chắc muốn THU HỒI yêu cầu chỉnh sửa cho sản phẩm "${prodName}"? Dữ liệu đề xuất chưa được duyệt này sẽ bị xóa.`;
    if (!window.confirm(confirmMsg)) return;

    const token = (await getSupabaseToken()) || "dev-token";
    try {
      const res = await fetch("/api/portal/product-actions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
          ...(impersonatedShop ? { "x-target-shop-id": impersonatedShop.id } : {}),
        },
        body: JSON.stringify({ action: "cancel_edit_request", requestId }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Không thể thu hồi yêu cầu.");
      }
      setProductEditRequests((prev) => prev.filter((r) => r.id !== requestId));
    } catch (err: any) {
      alert("Lỗi khi thu hồi yêu cầu: " + (err.message || ""));
    }
  }

  // Shop Partner Action: Cancel / Withdraw New Product Upload Request (Thu hồi đăng sản phẩm mới chờ duyệt)
  const [isCancellingUpload, setIsCancellingUpload] = useState<string | null>(null);

  async function handleCancelUploadRequest(productId: string, prodName: string) {
    const confirmMsg = `Bạn có chắc muốn THU HỒI yêu cầu đăng sản phẩm "${prodName}"? Sản phẩm sẽ được chuyển về trạng thái Bản nháp để bạn có thể tiếp tục chỉnh sửa.`;
    if (!window.confirm(confirmMsg)) return;

    setIsCancellingUpload(productId);
    const token = (await getSupabaseToken()) || "dev-token";
    try {
      const res = await fetch("/api/portal/product-actions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
          ...(impersonatedShop ? { "x-target-shop-id": impersonatedShop.id } : {}),
        },
        body: JSON.stringify({ action: "cancel_upload_request", productId }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Không thể thu hồi yêu cầu đăng sản phẩm.");
      }

      setProducts((prev) =>
        prev.map((p) => (p.id === productId ? { ...p, status: "draft" } : p))
      );
      setFormFeedback({
        type: "success",
        text: `Đã thu hồi yêu cầu đăng sản phẩm "${prodName}". Sản phẩm hiện đã chuyển về bản nháp.`,
      });
    } catch (err: any) {
      alert("Lỗi khi thu hồi yêu cầu: " + (err.message || ""));
    } finally {
      setIsCancellingUpload(null);
    }
  }

  // Shop Profile Save Handler
  async function handleSaveShopProfile() {
    if (!shopName.trim()) {
      setShopFeedback({ type: "error", text: "Vui lòng nhập tên shop." });
      return;
    }

    setIsSavingShop(true);
    setShopFeedback(null);
    const token = (await getSupabaseToken()) || "dev-token";

    const payload = {
      name: shopName.trim(),
      taglineVi: shopTaglineVi.trim(),
      storyVi: shopStoryVi.trim(),
      address: shopAddress.trim(),
      areaTag: shopAreaTag.trim(),
      contactEmail: shopContactEmail.trim(),
      logoUrl: shopLogoUrl,
      coverUrl: shopCoverUrl,
      heroImageUrl: shopHeroImageUrl,
      socials: shopSocials,
    };

    try {
      const res = await fetch("/api/portal/save-shop", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
          ...(impersonatedShop ? { "x-target-shop-id": impersonatedShop.id } : {}),
        },
        body: JSON.stringify({
          ...payload,
          ...(impersonatedShop ? { shopId: impersonatedShop.id } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Không thể lưu thông tin shop.");
      }
      if (data.shop) {
        setShop(data.shop);
        populateShopState(data.shop);
      }
      setPendingProfileRequest(data.request || null);
      setShopFeedback({ type: "success", text: data.message });
    } catch (err: any) {
      console.error("[portal] Failed to submit profile update:", err);
      setShopFeedback({
        type: "error",
        text: err.message || "Không thể gửi yêu cầu cập nhật thông tin shop.",
      });
    } finally {
      setIsSavingShop(false);
    }
  }

  async function handleWithdrawProfileRequest() {
    if (!pendingProfileRequest || isWithdrawingProfileRequest) return;
    if (!window.confirm("Bạn có chắc muốn thu hồi yêu cầu cập nhật hồ sơ đang chờ duyệt?")) return;

    setIsWithdrawingProfileRequest(true);
    setShopFeedback(null);
    try {
      const token = (await getSupabaseToken()) || "dev-token";
      const response = await fetch("/api/portal/save-shop", {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
          ...(impersonatedShop ? { "x-target-shop-id": impersonatedShop.id } : {}),
        },
      });
      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.error || "Không thể thu hồi yêu cầu.");
      }
      setPendingProfileRequest(null);
      setShopFeedback({ type: "success", text: data.message });
    } catch (err: any) {
      console.error("[portal] Failed to withdraw profile request:", err);
      setShopFeedback({
        type: "error",
        text: err.message || "Không thể thu hồi yêu cầu.",
      });
    } finally {
      setIsWithdrawingProfileRequest(false);
    }
  }

  function handleProfileImageSelection(
    event: React.ChangeEvent<HTMLInputElement>,
    kind: "logo" | "cover" | "hero"
  ) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    const allowedTypes = new Set([
      "image/jpeg",
      "image/jpg",
      "image/png",
      "image/webp",
      "image/avif",
    ]);
    if (!allowedTypes.has(file.type.toLowerCase())) {
      setShopFeedback({
        type: "error",
        text: "Ảnh cần có định dạng JPG, PNG, WebP hoặc AVIF.",
      });
      return;
    }

    setShopFeedback(null);
    setProfileImageCrop({ kind, file });
  }

  async function handleConfirmProfileImageCrop(file: File) {
    const kind = profileImageCrop?.kind;
    if (!kind) throw new Error("Không xác định được loại ảnh cần tải lên.");

    if (kind === "cover") setIsUploadingCover(true);
    else if (kind === "hero") setIsUploadingHeroImage(true);
    else setIsUploadingLogo(true);
    setShopFeedback(null);
    try {
      const token = (await getSupabaseToken()) || "dev-token";
      const results = await uploadMultipleFilesDirectly(token, [file]);
      const r2Key = results[0]?.r2Key;
      if (!r2Key) throw new Error("Tải ảnh lên không trả về đường dẫn hợp lệ.");
      if (kind === "cover") setShopCoverUrl(r2Key);
      else if (kind === "hero") setShopHeroImageUrl(r2Key);
      else setShopLogoUrl(r2Key);
      setProfileImageCrop(null);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Không thể tải ảnh lên.";
      setShopFeedback({ type: "error", text: message });
      throw err;
    } finally {
      if (kind === "cover") setIsUploadingCover(false);
      else if (kind === "hero") setIsUploadingHeroImage(false);
      else setIsUploadingLogo(false);
    }
  }

  function handleUploadCover(event: React.ChangeEvent<HTMLInputElement>) {
    handleProfileImageSelection(event, "cover");
  }

  function handleUploadHeroImage(event: React.ChangeEvent<HTMLInputElement>) {
    handleProfileImageSelection(event, "hero");
  }

  function handleUploadLogo(event: React.ChangeEvent<HTMLInputElement>) {
    handleProfileImageSelection(event, "logo");
  }

  // Direct Image Upload Handler
  async function handleFileSelect(event: React.ChangeEvent<HTMLInputElement>) {
    const rawFiles: File[] = event.target.files ? Array.from(event.target.files) : [];
    if (rawFiles.length === 0) return;

    // Compress product images to resolution ceiling (~1440px max dimension, quality 0.84, webp)
    const files = await Promise.all(
      rawFiles.map((f) => compressImageFile(f, { maxDimension: 1440, quality: 0.84 }))
    );

    const token = (await getSupabaseToken()) || "dev-token";

    const newItems: ImageUploadItem[] = files.map((f, i) => {
      const tempId = `temp-${Date.now()}-${i}`;
      return {
        id: tempId,
        url: "",
        previewUrl: URL.createObjectURL(f),
        isCover: images.length === 0 && i === 0,
        sortOrder: images.length + i,
        isUploading: true,
        progress: 10,
      };
    });

    setImages((prev) => [...prev, ...newItems]);

    try {
      const uploadedResults: UploadedR2Image[] = await uploadMultipleFilesDirectly(
        token,
        files,
        {
          onFileProgress: (fileIdx, pct) => {
            const targetId = newItems[fileIdx]?.id;
            if (targetId) {
              setImages((current) =>
                current.map((item) =>
                  item.id === targetId ? { ...item, progress: pct } : item
                )
              );
            }
          },
        }
      );

      setImages((current) => {
        const updated = [...current];
        newItems.forEach((newItem, idx) => {
          const itemIndex = updated.findIndex((it) => it.id === newItem.id);
          const result = uploadedResults[idx];
          if (itemIndex !== -1 && result) {
            updated[itemIndex] = {
              ...updated[itemIndex],
              url: result.r2Key,
              previewUrl: result.publicUrl,
              isUploading: false,
              progress: 100,
            };
          }
        });
        return updated;
      });
    } catch (err: any) {
      console.error("R2 upload failed:", err.message);
      setFormFeedback({
        type: "error",
        text: `Tải ảnh lên hệ thống thất bại: ${err.message || "Lỗi mạng hoặc CORS"}. Vui lòng thử lại.`,
      });
      setImages((current) =>
        current.map((item) => {
          if (item.isUploading) {
            return {
              ...item,
              isUploading: false,
              error: err.message || "Lỗi tải ảnh",
              progress: 0,
            };
          }
          return item;
        })
      );
    }
  }

  function moveImage(index: number, direction: "left" | "right") {
    const targetIndex = direction === "left" ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= images.length) return;

    setImages((prev) => {
      const next = [...prev];
      const temp = next[index];
      next[index] = next[targetIndex];
      next[targetIndex] = temp;

      return next.map((img, i) => ({
        ...img,
        sortOrder: i,
        isCover: i === 0,
      }));
    });
  }

  function removeImage(index: number) {
    setImages((prev) => {
      const next = prev.filter((_, i) => i !== index);
      return next.map((img, i) => ({
        ...img,
        sortOrder: i,
        isCover: i === 0,
      }));
    });
  }

  async function handleSaveDraft(): Promise<string | null> {
    if (!nameVi.trim()) {
      setFormFeedback({ type: "error", text: "Vui lòng nhập tên sản phẩm tiếng Việt." });
      return null;
    }

    if (nameVi.trim().length > 120) {
      setFormFeedback({ type: "error", text: "Tên sản phẩm tiếng Việt không được vượt quá 120 ký tự." });
      return null;
    }

    if (nameEn.trim().length > 120) {
      setFormFeedback({ type: "error", text: "Tên sản phẩm tiếng Anh không được vượt quá 120 ký tự." });
      return null;
    }

    if (typeof priceVnd === "number") {
      if (priceVnd < 0 || priceVnd > 500_000_000) {
        setFormFeedback({
          type: "error",
          text: "Giá sản phẩm phải nằm trong khoảng từ 0 ₫ đến tối đa 500.000.000 ₫ (năm trăm triệu đồng).",
        });
        return null;
      }
    }

    if (dimensions.trim().length > 100) {
      setFormFeedback({ type: "error", text: "Thông số kích thước không được vượt quá 100 ký tự." });
      return null;
    }

    if (material.trim().length > 100) {
      setFormFeedback({ type: "error", text: "Chất liệu không được vượt quá 100 ký tự." });
      return null;
    }

    if (shortDescVi.trim().length > 300) {
      setFormFeedback({ type: "error", text: "Mô tả ngắn không được vượt quá 300 ký tự." });
      return null;
    }

    if (storyVi.trim().length > 2000) {
      setFormFeedback({ type: "error", text: "Câu chuyện sản phẩm không được vượt quá 2.000 ký tự." });
      return null;
    }

    if (images.length > 12) {
      setFormFeedback({ type: "error", text: "Mỗi sản phẩm tối đa 12 hình ảnh." });
      return null;
    }

    if (images.some((img) => img.isUploading)) {
      setFormFeedback({
        type: "error",
        text: "Hình ảnh đang được tải lên. Vui lòng đợi ảnh tải xong 100% trước khi lưu.",
      });
      return null;
    }

    const invalidImages = images.filter(
      (img) => !img.url || img.url.startsWith("blob:") || img.url.includes("blob:") || img.error
    );
    if (invalidImages.length > 0) {
      setFormFeedback({
        type: "error",
        text: "Có hình ảnh tải lên bị lỗi hoặc chưa hoàn tất (chứa link tạm). Vui lòng xóa ảnh lỗi và tải lại trước khi lưu.",
      });
      return null;
    }

    setIsSaving(true);
    setFormFeedback(null);

    const token = (await getSupabaseToken()) || "dev-token";

    const resolvedCat = findCategory(categoryId);
    const resolvedCatId = resolvedCat?.id || categoryId;

    const payload = {
      productId: editingProductId || undefined,
      nameVi: nameVi.trim(),
      nameEn: nameEn.trim() || undefined,
      categoryId: resolvedCatId,
      priceVnd: typeof priceVnd === "number" ? priceVnd : undefined,
      dimensions: dimensions.trim() || undefined,
      variants: material.trim() ? [{ type: "material", value: material.trim() }] : [],
      shortDescVi: shortDescVi.trim() || undefined,
      storyVi: storyVi.trim() || undefined,
      images: images.map((img, idx) => ({
        url: img.url.trim(),
        sortOrder: idx,
        isCover: idx === 0,
        altVi: nameVi.trim(),
      })),
    };

    let savedId: string | null = editingProductId || null;

    // 1. Try Backend API
    try {
      const res = await fetch("/api/portal/save-draft", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
          ...(impersonatedShop ? { "x-target-shop-id": impersonatedShop.id } : {}),
        },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok || !data.success || !data.product?.id) {
        throw new Error(data.error || "Không thể lưu yêu cầu chỉnh sửa sản phẩm.");
      }
      savedId = data.product.id;
      setEditingProductId(savedId);
      setFormFeedback({
        type: "success",
        text: data.product.editDraft
          ? "Đã lưu bản nháp yêu cầu chỉnh sửa. Sản phẩm đang xuất bản vẫn được giữ nguyên."
          : "Đã lưu bản nháp thành công!",
      });

      // Update local state directly without full loadPortalMe waterfall
      if (data.product && !data.product.editDraft) {
        setProducts((prev) => {
          const idx = prev.findIndex((p) => p.id === data.product.id);
          if (idx >= 0) {
            const next = [...prev];
            next[idx] = { ...next[idx], ...data.product };
            return next;
          }
          return [data.product, ...prev];
        });
      }
      if (data.editRequest) {
        setProductEditRequests((prev) => {
          const idx = prev.findIndex((r) => r.id === data.editRequest.id);
          if (idx >= 0) {
            const next = [...prev];
            next[idx] = data.editRequest;
            return next;
          }
          return [data.editRequest, ...prev];
        });
      }

      setIsSaving(false);
      return savedId;
    } catch (err: any) {
      setFormFeedback({ type: "error", text: err.message || "Không thể lưu sản phẩm." });
      setIsSaving(false);
      return null;
    }

    // 2. Direct Supabase Fallback
    if (supabase && shop?.id) {
      try {
        const cleanSlug = categoryId.replace(/^cat-/, "");
        let directCatId = resolvedCatId;
        const isCatUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(directCatId);
        if (!isCatUuid) {
          const { data: cat } = await supabase
            .from("categories")
            .select("id")
            .or(`slug.eq.${cleanSlug},slug.eq.${categoryId}`)
            .maybeSingle();
          if (cat?.id) directCatId = cat.id;
        }

        const now = new Date().toISOString();
        if (savedId) {
          const { error: updErr } = await supabase
            .from("products")
            .update({
              name_vi: nameVi.trim(),
              name_en: nameEn.trim() || null,
              category_id: directCatId,
              price_vnd: typeof priceVnd === "number" ? priceVnd : null,
              dimensions: dimensions.trim() || null,
              short_desc_vi: shortDescVi.trim() || null,
              story_vi: storyVi.trim() || null,
              variants: material.trim() ? [{ type: "material", value: material.trim() }] : [],
              updated_at: now,
            })
            .eq("id", savedId);

          if (updErr) throw updErr;
        } else {
          const slug = slugify(nameVi.trim()) + "-" + Math.random().toString(36).substring(2, 7);
          const { data: newProd, error: insErr } = await supabase
            .from("products")
            .insert({
              shop_id: shop.id,
              category_id: directCatId,
              slug,
              name_vi: nameVi.trim(),
              name_en: nameEn.trim() || null,
              price_vnd: typeof priceVnd === "number" ? priceVnd : null,
              dimensions: dimensions.trim() || null,
              short_desc_vi: shortDescVi.trim() || null,
              story_vi: storyVi.trim() || null,
              variants: material.trim() ? [{ type: "material", value: material.trim() }] : [],
              status: "draft",
              created_at: now,
              updated_at: now,
            })
            .select("id")
            .single();

          if (insErr || !newProd) throw insErr || new Error("Không thể tạo sản phẩm mới");
          savedId = newProd.id;
        }

        if (savedId && images.length > 0) {
          await supabase.from("product_images").delete().eq("product_id", savedId);
          const imgRows = images.map((img, idx) => ({
            product_id: savedId,
            url: img.url.trim(),
            is_cover: idx === 0,
            sort_order: idx,
            alt_vi: nameVi.trim(),
          }));
          await supabase.from("product_images").insert(imgRows);
        }

        setEditingProductId(savedId);
        setFormFeedback({ type: "success", text: "Đã lưu bản nháp thành công vào cơ sở dữ liệu!" });
        const nowIso = new Date().toISOString();
        const localProd: PortalProduct = {
          id: savedId,
          name_vi: nameVi.trim(),
          price_vnd: typeof priceVnd === "number" ? priceVnd : null,
          category_id: directCatId,
          short_desc_vi: shortDescVi.trim() || undefined,
          story_vi: storyVi.trim() || undefined,
          dimensions: dimensions.trim() || undefined,
          status: "draft",
          created_at: nowIso,
          updated_at: nowIso,
          product_images: images.map((img, idx) => ({
            id: img.id || `temp-${idx}`,
            url: img.url.trim(),
            is_cover: idx === 0,
            sort_order: idx,
            alt_vi: nameVi.trim(),
          })),
        };
        setProducts((prev) => {
          const idx = prev.findIndex((p) => p.id === savedId);
          if (idx >= 0) {
            const next = [...prev];
            next[idx] = { ...next[idx], ...localProd };
            return next;
          }
          return [localProd, ...prev];
        });
        setIsSaving(false);
        return savedId;
      } catch (err: any) {
        console.warn("Direct Supabase save failed:", err);
      }
    }

    // 3. Fallback to Local State
    if (!savedId) {
      savedId = `prod-${Date.now()}`;
    }
    setEditingProductId(savedId);
    setProducts((prev) => {
      const existingIdx = prev.findIndex((p) => p.id === savedId);
      const item: PortalProduct = {
        id: savedId!,
        name_vi: nameVi,
        name_en: nameEn,
        category_id: categoryId,
        price_vnd: typeof priceVnd === "number" ? priceVnd : undefined,
        material: material.trim() || undefined,
        dimensions: dimensions.trim() || undefined,
        short_desc_vi: shortDescVi.trim() || undefined,
        story_vi: storyVi.trim() || undefined,
        variants: material.trim() ? [{ type: "material", value: material.trim() }] : [],
        status: "draft",
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        product_images: images.map((img, idx) => ({
          id: img.id,
          url: img.url.trim(),
          is_cover: idx === 0,
          sort_order: idx,
          alt_vi: nameVi,
        })),
      };
      if (existingIdx !== -1) {
        const updated = [...prev];
        updated[existingIdx] = item;
        return updated;
      }
      return [item, ...prev];
    });

    setFormFeedback({
      type: "success",
      text: "Đã lưu bản nháp thành công!",
    });
    setIsSaving(false);
    return savedId;
  }

  async function handleDeleteProduct(productId: string, productName: string) {
    const confirmed = window.confirm(
      `Bạn có chắc chắn muốn xóa vĩnh viễn sản phẩm "${productName}"?\nThao tác này sẽ xóa sạch ảnh và dữ liệu liên quan, không thể khôi phục!`
    );
    if (!confirmed) return;

    const token = (await getSupabaseToken()) || "dev-token";
    try {
      const res = await fetch("/api/portal/product-actions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
          ...(impersonatedShop ? { "x-target-shop-id": impersonatedShop.id } : {}),
        },
        body: JSON.stringify({
          action: "delete_product",
          productId,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Không thể xóa sản phẩm.");
      }

      setProducts((prev) => prev.filter((p) => p.id !== productId));
      setSelectedProductIds((prev) => prev.filter((id) => id !== productId));
      if (editingProductId === productId) {
        setActiveView("list");
      }

      setFormFeedback({
        type: "success",
        text: data.message || `Đã xóa vĩnh viễn sản phẩm "${productName}".`,
      });
    } catch (err: any) {
      setFormFeedback({
        type: "error",
        text: err.message || "Không thể xóa sản phẩm.",
      });
    }
  }

  async function handleBatchDeleteProducts() {
    if (selectedProductIds.length === 0) return;
    const confirmed = window.confirm(
      `CẢNH BÁO: Bạn có chắc chắn muốn XÓA VĨNH VIỄN ${selectedProductIds.length} sản phẩm đã chọn?\nToàn bộ hình ảnh, dữ liệu và thông tin liên quan sẽ bị xóa sạch khỏi hệ thống, KHÔNG THỂ KHÔI PHỤC!`
    );
    if (!confirmed) return;

    setIsBulkDeleting(true);
    setFormFeedback(null);
    const token = (await getSupabaseToken()) || "dev-token";
    try {
      const res = await fetch("/api/portal/product-actions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
          ...(impersonatedShop ? { "x-target-shop-id": impersonatedShop.id } : {}),
        },
        body: JSON.stringify({
          action: "delete_product",
          productIds: selectedProductIds,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Không thể xóa các sản phẩm đã chọn.");
      }

      setProducts((prev) => prev.filter((p) => !selectedProductIds.includes(p.id)));
      if (editingProductId && selectedProductIds.includes(editingProductId)) {
        setActiveView("list");
      }
      const count = selectedProductIds.length;
      setSelectedProductIds([]);
      setFormFeedback({
        type: "success",
        text: data.message || `Đã xóa vĩnh viễn ${count} sản phẩm thành công.`,
      });
    } catch (err: any) {
      setFormFeedback({
        type: "error",
        text: err.message || "Lỗi khi xóa hàng loạt sản phẩm.",
      });
    } finally {
      setIsBulkDeleting(false);
    }
  }

  async function handleBatchSubmitDrafts() {
    const draftIdsToSubmit = products
      .filter((p) => selectedProductIds.includes(p.id) && (p.status === "draft" || p.status === "rejected"))
      .map((p) => p.id);

    if (draftIdsToSubmit.length === 0) {
      setFormFeedback({
        type: "error",
        text: "Không có bản nháp nào trong các sản phẩm đã chọn để gửi duyệt.",
      });
      return;
    }

    const confirmed = window.confirm(
      `Bạn có chắc chắn muốn gửi duyệt ${draftIdsToSubmit.length} bản nháp đã chọn?`
    );
    if (!confirmed) return;

    setIsBulkSubmitting(true);
    setFormFeedback(null);
    const token = (await getSupabaseToken()) || "dev-token";
    try {
      const res = await fetch("/api/portal/submit-review", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
          ...(impersonatedShop ? { "x-target-shop-id": impersonatedShop.id } : {}),
        },
        body: JSON.stringify({
          productIds: draftIdsToSubmit,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Không thể gửi duyệt hàng loạt.");
      }

      const nextStatus = data.autoPublished ? "published" : "pending_review";
      setProducts((prev) =>
        prev.map((p) =>
          draftIdsToSubmit.includes(p.id) ? { ...p, status: nextStatus } : p
        )
      );
      setSelectedProductIds([]);
      setFormFeedback({
        type: "success",
        text: data.message || `Đã gửi duyệt thành công ${draftIdsToSubmit.length} sản phẩm.`,
      });
    } catch (err: any) {
      setFormFeedback({
        type: "error",
        text: err.message || "Lỗi khi gửi duyệt hàng loạt.",
      });
    } finally {
      setIsBulkSubmitting(false);
    }
  }

  async function handleSubmitReview() {
    if (isSubmittingReviewRef.current) return;
    isSubmittingReviewRef.current = true;
    setIsSubmitting(true);
    try {
      await submitReviewWorkflow();
    } finally {
      isSubmittingReviewRef.current = false;
      setIsSubmitting(false);
    }
  }

  async function submitReviewWorkflow() {
    if (!nameVi.trim()) {
      setFormFeedback({
        type: "error",
        text: "Vui lòng nhập tên sản phẩm tiếng Việt trước khi bấm gửi duyệt.",
      });
      return;
    }

    if (images.length === 0) {
      setFormFeedback({
        type: "error",
        text: "Sản phẩm phải có ít nhất 1 hình ảnh trước khi gửi duyệt.",
      });
      return;
    }

    if (images.some((img) => img.isUploading)) {
      setFormFeedback({
        type: "error",
        text: "Hình ảnh đang được tải lên. Vui lòng đợi tải xong 100% trước khi gửi duyệt.",
      });
      return;
    }

    const unreadyImages = images.filter(
      (img) => !img.url || img.url.startsWith("blob:") || img.url.includes("blob:") || img.error
    );
    if (unreadyImages.length > 0) {
      setFormFeedback({
        type: "error",
        text: "Có hình ảnh tải lên bị lỗi hoặc chưa hoàn tất (chứa link tạm). Vui lòng xóa ảnh lỗi và tải lại trước khi gửi duyệt.",
      });
      return;
    }

    const confirmed = window.confirm(
      "Sau khi gửi duyệt, sản phẩm sẽ được gửi tới ban quản trị Tí Coolture. Bạn có chắc chắn muốn nộp?"
    );
    if (!confirmed) return;

    setIsSubmitting(true);
    setFormFeedback(null);

    // Luôn luôn lưu dữ liệu và hình ảnh mới nhất lên cơ sở dữ liệu trước khi gửi duyệt
    const targetId = await handleSaveDraft();
    if (!targetId) {
      setIsSubmitting(false);
      setFormFeedback({
        type: "error",
        text: "Không thể lưu sản phẩm trước khi gửi duyệt. Vui lòng kiểm tra lại thông tin.",
      });
      return;
    }

    const token = (await getSupabaseToken()) || "dev-token";

    // 1. Try Backend API
    try {
      const res = await fetch("/api/portal/submit-review", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
          ...(impersonatedShop ? { "x-target-shop-id": impersonatedShop.id } : {}),
        },
        body: JSON.stringify({ productId: targetId }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Không thể gửi yêu cầu duyệt.");
      }
      setFormFeedback({
        type: "success",
        text: data.alreadySubmitted
          ? "Sản phẩm đã được gửi duyệt trước đó và đang chờ ban quản trị xử lý."
          : data.editRequest
            ? "Đã gửi yêu cầu chỉnh sửa. Phiên bản đang xuất bản vẫn được giữ nguyên."
            : "Đã gửi duyệt thành công! Thông báo đã được gửi về ban quản trị.",
      });

      // Optimistically update status to pending_review directly in local state
      if (!data.editRequest) {
        setProducts((prev) =>
          prev.map((p) => (p.id === targetId ? { ...p, status: "pending_review" } : p))
        );
      } else {
        setProductEditRequests((prev) =>
          prev.map((r) => (r.product_id === targetId ? { ...r, status: "pending" } : r))
        );
      }

      setActiveView("list");
      setIsSubmitting(false);
      return;
    } catch (err: any) {
      setFormFeedback({ type: "error", text: err.message || "Không thể gửi yêu cầu duyệt." });
      setIsSubmitting(false);
      return;
    }

    // 2. Direct Supabase
    if (supabase && targetId) {
      try {
        await supabase
          .from("products")
          .update({
            status: "pending_review",
            updated_at: new Date().toISOString(),
          })
          .eq("id", targetId);

        setFormFeedback({
          type: "success",
          text: "Đã gửi duyệt thành công! Sản phẩm đang chờ ban quản trị thẩm định.",
        });
        setProducts((prev) =>
          prev.map((p) => (p.id === targetId ? { ...p, status: "pending_review" } : p))
        );
        setTimeout(() => setActiveView("list"), 1200);
        setIsSubmitting(false);
        return;
      } catch (err: any) {
        console.warn("Direct Supabase submit-review failed:", err);
      }
    }

    // 3. Fallback
    setFormFeedback({
      type: "success",
      text: "Đã gửi duyệt thành công! (Trạng thái: Đang chờ duyệt)",
    });
    setProducts((prev) =>
      prev.map((p) =>
        p.id === targetId ? { ...p, status: "pending_review" } : p
      )
    );
    setTimeout(() => setActiveView("list"), 1200);
    setIsSubmitting(false);
  }

  // 1. Loading View
  if (sessionLoading) {
    return (
      <div data-clarity-mask="true" className="portal-root min-h-screen bg-[#12081f] text-[#faf8ff] flex items-center justify-center font-sans" style={{ fontFamily: "Arial, Helvetica, sans-serif" }}>
        <div className="flex flex-col items-center gap-3">
          <RefreshCw className="w-6 h-6 animate-spin text-[#39d6cf]" />
          <p className="text-xs uppercase tracking-widest text-[#a39ab8]">Đang tải Cổng Đối tác...</p>
        </div>
      </div>
    );
  }

  // 2. Not Logged In View
  if (!currentUser) {
    return (
      <div data-clarity-mask="true" className="portal-root min-h-screen bg-[#12081f] text-[#faf8ff] flex flex-col items-center justify-center p-6 font-sans" style={{ fontFamily: "Arial, Helvetica, sans-serif" }}>
        <div className="w-full max-w-md bg-[#181224] border border-[#2e2344] rounded-2xl p-8 shadow-2xl">
          <div className="flex items-center gap-2 mb-6">
            <span className="inline-block w-2.5 h-2.5 rounded-full bg-[#39d6cf]"></span>
            <span className="text-[11px] font-mono tracking-widest uppercase text-[#a39ab8]">
              Partner Portal · Tí Coolture
            </span>
          </div>

          <h1 className="text-2xl font-bold text-white mb-2">
            Đăng nhập Cổng Đối tác
          </h1>
          <p className="text-sm text-[#a39ab8] mb-8 leading-relaxed">
            Dành riêng cho các nghệ nhân & local brand đăng tải hình ảnh và sản phẩm lên catalogue.
          </p>

          {authError && (
            <div className="mb-6 p-4 bg-red-950/40 border border-red-800/60 rounded-xl text-xs text-red-200 flex items-start gap-2.5 leading-relaxed">
              <AlertCircle className="w-4 h-4 text-red-400 flex-shrink-0 mt-0.5" />
              <span>{authError}</span>
            </div>
          )}

          <button
            onClick={handleGoogleLogin}
            className="w-full flex items-center justify-center gap-3 py-3.5 px-4 bg-white hover:bg-zinc-100 text-[#12081f] font-semibold rounded-xl transition duration-150 shadow-sm text-sm"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24">
              <path
                fill="#4285F4"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="#34A853"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="#FBBC05"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
              />
              <path
                fill="#EA4335"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
              />
            </svg>
            Tiếp tục với Google
          </button>

          {/* ADMIN TOKEN BYPASS FOR DEV/ADMIN (chỉ xuất hiện trong dev mode) */}
          {import.meta.env.DEV && (
            <div className="mt-6 pt-6 border-t border-[#2e2344]">
              <div className="flex items-center gap-2 mb-3">
                <KeyRound className="w-4 h-4 text-[#39d6cf]" />
                <span className="text-xs font-semibold text-white">Bypass Đăng nhập Admin (Dev Mode)</span>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={bypassToken}
                  onChange={(e) => setBypassToken(e.target.value)}
                  placeholder="Nhập ADMIN_TOKEN..."
                  className="flex-1 bg-[#23173d] border border-[#3b2a60] rounded-xl px-3 py-2 text-xs text-white placeholder-[#7b7194] focus:outline-none focus:border-[#39d6cf]"
                />
                <button
                  onClick={() => handleBypassLogin()}
                  className="px-4 py-2 bg-[#7520f7] hover:bg-[#5a12c6] text-white text-xs font-medium rounded-xl transition shadow-sm whitespace-nowrap"
                >
                  Vào Admin
                </button>
              </div>
            </div>
          )}

          <div className="mt-8 pt-6 border-t border-[#2e2344] text-center">
            <p className="text-[11px] text-[#7b7194] leading-relaxed">
              Truy cập yêu cầu lời mời từ ban quản trị. Hệ thống không lưu trữ mật khẩu, tuân thủ Nghị định 13/2023/NĐ-CP.
            </p>
          </div>
        </div>
      </div>
    );
  }

  // 3. 403 Forbidden View (Only if neither a shop partner NOR an admin)
  if (!shop && !isAdmin) {
    return (
      <div data-clarity-mask="true" className="portal-root min-h-screen bg-[#12081f] text-[#faf8ff] flex items-center justify-center p-6 font-sans" style={{ fontFamily: "Arial, Helvetica, sans-serif" }}>
        <div className="w-full max-w-md bg-[#181224] border border-red-900/40 rounded-2xl p-8 text-center shadow-2xl">
          <div className="w-12 h-12 rounded-full bg-red-950/60 border border-red-800/50 flex items-center justify-center mx-auto mb-4 text-red-400">
            <ShieldAlert className="w-6 h-6" />
          </div>

          <h2 className="text-xl font-bold text-white mb-2">
            Email chưa được cấp quyền
          </h2>
          <p className="text-sm text-[#a39ab8] mb-4 leading-relaxed">
            Tài khoản Google <strong className="text-white">{currentUser.email}</strong> chưa liên kết với bất kỳ shop nào trên Tí Coolture.
          </p>

          <p className="text-xs text-[#7b7194] mb-8 leading-relaxed">
            Nếu bạn là đối tác vừa nhận lời mời, hãy chắc chắn bạn đã chọn đúng địa chỉ Gmail đã cung cấp cho ban quản trị.
          </p>

          <button
            onClick={handleLogout}
            className="w-full py-2.5 px-4 bg-[#7520f7] hover:bg-[#5a12c6] text-white rounded-xl text-sm font-medium transition shadow-sm"
          >
            Đổi tài khoản Google khác
          </button>
        </div>
      </div>
    );
  }

  // 4. Main Portal (Partner Dashboard or Admin Hub)
  return (
    <div data-clarity-mask="true" className="portal-root min-h-screen bg-[#12081f] text-[#faf8ff] font-sans pb-24" style={{ fontFamily: "Arial, Helvetica, sans-serif" }}>
      {/* Top Bar */}
      <header className="sticky top-0 z-40 bg-[#181224]/90 backdrop-blur-md border-b border-[#2e2344]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-[#23173d] border border-[#3b2a60] flex items-center justify-center text-[#39d6cf]">
              {isAdmin && !impersonatedShop ? <ShieldCheck className="w-4 h-4 text-[#7520f7]" /> : <Store className="w-4 h-4" />}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-sm font-bold text-white">
                  {isAdmin && !impersonatedShop ? "Ban Quản Trị Tí Coolture" : shop?.name}
                </h1>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[#23173d] text-[#39d6cf] border border-[#3b2a60]">
                  {isAdmin && !impersonatedShop
                    ? "Super Admin"
                    : impersonatedShop
                    ? "Meta Admin (Đang Debug)"
                    : role === "owner"
                    ? "Chủ shop"
                    : "Biên tập"}
                </span>
              </div>
              <p className="text-[11px] text-[#a39ab8]">{currentUser.email}</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={handleLogout}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs text-[#a39ab8] hover:text-white hover:bg-[#23173d] transition"
              title="Đăng xuất"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Đăng xuất</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-8">
        {/* ADMIN MANAGEMENT CONSOLE */}
        {isAdmin && !impersonatedShop ? (
          <div>
            {/* Admin Header & Navigation Tabs */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-6">
              <div>
                <h2 className="text-2xl font-bold text-white flex items-center gap-2">
                  <span>Trung tâm Quản trị Admin</span>
                  <span className="text-xs font-mono font-normal px-2.5 py-0.5 rounded-full bg-[#7520f7]/20 text-[#39d6cf] border border-[#7520f7]/40">
                    Admin Console
                  </span>
                </h2>
                <p className="text-xs text-[#a39ab8] mt-1">
                  Quản lý shop đối tác, duyệt hình ảnh sản phẩm thực tế và phân quyền ban quản trị.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {/* Quick Shop Portal Debug Selector */}
                {adminShops.length > 0 && (
                  <div className="flex items-center gap-1.5 p-1.5 bg-[#181224] rounded-xl border border-[#2e2344]">
                    <div className="flex items-center gap-1.5 px-2">
                      <Store className="w-3.5 h-3.5 text-[#39d6cf]" />
                      <span className="text-[11px] font-medium text-[#a39ab8]">Debug Shop:</span>
                    </div>
                    <select
                      aria-label="Chọn shop để debug portal"
                      value=""
                      onChange={(e) => {
                        const found = adminShops.find((shop) => shop.id === e.target.value);
                        if (found) handleEnterShopPortal(found);
                      }}
                      disabled={isLoadingShopPortal}
                      className="bg-[#12081f] border border-[#3b2a60] text-xs text-[#39d6cf] rounded-lg px-2.5 py-1 focus:outline-none focus:border-[#7520f7]"
                    >
                      <option value="" disabled>Chọn shop để vào Portal...</option>
                      {adminShops.map((shop) => (
                        <option key={shop.id} value={shop.id} className="bg-[#181224] text-white">
                          {shop.name} ({shop.slug})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {/* Data Mode Switcher */}
                <div className="flex items-center gap-2 p-1.5 bg-[#181224] rounded-xl border border-[#2e2344]">
                  <div className="flex items-center gap-1.5 px-2.5">
                    <Sparkles className="w-3.5 h-3.5 text-[#39d6cf]" />
                    <span className="text-[11px] font-medium text-[#a39ab8]">Nguồn dữ liệu:</span>
                  </div>
                  <div className="flex items-center bg-[#12081f] p-1 rounded-lg border border-[#2e2344]">
                    <button
                      type="button"
                      onClick={() => handleToggleDataMode("mock")}
                      className={`px-3 py-1 rounded-md text-xs font-semibold transition ${
                        dataMode === "mock"
                          ? "bg-amber-500 text-black shadow-sm"
                          : "text-[#a39ab8] hover:text-white"
                      }`}
                    >
                      Demo (13 Shop)
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleDataMode("real")}
                      className={`px-3 py-1 rounded-md text-xs font-semibold transition ${
                        dataMode === "real"
                          ? "bg-[#39d6cf] text-[#12081f] shadow-sm"
                          : "text-[#a39ab8] hover:text-white"
                      }`}
                    >
                      Thật (Supabase)
                    </button>
                  </div>
                </div>

                {/* Sandbox Mode Switcher (Dev Mode Only) */}
                {import.meta.env.DEV && (
                  <div className="flex items-center gap-2 p-1.5 bg-[#181224] rounded-xl border border-[#2e2344]">
                    <div className="flex items-center gap-1.5 px-2">
                      <ShieldAlert className={`w-3.5 h-3.5 ${sandboxMode ? "text-amber-400" : "text-[#a39ab8]"}`} />
                      <span className="text-[11px] font-medium text-[#a39ab8]">Sandbox Local:</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          const next = !sandboxMode;
                          setSandboxMode(next);
                          setSandboxEnabled(next);
                          setAdminFeedback({
                            type: "success",
                            text: next
                              ? "ĐÃ BẬT CHẾ ĐỘ SANDBOX! Mọi thao tác duyệt/ẩn/hiện chỉ tác động trên máy localhost này, không chạm Supabase thật."
                              : "ĐÃ TẮT SANDBOX. Các thao tác duyệt sẽ ghi trực tiếp vào Supabase.",
                          });
                        }}
                        className={`px-2.5 py-1 rounded-md text-xs font-semibold transition ${
                          sandboxMode
                            ? "bg-amber-400 text-black shadow-sm font-bold"
                            : "bg-[#12081f] text-[#a39ab8] border border-[#2e2344] hover:text-white"
                        }`}
                        title="Khi Bật: Mọi thay đổi của Admin chỉ lưu trên trình duyệt của máy bạn"
                      >
                        {sandboxMode ? "BẬT 🛡️" : "TẮT"}
                      </button>
                      {sandboxMode && (
                        <button
                          type="button"
                          onClick={() => {
                            clearSandboxOverrides();
                            loadAdminData();
                            setAdminFeedback({
                              type: "success",
                              text: "Đã xóa toàn bộ dữ liệu ghi đè thử nghiệm của Sandbox!",
                            });
                          }}
                          className="px-2 py-1 rounded-md text-[11px] text-[#a39ab8] hover:text-red-400 hover:bg-[#23173d] transition"
                          title="Xóa dữ liệu test sandbox"
                        >
                          Xóa test
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Sub-navigation Tabs */}
            <div className="flex flex-wrap items-center gap-2 mb-6 border-b border-[#2e2344] pb-4">
              <button
                onClick={() => setAdminTab("analytics")}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-medium transition ${
                  adminTab === "analytics"
                    ? "bg-[#7520f7] text-white"
                    : "text-[#a39ab8] hover:text-white hover:bg-[#181224] border border-[#2e2344]"
                }`}
              >
                <BarChart3 className="w-3.5 h-3.5" />
                <span>Tổng quan</span>
              </button>

              <button
                onClick={() => setAdminTab("requests")}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-medium transition ${
                  adminTab === "requests"
                    ? "bg-[#7520f7] text-white"
                    : "text-[#a39ab8] hover:text-white hover:bg-[#181224] border border-[#2e2344]"
                }`}
              >
                <Inbox className="w-3.5 h-3.5" />
                <span>Yêu cầu mở Shop</span>
                {partnerRequests.filter((r) => r.status === "pending").length > 0 && (
                  <span className="ml-1 px-1.5 py-0.2 bg-[#39d6cf] text-[#12081f] text-[10px] font-bold rounded-full">
                    {partnerRequests.filter((r) => r.status === "pending").length}
                  </span>
                )}
              </button>

              <button
                onClick={() => setAdminTab("reviews")}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-medium transition ${
                  adminTab === "reviews"
                    ? "bg-[#7520f7] text-white"
                    : "text-[#a39ab8] hover:text-white hover:bg-[#181224] border border-[#2e2344]"
                }`}
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Duyệt sản phẩm mới</span>
                {pendingReviews.filter((r) => r.status === "pending_review").length > 0 && (
                  <span className="ml-1 px-1.5 py-0.2 bg-amber-400 text-black text-[10px] font-bold rounded-full animate-pulse">
                    {pendingReviews.filter((r) => r.status === "pending_review").length}
                  </span>
                )}
              </button>

              <button
                onClick={() => setAdminTab("shops")}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-medium transition ${
                  adminTab === "shops"
                    ? "bg-[#7520f7] text-white"
                    : "text-[#a39ab8] hover:text-white hover:bg-[#181224] border border-[#2e2344]"
                }`}
              >
                <Store className="w-3.5 h-3.5" />
                <span>Đối tác Shop</span>
              </button>

              <button
                onClick={() => setAdminTab("staff")}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-medium transition ${
                  adminTab === "staff"
                    ? "bg-[#7520f7] text-white"
                    : "text-[#a39ab8] hover:text-white hover:bg-[#181224] border border-[#2e2344]"
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                <span>Quyền Admin</span>
              </button>
            </div>

            {adminFeedback && (
              <div
                className={`mb-6 p-4 rounded-xl text-xs flex items-center gap-2.5 leading-relaxed ${
                  adminFeedback.type === "success"
                    ? "bg-[#23173d] border border-[#39d6cf]/50 text-[#39d6cf]"
                    : "bg-red-950/50 border border-red-800/60 text-red-200"
                }`}
              >
                {adminFeedback.type === "success" ? (
                  <CheckCircle2 className="w-4 h-4 text-[#39d6cf] flex-shrink-0" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-red-400 flex-shrink-0" />
                )}
                <span>{adminFeedback.text}</span>
              </div>
            )}

            {/* TAB ANALYTICS: TỔNG QUAN HIỆU NĂNG & PHỄU CHUYỂN ĐỔI */}
            {adminTab === "analytics" && (
              <div className="bg-white rounded-2xl p-6 sm:p-8 shadow-xl border border-stone-200">
                <AnalyticsDashboard token={sessionToken || bypassToken || null} />
              </div>
            )}

            {/* TAB 0: YÊU CẦU MỞ SHOP TỪ WEB CHÍNH */}
            {adminTab === "requests" && (
              <div className="space-y-6">
                <div className="bg-[#181224] border border-[#2e2344] rounded-2xl p-6 sm:p-7 shadow-lg">
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-2">
                      <Inbox className="w-5 h-5 text-[#39d6cf]" />
                      <h3 className="text-sm font-bold text-white uppercase tracking-wider">
                        Yêu cầu đối tác
                      </h3>
                    </div>
                    <span className="text-xs font-mono px-2.5 py-0.5 rounded-full bg-[#23173d] text-[#39d6cf] border border-[#3b2a60]">
                      {partnerRequests.filter((r) => r.status === "pending").length} đơn chờ duyệt
                    </span>
                  </div>
                  <p className="text-xs text-[#a39ab8] leading-relaxed">
                    Xem xét đăng ký mở shop và các yêu cầu cập nhật hồ sơ do đối tác gửi từ Portal.
                  </p>
                </div>

                {/* Danh sách yêu cầu */}
                <div className="space-y-4">
                  {partnerRequests.length === 0 ? (
                    <div className="bg-[#181224] border border-[#2e2344] rounded-2xl p-12 text-center text-[#7b7194]">
                      <Inbox className="w-8 h-8 mx-auto mb-2 opacity-50" />
                      <p className="text-sm">Chưa có yêu cầu mở shop nào.</p>
                    </div>
                  ) : (
                    partnerRequests.map((req) => (
                      <div
                        key={req.id}
                        className="bg-[#181224] border border-[#2e2344] rounded-2xl p-6 transition hover:border-[#3b2a60] shadow-md"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 mb-4 border-b border-[#2e2344]">
                          <div>
                            <div className="flex items-center gap-2.5">
                              <h4 className="text-base font-bold text-white">
                                {req.shop_name}
                              </h4>
                              {req.category && (
                                <span className="px-2 py-0.5 rounded text-[10px] font-medium bg-[#23173d] text-[#39d6cf] border border-[#3b2a60]">
                                  {req.category}
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-[#7b7194] mt-0.5">
                              Gửi ngày: {new Date(req.created_at).toLocaleDateString("vi-VN")} lúc {new Date(req.created_at).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}
                            </p>
                          </div>

                          <div>
                            {req.status === "approved" ? (
                              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-emerald-950/80 text-emerald-300 border border-emerald-800/60">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                Đã duyệt & Cấp quyền
                              </span>
                            ) : req.status === "rejected" ? (
                              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-red-950/80 text-red-300 border border-red-800/60">
                                <XCircle className="w-3.5 h-3.5" />
                                Đã từ chối
                              </span>
                            ) : req.status === "withdrawn" ? (
                              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-[#23173d] text-[#a39ab8] border border-[#3b2a60]">
                                <X className="w-3.5 h-3.5" />
                                Đã thu hồi
                              </span>
                            ) : req.status === "superseded" ? (
                              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-[#23173d] text-[#a39ab8] border border-[#3b2a60]">
                                <RefreshCw className="w-3.5 h-3.5" />
                                Đã được thay thế
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-[#23173d] text-[#39d6cf] border border-[#3b2a60]">
                                <Clock className="w-3.5 h-3.5" />
                                Chờ duyệt mở shop
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Chi tiết đơn đăng ký */}
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-4 text-xs">
                          <div>
                            <span className="text-[#7b7194] block text-[11px]">Gmail đăng ký:</span>
                            <span className="font-mono text-white font-medium break-all">
                              {req.applicant_email}
                            </span>
                          </div>
                          <div>
                            <span className="text-[#7b7194] block text-[11px]">Người đại diện / SĐT:</span>
                            <span className="text-[#faf8ff]">
                              {req.applicant_name || "—"} {req.phone_or_zalo ? `(${req.phone_or_zalo})` : ""}
                            </span>
                          </div>
                          <div>
                            <span className="text-[#7b7194] block text-[11px]">Mạng xã hội:</span>
                            {req.social_link ? (
                              <a
                                href={req.social_link.startsWith("http") ? req.social_link : `https://${req.social_link}`}
                                target="_blank"
                                rel="noreferrer"
                                className="text-[#39d6cf] hover:underline inline-flex items-center gap-1"
                              >
                                <span>{req.social_link}</span>
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            ) : (
                              <span className="text-[#7b7194]">—</span>
                            )}
                          </div>
                        </div>

                        {req.description && (
                          <div className="bg-[#12081f] p-3.5 rounded-xl border border-[#2e2344] mb-4 text-xs text-[#a39ab8] leading-relaxed">
                            <span className="font-medium text-white block mb-1">
                              {parseProfileUpdateRequest(req.notes) ? "Tóm tắt cập nhật:" : "Mô tả sản phẩm & shop:"}
                            </span>
                            {req.description}
                          </div>
                        )}
                        <ProfileRequestDetails request={req} />

                        {/* Thao tác duyệt */}
                        {req.status === "pending" && (
                          <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#2e2344]">
                            <button
                              type="button"
                              onClick={() => handleRejectRequest(req)}
                              disabled={isSubmittingAdmin}
                              className="px-4 py-2 text-xs text-red-400 hover:text-red-300 hover:bg-red-950/30 rounded-xl transition"
                            >
                              Từ chối
                            </button>
                            <button
                              type="button"
                              onClick={() => handleApproveRequest(req)}
                              disabled={isSubmittingAdmin}
                              className="px-4 py-2 bg-[#7520f7] hover:bg-[#5a12c6] text-white text-xs font-semibold rounded-xl uppercase tracking-wider transition shadow-sm flex items-center gap-1.5"
                            >
                              {isSubmittingAdmin ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                              {parseProfileUpdateRequest(req.notes) ? "Duyệt cập nhật hồ sơ" : "Duyệt & Cấp quyền Shop"}
                            </button>
                          </div>
                        )}

                        {/* Thao tác gửi lại mail link portal khi đã duyệt */}
                        {req.status === "approved" && !parseProfileUpdateRequest(req.notes) && (
                          <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#2e2344]">
                            <button
                              type="button"
                              onClick={() => handleResendEmail(req.applicant_email, req.id)}
                              disabled={isSubmittingAdmin}
                              className="px-3.5 py-1.5 bg-[#23173d] hover:bg-[#342456] text-[#39d6cf] hover:text-white text-xs font-medium rounded-xl border border-[#3b2a60] transition shadow-sm flex items-center gap-1.5"
                            >
                              <Mail className="w-3.5 h-3.5" />
                              <span>Gửi lại link Portal qua email</span>
                            </button>
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {/* TAB: DUYỆT SẢN PHẨM MỚI TỪ SHOP */}
            {adminTab === "reviews" && (
              <div className="space-y-6">
                <div className="bg-[#181224] border border-[#2e2344] rounded-2xl p-6 shadow-lg space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <h3 className="text-base font-bold text-white flex items-center gap-2">
                        <CheckCircle2 className="w-5 h-5 text-[#39d6cf]" />
                        <span>{reviewFilter === "edit_requests" ? "Yêu cầu chỉnh sửa sản phẩm" : "Danh sách Sản phẩm gửi duyệt"}</span>
                      </h3>
                      <p className="text-xs text-[#a39ab8] mt-1">
                        {reviewFilter === "edit_requests"
                          ? "Xem trước và duyệt thay đổi trước khi cập nhật lên phiên bản đang xuất bản."
                          : "Các sản phẩm do shop đối tác gửi lên, chờ Admin duyệt để hiển thị ra website chính."}
                      </p>
                    </div>

                    {/* Filter Pills */}
                    <div className="flex items-center gap-1.5 bg-[#12081f] p-1 rounded-xl border border-[#2e2344]">
                      <button
                        type="button"
                        onClick={() => setReviewFilter("pending_review")}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                          reviewFilter === "pending_review"
                            ? "bg-amber-500 text-black font-semibold shadow-sm"
                            : "text-[#a39ab8] hover:text-white"
                        }`}
                      >
                        Chờ duyệt ({pendingReviews.filter((r) => r.status === "pending_review").length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setReviewFilter("edit_requests")}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                          reviewFilter === "edit_requests"
                            ? "bg-[#7520f7] text-white font-semibold shadow-sm"
                            : "text-[#a39ab8] hover:text-white"
                        }`}
                      >
                        Yêu cầu chỉnh sửa ({productEditRequests.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setReviewFilter("published")}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                          reviewFilter === "published"
                            ? "bg-emerald-500 text-black font-semibold shadow-sm"
                            : "text-[#a39ab8] hover:text-white"
                        }`}
                      >
                        Đã xuất bản ({pendingReviews.filter((r) => r.status === "published").length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setReviewFilter("all")}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                          reviewFilter === "all"
                            ? "bg-[#7520f7] text-white font-semibold shadow-sm"
                            : "text-[#a39ab8] hover:text-white"
                        }`}
                      >
                        Tất cả ({pendingReviews.length})
                      </button>
                    </div>
                  </div>

                  {/* Toggle Bật/Tắt chế độ kiểm duyệt */}
                  <div className="pt-4 border-t border-[#2e2344] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span className="text-xs text-[#a39ab8]">Chế độ kiểm duyệt (Approval Mode):</span>
                      <button
                        type="button"
                        disabled={isUpdatingApprovalMode}
                        onClick={() => handleToggleApprovalMode(!requireApproval)}
                        className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                          requireApproval ? "bg-[#7520f7]" : "bg-zinc-700"
                        } ${isUpdatingApprovalMode ? "opacity-50 cursor-wait" : ""}`}
                        title="Bật/tắt chế độ duyệt sản phẩm và thông tin shop"
                      >
                        <span
                          className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                            requireApproval ? "translate-x-6" : "translate-x-1"
                          }`}
                        />
                      </button>
                      <span className={`text-xs font-semibold ${requireApproval ? "text-[#39d6cf]" : "text-amber-400"}`}>
                        {requireApproval ? "Đang BẬT (Phải chờ Admin duyệt)" : "Đang TẮT (Shop gửi là đăng luôn)"}
                      </span>
                    </div>
                    <span className="text-[11px] text-[#7b7194]">
                      {requireApproval
                        ? "Mọi sản phẩm và thay đổi từ shop phải được Admin phê duyệt trước khi lên web."
                        : "Shop gửi sản phẩm hoặc cập nhật hồ sơ sẽ được tự động xuất bản ngay lập tức."}
                    </span>
                  </div>
                </div>

                {/* Bulk Action Bar for Admin */}
                {(selectedReviewProductIds.length > 0 || selectedReviewEditIds.length > 0) && (
                  <div className="bg-[#23173d] border border-[#7520f7]/60 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xl">
                    <div className="flex items-center gap-3">
                      <CheckSquare className="w-5 h-5 text-[#39d6cf] flex-shrink-0" />
                      <span className="text-xs text-white">
                        Đã chọn{" "}
                        <strong className="text-[#39d6cf] text-sm">
                          {selectedReviewProductIds.length + selectedReviewEditIds.length}
                        </strong>{" "}
                        mục chờ duyệt
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedReviewProductIds([]);
                          setSelectedReviewEditIds([]);
                        }}
                        className="px-3 py-1.5 text-xs text-[#a39ab8] hover:text-white transition"
                      >
                        Bỏ chọn
                      </button>
                      <button
                        type="button"
                        onClick={handleAdminBulkApprove}
                        disabled={isBulkApproving}
                        className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-xl transition flex items-center gap-2 shadow"
                      >
                        {isBulkApproving ? (
                          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Check className="w-3.5 h-3.5" />
                        )}
                        <span>
                          Duyệt tất cả đã chọn (
                          {selectedReviewProductIds.length + selectedReviewEditIds.length})
                        </span>
                      </button>
                    </div>
                  </div>
                )}

                {/* Review Products List */}
                <div className="space-y-4">
                  {visibleReviewProducts.length > 0 &&
                    (reviewFilter === "pending_review" || reviewFilter === "edit_requests") && (
                      <div className="flex items-center justify-between px-2 text-xs text-[#a39ab8]">
                        <label className="flex items-center gap-2 cursor-pointer hover:text-white">
                          <input
                            type="checkbox"
                            checked={
                              reviewFilter === "edit_requests"
                                ? visibleReviewProducts.length > 0 &&
                                  selectedReviewEditIds.length === visibleReviewProducts.length
                                : visibleReviewProducts.filter((p) => p.status === "pending_review").length > 0 &&
                                  selectedReviewProductIds.length ===
                                    visibleReviewProducts.filter((p) => p.status === "pending_review").length
                            }
                            onChange={(e) => {
                              if (reviewFilter === "edit_requests") {
                                const allEditIds = visibleReviewProducts
                                  .map((p) => p.review_request_id)
                                  .filter(Boolean);
                                setSelectedReviewEditIds(e.target.checked ? allEditIds : []);
                              } else {
                                const allPendingIds = visibleReviewProducts
                                  .filter((p) => p.status === "pending_review")
                                  .map((p) => p.id);
                                setSelectedReviewProductIds(e.target.checked ? allPendingIds : []);
                              }
                            }}
                            className="w-4 h-4 rounded text-[#7520f7] focus:ring-[#7520f7] bg-[#12081f] border-[#3b2a60] cursor-pointer"
                          />
                          <span>Chọn tất cả các mục chờ duyệt</span>
                        </label>
                      </div>
                    )}

                  {visibleReviewProducts.length === 0 ? (
                    <div className="bg-[#181224] border border-[#2e2344] rounded-2xl p-12 text-center">
                      <FileImage className="w-8 h-8 text-[#a39ab8] mx-auto mb-3 opacity-40" />
                      <p className="text-sm text-white font-medium">Không có sản phẩm nào trong mục này</p>
                      <p className="text-xs text-[#a39ab8] mt-1">
                        {reviewFilter === "edit_requests"
                          ? "Khi shop gửi thay đổi, yêu cầu sẽ xuất hiện tại đây. Bản đang xuất bản không đổi cho tới khi duyệt."
                          : "Khi các shop đối tác nộp sản phẩm, bài duyệt sẽ xuất hiện ở đây."}
                      </p>
                    </div>
                  ) : (
                    visibleReviewProducts.map((prod) => {
                        const coverImgUrl = getProductCoverUrl(prod.product_images);
                        const isPending = prod.status === "pending_review" || Boolean(prod.review_request_id);
                        const isChecked = prod.review_request_id
                          ? selectedReviewEditIds.includes(prod.review_request_id)
                          : selectedReviewProductIds.includes(prod.id);
                        return (
                          <div
                            key={prod.id}
                            className={`bg-[#181224] border rounded-2xl p-5 sm:p-6 shadow-lg flex flex-col md:flex-row gap-6 items-start relative transition ${
                              isChecked ? "border-[#7520f7] bg-[#1a1329]" : "border-[#2e2344]"
                            }`}
                          >
                            {/* Checkbox for Bulk Review */}
                            {isPending && (
                              <div className="absolute top-4 right-4 z-10 flex items-center gap-2 bg-[#12081f]/80 px-2.5 py-1 rounded-lg border border-[#2e2344]">
                                <input
                                  type="checkbox"
                                  id={`select-review-${prod.review_request_id || prod.id}`}
                                  checked={isChecked}
                                  onChange={(e) => {
                                    if (prod.review_request_id) {
                                      setSelectedReviewEditIds((prev) =>
                                        e.target.checked
                                          ? [...prev, prod.review_request_id]
                                          : prev.filter((id) => id !== prod.review_request_id)
                                      );
                                    } else {
                                      setSelectedReviewProductIds((prev) =>
                                        e.target.checked
                                          ? [...prev, prod.id]
                                          : prev.filter((id) => id !== prod.id)
                                      );
                                    }
                                  }}
                                  className="w-4 h-4 rounded text-[#7520f7] focus:ring-[#7520f7] bg-[#12081f] border-[#3b2a60] cursor-pointer"
                                />
                                <label
                                  htmlFor={`select-review-${prod.review_request_id || prod.id}`}
                                  className="text-[11px] text-[#a39ab8] cursor-pointer select-none"
                                >
                                  Chọn duyệt
                                </label>
                              </div>
                            )}
                            {/* Images Gallery */}
                            <div className="w-full md:w-56 flex-shrink-0">
                              <div className="w-full aspect-square rounded-xl bg-[#12081f] border border-[#2e2344] overflow-hidden relative">
                                {coverImgUrl ? (
                                  <img
                                    src={coverImgUrl}
                                    alt={prod.name_vi}
                                    className="w-full h-full object-cover"
                                  />
                                ) : (
                                  <div className="w-full h-full flex items-center justify-center text-xs text-[#a39ab8]">
                                    Chưa có ảnh
                                  </div>
                                )}
                                <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full text-[10px] font-mono bg-black/70 text-white backdrop-blur-sm">
                                  {prod.product_images?.length || 0} ảnh
                                </span>
                              </div>

                              {/* Thumbnail preview strip */}
                              {prod.product_images && prod.product_images.length > 1 && (
                                <div className="flex gap-1.5 mt-2 overflow-x-auto pb-1">
                                  {prod.product_images.slice(0, 5).map((img: any, idx: number) => (
                                    <div
                                      key={img.id || idx}
                                      className="w-10 h-10 rounded-md bg-[#12081f] border border-[#2e2344] overflow-hidden flex-shrink-0"
                                    >
                                      <img
                                        src={resolveImageUrl(img.url)}
                                        alt=""
                                        className="w-full h-full object-cover"
                                      />
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>

                            {/* Details */}
                            <div className="flex-1 space-y-2.5">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                  <h4 className="text-base font-bold text-white">
                                    {prod.name_vi}
                                  </h4>
                                  {prod.name_en && (
                                    <span className="text-xs text-[#a39ab8] italic">({prod.name_en})</span>
                                  )}
                                </div>

                                {/* Status badge */}
                                {prod.review_request_id && (
                                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-medium bg-violet-500/20 text-violet-300 border border-violet-500/40">
                                    Yêu cầu chỉnh sửa
                                  </span>
                                )}
                                {!prod.review_request_id && prod.status === "pending_review" && (
                                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-medium bg-amber-500/20 text-amber-300 border border-amber-500/40">
                                    Đang chờ duyệt
                                  </span>
                                )}
                                {!prod.review_request_id && prod.status === "published" && (
                                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-medium bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                                    Đang hiển thị trên web
                                  </span>
                                )}
                                {!prod.review_request_id && prod.status === "rejected" && (
                                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-medium bg-rose-500/20 text-rose-300 border border-rose-500/40">
                                    Bị từ chối
                                  </span>
                                )}
                              </div>

                              <div className="flex flex-wrap items-center gap-y-1 gap-x-4 text-xs text-[#a39ab8]">
                                <span>🏪 Shop: <strong className="text-white">{prod.shops?.name || "Chưa rõ"}</strong></span>
                                <span>📧 {prod.shops?.contact_email}</span>
                                <span>📂 Danh mục: <strong className="text-white">{prod.categories?.name_vi || "Chung"}</strong></span>
                              </div>

                              <div className="flex items-baseline gap-3 text-sm">
                                <span className="font-mono font-bold text-[#39d6cf]">
                                  {prod.price_vnd
                                    ? new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(prod.price_vnd)
                                    : "Liên hệ shop"}
                                </span>
                                {prod.dimensions && (
                                  <span className="text-xs text-[#a39ab8]">Kích thước: {prod.dimensions}</span>
                                )}
                              </div>
                              {prod.review_request_id && (
                                <p className="text-xs text-[#a39ab8]">
                                  Giá đang xuất bản: {prod.original_product?.price_vnd
                                    ? `${prod.original_product.price_vnd.toLocaleString("vi-VN")} ₫`
                                    : "Liên hệ shop"}
                                </p>
                              )}

                              {prod.short_desc_vi && (
                                <p className="text-xs text-white/80 leading-relaxed bg-[#12081f]/60 p-2.5 rounded-xl border border-[#2e2344]">
                                  {prod.short_desc_vi}
                                </p>
                              )}

                              {prod.story_vi && (
                                <p className="text-xs text-[#a39ab8] italic line-clamp-2">
                                  " {prod.story_vi} "
                                </p>
                              )}

                              {/* Review Actions */}
                              <div className="pt-3 border-t border-[#2e2344] flex flex-wrap items-center justify-end gap-3">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setActivePreviewImg(0);
                                    setAdminPreviewProduct(prod);
                                  }}
                                  className="px-3.5 py-2 text-xs font-medium rounded-xl border border-[#39d6cf]/40 text-[#39d6cf] hover:bg-[#39d6cf]/10 transition"
                                >
                                  Xem preview
                                </button>
                                {/* Toggle Individual Product Hide/Show Button */}
                                {!prod.review_request_id && ["published", "hidden"].includes(prod.status) && <button
                                  type="button"
                                  onClick={() => handleToggleProductStatus(
                                    prod.id,
                                    Boolean(prod.product_hidden) || prod.status === "hidden",
                                    prod.name_vi
                                  )}
                                  disabled={isSubmittingAdmin}
                                  className={`px-3.5 py-2 text-xs font-medium rounded-xl transition flex items-center gap-1.5 ${
                                    prod.product_hidden || prod.status === "hidden"
                                      ? "bg-[#39d6cf]/20 text-[#39d6cf] border border-[#39d6cf]/40 hover:bg-[#39d6cf]/30"
                                      : "bg-amber-950/40 text-amber-300 border border-amber-800/60 hover:bg-amber-900/40"
                                  }`}
                                >
                                  {prod.product_hidden || prod.status === "hidden" ? (
                                    <>
                                      <Eye className="w-3.5 h-3.5" />
                                      <span>Bật hiển thị riêng</span>
                                    </>
                                  ) : (
                                    <>
                                      <EyeOff className="w-3.5 h-3.5" />
                                      <span>Ẩn riêng sản phẩm</span>
                                    </>
                                  )}
                                </button>}

                                {prod.status !== "published" && (
                                  <button
                                    type="button"
                                    onClick={() => prod.review_request_id
                                      ? handleProductEditReview(
                                          productEditRequests.find((request) => request.id === prod.review_request_id),
                                          "approve_edit"
                                        )
                                      : handleReviewAction(prod.id, "approve", prod.name_vi)}
                                    disabled={isSubmittingAdmin}
                                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-xl uppercase tracking-wider transition shadow flex items-center gap-1.5"
                                  >
                                    <Check className="w-3.5 h-3.5" />
                                    <span>{prod.review_request_id ? "Duyệt chỉnh sửa" : "Phê duyệt xuất bản"}</span>
                                  </button>
                                )}

                                {prod.status !== "rejected" && (
                                  <button
                                    type="button"
                                    onClick={() => prod.review_request_id
                                      ? handleProductEditReview(
                                          productEditRequests.find((request) => request.id === prod.review_request_id),
                                          "reject_edit"
                                        )
                                      : handleReviewAction(prod.id, "reject", prod.name_vi)}
                                    disabled={isSubmittingAdmin}
                                    className="px-4 py-2 text-xs text-rose-400 hover:text-rose-300 hover:bg-rose-950/40 border border-rose-900/60 rounded-xl transition"
                                  >
                                    {prod.review_request_id ? "Từ chối chỉnh sửa" : "Từ chối bài duyệt"}
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })
                  )}
                </div>
              </div>
            )}
            {adminTab === "shops" && (
              <div className="space-y-8">
                {/* 1. QUẢN LÝ ẨN / HIỆN SHOP & TOÀN BỘ SẢN PHẨM */}
                <div className="bg-[#181224] border border-[#2e2344] rounded-2xl p-6 sm:p-7 shadow-lg space-y-6">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#2e2344] pb-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <Store className="w-5 h-5 text-[#39d6cf]" />
                        <h3 className="text-sm font-bold text-white uppercase tracking-wider">
                          Quản lý Ẩn / Hiện Shop & Sản phẩm
                        </h3>
                      </div>
                      <p className="text-xs text-[#a39ab8] mt-1">
                        Khi <strong>Ẩn Shop</strong>, toàn bộ sản phẩm của shop đó sẽ tự động bị ẩn khỏi website chính. Admin cũng có thể ẩn/hiện riêng lẻ từng sản phẩm.
                      </p>
                    </div>
                    <span className="text-xs font-mono px-3 py-1 bg-[#23173d] text-[#39d6cf] border border-[#3b2a60] rounded-full self-start sm:self-auto">
                      {adminShops.length} shop trong hệ thống
                    </span>
                  </div>

                  {/* List of Shops */}
                  <div className="space-y-4">
                    {adminShops.length === 0 ? (
                      <div className="text-center py-8 text-xs text-[#a39ab8]">
                        Đang tải danh sách shop hoặc chưa có shop nào...
                      </div>
                    ) : (
                      adminShops.map((s) => {
                        const isExpanded = expandedShopId === s.id;
                        const shopProds = s.products || [];
                        const isShopPublished = s.status === "published";

                        return (
                          <div
                            key={s.id}
                            className="bg-[#12081f] border border-[#2e2344] rounded-xl overflow-hidden transition"
                          >
                            {/* Shop Summary Row */}
                            <div className="p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                              <div className="flex items-center gap-3.5">
                                <div className="w-11 h-11 rounded-xl bg-[#23173d] border border-[#3b2a60] overflow-hidden flex items-center justify-center flex-shrink-0">
                                  {s.logo_url ? (
                                    <img src={resolveImageUrl(s.logo_url)} alt={s.name} className="w-full h-full object-cover" />
                                  ) : (
                                    <Store className="w-5 h-5 text-[#39d6cf]" />
                                  )}
                                </div>
                                <div>
                                  <div className="flex items-center gap-2">
                                    <h4 className="text-sm font-bold text-white">
                                      {s.name}
                                    </h4>
                                    <span className="text-[11px] font-mono text-[#a39ab8]">
                                      (/stores/{s.slug})
                                    </span>
                                  </div>
                                  <div className="flex flex-wrap items-center gap-x-3 text-[11px] text-[#a39ab8] mt-0.5">
                                    <span>{s.contact_email || "Chưa có email"}</span>
                                    <span>•</span>
                                    <span>{shopProds.length} sản phẩm</span>
                                    {s.address && (
                                      <>
                                        <span>•</span>
                                        <span>{s.address}</span>
                                      </>
                                    )}
                                  </div>
                                </div>
                              </div>

                              {/* Controls */}
                              <div className="flex flex-wrap items-center gap-2.5">
                                {/* Status badge */}
                                {s.status === "published" ? (
                                  <span className="px-2.5 py-1 rounded-full text-[10px] font-mono font-medium bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                                    Đang hiển thị
                                  </span>
                                ) : s.status === "hidden" ? (
                                  <span className="px-2.5 py-1 rounded-full text-[10px] font-mono font-medium bg-rose-500/20 text-rose-300 border border-rose-500/40">
                                    Đang ẩn (toàn bộ sản phẩm ẩn)
                                  </span>
                                ) : (
                                  <span className="px-2.5 py-1 rounded-full text-[10px] font-mono font-medium bg-amber-500/20 text-amber-300 border border-amber-500/40">
                                    Bản nháp ({s.status})
                                  </span>
                                )}

                                {/* Toggle Shop Status */}
                                <button
                                  type="button"
                                  onClick={() => handleToggleShopStatus(s.id, s.status, s.name)}
                                  disabled={isSubmittingAdmin || !["published", "hidden"].includes(s.status)}
                                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition flex items-center gap-1.5 ${
                                    isShopPublished
                                      ? "bg-amber-950/40 hover:bg-amber-900/50 text-amber-300 border border-amber-800/60"
                                      : "bg-emerald-600 hover:bg-emerald-500 text-white"
                                  }`}
                                >
                                  {isShopPublished ? (
                                    <>
                                      <EyeOff className="w-3.5 h-3.5" />
                                      <span>Ẩn Shop</span>
                                    </>
                                  ) : (
                                    <>
                                      <Eye className="w-3.5 h-3.5" />
                                      <span>Hiện Shop</span>
                                    </>
                                  )}
                                </button>

                                {/* Enter Shop Portal / Debug Button */}
                                <button
                                  type="button"
                                  onClick={() => handleEnterShopPortal(s)}
                                  disabled={isLoadingShopPortal}
                                  className="px-3 py-1.5 bg-[#7520f7] hover:bg-[#6318d9] text-white rounded-lg text-xs font-semibold transition flex items-center gap-1.5 shadow-sm"
                                  title={`Truy cập vào Portal & Dashboard của shop ${s.name}`}
                                >
                                  <Store className="w-3.5 h-3.5 text-[#39d6cf]" />
                                  <span>Vào Portal Shop</span>
                                </button>

                                {/* Toggle Expand Products */}
                                <button
                                  type="button"
                                  onClick={() => setExpandedShopId(isExpanded ? null : s.id)}
                                  className="px-3 py-1.5 bg-[#23173d] hover:bg-[#322056] text-white border border-[#3b2a60] rounded-lg text-xs font-medium transition flex items-center gap-1.5"
                                >
                                  <span>{shopProds.length} sản phẩm</span>
                                  {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                                </button>
                              </div>
                            </div>

                            {/* Expanded Products List */}
                            {isExpanded && (
                              <div className="border-t border-[#2e2344] bg-[#181224]/70 p-4 sm:p-5 space-y-3">
                                <div className="flex items-center justify-between text-xs text-[#a39ab8] pb-1">
                                  <span className="font-semibold text-white uppercase tracking-wider text-[11px]">
                                    Sản phẩm của {s.name}
                                  </span>
                                  <span>Bấm nút bên phải để Ẩn / Hiện từng sản phẩm riêng biệt</span>
                                </div>

                                {shopProds.length === 0 ? (
                                  <p className="text-xs text-[#7b7194] italic py-2">
                                    Shop này chưa có sản phẩm nào.
                                  </p>
                                ) : (
                                  <div className="divide-y divide-[#2e2344] border border-[#2e2344] rounded-xl overflow-hidden bg-[#12081f]">
                                    {shopProds.map((prod: any) => {
                                      const pCoverUrl = getProductCoverUrl(prod.product_images);
                                      const isProductHidden = Boolean(prod.product_hidden) || prod.status === "hidden";

                                      return (
                                        <div
                                          key={prod.id}
                                          className="p-3 sm:p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#23173d]/30 transition"
                                        >
                                          <div className="flex items-center gap-3">
                                            <div className="w-10 h-10 rounded-lg bg-[#23173d] overflow-hidden border border-[#2e2344] flex-shrink-0">
                                              {pCoverUrl ? (
                                                <img
                                                  src={pCoverUrl}
                                                  alt=""
                                                  className="w-full h-full object-cover"
                                                />
                                              ) : (
                                                <FileImage className="w-4 h-4 text-[#7b7194] m-auto" />
                                              )}
                                            </div>
                                            <div>
                                              <div className="text-xs font-semibold text-white">
                                                {prod.name_vi}
                                              </div>
                                              <div className="text-[11px] font-mono text-[#39d6cf]">
                                                {prod.price_vnd ? `${prod.price_vnd.toLocaleString("vi-VN")} ₫` : "Giá liên hệ"}
                                              </div>
                                            </div>
                                          </div>

                                          <div className="flex items-center gap-3 self-end sm:self-auto">
                                            {/* Product status badge */}
                                            {prod.shop_hidden || s.status === "hidden" ? (
                                              <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-rose-500/20 text-rose-300 border border-rose-500/40">
                                                Ẩn theo shop
                                              </span>
                                            ) : isProductHidden ? (
                                              <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-rose-500/20 text-rose-300 border border-rose-500/40">
                                                Ẩn riêng
                                              </span>
                                            ) : prod.status === "published" ? (
                                              <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                                                Hiển thị
                                              </span>
                                            ) : (
                                              <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-amber-500/20 text-amber-300 border border-amber-500/40">
                                                {prod.status}
                                              </span>
                                            )}

                                            {/* Toggle Product Status */}
                                            <button
                                              type="button"
                                              onClick={() => handleToggleProductStatus(prod.id, isProductHidden, prod.name_vi)}
                                              disabled={isSubmittingAdmin || !["published", "hidden"].includes(prod.status)}
                                              className={`px-3 py-1 rounded-lg text-xs font-semibold transition flex items-center gap-1.5 ${
                                                isProductHidden
                                                  ? "bg-emerald-600 hover:bg-emerald-500 text-white"
                                                  : "bg-amber-950/40 hover:bg-amber-900/50 text-amber-300 border border-amber-800/60"
                                              }`}
                                            >
                                              {isProductHidden ? (
                                                <>
                                                  <EyeOff className="w-3 h-3" />
                                                  <span>Bật hiển thị riêng</span>
                                                </>
                                              ) : (
                                                <>
                                                  <Eye className="w-3 h-3" />
                                                  <span>Ẩn riêng</span>
                                                </>
                                              )}
                                            </button>
                                          </div>
                                        </div>
                                      );
                                    })}
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>

                {/* 2. CẤP QUYỀN MỞ SHOP CHO GMAIL MỚI */}
                <div className="bg-[#181224] border border-[#2e2344] rounded-2xl p-6 sm:p-7 shadow-lg">
                  <div className="flex items-center gap-2 mb-4">
                    <UserCheck className="w-4 h-4 text-[#39d6cf]" />
                    <h3 className="text-sm font-bold text-white uppercase tracking-wider">
                      Cấp quyền mở Shop cho Gmail mới (1 Gmail = 1 Shop)
                    </h3>
                  </div>

                  <form onSubmit={handleGrantShop} className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-[#a39ab8] mb-1.5">
                        Email Google của đối tác *
                      </label>
                      <input
                        type="email"
                        value={newShopEmail}
                        onChange={(e) => setNewShopEmail(e.target.value)}
                        placeholder="doitac@gmail.com"
                        className="w-full bg-[#12081f] border border-[#2e2344] rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-[#7520f7] transition"
                        required
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-[#a39ab8] mb-1.5">
                        Tên Shop / Thương hiệu *
                      </label>
                      <input
                        type="text"
                        value={newShopName}
                        onChange={(e) => setNewShopName(e.target.value)}
                        placeholder="Ví dụ: Gốm Mộc Chân"
                        className="w-full bg-[#12081f] border border-[#2e2344] rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-[#7520f7] transition"
                        required
                      />
                    </div>

                    <div className="flex items-end">
                      <button
                        type="submit"
                        disabled={isSubmittingAdmin}
                        className="w-full py-2.5 px-4 bg-[#7520f7] hover:bg-[#5a12c6] text-white font-medium rounded-xl text-xs uppercase tracking-wider transition shadow-sm flex items-center justify-center gap-2"
                      >
                        {isSubmittingAdmin ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                        Cấp quyền Shop
                      </button>
                    </div>
                  </form>
                </div>

                {/* Danh sách shop đã cấp quyền */}
                <div className="bg-[#181224] border border-[#2e2344] rounded-2xl overflow-hidden shadow-lg">
                  <div className="px-6 py-4 border-b border-[#2e2344] flex items-center justify-between">
                    <h3 className="text-xs font-bold text-white uppercase tracking-wider">
                      Danh sách đối tác shop đã cấp quyền
                    </h3>
                    <span className="text-xs font-mono text-[#39d6cf]">
                      {invitations.length} shop
                    </span>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[#12081f] text-[#a39ab8] uppercase tracking-wider text-[11px] border-b border-[#2e2344]">
                        <tr>
                          <th className="py-3 px-6">Email Google đối tác</th>
                          <th className="py-3 px-6">Tên Shop</th>
                          <th className="py-3 px-6">Trạng thái</th>
                          <th className="py-3 px-6 text-right">Thao tác</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#2e2344] text-[#faf8ff]">
                        {invitations.map((inv) => (
                          <tr key={inv.id} className="hover:bg-[#23173d]/40 transition">
                            <td className="py-4 px-6 font-mono text-white">
                              {inv.invited_email}
                            </td>
                            <td className="py-4 px-6 font-medium text-[#39d6cf]">
                              {inv.shops?.name || "Chưa gắn tên"}
                            </td>
                            <td className="py-4 px-6">
                              {inv.status === "accepted" ? (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-medium bg-emerald-950/80 text-emerald-300 border border-emerald-800/60">
                                  <CheckCircle2 className="w-3 h-3" />
                                  Đã đăng nhập
                                </span>
                              ) : inv.status === "pending" ? (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-medium bg-[#23173d] text-[#39d6cf] border border-[#3b2a60]">
                                  <Clock className="w-3 h-3" />
                                  Đang chờ đăng nhập
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-medium bg-red-950/80 text-red-300 border border-red-800/60">
                                  Đã thu hồi
                                </span>
                              )}
                            </td>
                            <td className="py-4 px-6 text-right space-x-3">
                              {inv.status !== "revoked" && (
                                <>
                                  <button
                                    onClick={() => handleResendEmail(inv.invited_email)}
                                    disabled={isSubmittingAdmin}
                                    className="text-xs text-[#39d6cf] hover:text-white transition inline-flex items-center gap-1"
                                    title="Gửi lại email kèm link Portal"
                                  >
                                    <Mail className="w-3 h-3" />
                                    <span>Gửi lại mail</span>
                                  </button>
                                  <button
                                    onClick={() => handleRevokeShop(inv.id, inv.invited_email)}
                                    className="text-xs text-red-400 hover:text-red-300 transition"
                                  >
                                    Thu hồi quyền
                                  </button>
                                </>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: QUẢN LÝ QUYỀN ADMIN / STAFF */}
            {adminTab === "staff" && (
              <div className="space-y-8">
                {/* Form cấp quyền admin */}
                <div className="bg-[#181224] border border-[#2e2344] rounded-2xl p-6 sm:p-7 shadow-lg">
                  <div className="flex items-center gap-2 mb-4">
                    <ShieldCheck className="w-4 h-4 text-[#7520f7]" />
                    <h3 className="text-sm font-bold text-white uppercase tracking-wider">
                      Cấp quyền Admin / Staff cho tài khoản Google khác
                    </h3>
                  </div>

                  <form onSubmit={handleAddStaff} className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-[#a39ab8] mb-1.5">
                        Email Google nhân sự *
                      </label>
                      <input
                        type="email"
                        value={newStaffEmail}
                        onChange={(e) => setNewStaffEmail(e.target.value)}
                        placeholder="admin2@gmail.com"
                        className="w-full bg-[#12081f] border border-[#2e2344] rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-[#7520f7] transition"
                        required
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-[#a39ab8] mb-1.5">
                        Vai trò phân quyền *
                      </label>
                      <select
                        value={newStaffRole}
                        onChange={(e: any) => setNewStaffRole(e.target.value)}
                        className="w-full bg-[#12081f] border border-[#2e2344] rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-[#7520f7] transition"
                      >
                        <option value="admin">Quản trị viên tối cao (Admin)</option>
                        <option value="moderator">Kiểm duyệt viên (Moderator)</option>
                        <option value="viewer">Chỉ xem (Viewer)</option>
                      </select>
                    </div>

                    <div className="flex items-end">
                      <button
                        type="submit"
                        disabled={isSubmittingAdmin}
                        className="w-full py-2.5 px-4 bg-[#7520f7] hover:bg-[#5a12c6] text-white font-medium rounded-xl text-xs uppercase tracking-wider transition shadow-sm flex items-center justify-center gap-2"
                      >
                        {isSubmittingAdmin ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <UserCheck className="w-3.5 h-3.5" />}
                        Cấp quyền Staff
                      </button>
                    </div>
                  </form>
                </div>

                {/* Danh sách Admin / Staff */}
                <div className="bg-[#181224] border border-[#2e2344] rounded-2xl overflow-hidden shadow-lg">
                  <div className="px-6 py-4 border-b border-[#2e2344] flex items-center justify-between">
                    <h3 className="text-xs font-bold text-white uppercase tracking-wider">
                      Danh sách nhân sự quản trị hệ thống
                    </h3>
                    <span className="text-xs font-mono text-[#7520f7]">
                      {staffList.length} người
                    </span>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[#12081f] text-[#a39ab8] uppercase tracking-wider text-[11px] border-b border-[#2e2344]">
                        <tr>
                          <th className="py-3 px-6">Email Google</th>
                          <th className="py-3 px-6">Họ tên / Nhãn</th>
                          <th className="py-3 px-6">Vai trò</th>
                          <th className="py-3 px-6 text-right">Thao tác</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#2e2344] text-[#faf8ff]">
                        {staffList.map((st) => (
                          <tr key={st.user_id} className="hover:bg-[#23173d]/40 transition">
                            <td className="py-4 px-6 font-mono text-white">
                              {st.email}
                            </td>
                            <td className="py-4 px-6">
                              {st.full_name}
                            </td>
                            <td className="py-4 px-6">
                              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-medium bg-[#23173d] text-[#39d6cf] border border-[#3b2a60]">
                                {st.role === "admin" ? "Admin tối cao" : st.role === "moderator" ? "Moderator" : "Viewer"}
                              </span>
                            </td>
                            <td className="py-4 px-6 text-right">
                              {st.email.toLowerCase() !== currentUser?.email?.toLowerCase() ? (
                                <button
                                  onClick={() => handleRevokeStaff(st.email)}
                                  className="text-xs text-red-400 hover:text-red-300 transition"
                                >
                                  Tước quyền Admin
                                </button>
                              ) : (
                                <span className="text-[11px] text-[#7b7194] italic">
                                  (Tài khoản của bạn)
                                </span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}
          </div>
        ) : (
          /* REGULAR PARTNER SHOP DASHBOARD */
          <div className="space-y-6">
            {/* META ADMIN DEBUG BANNER */}
            {impersonatedShop && (
              <div className="bg-gradient-to-r from-amber-950/60 via-[#23173d] to-purple-950/60 border border-amber-500/50 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xl">
                <div className="flex items-start sm:items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center flex-shrink-0">
                    <ShieldCheck className="w-5 h-5 text-amber-300" />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold font-mono tracking-wider text-amber-300 uppercase">
                        CHẾ ĐỘ META ADMIN DEBUG
                      </span>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-purple-500/30 text-purple-200 border border-purple-500/40">
                        Quyền Debug & Can thiệp
                      </span>
                    </div>
                    <p className="text-xs text-white mt-1">
                      Đang truy cập Dashboard & Portal của shop: <strong className="text-[#39d6cf]">{impersonatedShop.name}</strong> ({impersonatedShop.slug})
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 self-end sm:self-auto">
                  <select
                    aria-label="Chuyển sang shop khác"
                    value={impersonatedShop.id}
                    onChange={(e) => {
                      const found = adminShops.find((shop) => shop.id === e.target.value);
                      if (found) handleEnterShopPortal(found);
                    }}
                    disabled={isLoadingShopPortal}
                    className="bg-[#12081f] border border-[#3b2a60] text-xs text-[#39d6cf] rounded-xl px-2.5 py-2 focus:outline-none focus:border-[#7520f7]"
                  >
                    {adminShops.map((shop) => (
                      <option key={shop.id} value={shop.id} className="bg-[#181224] text-white">
                        Chuyển: {shop.name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={handleExitShopPortal}
                    className="px-3.5 py-2 rounded-xl text-xs font-bold bg-[#12081f] hover:bg-[#23173d] text-white border border-[#3b2a60] flex items-center gap-1.5 transition"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Về Admin Console</span>
                  </button>
                </div>
              </div>
            )}

            {/* Tab Navigation for Shop Partner */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#2e2344] pb-4">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setPartnerTab("storefront");
                    setActiveView("list");
                  }}
                  className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold transition ${
                    partnerTab === "storefront"
                      ? "bg-[#7520f7] text-white shadow-sm"
                      : "text-[#a39ab8] hover:text-white hover:bg-[#181224] border border-[#2e2344]"
                  }`}
                >
                  <Store className="w-4 h-4" />
                  <span>Trang chủ shop</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setPartnerTab("products");
                    setActiveView("list");
                  }}
                  className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold transition ${
                    partnerTab === "products"
                      ? "bg-[#7520f7] text-white shadow-sm"
                      : "text-[#a39ab8] hover:text-white hover:bg-[#181224] border border-[#2e2344]"
                  }`}
                >
                  <Layers className="w-4 h-4" />
                  <span>Quản lý sản phẩm</span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-[#12081f] text-[#39d6cf] border border-[#3b2a60]">
                    {products.length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setPartnerTab("reviews");
                    setActiveView("list");
                  }}
                  className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold transition ${
                    partnerTab === "reviews"
                      ? "bg-[#7520f7] text-white shadow-sm"
                      : "text-[#a39ab8] hover:text-white hover:bg-[#181224] border border-[#2e2344]"
                  }`}
                >
                  <Clock className="w-4 h-4" />
                  <span>Yêu cầu chờ duyệt</span>
                  {totalPendingReviewsCount > 0 && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-amber-500/20 text-amber-300 border border-amber-500/40 animate-pulse">
                      {totalPendingReviewsCount}
                    </span>
                  )}
                </button>
              </div>

              {partnerTab === "storefront" && (
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setPreviewModal("store")}
                    className="flex items-center gap-1.5 px-3.5 py-2 bg-[#181224] hover:bg-[#23173d] text-[#39d6cf] border border-[#39d6cf]/30 hover:border-[#39d6cf] rounded-xl text-xs font-medium transition"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Xem trước trang shop (Preview)</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleSaveShopProfile}
                    disabled={isSavingShop}
                    className="flex items-center gap-1.5 px-4 py-2 bg-[#7520f7] hover:bg-[#5a12c6] text-white rounded-xl text-xs font-medium transition shadow-sm disabled:opacity-50"
                  >
                    {isSavingShop ? (
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Save className="w-3.5 h-3.5" />
                    )}
                    <span>Lưu thông tin shop</span>
                  </button>
                </div>
              )}
            </div>

            {/* Feedback message for shop info */}
            {shopFeedback && (
              <div
                className={`p-4 rounded-xl text-xs flex items-center gap-2.5 leading-relaxed ${
                  shopFeedback.type === "success"
                    ? "bg-[#23173d] border border-[#39d6cf]/50 text-[#39d6cf]"
                    : "bg-red-950/50 border border-red-800/60 text-red-200"
                }`}
              >
                {shopFeedback.type === "success" ? (
                  <CheckCircle2 className="w-4 h-4 text-[#39d6cf] flex-shrink-0" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-red-400 flex-shrink-0" />
                )}
                <span>{shopFeedback.text}</span>
              </div>
            )}

            {/* TAB 1: TRANG CHỦ SHOP (STOREFRONT) */}
            {partnerTab === "storefront" && (
              <div className="space-y-6">
                <div>
                  <h2 className="text-xl font-bold text-white">
                    Chỉnh sửa trang chủ shop (Storefront)
                  </h2>
                  <p className="text-xs text-[#a39ab8] mt-1">
                    Chỉnh sửa tại đây sẽ hiển thị trong bản xem trước và được áp dụng lên trang shop sau khi Ban Quản Trị duyệt.
                  </p>
                </div>

                {pendingProfileRequest && (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl border border-amber-500/40 bg-amber-950/20">
                    <div className="flex items-start gap-2.5">
                      <Clock className="w-4 h-4 text-amber-300 mt-0.5 flex-shrink-0" />
                      <div>
                        <p className="text-xs font-semibold text-amber-200">
                          Yêu cầu cập nhật hồ sơ đang chờ duyệt
                        </p>
                        <p className="text-[11px] text-[#a39ab8] mt-1">
                          Gửi lúc {new Date(pendingProfileRequest.created_at).toLocaleString("vi-VN")}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={handleWithdrawProfileRequest}
                      disabled={isWithdrawingProfileRequest}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs text-red-300 border border-red-800/60 hover:bg-red-950/40 disabled:opacity-50 transition"
                    >
                      {isWithdrawingProfileRequest ? (
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <X className="w-3.5 h-3.5" />
                      )}
                      Thu hồi yêu cầu
                    </button>
                  </div>
                )}

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  {/* Left Column: Cover & Logo Imagery */}
                  <div className="lg:col-span-1 space-y-6">
                    {/* Cover Image Upload Card */}
                    <div className="bg-[#181224] border border-[#2e2344] rounded-2xl p-5 shadow-lg space-y-3">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-semibold text-white uppercase tracking-wider flex items-center gap-1.5">
                          <ImageIcon className="w-3.5 h-3.5 text-[#39d6cf]" />
                          Ảnh bìa shop (Cover)
                        </label>
                        <span className="text-[10px] font-mono text-[#a39ab8]">Tỷ lệ 2.5 : 1</span>
                      </div>

                      <div className="aspect-[2.5/1] bg-[#12081f] rounded-xl overflow-hidden border border-[#2e2344] relative flex items-center justify-center group">
                        {shopCoverUrl ? (
                          <img
                            src={resolveImageUrl(shopCoverUrl)}
                            alt="Cover shop"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="text-center p-3 text-xs text-[#7b7194]">
                            <ImageIcon className="w-6 h-6 mx-auto mb-1 opacity-50" />
                            <span>Chưa có ảnh bìa</span>
                          </div>
                        )}

                        {isUploadingCover && (
                          <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
                            <RefreshCw className="w-5 h-5 text-[#39d6cf] animate-spin" />
                          </div>
                        )}
                      </div>

                      <p className="text-[11px] text-[#7b7194] leading-relaxed">
                        Khuyên dùng ảnh ngang chất lượng cao, kích thước 1500×600px (tỷ lệ 2.5:1).
                      </p>

                      <div>
                        <label className="inline-flex items-center justify-center gap-2 w-full py-2.5 px-3 bg-[#23173d] hover:bg-[#322056] text-[#39d6cf] text-xs font-medium rounded-xl cursor-pointer border border-[#3b2a60] transition">
                          <Upload className="w-3.5 h-3.5" />
                          <span>{isUploadingCover ? "Đang tải ảnh..." : "Đổi ảnh bìa mới"}</span>
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp,image/avif"
                            onChange={handleUploadCover}
                            disabled={isUploadingCover}
                            className="hidden"
                          />
                        </label>
                      </div>
                    </div>

                    {/* Dedicated Homepage Hero Image Upload Card */}
                    <div className="bg-[#181224] border border-[#2e2344] rounded-2xl p-5 shadow-lg space-y-3">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-semibold text-white uppercase tracking-wider flex items-center gap-1.5">
                          <ImageIcon className="w-3.5 h-3.5 text-[#39d6cf]" />
                          Ảnh Hero trang chủ (Homepage Hero)
                        </label>
                        <span className="text-[10px] font-mono text-[#a39ab8]">Tỷ lệ 16 : 9</span>
                      </div>

                      <div className="aspect-[16/9] bg-[#12081f] rounded-xl overflow-hidden border border-[#2e2344] relative flex items-center justify-center group">
                        {shopHeroImageUrl ? (
                          <img
                            src={resolveImageUrl(shopHeroImageUrl)}
                            alt="Hero trang chủ shop"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="text-center p-3 text-xs text-[#7b7194]">
                            <ImageIcon className="w-6 h-6 mx-auto mb-1 opacity-50" />
                            <span>Chưa chọn ảnh Hero riêng</span>
                            <span className="block text-[10px] text-[#5e5473] mt-0.5">(Đang dùng ảnh sản phẩm hoặc ảnh bìa làm dự phòng)</span>
                          </div>
                        )}

                        {isUploadingHeroImage && (
                          <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
                            <RefreshCw className="w-5 h-5 text-[#39d6cf] animate-spin" />
                          </div>
                        )}
                      </div>

                      <p className="text-[11px] text-[#7b7194] leading-relaxed">
                        Tấm ảnh đẹp nhất đại diện cho shop xuất hiện tại Hero Deck trang chủ Tí Coolture (tỉ lệ 16:9, tối đa 1920px).
                      </p>

                      <div className="flex gap-2">
                        <label className="inline-flex items-center justify-center gap-2 flex-1 py-2.5 px-3 bg-[#23173d] hover:bg-[#322056] text-[#39d6cf] text-xs font-medium rounded-xl cursor-pointer border border-[#3b2a60] transition">
                          <Upload className="w-3.5 h-3.5" />
                          <span>{isUploadingHeroImage ? "Đang tải ảnh..." : shopHeroImageUrl ? "Đổi ảnh Hero" : "Tải ảnh Hero mới"}</span>
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp,image/avif"
                            onChange={handleUploadHeroImage}
                            disabled={isUploadingHeroImage}
                            className="hidden"
                          />
                        </label>
                        {shopHeroImageUrl && (
                          <button
                            type="button"
                            onClick={() => setShopHeroImageUrl("")}
                            className="px-3 py-2.5 bg-red-500/10 hover:bg-red-500/20 text-red-400 text-xs font-medium rounded-xl border border-red-500/30 transition"
                            title="Xóa ảnh Hero riêng"
                          >
                            Xóa
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Logo / Avatar Upload Card */}
                    <div className="bg-[#181224] border border-[#2e2344] rounded-2xl p-5 shadow-lg space-y-3">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-semibold text-white uppercase tracking-wider flex items-center gap-1.5">
                          <Store className="w-3.5 h-3.5 text-[#39d6cf]" />
                          Logo / Ảnh đại diện
                        </label>
                        <span className="text-[10px] font-mono text-[#a39ab8]">Vuông / Tròn</span>
                      </div>

                      <div className="flex items-center gap-4">
                        <div className="w-20 h-20 rounded-full bg-[#12081f] border border-[#2e2344] overflow-hidden flex items-center justify-center flex-shrink-0 relative group">
                          {shopLogoUrl ? (
                            <img
                              src={resolveImageUrl(shopLogoUrl)}
                              alt="Logo shop"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <Store className="w-8 h-8 text-[#7b7194]" />
                          )}

                          {isUploadingLogo && (
                            <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
                              <RefreshCw className="w-4 h-4 text-[#39d6cf] animate-spin" />
                            </div>
                          )}
                        </div>

                        <div className="flex-1 space-y-2">
                          <p className="text-[11px] text-[#7b7194] leading-relaxed">
                            Logo thương hiệu hoặc ảnh chân dung nghệ nhân (400×400px).
                          </p>
                          <label className="inline-flex items-center justify-center gap-1.5 w-full py-2 px-3 bg-[#23173d] hover:bg-[#322056] text-[#39d6cf] text-xs font-medium rounded-xl cursor-pointer border border-[#3b2a60] transition">
                            <Upload className="w-3.5 h-3.5" />
                            <span>{isUploadingLogo ? "Đang tải..." : "Đổi logo"}</span>
                            <input
                              type="file"
                              accept="image/jpeg,image/png,image/webp,image/avif"
                              onChange={handleUploadLogo}
                              disabled={isUploadingLogo}
                              className="hidden"
                            />
                          </label>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Right Column: Text & Social Channels */}
                  <div className="lg:col-span-2 space-y-6">
                    {/* Basic Info */}
                    <div className="bg-[#181224] border border-[#2e2344] rounded-2xl p-6 shadow-lg space-y-4">
                      <h3 className="text-xs font-semibold text-white uppercase tracking-wider border-b border-[#2e2344] pb-3">
                        Thông tin hiển thị shop
                      </h3>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-medium text-[#a39ab8] mb-1.5">
                            Tên shop *
                          </label>
                          <input
                            type="text"
                            value={shopName}
                            onChange={(e) => setShopName(e.target.value)}
                            placeholder="Tên shop của bạn"
                            className="w-full bg-[#12081f] border border-[#2e2344] rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-[#7520f7] transition"
                            required
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-medium text-[#a39ab8] mb-1.5">
                            Khẩu hiệu / Tagline ngắn
                          </label>
                          <input
                            type="text"
                            value={shopTaglineVi}
                            onChange={(e) => setShopTaglineVi(e.target.value)}
                            placeholder="Túi da bò khâu tay dùng mỗi ngày"
                            className="w-full bg-[#12081f] border border-[#2e2344] rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-[#7520f7] transition"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-medium text-[#a39ab8] mb-1.5">
                            Địa chỉ / Khu vực cơ sở (Quận / Huyện)
                          </label>
                          <input
                            type="text"
                            value={shopAddress}
                            onChange={(e) => setShopAddress(e.target.value)}
                            placeholder="Quận 3, TP. Hồ Chí Minh"
                            className="w-full bg-[#12081f] border border-[#2e2344] rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-[#7520f7] transition"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-medium text-[#a39ab8] mb-1.5">
                            Email liên hệ (nội bộ hoặc công khai)
                          </label>
                          <input
                            type="email"
                            value={shopContactEmail}
                            onChange={(e) => setShopContactEmail(e.target.value)}
                            placeholder="contact@example.com"
                            className="w-full bg-[#12081f] border border-[#2e2344] rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-[#7520f7] transition"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-[#a39ab8] mb-1.5">
                          Câu chuyện sáng tạo / Lời giới thiệu của shop
                        </label>
                        <textarea
                          rows={4}
                          value={shopStoryVi}
                          onChange={(e) => setShopStoryVi(e.target.value)}
                          placeholder="Chia sẻ về hành trình sáng tạo, phong cách hoặc niềm cảm hứng đằng sau các sản phẩm của shop..."
                          className="w-full bg-[#12081f] border border-[#2e2344] rounded-xl p-3.5 text-xs text-white focus:outline-none focus:border-[#7520f7] transition leading-relaxed"
                        />
                        <p className="text-[11px] text-[#7b7194] mt-1">
                          Hiển thị nổi bật ngay bên dưới ảnh bìa và nút mạng xã hội.
                        </p>
                      </div>
                    </div>

                    {/* Social Media Links */}
                    <div className="bg-[#181224] border border-[#2e2344] rounded-2xl p-6 shadow-lg space-y-4">
                      <div>
                        <h3 className="text-xs font-semibold text-white uppercase tracking-wider">
                          Kênh liên hệ & Mạng xã hội của shop
                        </h3>
                        <p className="text-[11px] text-[#7b7194] mt-0.5">
                          Kênh nào để trống sẽ tự động ẩn nút trên trang chủ của shop.
                        </p>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-medium text-[#a39ab8] mb-1.5 flex items-center gap-1.5">
                            <span className="w-2 h-2 rounded-full bg-pink-500"></span>
                            Instagram (URL hoặc @handle)
                          </label>
                          <input
                            type="text"
                            value={shopSocials.instagram || ""}
                            onChange={(e) =>
                              setShopSocials((prev) => ({ ...prev, instagram: e.target.value }))
                            }
                            placeholder="instagram.com/example"
                            className="w-full bg-[#12081f] border border-[#2e2344] rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-[#7520f7] transition"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-medium text-[#a39ab8] mb-1.5 flex items-center gap-1.5">
                            <span className="w-2 h-2 rounded-full bg-cyan-400"></span>
                            TikTok (URL hoặc @handle)
                          </label>
                          <input
                            type="text"
                            value={shopSocials.tiktok || ""}
                            onChange={(e) =>
                              setShopSocials((prev) => ({ ...prev, tiktok: e.target.value }))
                            }
                            placeholder="tiktok.com/@example"
                            className="w-full bg-[#12081f] border border-[#2e2344] rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-[#7520f7] transition"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-medium text-[#a39ab8] mb-1.5 flex items-center gap-1.5">
                            <span className="w-2 h-2 rounded-full bg-blue-500"></span>
                            Facebook (URL trang)
                          </label>
                          <input
                            type="text"
                            value={shopSocials.facebook || ""}
                            onChange={(e) =>
                              setShopSocials((prev) => ({ ...prev, facebook: e.target.value }))
                            }
                            placeholder="facebook.com/example"
                            className="w-full bg-[#12081f] border border-[#2e2344] rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-[#7520f7] transition"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-medium text-[#a39ab8] mb-1.5 flex items-center gap-1.5">
                            <span className="w-2 h-2 rounded-full bg-zinc-400"></span>
                            Threads (URL hoặc @handle)
                          </label>
                          <input
                            type="text"
                            value={shopSocials.threads || ""}
                            onChange={(e) =>
                              setShopSocials((prev) => ({ ...prev, threads: e.target.value }))
                            }
                            placeholder="threads.net/@example"
                            className="w-full bg-[#12081f] border border-[#2e2344] rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-[#7520f7] transition"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-medium text-[#a39ab8] mb-1.5 flex items-center gap-1.5">
                            <Globe className="w-3.5 h-3.5 text-emerald-400" />
                            Website riêng (nếu có)
                          </label>
                          <input
                            type="text"
                            value={shopSocials.website || ""}
                            onChange={(e) =>
                              setShopSocials((prev) => ({ ...prev, website: e.target.value }))
                            }
                            placeholder="example.com"
                            className="w-full bg-[#12081f] border border-[#2e2344] rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-[#7520f7] transition"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-medium text-[#a39ab8] mb-1.5 flex items-center gap-1.5">
                            <span className="w-2 h-2 rounded-full bg-blue-400"></span>
                            Zalo (SĐT hoặc link chat)
                          </label>
                          <input
                            type="text"
                            value={shopSocials.zalo || ""}
                            onChange={(e) =>
                              setShopSocials((prev) => ({ ...prev, zalo: e.target.value }))
                            }
                            placeholder=""
                            className="w-full bg-[#12081f] border border-[#2e2344] rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-[#7520f7] transition"
                          />
                        </div>
                      </div>

                      <div className="pt-4 border-t border-[#2e2344] flex items-center justify-end gap-3">
                        <button
                          type="button"
                          onClick={() => setPreviewModal("store")}
                          className="flex items-center gap-1.5 px-4 py-2.5 bg-[#181224] hover:bg-[#23173d] text-[#39d6cf] border border-[#39d6cf]/30 hover:border-[#39d6cf] rounded-xl text-xs font-medium transition"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Xem trước giao diện</span>
                        </button>

                        <button
                          type="button"
                          onClick={handleSaveShopProfile}
                          disabled={isSavingShop}
                          className="flex items-center gap-1.5 px-5 py-2.5 bg-[#7520f7] hover:bg-[#5a12c6] text-white rounded-xl text-xs font-medium transition shadow-sm disabled:opacity-50"
                        >
                          {isSavingShop ? (
                            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Save className="w-3.5 h-3.5" />
                          )}
                          <span>Lưu thông tin shop</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: QUẢN LÝ SẢN PHẨM (PRODUCTS) */}
            {partnerTab === "products" && (
              <div>
                {/* 2.1 LIST VIEW: EACH PRODUCT IS 1 ROW */}
                {activeView === "list" && (
                  <div className="space-y-6">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div>
                        <h2 className="text-xl font-bold text-white">
                          Danh mục sản phẩm ({products.length})
                        </h2>
                        <p className="text-xs text-[#a39ab8] mt-1">
                          Mỗi sản phẩm hiển thị một dòng. Bấm vào dòng sản phẩm để chỉnh sửa chi tiết.
                        </p>
                      </div>

                      <button
                        onClick={openCreateForm}
                        className="flex items-center gap-2 px-4 py-2.5 bg-[#7520f7] hover:bg-[#5a12c6] text-white font-medium rounded-xl text-xs uppercase tracking-wider transition shadow-sm"
                      >
                        <Plus className="w-4 h-4" />
                        Thêm sản phẩm mới
                      </button>
                    </div>

                    {formFeedback && (
                      <div
                        className={`p-4 rounded-xl text-xs flex items-center justify-between gap-2.5 leading-relaxed ${
                          formFeedback.type === "success"
                            ? "bg-[#23173d] border border-[#39d6cf]/50 text-[#39d6cf]"
                            : "bg-red-950/50 border border-red-800/60 text-red-200"
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          {formFeedback.type === "success" ? (
                            <CheckCircle2 className="w-4 h-4 text-[#39d6cf] flex-shrink-0" />
                          ) : (
                            <AlertCircle className="w-4 h-4 text-red-400 flex-shrink-0" />
                          )}
                          <span>{formFeedback.text}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setFormFeedback(null)}
                          className="p-1 hover:bg-white/10 rounded text-[#a39ab8] hover:text-white transition"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}

                    {/* Bulk Action Bar for Shop Products */}
                    {selectedProductIds.length > 0 && (
                      <div className="bg-[#23173d] border border-[#7520f7]/60 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xl">
                        <div className="flex items-center gap-3">
                          <CheckSquare className="w-5 h-5 text-[#39d6cf] flex-shrink-0" />
                          <span className="text-xs text-white">
                            Đã chọn <strong className="text-[#39d6cf] text-sm">{selectedProductIds.length}</strong> sản phẩm
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setSelectedProductIds([])}
                            className="px-3 py-1.5 text-xs text-[#a39ab8] hover:text-white transition"
                          >
                            Bỏ chọn
                          </button>

                          {/* Nút gửi duyệt các bản nháp trong danh sách chọn */}
                          {products.some(
                            (p) =>
                              selectedProductIds.includes(p.id) &&
                              (p.status === "draft" || p.status === "rejected")
                          ) && (
                            <button
                              type="button"
                              onClick={handleBatchSubmitDrafts}
                              disabled={isBulkSubmitting || isBulkDeleting}
                              className="px-4 py-2 bg-[#7520f7] hover:bg-[#5a12c6] text-white text-xs font-semibold rounded-xl transition flex items-center gap-2 shadow"
                            >
                              {isBulkSubmitting ? (
                                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Send className="w-3.5 h-3.5" />
                              )}
                              <span>
                                Gửi duyệt nháp (
                                {
                                  products.filter(
                                    (p) =>
                                      selectedProductIds.includes(p.id) &&
                                      (p.status === "draft" || p.status === "rejected")
                                  ).length
                                }
                                )
                              </span>
                            </button>
                          )}

                          {/* Nút xóa tất cả sản phẩm đã chọn */}
                          <button
                            type="button"
                            onClick={handleBatchDeleteProducts}
                            disabled={isBulkDeleting || isBulkSubmitting}
                            className="px-4 py-2 bg-red-950/70 hover:bg-red-900 text-red-200 border border-red-800/80 text-xs font-semibold rounded-xl transition flex items-center gap-2 shadow"
                            title="Xóa vĩnh viễn tất cả sản phẩm đã chọn"
                          >
                            {isBulkDeleting ? (
                              <RefreshCw className="w-3.5 h-3.5 animate-spin text-red-400" />
                            ) : (
                              <Trash2 className="w-3.5 h-3.5 text-red-400" />
                            )}
                            <span>Xóa tất cả đã chọn ({selectedProductIds.length})</span>
                          </button>
                        </div>
                      </div>
                    )}

                    {products.length === 0 ? (
                      <div className="bg-[#181224] border border-[#2e2344] rounded-2xl p-12 text-center">
                        <div className="w-12 h-12 rounded-full bg-[#23173d] flex items-center justify-center mx-auto mb-4 text-[#a39ab8]">
                          <FileImage className="w-6 h-6" />
                        </div>
                        <h3 className="text-base font-semibold text-white mb-1">
                          Chưa có sản phẩm nào
                        </h3>
                        <p className="text-xs text-[#7b7194] max-w-sm mx-auto mb-6">
                          Bấm nút bên dưới để bắt đầu đăng sản phẩm đầu tiên cho shop của bạn.
                        </p>
                        <button
                          onClick={openCreateForm}
                          className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#7520f7] hover:bg-[#5a12c6] text-white font-medium rounded-xl text-xs transition"
                        >
                          <Plus className="w-4 h-4" />
                          Tạo sản phẩm đầu tiên
                        </button>
                      </div>
                    ) : (
                      <div className="bg-[#181224] border border-[#2e2344] rounded-2xl overflow-hidden shadow-lg">
                        <div className="overflow-x-auto">
                          <table className="w-full text-left text-xs">
                            <thead className="bg-[#12081f] text-[#a39ab8] uppercase tracking-wider text-[11px] border-b border-[#2e2344]">
                              <tr>
                                <th className="py-3 px-3 w-10 text-center">
                                  <input
                                    type="checkbox"
                                    title="Chọn tất cả sản phẩm"
                                    checked={
                                      products.length > 0 &&
                                      selectedProductIds.length === products.length
                                    }
                                    onChange={(e) => {
                                      setSelectedProductIds(
                                        e.target.checked ? products.map((p) => p.id) : []
                                      );
                                    }}
                                    className="w-4 h-4 rounded text-[#7520f7] focus:ring-[#7520f7] bg-[#12081f] border-[#3b2a60] cursor-pointer"
                                  />
                                </th>
                                <th className="py-3 px-5">Sản phẩm</th>
                                <th className="py-3 px-4">Danh mục</th>
                                <th className="py-3 px-4">Giá niêm yết</th>
                                <th className="py-3 px-4">Hình ảnh</th>
                                <th className="py-3 px-4">Trạng thái duyệt</th>
                                <th className="py-3 px-4">Kho hàng</th>
                                <th className="py-3 px-4">Hiển thị trên web</th>
                                <th className="py-3 px-5 text-right">Thao tác</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[#2e2344]">
                              {products.map((prod) => {
                                const imgUrl = getProductCoverUrl(prod.product_images);
                                const pendingEditReq = productEditRequests.find(
                                  (r) => r.product_id === prod.id && r.status === "pending"
                                );
                                const rejectedEditReq = productEditRequests.find(
                                  (r) => r.product_id === prod.id && r.status === "rejected"
                                );
                                const isPendingReview = prod.status === "pending_review";
                                const isPendingEdit = Boolean(pendingEditReq);
                                const isLocked = isPendingReview || isPendingEdit;

                                return (
                                  <tr
                                    key={prod.id}
                                    onClick={() => {
                                      if (isLocked) return;
                                      openEditForm(prod);
                                    }}
                                    className={`transition group ${
                                      selectedProductIds.includes(prod.id)
                                        ? "bg-[#23173d]/50 hover:bg-[#23173d]/70"
                                        : isLocked
                                          ? "hover:bg-[#23173d]/20 cursor-default"
                                          : "hover:bg-[#23173d]/60 cursor-pointer"
                                    }`}
                                    title={
                                      isLocked
                                        ? isPendingReview
                                          ? "Sản phẩm đang chờ BQT duyệt. Vui lòng vào tab 'Yêu cầu chờ duyệt' để thu hồi nếu muốn chỉnh sửa."
                                          : "Sản phẩm có đề xuất chỉnh sửa đang chờ BQT duyệt. Vui lòng vào tab 'Yêu cầu chờ duyệt' để thu hồi nếu muốn chỉnh sửa tiếp."
                                        : "Bấm vào dòng để chỉnh sửa sản phẩm"
                                    }
                                  >
                                    <td className="py-3.5 px-3 text-center" onClick={(e) => e.stopPropagation()}>
                                      <input
                                        type="checkbox"
                                        checked={selectedProductIds.includes(prod.id)}
                                        onChange={(e) => {
                                          setSelectedProductIds((prev) =>
                                            e.target.checked
                                              ? [...prev, prod.id]
                                              : prev.filter((id) => id !== prod.id)
                                          );
                                        }}
                                        title="Chọn sản phẩm này"
                                        className="w-4 h-4 rounded text-[#7520f7] focus:ring-[#7520f7] bg-[#12081f] border-[#3b2a60] cursor-pointer"
                                      />
                                    </td>
                                    <td className="py-3.5 px-5">
                                      <div className="flex items-center gap-3.5">
                                        <div className="w-12 h-12 rounded-xl bg-[#23173d] overflow-hidden flex-shrink-0 border border-[#3b2a60] flex items-center justify-center">
                                          {imgUrl ? (
                                            <img
                                              src={imgUrl}
                                              alt={prod.name_vi}
                                              className="w-full h-full object-cover"
                                            />
                                          ) : (
                                            <FileImage className="w-5 h-5 text-[#7b7194]" />
                                          )}
                                        </div>
                                        <div>
                                          <div className="font-bold text-white text-sm group-hover:text-[#39d6cf] transition">
                                            {prod.name_vi}
                                          </div>
                                          {prod.name_en && (
                                            <div className="text-[11px] text-[#7b7194]">
                                              {prod.name_en}
                                            </div>
                                          )}
                                          {pendingEditReq && (
                                            <div className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] bg-amber-950/60 text-amber-300 border border-amber-800/50 mt-1">
                                              <Clock className="w-2.5 h-2.5 flex-shrink-0" />
                                              <span>Có bản sửa chờ duyệt</span>
                                            </div>
                                          )}
                                          {rejectedEditReq && !pendingEditReq && (
                                            <div className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] bg-red-950/60 text-red-300 border border-red-800/50 mt-1">
                                              <AlertCircle className="w-2.5 h-2.5 flex-shrink-0" />
                                              <span>Yêu cầu sửa bị từ chối</span>
                                            </div>
                                          )}
                                        </div>
                                      </div>
                                    </td>

                                    <td className="py-3.5 px-4">
                                      <span className="px-2 py-0.5 rounded-md text-[11px] bg-[#12081f] text-[#a39ab8] border border-[#2e2344]">
                                        {getCategoryName(prod.category_id || "")}
                                      </span>
                                    </td>

                                    <td className="py-3.5 px-4 font-mono font-medium text-white">
                                      {prod.price_vnd ? (
                                        <span className="text-[#39d6cf]">
                                          {prod.price_vnd.toLocaleString("vi-VN")} ₫
                                        </span>
                                      ) : (
                                        <span className="text-[#7b7194]">Giá liên hệ</span>
                                      )}
                                    </td>

                                    <td className="py-3.5 px-4 text-[#a39ab8]">
                                      <span className="px-2 py-0.5 rounded-full text-[10px] bg-[#23173d] text-[#a39ab8]">
                                        {prod.product_images?.length || 0} ảnh
                                      </span>
                                    </td>

                                    <td className="py-3.5 px-4">
                                      {prod.status === "draft" && (
                                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-medium bg-[#12081f] text-[#a39ab8] border border-[#3b2a60]">
                                          Bản nháp
                                        </span>
                                      )}
                                      {prod.status === "pending_review" && (
                                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-medium bg-[#23173d] text-[#39d6cf] border border-[#39d6cf]/40 flex items-center gap-1 w-max">
                                          <Clock className="w-3 h-3" />
                                          Đang chờ duyệt
                                        </span>
                                      )}
                                      {prod.status === "published" && (
                                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-medium bg-emerald-950/80 text-emerald-300 border border-emerald-800/60 flex items-center gap-1 w-max">
                                          <CheckCircle2 className="w-3 h-3" />
                                          Đã xuất bản
                                        </span>
                                      )}
                                      {prod.status === "rejected" && (
                                        <span
                                          className="px-2.5 py-0.5 rounded-full text-[10px] font-medium bg-red-950/80 text-red-300 border border-red-800/60 flex items-center gap-1 w-max"
                                          title={prod.reject_reason ? `Lý do: ${prod.reject_reason}` : "Bị từ chối duyệt"}
                                        >
                                          <AlertCircle className="w-3 h-3" />
                                          Bị từ chối duyệt
                                        </span>
                                      )}
                                    </td>

                                    <td className="py-3.5 px-4" onClick={(e) => e.stopPropagation()}>
                                      {prod.status === "published" ? (
                                        <button
                                          type="button"
                                          disabled={isTogglingStock === prod.id}
                                          onClick={() =>
                                            handleShopToggleStock(
                                              prod.id,
                                              Boolean(prod.is_out_of_stock),
                                              prod.name_vi
                                            )
                                          }
                                          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-medium border transition ${
                                            prod.is_out_of_stock
                                              ? "bg-amber-950/60 text-amber-300 border-amber-800/60 hover:bg-amber-900/60"
                                              : "bg-emerald-950/50 text-emerald-300 border-emerald-800/60 hover:bg-emerald-900/60"
                                          }`}
                                          title={
                                            prod.is_out_of_stock
                                              ? "Sản phẩm đang được đánh dấu TẠM HẾT HÀNG. Bấm để chuyển thành CÒN HÀNG."
                                              : "Sản phẩm đang CÒN HÀNG. Bấm để chuyển thành TẠM HẾT HÀNG."
                                          }
                                        >
                                          {isTogglingStock === prod.id ? (
                                            <RefreshCw className="w-3 h-3 animate-spin text-[#39d6cf]" />
                                          ) : prod.is_out_of_stock ? (
                                            <>
                                              <PackageX className="w-3.5 h-3.5 text-amber-400" />
                                              <span>Tạm hết hàng</span>
                                            </>
                                          ) : (
                                            <>
                                              <PackageCheck className="w-3.5 h-3.5 text-emerald-400" />
                                              <span>Còn hàng</span>
                                            </>
                                          )}
                                        </button>
                                      ) : (
                                        <span className="text-[11px] text-[#7b7194] italic select-none">
                                          Chưa xuất bản
                                        </span>
                                      )}
                                    </td>

                                    <td className="py-3.5 px-4" onClick={(e) => e.stopPropagation()}>
                                      {prod.status === "published" ? (
                                        <button
                                          type="button"
                                          disabled={isTogglingVisibility === prod.id}
                                          onClick={() =>
                                            handleShopToggleProductVisibility(
                                              prod.id,
                                              Boolean(prod.product_hidden),
                                              prod.name_vi
                                            )
                                          }
                                          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-medium border transition ${
                                            prod.product_hidden
                                              ? "bg-[#12081f] text-[#a39ab8] border-[#3b2a60] hover:text-white hover:border-[#7520f7]"
                                              : "bg-emerald-950/50 text-emerald-300 border-emerald-800/60 hover:bg-emerald-900/60"
                                          }`}
                                          title={
                                            prod.product_hidden
                                              ? "Sản phẩm đang ẩn khỏi trang shop & tìm kiếm. Bấm để hiển thị lại."
                                              : "Sản phẩm đang hiển thị công khai trên web. Bấm để ẩn."
                                          }
                                        >
                                          {isTogglingVisibility === prod.id ? (
                                            <RefreshCw className="w-3 h-3 animate-spin text-[#39d6cf]" />
                                          ) : prod.product_hidden ? (
                                            <>
                                              <EyeOff className="w-3.5 h-3.5 text-[#a39ab8]" />
                                              <span>Đang ẩn</span>
                                            </>
                                          ) : (
                                            <>
                                              <Eye className="w-3.5 h-3.5 text-emerald-400" />
                                              <span>Đang hiện</span>
                                            </>
                                          )}
                                        </button>
                                      ) : (
                                        <span className="text-[11px] text-[#7b7194] italic select-none">
                                          Chưa xuất bản
                                        </span>
                                      )}
                                    </td>

                                    <td className="py-3.5 px-5 text-right">
                                      <div className="flex items-center justify-end gap-3">
                                        {isLocked ? (
                                          <button
                                            type="button"
                                            disabled
                                            onClick={(e) => e.stopPropagation()}
                                            className="text-xs text-[#7b7194] font-medium cursor-not-allowed opacity-60 flex items-center gap-1"
                                            title={
                                              isPendingReview
                                                ? "Sản phẩm đang chờ BQT duyệt. Vui lòng vào tab 'Yêu cầu chờ duyệt' để thu hồi nếu muốn chỉnh sửa."
                                                : "Có đề xuất sửa đang chờ BQT duyệt. Vui lòng vào tab 'Yêu cầu chờ duyệt' để thu hồi nếu muốn chỉnh sửa tiếp."
                                            }
                                          >
                                            <Lock className="w-3 h-3" />
                                            <span>Chỉnh sửa</span>
                                          </button>
                                        ) : (
                                          <button
                                            type="button"
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              openEditForm(prod);
                                            }}
                                            className="text-xs text-[#39d6cf] group-hover:text-white font-medium transition"
                                          >
                                            Chỉnh sửa →
                                          </button>
                                        )}

                                        <button
                                          type="button"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            handleDeleteProduct(prod.id, prod.name_vi);
                                          }}
                                          className="text-xs text-red-400 hover:text-red-300 p-1.5 rounded-lg hover:bg-red-500/10 transition"
                                          title="Xóa vĩnh viễn sản phẩm này"
                                        >
                                          <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                      </div>
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* 2.2 EDIT VIEW: FULL DETAIL EDITING + PREVIEW BUTTON */}
                {activeView === "edit" && (
                  <div className="space-y-6">
                    {/* Navigation and Actions Bar */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#2e2344] pb-4">
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => setActiveView("list")}
                          className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs text-[#a39ab8] hover:text-white hover:bg-[#23173d] border border-[#2e2344] transition"
                        >
                          <ArrowLeft className="w-3.5 h-3.5" />
                          <span>Quay lại danh sách</span>
                        </button>
                        <h2 className="text-lg font-bold text-white">
                          {editingProductId ? `Chỉnh sửa: ${nameVi || "Sản phẩm"}` : "Thêm sản phẩm mới"}
                        </h2>
                      </div>

                      <div className="flex items-center gap-2.5">
                        {editingProductId && (
                          <button
                            type="button"
                            onClick={() => handleDeleteProduct(editingProductId, nameVi)}
                            className="flex items-center gap-1.5 px-3 py-2 bg-red-950/40 hover:bg-red-900/60 text-red-300 border border-red-800/50 rounded-xl text-xs font-medium transition"
                            title="Xóa vĩnh viễn sản phẩm này"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Xóa</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => setPreviewModal("product")}
                          className="flex items-center gap-1.5 px-3.5 py-2 bg-[#181224] hover:bg-[#23173d] text-[#39d6cf] border border-[#39d6cf]/40 hover:border-[#39d6cf] rounded-xl text-xs font-medium transition"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Xem trước sản phẩm (Preview)</span>
                        </button>

                        <button
                          type="button"
                          onClick={handleSaveDraft}
                          disabled={isCurrentEditingLocked || isSaving || isSubmitting || images.some((img) => img.isUploading)}
                          className="flex items-center gap-1.5 px-3.5 py-2 bg-[#23173d] hover:bg-[#322056] text-white rounded-xl text-xs font-medium border border-[#3b2a60] transition disabled:opacity-50 disabled:cursor-not-allowed"
                          title={isCurrentEditingLocked ? "Sản phẩm đang chờ duyệt, vui lòng thu hồi bên tab Yêu cầu chờ duyệt để chỉnh sửa" : undefined}
                        >
                          {isSaving ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                          <span>Lưu bản nháp</span>
                        </button>

                        <button
                          type="button"
                          onClick={handleSubmitReview}
                          disabled={isCurrentEditingLocked || isSubmitting || isSaving || images.some((img) => img.isUploading)}
                          className="flex items-center gap-1.5 px-4 py-2 bg-[#7520f7] hover:bg-[#5a12c6] text-white rounded-xl text-xs font-medium transition shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
                          title={isCurrentEditingLocked ? "Sản phẩm đang chờ duyệt, không thể gửi lại" : undefined}
                        >
                          {isSubmitting ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                          <span>Gửi duyệt</span>
                        </button>
                      </div>
                    </div>

                    {formFeedback && (
                      <div
                        className={`p-4 rounded-xl text-xs flex items-center justify-between gap-2.5 leading-relaxed ${
                          formFeedback.type === "success"
                            ? "bg-[#23173d] border border-[#39d6cf]/50 text-[#39d6cf]"
                            : "bg-red-950/50 border border-red-800/60 text-red-200"
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          {formFeedback.type === "success" ? (
                            <CheckCircle2 className="w-4 h-4 text-[#39d6cf] flex-shrink-0" />
                          ) : (
                            <AlertCircle className="w-4 h-4 text-red-400 flex-shrink-0" />
                          )}
                          <span>{formFeedback.text}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setFormFeedback(null)}
                          className="p-1 hover:bg-white/10 rounded text-[#a39ab8] hover:text-white transition"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}

                    {currentEditingProduct?.status === "pending_review" && (
                      <div className="p-4 rounded-xl text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-amber-950/40 border border-amber-800/60 text-amber-200">
                        <div className="flex items-center gap-2.5">
                          <Clock className="w-4 h-4 text-amber-400 flex-shrink-0" />
                          <span>
                            Sản phẩm này đang trong hàng chờ duyệt của Ban Quản Trị. Bạn có thể sang tab <strong>Yêu cầu chờ duyệt</strong> để thu hồi về bản nháp nếu muốn chỉnh sửa.
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setPartnerTab("reviews");
                            setActiveView("list");
                          }}
                          className="flex items-center gap-1.5 px-3 py-1.5 bg-amber-900/60 hover:bg-amber-800/80 text-white rounded-lg text-xs font-medium transition flex-shrink-0 cursor-pointer"
                        >
                          <Clock className="w-3.5 h-3.5" />
                          <span>Mở Yêu cầu chờ duyệt →</span>
                        </button>
                      </div>
                    )}

                    {currentEditingPendingEditReq && (
                      <div className="p-4 rounded-xl text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-amber-950/40 border border-amber-800/60 text-amber-200">
                        <div className="flex items-center gap-2.5">
                          <Clock className="w-4 h-4 text-amber-400 flex-shrink-0" />
                          <span>
                            Sản phẩm này đang có đề xuất chỉnh sửa chờ Ban Quản Trị phê duyệt. Bạn cần vào tab <strong>Yêu cầu chờ duyệt</strong> để thu hồi đề xuất nếu muốn thực hiện chỉnh sửa khác.
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setPartnerTab("reviews");
                            setActiveView("list");
                          }}
                          className="flex items-center gap-1.5 px-3 py-1.5 bg-amber-900/60 hover:bg-amber-800/80 text-white rounded-lg text-xs font-medium transition flex-shrink-0 cursor-pointer"
                        >
                          <Clock className="w-3.5 h-3.5" />
                          <span>Mở Yêu cầu chờ duyệt →</span>
                        </button>
                      </div>
                    )}

                    {/* Edit Form */}
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                      {/* Left: General Info */}
                      <div className="lg:col-span-2 space-y-6">
                        <div className="bg-[#181224] border border-[#2e2344] rounded-2xl p-6 shadow-lg space-y-4">
                          <h3 className="text-xs font-semibold text-white uppercase tracking-wider border-b border-[#2e2344] pb-3">
                            Thông tin sản phẩm
                          </h3>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                              <div className="flex items-center justify-between mb-1.5">
                                <label className="block text-xs font-medium text-[#a39ab8]">
                                  Tên sản phẩm (Tiếng Việt) *
                                </label>
                                <span className={`text-[10px] font-mono ${nameVi.length > 120 ? "text-red-400 font-bold" : "text-[#7b7194]"}`}>
                                  {nameVi.length}/120
                                </span>
                              </div>
                              <input
                                type="text"
                                maxLength={140}
                                value={nameVi}
                                onChange={(e) => setNameVi(e.target.value)}
                                placeholder="Túi đeo vai da lộn nâu khoá cài"
                                className={`w-full bg-[#12081f] border rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none transition ${
                                  nameVi.length > 120 ? "border-red-500 focus:border-red-500" : "border-[#2e2344] focus:border-[#7520f7]"
                                }`}
                                required
                              />
                              {nameVi.length > 120 && (
                                <p className="mt-1 text-[11px] text-red-400 flex items-center gap-1">
                                  <AlertCircle className="w-3 h-3 flex-shrink-0" />
                                  Tên sản phẩm không được vượt quá 120 ký tự.
                                </p>
                              )}
                            </div>

                            <div>
                              <div className="flex items-center justify-between mb-1.5">
                                <label className="block text-xs font-medium text-[#a39ab8]">
                                  Tên tiếng Anh (tuỳ chọn)
                                </label>
                                <span className={`text-[10px] font-mono ${nameEn.length > 120 ? "text-red-400 font-bold" : "text-[#7b7194]"}`}>
                                  {nameEn.length}/120
                                </span>
                              </div>
                              <input
                                type="text"
                                maxLength={140}
                                value={nameEn}
                                onChange={(e) => setNameEn(e.target.value)}
                                placeholder="Brown Suede Buckle Shoulder Bag"
                                className={`w-full bg-[#12081f] border rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none transition ${
                                  nameEn.length > 120 ? "border-red-500 focus:border-red-500" : "border-[#2e2344] focus:border-[#7520f7]"
                                }`}
                              />
                              {nameEn.length > 120 && (
                                <p className="mt-1 text-[11px] text-red-400 flex items-center gap-1">
                                  <AlertCircle className="w-3 h-3 flex-shrink-0" />
                                  Tên tiếng Anh không được vượt quá 120 ký tự.
                                </p>
                              )}
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                              <label className="block text-xs font-medium text-[#a39ab8] mb-1.5">
                                Danh mục sản phẩm *
                              </label>
                              <select
                                value={categoryId}
                                onChange={(e) => setCategoryId(e.target.value)}
                                className="w-full bg-[#12081f] border border-[#2e2344] rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-[#7520f7] transition"
                              >
                                {CATEGORIES.map((grp) => (
                                  <optgroup key={grp.group} label={grp.group}>
                                    {grp.items.map((item) => (
                                      <option key={item.id} value={item.id}>
                                        {item.name}
                                      </option>
                                    ))}
                                  </optgroup>
                                ))}
                              </select>
                            </div>

                            <div>
                              <div className="flex items-center justify-between mb-1.5">
                                <label className="block text-xs font-medium text-[#a39ab8]">
                                  Giá bán (VNĐ)
                                </label>
                                <span className="text-[10px] text-[#7b7194]">
                                  Trần tối đa 500.000.000 ₫
                                </span>
                              </div>
                              <input
                                type="number"
                                min={0}
                                max={500000000}
                                value={priceVnd}
                                onChange={(e) => {
                                  const val = e.target.value ? Number(e.target.value) : "";
                                  setPriceVnd(val);
                                }}
                                placeholder="890000 (để trống nếu 'Giá liên hệ')"
                                className={`w-full bg-[#12081f] border rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none transition font-mono ${
                                  typeof priceVnd === "number" && priceVnd > 500000000
                                    ? "border-red-500 focus:border-red-500 bg-red-950/20"
                                    : "border-[#2e2344] focus:border-[#7520f7]"
                                }`}
                              />
                              {typeof priceVnd === "number" && (
                                <div className="mt-1 text-[11px] flex items-center justify-between">
                                  {priceVnd > 500000000 ? (
                                    <span className="text-red-400 font-medium flex items-center gap-1">
                                      <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
                                      CẢNH BÁO: Giá vượt trần 500.000.000 ₫ (Hiện tại: {priceVnd.toLocaleString("vi-VN")} ₫)
                                    </span>
                                  ) : priceVnd > 0 ? (
                                    <span className="text-[#39d6cf] font-mono">
                                      = {priceVnd.toLocaleString("vi-VN")} ₫
                                    </span>
                                  ) : (
                                    <span className="text-[#7b7194]">0 ₫ (Miễn phí)</span>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                              <div className="flex items-center justify-between mb-1.5">
                                <label className="block text-xs font-medium text-[#a39ab8]">
                                  Chất liệu (hiển thị trên trang sản phẩm)
                                </label>
                                <span className={`text-[10px] font-mono ${material.length > 100 ? "text-red-400 font-bold" : "text-[#7b7194]"}`}>
                                  {material.length}/100
                                </span>
                              </div>
                              <input
                                type="text"
                                maxLength={120}
                                value={material}
                                onChange={(e) => setMaterial(e.target.value)}
                                placeholder="Da thật, Gốm nung củi, Vải canvas..."
                                className={`w-full bg-[#12081f] border rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none transition ${
                                  material.length > 100 ? "border-red-500 focus:border-red-500" : "border-[#2e2344] focus:border-[#7520f7]"
                                }`}
                              />
                              {material.length > 100 && (
                                <p className="mt-1 text-[11px] text-red-400 flex items-center gap-1">
                                  <AlertCircle className="w-3 h-3 flex-shrink-0" />
                                  Chất liệu không được vượt quá 100 ký tự.
                                </p>
                              )}
                            </div>

                            <div>
                              <div className="flex items-center justify-between mb-1.5">
                                <label className="block text-xs font-medium text-[#a39ab8]">
                                  Kích thước (hiển thị trên trang sản phẩm)
                                </label>
                                <span className={`text-[10px] font-mono ${dimensions.length > 100 ? "text-red-400 font-bold" : "text-[#7b7194]"}`}>
                                  {dimensions.length}/100
                                </span>
                              </div>
                              <input
                                type="text"
                                maxLength={120}
                                value={dimensions}
                                onChange={(e) => setDimensions(e.target.value)}
                                placeholder="25 x 18 x 7 cm (hoặc — nếu không áp dụng)"
                                className={`w-full bg-[#12081f] border rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none transition ${
                                  dimensions.length > 100 ? "border-red-500 focus:border-red-500" : "border-[#2e2344] focus:border-[#7520f7]"
                                }`}
                              />
                              {dimensions.length > 100 && (
                                <p className="mt-1 text-[11px] text-red-400 flex items-center gap-1">
                                  <AlertCircle className="w-3 h-3 flex-shrink-0" />
                                  Kích thước không được vượt quá 100 ký tự.
                                </p>
                              )}
                            </div>
                          </div>

                          <div>
                            <div className="flex items-center justify-between mb-1.5">
                              <label className="block text-xs font-medium text-[#a39ab8]">
                                Mô tả sản phẩm (ngắn gọn)
                              </label>
                              <span className={`text-[10px] font-mono ${shortDescVi.length > 300 ? "text-red-400 font-bold" : "text-[#7b7194]"}`}>
                                {shortDescVi.length}/300
                              </span>
                            </div>
                            <textarea
                              rows={3}
                              maxLength={350}
                              value={shortDescVi}
                              onChange={(e) => setShortDescVi(e.target.value)}
                              placeholder="Túi đeo vai da lộn nâu khoá cài — phù hợp mang đi làm, dạo phố hàng ngày..."
                              className={`w-full bg-[#12081f] border rounded-xl p-3.5 text-xs text-white focus:outline-none transition leading-relaxed ${
                                shortDescVi.length > 300 ? "border-red-500 focus:border-red-500" : "border-[#2e2344] focus:border-[#7520f7]"
                              }`}
                            />
                            {shortDescVi.length > 300 && (
                              <p className="mt-1 text-[11px] text-red-400 flex items-center gap-1">
                                <AlertCircle className="w-3 h-3 flex-shrink-0" />
                                Mô tả ngắn không được vượt quá 300 ký tự.
                              </p>
                            )}
                          </div>

                          <div>
                            <div className="flex items-center justify-between mb-1.5">
                              <label className="block text-xs font-medium text-[#a39ab8]">
                                Câu chuyện sản phẩm / Ghi chú sáng tạo (Story)
                              </label>
                              <span className={`text-[10px] font-mono ${storyVi.length > 2000 ? "text-red-400 font-bold" : "text-[#7b7194]"}`}>
                                {storyVi.length}/2000
                              </span>
                            </div>
                            <textarea
                              rows={4}
                              maxLength={2100}
                              value={storyVi}
                              onChange={(e) => setStoryVi(e.target.value)}
                              placeholder="Chi tiết về quá trình làm ra sản phẩm, nguồn gốc nguyên vật liệu hoặc cảm hứng thiết kế..."
                              className={`w-full bg-[#12081f] border rounded-xl p-3.5 text-xs text-white focus:outline-none transition leading-relaxed ${
                                storyVi.length > 2000 ? "border-red-500 focus:border-red-500" : "border-[#2e2344] focus:border-[#7520f7]"
                              }`}
                            />
                            {storyVi.length > 2000 && (
                              <p className="mt-1 text-[11px] text-red-400 flex items-center gap-1">
                                <AlertCircle className="w-3 h-3 flex-shrink-0" />
                                Câu chuyện sản phẩm không được vượt quá 2.000 ký tự.
                              </p>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Right: Images Management */}
                      <div className="lg:col-span-1 space-y-6">
                        <div className="bg-[#181224] border border-[#2e2344] rounded-2xl p-6 shadow-lg space-y-4">
                          <div className="flex items-center justify-between border-b border-[#2e2344] pb-3">
                            <h3 className="text-xs font-semibold text-white uppercase tracking-wider">
                              Hình ảnh ({images.length})
                            </h3>
                            <span className="text-[10px] text-[#39d6cf] font-mono">
                              Ảnh đầu là ảnh bìa
                            </span>
                          </div>

                          {/* Upload Dropzone */}
                          <div>
                            <label className="flex flex-col items-center justify-center p-6 border-2 border-dashed border-[#2e2344] hover:border-[#7520f7] rounded-xl cursor-pointer bg-[#12081f] transition group text-center">
                              <UploadCloud className="w-8 h-8 text-[#a39ab8] group-hover:text-[#39d6cf] transition mb-2" />
                              <span className="text-xs text-white font-medium">
                                Tải hình ảnh sản phẩm
                              </span>
                              <span className="text-[11px] text-[#7b7194] mt-1">
                                Hỗ trợ JPG, PNG, WebP (Tối đa 10MB)
                              </span>
                              <input
                                type="file"
                                multiple
                                accept="image/*"
                                onChange={handleFileSelect}
                                className="hidden"
                              />
                            </label>
                          </div>

                          {/* Image List */}
                          <div className="space-y-3 max-h-[460px] overflow-y-auto pr-1">
                            {images.map((img, idx) => (
                              <div
                                key={img.id}
                                className="flex items-center gap-3 p-2.5 bg-[#12081f] border border-[#2e2344] rounded-xl"
                              >
                                <div className="w-14 h-14 rounded-lg bg-[#23173d] overflow-hidden flex-shrink-0 relative border border-[#3b2a60]">
                                  {img.previewUrl || img.url ? (
                                    <img
                                      src={img.previewUrl || resolveImageUrl(img.url)}
                                      alt={`Ảnh ${idx + 1}`}
                                      className="w-full h-full object-cover"
                                    />
                                  ) : (
                                    <FileImage className="w-5 h-5 text-[#7b7194] m-auto" />
                                  )}
                                  {idx === 0 && (
                                    <span className="absolute bottom-0 inset-x-0 bg-[#7520f7] text-white text-[9px] font-bold text-center py-0.5">
                                      Bìa
                                    </span>
                                  )}
                                </div>

                                <div className="flex-1 min-w-0">
                                  <div className="text-[11px] text-white truncate font-medium">
                                    Ảnh {idx + 1}
                                  </div>
                                  <div className="text-[10px]">
                                    {img.isUploading ? (
                                      <span className="text-[#39d6cf] flex items-center gap-1 font-mono">
                                        <RefreshCw className="w-2.5 h-2.5 animate-spin" /> Đang tải {img.progress}%
                                      </span>
                                    ) : img.error ? (
                                      <span className="text-red-400 font-medium flex items-center gap-1">
                                        <AlertCircle className="w-2.5 h-2.5" /> Lỗi tải ảnh
                                      </span>
                                    ) : (
                                      <span className="text-emerald-400 font-medium">Sẵn sàng</span>
                                    )}
                                  </div>
                                </div>

                                <div className="flex items-center gap-1">
                                  {idx > 0 && (
                                    <button
                                      type="button"
                                      onClick={() => moveImage(idx, "left")}
                                      className="p-1 hover:bg-[#23173d] rounded text-[#a39ab8] hover:text-white"
                                      title="Di chuyển lên đầu"
                                    >
                                      <ArrowUp className="w-3.5 h-3.5" />
                                    </button>
                                  )}

                                  {idx < images.length - 1 && (
                                    <button
                                      type="button"
                                      onClick={() => moveImage(idx, "right")}
                                      className="p-1 hover:bg-[#23173d] rounded text-[#a39ab8] hover:text-white"
                                      title="Di chuyển xuống"
                                    >
                                      <ArrowDown className="w-3.5 h-3.5" />
                                    </button>
                                  )}

                                  <button
                                    type="button"
                                    onClick={() => removeImage(idx)}
                                    className="p-1 hover:bg-red-950/50 rounded text-[#a39ab8] hover:text-red-400"
                                    title="Xóa ảnh"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Bottom Save/Submit Actions */}
                    <div className="pt-4 border-t border-[#2e2344] flex flex-wrap items-center justify-end gap-3">
                      <button
                        type="button"
                        onClick={() => setPreviewModal("product")}
                        className="flex items-center gap-1.5 px-4 py-2.5 bg-[#181224] hover:bg-[#23173d] text-[#39d6cf] border border-[#39d6cf]/40 hover:border-[#39d6cf] rounded-xl text-xs font-medium transition"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Xem trước sản phẩm (Preview)</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleSaveDraft}
                        disabled={isCurrentEditingLocked || isSaving || isSubmitting || images.some((img) => img.isUploading)}
                        className="flex items-center gap-1.5 px-4 py-2.5 bg-[#23173d] hover:bg-[#322056] text-white rounded-xl text-xs font-medium border border-[#3b2a60] transition disabled:opacity-50 disabled:cursor-not-allowed"
                        title={isCurrentEditingLocked ? "Sản phẩm đang chờ duyệt, vui lòng thu hồi bên tab Yêu cầu chờ duyệt để chỉnh sửa" : undefined}
                      >
                        {isSaving ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                        <span>Lưu bản nháp</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleSubmitReview}
                        disabled={isCurrentEditingLocked || isSubmitting || isSaving || images.some((img) => img.isUploading)}
                        className="flex items-center gap-1.5 px-5 py-2.5 bg-[#7520f7] hover:bg-[#5a12c6] text-white rounded-xl text-xs font-medium transition shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
                        title={isCurrentEditingLocked ? "Sản phẩm đang chờ duyệt, không thể gửi lại" : undefined}
                      >
                        {isSubmitting ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                        <span>Gửi duyệt cho Tí Coolture</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* TAB 3: YÊU CẦU CHỜ DUYỆT (REVIEWS) */}
            {partnerTab === "reviews" && (
              <div className="space-y-8">
                {/* Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h2 className="text-xl font-bold text-white flex items-center gap-2">
                      <Clock className="w-5 h-5 text-amber-400" />
                      Yêu cầu chờ duyệt ({totalPendingReviewsCount})
                    </h2>
                    <p className="text-xs text-[#a39ab8] mt-1">
                      Theo dõi trạng thái các yêu cầu chỉnh sửa thông tin sản phẩm và các sản phẩm mới đăng đang chờ Ban Quản Trị Tí Coolture phê duyệt.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setPartnerTab("products");
                        openCreateForm();
                      }}
                      className="flex items-center gap-2 px-4 py-2.5 bg-[#7520f7] hover:bg-[#5a12c6] text-white font-medium rounded-xl text-xs uppercase tracking-wider transition shadow-sm"
                    >
                      <Plus className="w-4 h-4" />
                      Đăng sản phẩm mới
                    </button>
                  </div>
                </div>

                {/* SECTION A: YÊU CẦU CHỈNH SỬA SẢN PHẨM */}
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-white uppercase tracking-wider flex items-center gap-2">
                      <Edit3 className="w-4 h-4 text-[#39d6cf]" />
                      Yêu cầu chỉnh sửa sản phẩm ({productEditRequests.length})
                    </h3>
                    <span className="text-xs text-[#7b7194]">
                      Đề xuất cập nhật cho các sản phẩm đã có trên hệ thống
                    </span>
                  </div>

                  {productEditRequests.length === 0 ? (
                    <div className="bg-[#181224] border border-[#2e2344] rounded-2xl p-8 text-center">
                      <ClipboardList className="w-10 h-10 text-[#7b7194] mx-auto mb-2 opacity-50" />
                      <p className="text-xs text-[#a39ab8]">
                        Hiện shop chưa có yêu cầu chỉnh sửa sản phẩm nào.
                      </p>
                      <p className="text-[11px] text-[#7b7194] mt-1">
                        Khi bạn chọn "Chỉnh sửa" một sản phẩm đã xuất bản và nhấn "Gửi duyệt", yêu cầu sẽ xuất hiện tại đây.
                      </p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-4">
                      {productEditRequests.map((reqItem) => {
                        const proposal = reqItem.proposed_data || {};
                        const originalProd = reqItem.products || {};
                        const imgUrl = getProductCoverUrl(proposal.images) || getProductCoverUrl(originalProd.product_images);
                        const isPending = reqItem.status === "pending";
                        const isRejected = reqItem.status === "rejected";
                        const isDraft = reqItem.status === "draft";
                        const isApproved = reqItem.status === "approved";

                        return (
                          <div
                            key={reqItem.id}
                            className={`bg-[#181224] border rounded-2xl p-5 transition shadow-lg ${
                              isPending
                                ? "border-amber-500/40 hover:border-amber-500/70"
                                : isRejected
                                ? "border-red-800/60"
                                : "border-[#2e2344]"
                            }`}
                          >
                            <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                              {/* Left: Thumbnail & Info */}
                              <div className="flex items-start gap-4 flex-1">
                                <div className="w-16 h-16 rounded-xl bg-[#23173d] overflow-hidden flex-shrink-0 border border-[#3b2a60] flex items-center justify-center">
                                  {imgUrl ? (
                                    <img
                                      src={imgUrl}
                                      alt={proposal.name_vi || originalProd.name_vi}
                                      className="w-full h-full object-cover"
                                    />
                                  ) : (
                                    <FileImage className="w-6 h-6 text-[#7b7194]" />
                                  )}
                                </div>

                                <div className="space-y-1.5 flex-1 min-w-0">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <h4 className="font-bold text-white text-base truncate">
                                      {proposal.name_vi || originalProd.name_vi || "Sản phẩm không tên"}
                                    </h4>

                                    {/* Status Badge */}
                                    {isPending && (
                                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-amber-950/80 text-amber-300 border border-amber-800/60 flex items-center gap-1">
                                        <Clock className="w-3 h-3" />
                                        Đang chờ duyệt
                                      </span>
                                    )}
                                    {isRejected && (
                                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-red-950/80 text-red-300 border border-red-800/60 flex items-center gap-1">
                                        <AlertCircle className="w-3 h-3" />
                                        Bị từ chối
                                      </span>
                                    )}
                                    {isDraft && (
                                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[#12081f] text-[#a39ab8] border border-[#3b2a60]">
                                        Bản nháp
                                      </span>
                                    )}
                                    {isApproved && (
                                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-emerald-950/80 text-emerald-300 border border-emerald-800/60 flex items-center gap-1">
                                        <CheckCircle2 className="w-3 h-3" />
                                        Đã phê duyệt
                                      </span>
                                    )}
                                  </div>

                                  <div className="flex flex-wrap items-center gap-3 text-xs text-[#a39ab8]">
                                    <span>
                                      Sản phẩm gốc:{" "}
                                      <span className="text-white font-medium">
                                        {originalProd.name_vi || "ID " + reqItem.product_id}
                                      </span>
                                    </span>
                                    <span>•</span>
                                    <span>
                                      Giá đề xuất:{" "}
                                      <span className="text-[#39d6cf] font-mono font-medium">
                                        {typeof proposal.price_vnd === "number"
                                          ? `${proposal.price_vnd.toLocaleString("vi-VN")} ₫`
                                          : "Giá liên hệ"}
                                      </span>
                                    </span>
                                    <span>•</span>
                                    <span>
                                      Gửi lúc:{" "}
                                      <span className="text-[#e2dcfa]">
                                        {new Date(reqItem.created_at).toLocaleString("vi-VN")}
                                      </span>
                                    </span>
                                  </div>

                                  {/* Rejection Note */}
                                  {isRejected && reqItem.reject_reason && (
                                    <div className="mt-2 p-3 bg-red-950/40 border border-red-900/60 rounded-xl text-xs text-red-200 space-y-1">
                                      <span className="font-semibold text-red-300 flex items-center gap-1">
                                        <AlertCircle className="w-3.5 h-3.5" />
                                        Lý do từ chối từ Ban Quản Trị:
                                      </span>
                                      <p className="leading-relaxed">{reqItem.reject_reason}</p>
                                    </div>
                                  )}
                                </div>
                              </div>

                              {/* Right: Actions */}
                              <div className="flex items-center gap-2 flex-shrink-0 self-end md:self-center">
                                <button
                                  type="button"
                                  onClick={() => previewEditRequest(reqItem)}
                                  className="flex items-center gap-1.5 px-3 py-2 bg-[#12081f] hover:bg-[#23173d] text-[#39d6cf] border border-[#39d6cf]/30 hover:border-[#39d6cf] rounded-xl text-xs font-medium transition"
                                  title="Xem trước giao diện sản phẩm sau khi được áp dụng bản sửa này"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                  <span>Xem trước</span>
                                </button>

                                {(isRejected || isDraft) && (
                                  <button
                                    type="button"
                                    onClick={() => openEditRequestForm(reqItem)}
                                    className="flex items-center gap-1.5 px-3 py-2 bg-[#23173d] hover:bg-[#322056] text-white border border-[#3b2a60] rounded-xl text-xs font-medium transition"
                                    title={isRejected ? "Chỉnh sửa lại đề xuất theo lý do từ chối" : "Tiếp tục chỉnh sửa bản nháp đề xuất này"}
                                  >
                                    <Edit3 className="w-3.5 h-3.5 text-[#39d6cf]" />
                                    <span>{isRejected ? "Chỉnh sửa lại" : "Chỉnh sửa tiếp"}</span>
                                  </button>
                                )}

                                {!isApproved && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleCancelEditRequest(
                                        reqItem.id,
                                        proposal.name_vi || originalProd.name_vi || "Sản phẩm"
                                      )
                                    }
                                    className="flex items-center gap-1.5 px-3 py-2 bg-red-950/30 hover:bg-red-950/60 text-red-300 border border-red-800/50 hover:border-red-600 rounded-xl text-xs font-medium transition cursor-pointer"
                                    title="Thu hồi yêu cầu chỉnh sửa này"
                                  >
                                    <RotateCcw className="w-3.5 h-3.5" />
                                    <span>Thu hồi</span>
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* SECTION B: SẢN PHẨM MỚI ĐĂNG CHỜ DUYỆT LẦN ĐẦU */}
                <div className="space-y-4 pt-4 border-t border-[#2e2344]">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-white uppercase tracking-wider flex items-center gap-2">
                      <Package className="w-4 h-4 text-amber-400" />
                      Sản phẩm mới đăng chờ duyệt ({newProductsPending.length})
                    </h3>
                    <span className="text-xs text-[#7b7194]">
                      Sản phẩm được tạo mới cần kiểm duyệt nội dung trước khi xuất bản
                    </span>
                  </div>

                  {newProductsPending.length === 0 ? (
                    <div className="bg-[#181224] border border-[#2e2344] rounded-2xl p-8 text-center">
                      <CheckCircle2 className="w-10 h-10 text-emerald-500/50 mx-auto mb-2" />
                      <p className="text-xs text-[#a39ab8]">
                        Không có sản phẩm mới nào đang chờ duyệt.
                      </p>
                      <p className="text-[11px] text-[#7b7194] mt-1">
                        Tất cả sản phẩm đã được duyệt hoặc chưa gửi duyệt.
                      </p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                      {newProductsPending.map((prod) => {
                        const imgUrl = getProductCoverUrl(prod.product_images);

                        return (
                          <div
                            key={prod.id}
                            className={`bg-[#181224] border rounded-2xl p-4 shadow-lg flex flex-col justify-between gap-4 transition ${
                              prod.status === "rejected"
                                ? "border-red-800/60"
                                : "border-amber-500/40 hover:border-amber-400/70"
                            }`}
                          >
                            <div>
                              <div className="flex items-start gap-3.5">
                                <div className="w-16 h-16 rounded-xl bg-[#23173d] overflow-hidden flex-shrink-0 border border-[#3b2a60] flex items-center justify-center">
                                  {imgUrl ? (
                                    <img
                                      src={imgUrl}
                                      alt={prod.name_vi}
                                      className="w-full h-full object-cover"
                                    />
                                  ) : (
                                    <FileImage className="w-6 h-6 text-[#7b7194]" />
                                  )}
                                </div>

                                <div className="space-y-1 flex-1 min-w-0">
                                  <h4 className="font-bold text-white text-sm truncate">
                                    {prod.name_vi}
                                  </h4>
                                  <div className="text-[11px] text-[#39d6cf] font-mono font-medium">
                                    {prod.price_vnd
                                      ? `${prod.price_vnd.toLocaleString("vi-VN")} ₫`
                                      : "Giá liên hệ"}
                                  </div>
                                  {prod.status === "rejected" ? (
                                    <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-red-950/80 text-red-300 border border-red-800/60">
                                      <AlertCircle className="w-3 h-3" />
                                      Bị từ chối duyệt
                                    </div>
                                  ) : (
                                    <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-amber-950/80 text-amber-300 border border-amber-800/60">
                                      <Clock className="w-3 h-3" />
                                      Chờ BQT duyệt
                                    </div>
                                  )}
                                </div>
                              </div>

                              {prod.status === "rejected" && prod.reject_reason && (
                                <div className="mt-3 p-2.5 bg-red-950/40 border border-red-900/60 rounded-xl text-[11px] text-red-200 space-y-0.5">
                                  <span className="font-semibold text-red-300 flex items-center gap-1">
                                    <AlertCircle className="w-3 h-3" /> Lý do từ chối:
                                  </span>
                                  <p className="leading-relaxed">{prod.reject_reason}</p>
                                </div>
                              )}
                            </div>

                            <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#2e2344]">
                              <button
                                type="button"
                                onClick={() => {
                                  openEditForm(prod);
                                  setPreviewModal("product");
                                }}
                                className="flex items-center gap-1.5 px-3 py-1.5 bg-[#12081f] hover:bg-[#23173d] text-[#39d6cf] border border-[#39d6cf]/30 rounded-xl text-xs font-medium transition"
                                title="Xem trước thông tin sản phẩm"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                <span>Xem trước</span>
                              </button>

                              {prod.status === "rejected" && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setPartnerTab("products");
                                    openEditForm(prod);
                                  }}
                                  className="flex items-center gap-1.5 px-3 py-1.5 bg-[#23173d] hover:bg-[#322056] text-white border border-[#3b2a60] rounded-xl text-xs font-medium transition"
                                  title="Chỉnh sửa lại sản phẩm theo góp ý từ chối"
                                >
                                  <Edit3 className="w-3.5 h-3.5 text-[#39d6cf]" />
                                  <span>Sửa lại</span>
                                </button>
                              )}

                              {prod.status === "pending_review" && (
                                <button
                                  type="button"
                                  disabled={isCancellingUpload === prod.id}
                                  onClick={() => handleCancelUploadRequest(prod.id, prod.name_vi)}
                                  className="flex items-center gap-1.5 px-3 py-1.5 bg-red-950/30 hover:bg-red-950/60 text-red-300 border border-red-800/50 hover:border-red-600 rounded-xl text-xs font-medium transition cursor-pointer disabled:opacity-50"
                                  title="Thu hồi yêu cầu nộp duyệt và chuyển sản phẩm về bản nháp để chỉnh sửa"
                                >
                                  {isCancellingUpload === prod.id ? (
                                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                                  ) : (
                                    <RotateCcw className="w-3.5 h-3.5" />
                                  )}
                                  <span>Thu hồi về bản nháp</span>
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      {/* =========================================================================
          LIVE PREVIEW MODAL (STOREFRONT OR PRODUCT)
          Replicates actual appearance on /stores/[slug] or /products/[slug]
          ========================================================================= */}
      {previewModal && (
        <div
          className={`fixed inset-0 z-50 overflow-y-auto ${
            previewModal === "product" || previewModal === "store"
              ? "bg-paper text-ink"
              : "bg-[#0d0714]/95 backdrop-blur-md text-white"
          }`}
        >
          {/* Top Sticky Header */}
          <div
            className={`sticky top-0 z-50 px-4 sm:px-6 py-3 flex items-center justify-between border-b shadow-md transition-colors ${
              previewModal === "product" || previewModal === "store"
                ? "bg-paper/95 backdrop-blur-md border-ink/10 text-ink"
                : "bg-[#181224] border-[#2e2344] text-white"
            }`}
          >
            <div className="flex items-center gap-2">
              <span
                className={`w-2.5 h-2.5 rounded-full animate-pulse ${
                  previewModal === "product" || previewModal === "store" ? "bg-brand" : "bg-[#39d6cf]"
                }`}
              ></span>
              <span
                className={`text-xs font-mono font-bold ${
                  previewModal === "product" || previewModal === "store" ? "text-brand" : "text-[#39d6cf]"
                }`}
              >
                CHẾ ĐỘ XEM TRƯỚC (LIVE PREVIEW)
              </span>
              <span
                className={`text-xs hidden sm:inline ${
                  previewModal === "product" || previewModal === "store" ? "text-ink/60" : "text-[#a39ab8]"
                }`}
              >
                ·{" "}
                {previewModal === "store"
                  ? `Trang chủ shop (/stores/${shop?.slug || "xem-truoc"})`
                  : `Chi tiết sản phẩm (/products/${editingProductId || "xem-truoc"})`}
              </span>
            </div>

            <button
              onClick={() => {
                setPreviewModal(null);
                setActivePreviewImg(0);
              }}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold border transition shadow-sm ${
                previewModal === "product" || previewModal === "store"
                  ? "bg-paper hover:bg-paper-warm text-ink border-ink/15 hover:border-ink/30"
                  : "bg-[#23173d] hover:bg-[#322056] text-white border-[#3b2a60]"
              }`}
            >
              <X className="w-4 h-4" />
              <span>Đóng bản xem trước</span>
            </button>
          </div>

          {/* STORE PREVIEW (EXACTLY REPLICATING MAIN WEBSITE ShopDisplay.tsx) */}
          {previewModal === "store" && (
            <div className="min-h-screen bg-white text-ink">
              <ShopView store={previewStore} products={previewProducts} isPreview={true} />
            </div>
          )}

          {/* PRODUCT DETAIL PREVIEW (EXACTLY REPLICATING MAIN WEBSITE ProductDetail.tsx) */}
          {previewModal === "product" && (
            <div data-surface="light" data-clarity-mask="true" className="portal-root min-h-screen bg-paper text-ink relative overflow-hidden py-8 font-sans" style={{ fontFamily: "Arial, Helvetica, sans-serif" }}>
              {/* Brand Shapes background decoration — authentic motif from web */}
              <ArcTopRight
                className="pointer-events-none absolute -right-24 -top-24 z-0 opacity-15"
                style={{ width: "clamp(18rem, 38vw, 32rem)" }}
                fill="var(--color-wave)"
              />
              <RibbonLoop
                className="pointer-events-none absolute -left-20 bottom-10 z-0 opacity-15"
                style={{ width: "clamp(18rem, 38vw, 32rem)" }}
                ribbon="var(--color-wave)"
                dot="var(--color-paper)"
              />

              <div className="relative z-10 max-w-6xl mx-auto px-5 md:px-8 space-y-6">
                {/* Breadcrumbs */}
                <nav className="flex flex-wrap items-center gap-1.5 text-[11px] text-ink opacity-60">
                  <span>Sản phẩm</span>
                  <span>›</span>
                  <span>{getCategoryName(categoryId)}</span>
                  <span>›</span>
                  <span className="opacity-90 font-medium text-ink">{nameVi || "Tên sản phẩm"}</span>
                </nav>

                {/* Main 2-column Detail View */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 pb-16">
                  {/* Left: Product Images Gallery ("The Plate") */}
                  <section className="lg:col-span-7">
                    <div className="lg:sticky lg:top-20">
                      <div className="flex gap-3">
                        {/* Desktop Vertical Thumbnails */}
                        {images.length > 1 && (
                          <div className="hidden w-16 shrink-0 flex-col gap-2 md:flex">
                            {images.map((img, idx) => (
                              <button
                                key={img.id || idx}
                                type="button"
                                onClick={() => setActivePreviewImg(idx)}
                                aria-label={`Ảnh ${idx + 1}`}
                                className={`aspect-square overflow-hidden rounded-xl border transition-all ${
                                  activePreviewImg === idx
                                    ? "border-brand ring-2 ring-brand/30 shadow-sm"
                                    : "border-ink/12 opacity-60 hover:opacity-100"
                                }`}
                              >
                                <img
                                  src={img.previewUrl || resolveImageUrl(img.url)}
                                  alt={`Thumbnail ${idx + 1}`}
                                  className="h-full w-full object-cover"
                                />
                              </button>
                            ))}
                          </div>
                        )}

                        {/* Main Hero Frame with rounded-[1.75rem] and bg-paper-warm */}
                        <figure className="min-w-0 flex-1">
                          <div className="aspect-square overflow-hidden rounded-[1.75rem] bg-paper-warm border border-ink/10 shadow-sm flex items-center justify-center">
                            {images[activePreviewImg]?.previewUrl || images[activePreviewImg]?.url ? (
                              <img
                                src={images[activePreviewImg].previewUrl || resolveImageUrl(images[activePreviewImg].url)}
                                alt={nameVi || "Sản phẩm"}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <div className="h-full w-full flex flex-col items-center justify-center text-ink/40 gap-2">
                                <FileImage className="w-10 h-10 opacity-30" />
                                <span className="text-xs">Chưa có hình ảnh nào</span>
                              </div>
                            )}
                          </div>
                          <figcaption className="pt-2 text-[11px] text-ink/45">
                            Ảnh {images.length > 0 ? activePreviewImg + 1 : 0}/{Math.max(1, images.length)} · ảnh hiển thị mẫu trên web
                          </figcaption>
                        </figure>
                      </div>

                      {/* Mobile Horizontal Thumbnails */}
                      {images.length > 1 && (
                        <div className="mt-3 flex gap-2 overflow-x-auto md:hidden pb-1">
                          {images.map((img, idx) => (
                            <button
                              key={img.id || idx}
                              type="button"
                              onClick={() => setActivePreviewImg(idx)}
                              className={`h-16 w-16 shrink-0 overflow-hidden rounded-xl border transition-all ${
                                activePreviewImg === idx ? "border-brand ring-2 ring-brand/30" : "border-ink/12 opacity-70"
                              }`}
                            >
                              <img
                                src={img.previewUrl || resolveImageUrl(img.url)}
                                alt=""
                                className="h-full w-full object-cover"
                              />
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </section>

                  {/* Right: The Reading Column matching ProductDetail.tsx */}
                  <section className="space-y-7 lg:col-span-5">
                    {/* Shop header tag with Logo and Save Button */}
                    <div className="flex items-center justify-between gap-4 border-b border-ink/12 pb-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 border border-ink/10 bg-paper-warm rounded-full overflow-hidden flex items-center justify-center flex-shrink-0 shadow-sm">
                          {shopLogoUrl ? (
                            <img src={resolveImageUrl(shopLogoUrl)} alt={shopName} className="h-full w-full object-cover" />
                          ) : (
                            <Store className="w-4 h-4 text-brand" />
                          )}
                        </div>
                        <span className="text-sm font-semibold text-ink">
                          {shopName || shop?.name || "Tên shop"}
                        </span>
                      </div>
                      <div className="w-9 h-9 rounded-full border border-ink/10 flex items-center justify-center text-ink/40">
                        <Heart className="w-4 h-4" />
                      </div>
                    </div>

                    {/* Title & Price */}
                    <div className="space-y-2">
                      <h1
                        className="text-3xl md:text-4xl font-bold leading-tight normal-case text-ink"
                        style={{ fontFamily: "Arial, Helvetica, sans-serif" }}
                      >
                        {nameVi || "Tên sản phẩm"}
                      </h1>
                      {nameEn && (
                        <p className="text-xs text-ink/50 italic">{nameEn}</p>
                      )}

                      <div className="pt-2">
                        <p className="text-2xl font-bold text-brand">
                          {typeof priceVnd === "number" && priceVnd > 0 ? `${priceVnd.toLocaleString("vi-VN")} ₫` : "Giá liên hệ"}
                        </p>
                      </div>
                    </div>

                    {/* Short Description */}
                    {shortDescVi && (
                      <div className="space-y-2">
                        <h2 className="text-[11px] font-bold uppercase tracking-wider text-ink/45">Mô tả</h2>
                        <p className="text-sm leading-relaxed text-ink/80 whitespace-pre-line">
                          {shortDescVi}
                        </p>
                      </div>
                    )}

                    {/* Spec Table */}
                    <div className="border-t border-ink/12">
                      <dl className="text-xs">
                        <div className="py-2.5 flex items-baseline justify-between gap-4 border-b border-ink/12">
                          <dt className="text-[11px] uppercase tracking-wider text-ink/50">Chất liệu</dt>
                          <dd className="font-medium text-ink text-right">{material || "—"}</dd>
                        </div>
                        <div className="py-2.5 flex items-baseline justify-between gap-4 border-b border-ink/12">
                          <dt className="text-[11px] uppercase tracking-wider text-ink/50">Kích thước</dt>
                          <dd className="font-medium text-ink text-right">{dimensions || "—"}</dd>
                        </div>
                        <div className="py-2.5 flex items-baseline justify-between gap-4 border-b border-ink/12">
                          <dt className="text-[11px] uppercase tracking-wider text-ink/50">Danh mục</dt>
                          <dd className="font-medium text-ink text-right">{getCategoryName(categoryId)}</dd>
                        </div>
                        <div className="py-2.5 flex items-baseline justify-between gap-4 border-b border-ink/12">
                          <dt className="text-[11px] uppercase tracking-wider text-ink/50">Shop</dt>
                          <dd className="font-medium text-ink text-right">{shopName || shop?.name || "—"}</dd>
                        </div>
                        <div className="py-2.5 flex items-baseline justify-between gap-4 border-b border-ink/12">
                          <dt className="text-[11px] uppercase tracking-wider text-ink/50">Khu vực</dt>
                          <dd className="font-medium text-ink text-right">{shopAddress || shop?.address || "—"}</dd>
                        </div>
                      </dl>
                    </div>

                    {/* Action Button */}
                    <div className="space-y-2 pt-2">
                      <button
                        type="button"
                        className="flex w-full items-center justify-between border border-brand bg-brand px-5 py-3.5 text-xs font-semibold text-paper transition-colors hover:bg-brand-deep rounded-xl shadow-md"
                      >
                        <span>Nhắn shop để đặt</span>
                        <ExternalLink className="h-3.5 w-3.5" />
                      </button>
                      <p className="text-[11px] leading-relaxed text-ink/50 text-center">
                        Tí Coolture không bán hàng và không xử lý giao dịch.
                      </p>
                    </div>

                    {/* Story Section */}
                    {Boolean(storyVi && storyVi.trim()) && (
                      <div className="border border-ink/12 bg-paper-warm rounded-2xl p-4 sm:p-5 space-y-1.5 shadow-sm">
                        <h3 className="text-[11px] font-bold uppercase tracking-wider text-brand">
                          Câu chuyện sản phẩm
                        </h3>
                        <p className="text-xs text-ink/80 leading-relaxed whitespace-pre-line">
                          {storyVi}
                        </p>
                      </div>
                    )}
                  </section>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
      {adminPreviewProduct && (
        <div
          className="fixed inset-0 z-[60] overflow-y-auto bg-[#0d0714]/95 p-4 text-white backdrop-blur-sm sm:p-8"
          role="dialog"
          aria-modal="true"
          aria-label={`Xem trước sản phẩm ${adminPreviewProduct.name_vi || ""}`}
        >
          <div className="mx-auto max-w-5xl">
            <div className="sticky top-0 z-10 mb-6 flex items-center justify-between border-b border-[#2e2344] bg-[#0d0714]/95 py-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#39d6cf]">Preview sản phẩm</p>
                <p className="text-xs text-[#a39ab8]">
                  {adminPreviewProduct.shops?.name || "Shop"} · {adminPreviewProduct.categories?.name_vi || "Chung"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAdminPreviewProduct(null)}
                className="flex items-center gap-2 rounded-lg border border-[#3b2a60] px-3 py-2 text-xs text-white hover:bg-[#23173d] focus:outline-none focus:ring-2 focus:ring-[#39d6cf]"
              >
                <X className="h-4 w-4" />
                Đóng preview
              </button>
            </div>
            <div className="grid gap-8 rounded-2xl border border-[#2e2344] bg-[#181224] p-5 shadow-xl md:grid-cols-2 md:p-8">
              <section>
                {(() => {
                  const previewImages = adminPreviewProduct.product_images || [];
                  const image = previewImages[activePreviewImg] || previewImages[0];
                  return (
                    <>
                      <div className="aspect-square overflow-hidden rounded-xl bg-[#12081f]">
                        {image?.url ? (
                          <img
                            src={resolveImageUrl(image.url)}
                            alt={image.alt_vi || adminPreviewProduct.name_vi}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full items-center justify-center text-sm text-[#a39ab8]">
                            Chưa có ảnh sản phẩm
                          </div>
                        )}
                      </div>
                      {previewImages.length > 1 && (
                        <div className="mt-3 flex gap-2 overflow-x-auto">
                          {previewImages.map((previewImage: any, index: number) => (
                            <button
                              key={previewImage.id || index}
                              type="button"
                              onClick={() => setActivePreviewImg(index)}
                              aria-label={`Xem ảnh ${index + 1}`}
                              aria-pressed={activePreviewImg === index}
                              className={`h-16 w-16 shrink-0 overflow-hidden rounded-lg border-2 ${
                                activePreviewImg === index ? "border-[#39d6cf]" : "border-[#2e2344]"
                              }`}
                            >
                              <img src={resolveImageUrl(previewImage.url)} alt="" className="h-full w-full object-cover" />
                            </button>
                          ))}
                        </div>
                      )}
                    </>
                  );
                })()}
              </section>
              <section className="space-y-5">
                <div>
                  <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[#39d6cf]">
                    {adminPreviewProduct.categories?.name_vi || "Sản phẩm thủ công"}
                  </p>
                  <h2 className="text-2xl font-bold">{adminPreviewProduct.name_vi}</h2>
                  {adminPreviewProduct.name_en && (
                    <p className="mt-1 text-sm italic text-[#a39ab8]">{adminPreviewProduct.name_en}</p>
                  )}
                  <p className="mt-4 text-xl font-bold text-[#39d6cf]">
                    {adminPreviewProduct.price_vnd
                      ? `${adminPreviewProduct.price_vnd.toLocaleString("vi-VN")} ₫`
                      : "Liên hệ shop"}
                  </p>
                </div>
                {adminPreviewProduct.short_desc_vi && (
                  <p className="border-t border-[#2e2344] pt-4 text-sm leading-relaxed text-white/85">
                    {adminPreviewProduct.short_desc_vi}
                  </p>
                )}
                <dl className="divide-y divide-[#2e2344] border-y border-[#2e2344] text-sm">
                  <div className="flex justify-between gap-4 py-3">
                    <dt className="text-[#a39ab8]">Shop</dt>
                    <dd className="text-right">{adminPreviewProduct.shops?.name || "—"}</dd>
                  </div>
                  {adminPreviewProduct.dimensions && (
                    <div className="flex justify-between gap-4 py-3">
                      <dt className="text-[#a39ab8]">Kích thước</dt>
                      <dd className="text-right">{adminPreviewProduct.dimensions}</dd>
                    </div>
                  )}
                </dl>
                {Boolean(adminPreviewProduct.story_vi && adminPreviewProduct.story_vi.trim()) && (
                  <div className="rounded-xl border border-[#2e2344] bg-[#12081f] p-4">
                    <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-[#39d6cf]">
                      Câu chuyện sản phẩm
                    </h3>
                    <p className="whitespace-pre-line text-sm leading-relaxed text-white/80">
                      {adminPreviewProduct.story_vi}
                    </p>
                  </div>
                )}
              </section>
            </div>
          </div>
        </div>
      )}
      {profileImageCrop && (
        <ImageCropDialog
          file={profileImageCrop.file}
          title={
            profileImageCrop.kind === "cover"
              ? "Căn ảnh bìa shop"
              : profileImageCrop.kind === "hero"
              ? "Căn ảnh Hero trang chủ (16:9)"
              : "Căn ảnh đại diện shop"
          }
          aspectRatio={
            profileImageCrop.kind === "cover"
              ? 2.5
              : profileImageCrop.kind === "hero"
              ? 16 / 9
              : 1
          }
          showSafeZone={profileImageCrop.kind === "cover"}
          shape={profileImageCrop.kind === "logo" ? "circle" : "rectangle"}
          outputWidth={profileImageCrop.kind === "logo" ? 512 : 1920}
          quality={profileImageCrop.kind === "logo" ? 0.85 : 0.88}
          onCancel={() => setProfileImageCrop(null)}
          onConfirm={handleConfirmProfileImageCrop}
        />
      )}
    </div>
  );
}
