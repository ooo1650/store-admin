export type Role = "owner" | "staff";
export type Me = { id: number; username: string; full_name: string; email: string; phone: string; role: Role };

export type ImageUrls = {
  id: number;
  /** 200 px, lower quality: for small admin thumbnails (falls back to w400 on the server). */
  thumb: string | null;
  w400: string | null;
  w800: string | null;
  w1600: string | null;
  alt: string;
  colourway: number | null;
};
export type StockStatus = "ok" | "low" | "out";
export type SizeSystem = "EU" | "UK" | "US_M" | "US_W";

export type Brand = { id: number; name: string; slug: string; is_active: boolean; article_count?: number };
export type Category = Brand & { sort_order: number };

export type Variant = {
  id: number;
  colourway: number;
  sku: string;
  size_system: SizeSystem;
  size_label: string;
  size_sort: string;
  barcode: string | null;
  low_stock_level: number;
  is_active: boolean;
  quantity_on_hand: number;
  stock_status: StockStatus;
  avg_cost_paisa?: number;
};
export type ArticleImage = {
  id: number;
  article: number;
  colourway: number | null;
  alt_text: string;
  sort_order: number;
  is_main: boolean;
  width: number;
  height: number;
  urls: ImageUrls;
};
export type Colourway = {
  id: number;
  article: number;
  name: string;
  swatch_hexes: string[];
  price_override_paisa: number | null;
  price_paisa: number;
  sort_order: number;
  is_active: boolean;
  variants: Variant[];
  images: ArticleImage[];
};
export type ArticleStatus = "draft" | "live" | "coming_soon" | "archived";
export type Gender = "men" | "women" | "unisex" | "kids";
export type ArticleBase = {
  id: number;
  name: string;
  slug: string;
  brand: number;
  brand_name: string;
  category: number;
  category_name: string;
  gender: Gender;
  description: string;
  tags: string[];
  base_price_paisa: number;
  sale_price_paisa: number | null;
  price_paisa: number;
  cost_price_paisa?: number;
  status: ArticleStatus;
  show_on_website: boolean;
  is_featured: boolean;
  is_new_arrival: boolean;
  release_date: string | null;
  created_at: string;
  updated_at: string;
};
export type SizeChip = { size_system: SizeSystem; size_label: string; qty: number; status: StockStatus };
export type ArticleListItem = ArticleBase & {
  main_image: ImageUrls | null;
  sizes: SizeChip[];
  swatches: { id: number; name: string; hexes: string[] }[];
  total_on_hand: number;
};
export type ArticleDetail = ArticleBase & { colourways: Colourway[]; images: ArticleImage[] };

export type VariantBrief = {
  id: number;
  sku: string;
  size_system: SizeSystem;
  size_label: string;
  barcode: string | null;
  quantity_on_hand: number;
  low_stock_level: number;
  article: { id: number; name: string; brand: string };
  colourway: { id: number; name: string; hexes: string[]; price_paisa: number };
  image: ImageUrls | null;
};

export type MovementType =
  | "received"
  | "sold_in_shop"
  | "sold_online"
  | "order_reserved"
  | "reservation_released"
  | "customer_return"
  | "damaged"
  | "count_correction";
export type Movement = {
  id: number;
  type: MovementType;
  type_label: string;
  qty: number;
  balance_after: number;
  reason: string;
  unit_cost_paisa?: number | null;
  created_at: string;
  created_at_bs: string | null;
  user: string;
  variant: VariantBrief;
  sale_id: number | null;
  receipt_id: number | null;
  count_id: number | null;
  is_reversal: boolean;
};
export type Supplier = { id: number; name: string; phone: string; note: string; is_active: boolean };
export type Receipt = {
  id: number;
  supplier: number | null;
  supplier_name: string | null;
  reference: string;
  note: string;
  received_at: string;
  received_at_bs: string | null;
  created_by_name: string | null;
  total_qty: number;
  lines: { id: number; variant: VariantBrief; qty: number; unit_cost_paisa?: number }[];
};
export type StockCount = {
  id: number;
  brand: number | null;
  category: number | null;
  scope_label: string;
  status: "open" | "finished" | "cancelled";
  note: string;
  started_by_name: string | null;
  started_at: string;
  started_at_bs: string | null;
  finished_by_name: string | null;
  finished_at: string | null;
  progress: { total: number; counted: number; differences: number };
};
export type CountLine = {
  id: number;
  variant: VariantBrief;
  expected_qty: number;
  counted_qty: number | null;
  difference: number | null;
};

