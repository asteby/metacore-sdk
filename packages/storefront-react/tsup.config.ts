import { defineConfig } from 'tsup'

export default defineConfig({
  entry: {
    index: 'src/index.ts',
    mockups: 'src/mockups/index.ts',
    cart: 'src/cart-drawer/index.ts',
    revalidate: 'src/revalidate/index.ts',
    checkout: 'src/checkout/index.ts',
    'checkout-server': 'src/checkout/server.ts',
    fitment: 'src/fitment/index.ts',
    payments: 'src/payments/index.ts',
    'payments-server': 'src/payments/server.ts',
    account: 'src/account/index.ts',
    'account-server': 'src/account/server.ts',
    fiscal: 'src/fiscal/index.ts',
    subjects: 'src/subjects/index.ts',
    'subjects-server': 'src/subjects/server.ts',
    'fiscal-server': 'src/fiscal/server.ts',
    promotions: 'src/promos/index.ts',
    postal: 'src/postal/index.ts',
    tracking: 'src/tracking/index.ts',
    contact: 'src/contact/index.ts',
    product: 'src/product/index.ts',
    reviews: 'src/reviews/index.ts',
    hero: 'src/hero/index.ts',
    ui: 'src/ui/index.ts',
    destination: 'src/destination/index.ts',
    analytics: 'src/analytics/index.ts',
  },
  format: ['esm', 'cjs'],
  // tsup's dts worker sets `baseUrl`, deprecated in TypeScript 6.
  dts: { compilerOptions: { ignoreDeprecations: '6.0' } },
  sourcemap: true,
  clean: true,
  target: 'es2022',
  // The ONLY piece of metacore-ui that ships is its unstyled native-select-base (~1.4 KB), bundled so `./ui` has no
  // runtime dependency on @asteby/metacore-ui (a required peer would drag its own peers: tailwind >= 4, react-i18next...).
  // The code still comes from metacore-ui (single source); its lucide icon is bundled with it (tree-shaken to one icon).
  // Any other metacore-ui import stays external and is rejected by src/metacore-ui-budget.test.ts.
  noExternal: ['@asteby/metacore-ui/primitives/native-select-base', 'lucide-react'],
  external: ['react','react/jsx-runtime', '@asteby/storefront', '@asteby/storefront/geo', '@asteby/storefront/mockup', '@asteby/storefront/analytics', '@asteby/storefront/merchant', /^@asteby\/metacore-ui(\/|$)/],
  treeshake: true,
})
