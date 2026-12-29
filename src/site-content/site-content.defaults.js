/** Seeds the singleton SiteContent document the first time it's read. */
const DEFAULT_SITE_CONTENT = {
  announcements: [
    { text: 'Free delivery on orders over ₹999', href: '/products' },
    { text: 'Cash on delivery available', href: '/products' },
    { text: 'See the deals of the day', href: '/#deals' },
  ],
  heroSlides: [
    {
      id: 'deals',
      eyebrow: 'Deals of the day',
      title: 'Big savings on bestsellers',
      subtitle: 'Fresh discounts every day across fashion, electronics and more.',
      cta: { label: 'Shop deals', href: '#deals' },
      theme: 'brand',
      productSource: 'deals',
      icon: 'BadgePercent',
      image: null,
    },
    {
      id: 'new-arrivals',
      eyebrow: 'Just landed',
      title: 'New arrivals are here',
      subtitle: 'Be the first to shop the latest products in store.',
      cta: { label: 'Explore new arrivals', href: '#new-arrivals' },
      theme: 'dark',
      productSource: 'new-arrivals',
      icon: 'Sparkles',
      image: null,
    },
    {
      id: 'cod',
      eyebrow: 'Shop with confidence',
      title: 'Cash on delivery available',
      subtitle: 'Pay when your order arrives, or pay online securely.',
      cta: { label: 'Start shopping', href: '/products' },
      theme: 'accent',
      productSource: null,
      icon: 'Banknote',
      image: null,
    },
  ],
  highlights: [
    { title: 'Free delivery', desc: 'On orders over ₹999', icon: 'Truck' },
    { title: 'Cash on delivery', desc: 'Pay when it arrives', icon: 'Banknote' },
    { title: 'Secure payments', desc: 'Encrypted online checkout', icon: 'ShieldCheck' },
    { title: 'Easy cancellation', desc: 'Cancel before it ships', icon: 'Undo2' },
  ],
  productInfo: [
    {
      id: 'delivery',
      title: 'Delivery',
      text: 'Orders over ₹999 are delivered free. Choose or add your delivery address at checkout, then follow the order status from My orders.',
    },
    {
      id: 'payment',
      title: 'Payment options',
      text: 'Pay in cash when your order arrives, or pay online at checkout. If you have a coupon code, enter it at checkout before placing the order.',
    },
    {
      id: 'cancellation',
      title: 'Cancellation',
      text: 'You can cancel an order from My orders until it ships.',
    },
  ],
  priceTiles: [499, 999, 1999, 4999],
  budgetRail: { maxPrice: 999 },
};

module.exports = { DEFAULT_SITE_CONTENT };