export type LowSize = {
  variant_id: number;
  sku: string;
  colourway: string;
  colourway_id: number;
  size_system: SizeSystem;
  size_label: string;
  qty: number;
  low_stock_level: number;
  status: StockStatus;
};
export type LowGroup = {
  article: { id: number; name: string; brand: string };
  image: ImageUrls | null;
  out: number;
  low: number;
  sizes: LowSize[];
};

export type PaymentMethod = "cash" | "qr" | "card";
export type SaleLine = {
  id: number;
  variant: VariantBrief;
  qty: number;
  list_price_paisa: number;
  unit_price_paisa: number;
  unit_cost_paisa?: number;
  price_reason: string;
  line_total_paisa: number;
};
export type Sale = {
  id: number;
  number: string;
  payment_method: PaymentMethod;
  customer_name: string;
  customer_phone: string;
  note: string;
  total_paisa: number;
  status: "completed" | "undone";
  sold_at: string;
  sold_at_bs: string | null;
  sold_by_name: string | null;
  undone_at: string | null;
  undone_by_name: string | null;
  undo_reason: string;
  can_undo: boolean;
  pairs: number;
  lines: SaleLine[];
};

export type ReportRow = {
  key: string | number;
  label: string;
  qty: number;
  revenue_paisa: number;
  sales: number;
  brand?: string;
  cost_paisa?: number;
  profit_paisa?: number;
  image?: ImageUrls | null;
};
export type ReportTotals = {
  qty: number;
  revenue_paisa: number;
  sales: number;
  cost_paisa?: number;
  profit_paisa?: number;
  margin_pct?: number | null;
};

export type Period = {
  from: string;
  to: string;
  revenue_paisa: number;
  qty: number;
  sales: number;
  profit_paisa?: number;
  prev_revenue_paisa: number;
  prev_qty: number;
  revenue_change_pct: number | null;
  qty_change_pct: number | null;
};
export type Dashboard = {
  today: string;
  today_bs: string;
  periods: { today: Period; week: Period; month: Period };
  trend: { date: string; label: string; revenue_paisa: number; qty: number }[];
  channels: { channel: "shop" | "website"; label: string; revenue_paisa: number; qty: number }[];
  top_articles: {
    id: number;
    name: string;
    brand: string;
    qty: number;
    revenue_paisa: number;
    image: ImageUrls | null;
  }[];
  running_out: {
    variant_id: number;
    article_id: number;
    article: string;
    brand: string;
    colourway: string;
    size: string;
    qty: number;
    low_stock_level: number;
    image: ImageUrls | null;
  }[];
  stock_alerts: { out: number; low: number };
  dead_stock: {
    days: number;
    articles: number;
    pairs: number;
    value_at_price_paisa: number;
    top: {
      key: number;
      label: string;
      brand: string;
      pairs: number;
      value_at_price_paisa: number;
      last_sold: string | null;
      days_since_sale: number | null;
      image: ImageUrls | null;
    }[];
  };
  pending_orders: number;
  orders: {
    new_today: number;
    waiting_call: number;
    awaiting_payment: number;
    to_confirm: number;
    to_pack: number;
    on_the_way: number;
  };
};

export type ShopSettings = {
  shop_name: string;
  shop_phone: string;
  shop_address: string;
  shop_email: string;
  accent_color: string;
  low_stock_default: number;
  delivery_charge_inside_valley_paisa: number;
  delivery_charge_outside_valley_paisa: number;
  digest_enabled: boolean;
  reservation_hold_hours: number;
  max_open_orders_per_phone: number;
  order_email_enabled: boolean;
  payment_esewa_id: string;
  payment_khalti_id: string;
  payment_bank_details: string;
  shop_hours: string;
  shop_map_url: string;
  social_instagram: string;
  social_facebook: string;
  social_tiktok: string;
  confirm_call_hours: number;
  coupons_enabled: boolean;
  staff_can_discount: boolean;
  staff_can_finish_counts: boolean;
  max_pairs_per_phone_per_day: number;
  free_delivery_over_paisa: number;
};
export type User = {
  id: number;
  username: string;
  full_name: string;
  email: string;
  phone: string;
  role: Role;
  is_active: boolean;
  last_login: string | null;
};
export type AuditEntry = {
  id: number;
  user_name: string;
  action: string;
  model: string;
  object_id: string;
  object_repr: string;
  summary: string;
  changes: Record<string, unknown>;
  created_at: string;
  created_at_bs: string | null;
};

