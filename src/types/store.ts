export interface User {
  id: number;
  email: string;
  role: 'customer' | 'admin';
  full_name: string;
  phone: string;
  gender: string;
  created_at: string;
}

export interface Category {
  id: number;
  name: string;
  slug: string;
  description: string;
  product_count: number;
  created_at: string;
}

export interface ProductImage {
  id: number;
  product_id: number;
  image_url: string;
  is_primary: number | boolean;
  sort_order: number;
}

export interface Product {
  id: number;
  category_id: number;
  category_name: string;
  category_slug: string;
  name: string;
  slug: string;
  brand: string;
  description: string;
  original_price: number;
  selling_price: number;
  discount_percent: number;
  stock: number;
  rating: number;
  review_count: number;
  is_featured: boolean;
  is_bestseller: boolean;
  is_active: boolean;
  primary_image: string;
  images: ProductImage[];
  created_at: string;
  updated_at: string;
}

export interface CartItem {
  item_id: number;
  product_id: number;
  quantity: number;
  name: string;
  brand: string;
  slug: string;
  original_price: number;
  selling_price: number;
  discount_percent: number;
  stock: number;
  is_active: boolean;
  category_name: string;
  primary_image: string;
  stock_issue: boolean;
  effective_max_qty: number;
  line_mrp: number;
  line_total: number;
}

export interface CartSummary {
  itemCount: number;
  subtotalMrp: number;
  totalSelling: number;
  totalDiscount: number;
  deliveryFee: number;
  freeDeliveryThreshold: number;
  totalPayable: number;
}

export interface CartState {
  cartId: number | null;
  items: CartItem[];
  summary: CartSummary;
}

export interface WishlistItem extends Product {
  wishlist_id: number;
  saved_at: string;
}

export interface Address {
  id: number;
  recipient_name: string;
  phone: string;
  address_line1: string;
  address_line2: string;
  city: string;
  state: string;
  postal_code: string;
  address_type: 'Home' | 'Work' | 'Other';
  is_default: number;
  created_at: string;
}

export type OrderStatus = 'Pending' | 'Confirmed' | 'Shipped' | 'Delivered' | 'Cancelled';

export interface OrderItem {
  id: number;
  order_id: number;
  product_id: number;
  product_name_snapshot: string;
  product_image_snapshot: string;
  unit_original_price: number;
  unit_selling_price: number;
  quantity: number;
  line_total: number;
}

export interface Order {
  id: number;
  order_number: string;
  user_id: number;
  payment_method: 'COD';
  status: OrderStatus;
  subtotal_mrp: number;
  total_discount: number;
  delivery_fee: number;
  total_payable: number;
  created_at: string;
  updated_at: string;
  customer_email?: string;
  customer_name?: string;
  address: {
    recipient_name?: string;
    phone?: string;
    address_line1?: string;
    address_line2?: string;
    city?: string;
    state?: string;
    postal_code?: string;
    address_type?: string;
  };
  items: OrderItem[];
}

export interface AdminOverview {
  metrics: {
    totalUsers: number;
    totalCustomers: number;
    totalProducts: number;
    activeProducts: number;
    outOfStock: number;
    lowStock: number;
    totalOrders: number;
    totalSales: number;
    deliveredSales: number;
  };
  statusBreakdown: Array<{ status: string; count: number; amount: number }>;
  categorySales: Array<{ category_name: string; units_sold: number; revenue: number }>;
  recentOrders: Array<{
    id: number;
    order_number: string;
    status: OrderStatus;
    total_payable: number;
    created_at: string;
    customer_email: string;
    customer_name: string;
  }>;
}

export interface AdminCustomer {
  id: number;
  email: string;
  role: string;
  is_active: number;
  created_at: string;
  full_name: string;
  phone: string;
  gender: string;
  order_count: number;
  total_spent: number;
}

export type PageView =
  | { name: 'home' }
  | { name: 'catalog'; category?: string; query?: string; filter?: 'featured' | 'bestseller' | 'deals' }
  | { name: 'product'; productId: number }
  | { name: 'checkout' }
  | { name: 'order-success'; orderNumber: string }
  | { name: 'account'; tab: 'profile' | 'addresses' | 'wishlist' | 'orders' }
  | { name: 'admin'; tab: 'overview' | 'products' | 'categories' | 'orders' | 'customers' };