/* ---------- web orders ---------- */

export type OrderStatus =
  | "new"
  | "contacted"
  | "payment_verified"
  | "confirmed"
  | "packed"
  | "out_for_delivery"
  | "delivered"
  | "cancelled"
  | "returned";
export type OrderPaymentMethod = "cod" | "esewa" | "khalti" | "bank";
export type PaymentStatus = "pending" | "proof_uploaded" | "verified" | "cod";
export type Reservation = "held" | "expired" | "sold" | "released";

export type OrderListItem = {
  id: number;
  number: string;
  status: OrderStatus;
  status_label: string;
  full_name: string;
  phone: string;
  city: string;
  district: string;
  zone: string;
  zone_label: string;
  payment_method: OrderPaymentMethod;
  payment_method_label: string;
  payment_status: PaymentStatus;
  payment_status_label: string;
  has_proof: boolean;
  total_paisa: number;
  pairs: number;
  summary: string;
  image: ImageUrls | null;
  placed_at: string;
  placed_at_bs: string | null;
  reservation: Reservation;
  reserved_until: string | null;
  customer: number;
  customer_blocked: boolean;
};
export type OrderItem = {
  id: number;
  variant: number;
  article_id: number;
  brand_name: string;
  article_name: string;
  colour_name: string;
  size_label: string;
  sku: string;
  qty: number;
  returned_qty: number;
  unit_price_paisa: number;
  line_total_paisa: number;
  unit_cost_paisa?: number | null;
  available_now: number;
  image: ImageUrls | null;
};
export type OrderEvent = {
  id: number;
  kind: string;
  kind_label: string;
  from_status: string;
  to_status: string;
  text: string;
  by: string;
  created_at: string;
  created_at_bs: string | null;
};
export type NextStep = {
  to: OrderStatus;
  label: string;
  danger: boolean;
  needs: "reference" | "reason" | "items" | "courier" | null;
};
export type CustomerBrief = {
  id: number;
  full_name: string;
  phone: string;
  email: string;
  city: string;
  district: string;
  orders_count: number;
  spent_paisa: number | null;
  notes: string;
  is_blocked: boolean;
  blocked_reason: string;
  first_order_at: string | null;
  created_at: string;
};
export type Customer = CustomerBrief & {
  alt_phone: string;
  province: string;
  ward: string;
  street: string;
  updated_at: string;
  orders?: OrderListItem[];
};
export type OrderDetail = OrderListItem & {
  alt_phone: string;
  email: string;
  province: string;
  province_label: string;
  ward: string;
  street: string;
  delivery_note: string;
  courier_name: string;
  tracking_number: string;
  placed_by_staff: boolean;
  subtotal_paisa: number;
  delivery_paisa: number;
  discount_paisa: number;
  payment_reference: string;
  payment_verified_at: string | null;
  payment_verified_by_name: string | null;
  contacted_at: string | null;
  confirmed_at: string | null;
  packed_at: string | null;
  shipped_at: string | null;
  delivered_at: string | null;
  cancelled_at: string | null;
  cancel_reason: string;
  returned_at: string | null;
  source_ip?: string | null;
  items: OrderItem[];
  events: OrderEvent[];
  proofs: { id: number; url: string; width: number; height: number; uploaded_at: string }[];
  next_steps: NextStep[];
  customer_info: CustomerBrief | null;
};
export type OrderSummary = {
  tabs: { key: string; label: string; count: number }[];
  all: number;
  new: number;
  new_today: number;
  waiting_call: number;
  awaiting_payment: number;
  to_pack: number;
  holds_expiring: number;
  latest: { id: number; number: string; placed_at: string } | null;
};
