import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { CoatingDot } from '@/components/coating-dot';
import { CategoryLensBleed } from '@/components/shop-category-card';
import type { BrandColorScheme } from '@/constants/brand-colors';
import { useThemedStyles } from '@/hooks/use-themed-styles';
import { useTopContentInset } from '@/hooks/use-top-content-inset';
import { appAlert } from '@/lib/app-alert';
import { useCart } from '@/lib/cart';
import { buildCartLineId } from '@/lib/cart-utils';
import { catalogImageSourceForLensType } from '@/lib/catalog-images-api';
import { fetchCatalogPowers, type CatalogPower } from '@/lib/catalog-stock-api';
import { catalogPowerToShopProduct } from '@/lib/catalog-power-lens';
import { useBrandColors, useResolvedColorScheme } from '@/lib/theme-provider';
import { fetchStorefrontProducts, type StorefrontShopProduct } from '@/lib/lenses-api';
import { useGetCatalogPowers } from '@/lib/modules/catalog-stock/query/use-get-catalog-powers';
import {
  catalogPowerToLensItem,
  formatCatalogPowerLabel,
  isStorefrontCutoverFamily,
  storefrontFamilyToLensType,
} from '@/lib/storefront-buy';

export default function StorefrontProductBuyScreen() {
  const router = useRouter();
  const colors = useBrandColors();
  const colorScheme = useResolvedColorScheme();
  const styles = useThemedStyles(createStyles);
  const topInset = useTopContentInset();
  const { addToCart, updateQuantity, items: cartItems } = useCart();
  const params = useLocalSearchParams<{
    productId?: string;
    cardId?: string;
    category?: string;
  }>();

  const productId = useMemo(() => {
    const raw = Array.isArray(params.productId) ? params.productId[0] : params.productId;
    return raw?.trim() ?? '';
  }, [params.productId]);
  const cardId = useMemo(() => {
    const raw = Array.isArray(params.cardId) ? params.cardId[0] : params.cardId;
    return raw?.trim() ?? '';
  }, [params.cardId]);

  const [product, setProduct] = useState<StorefrontShopProduct | null>(null);
  const [loadProductError, setLoadProductError] = useState<string | null>(null);
  const [loadingProduct, setLoadingProduct] = useState(true);
  const [page, setPage] = useState(1);
  const [powerSearch, setPowerSearch] = useState('');
  const [powerQuery, setPowerQuery] = useState('');
  const [selectedPowerId, setSelectedPowerId] = useState('');
  const [quantityInput, setQuantityInput] = useState('1');
  const [submitting, setSubmitting] = useState(false);

  // Use route productId immediately — waiting on `product` caused an unscoped
  // /api/catalog/powers fetch (all priced leaves) before the product loaded.
  const { data, loading, error: powersError, refetch } = useGetCatalogPowers({
    productId: productId || undefined,
    q: powerQuery.trim() || undefined,
    page,
    limit: 20,
    enabled: Boolean(productId),
  });

  const selectedPower = data?.items.find((row) => row.id === selectedPowerId);
  const coating = product?.coatingName?.trim() || product?.coating?.trim() || null;
  const imageSource = product
    ? catalogImageSourceForLensType(storefrontFamilyToLensType(product.familyCode), colorScheme)
    : null;

  useEffect(() => {
    if (!productId) {
      return;
    }

    let cancelled = false;
    void (async () => {
      setLoadingProduct(true);
      try {
        const match = cardId
          ? (await fetchStorefrontProducts(cardId)).find((row) => row.productId === productId) ?? null
          : (await fetchCatalogPowers({ productId, limit: 1 })).items[0];
        const resolved = match && 'variantId' in match
          ? catalogPowerToShopProduct(match)
          : match;
        if (!cancelled) {
          setProduct(resolved ?? null);
          setLoadProductError(resolved ? null : 'Product not available in the catalog.');
        }
      } catch {
        if (!cancelled) setLoadProductError('Unable to load product.');
      } finally {
        if (!cancelled) setLoadingProduct(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [productId, cardId]);

  async function handleAddToCart(power: CatalogPower) {
    if (!product) return;
    const units = Number(quantityInput);
    if (!Number.isInteger(units) || units <= 0) {
      appAlert('Invalid quantity', 'Enter a whole number of pairs.');
      return;
    }
    if (units > power.available) {
      appAlert('Not enough stock', `Only ${power.available} pair(s) available.`);
      return;
    }

    const lensItem = catalogPowerToLensItem(power, product);
    const lineId = buildCartLineId({
      id: lensItem.id,
      sph: lensItem.sph,
      cyl: lensItem.cyl,
      add: lensItem.add,
      axis: lensItem.axis,
      eye: lensItem.eye,
    });
    const existing = cartItems.find((entry) => entry.cartLineId === lineId);

    setSubmitting(true);
    try {
      if (existing) {
        await updateQuantity(lineId, units);
      } else {
        await addToCart(lensItem, units);
      }
      router.push('/(tabs)/cart');
    } catch (err) {
      appAlert('Add to cart failed', err instanceof Error ? err.message : 'Try again.');
    } finally {
      setSubmitting(false);
    }
  }

  if (loadingProduct && productId) {
    return (
      <View style={[styles.screen, { backgroundColor: colors.background, paddingTop: topInset }]}>
        <ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} />
      </View>
    );
  }

  if (!product || loadProductError) {
    return (
      <View style={[styles.screen, { backgroundColor: colors.background, paddingTop: topInset }]}>
        <Pressable onPress={() => router.back()} style={styles.backPad}>
          <Text style={{ color: colors.primary }}>← Back</Text>
        </Pressable>
        <Text style={[styles.title, { color: colors.text, paddingHorizontal: 16 }]}>
          {loadProductError ?? (!productId ? 'Missing product.' : 'Unavailable')}
        </Text>
      </View>
    );
  }

  if (!isStorefrontCutoverFamily(product.familyCode)) {
    return (
      <View style={[styles.screen, { backgroundColor: colors.background, paddingTop: topInset }]}>
        <Pressable onPress={() => router.back()} style={styles.backPad}>
          <Text style={{ color: colors.primary }}>← Back</Text>
        </Pressable>
        <Text style={{ color: colors.textMuted, marginTop: 12, paddingHorizontal: 16 }}>
          This product is not available for online purchase here yet.
        </Text>
      </View>
    );
  }

  return (
    <View style={[styles.screen, { backgroundColor: colors.background, paddingTop: topInset }]}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Pressable onPress={() => router.back()}>
          <Text style={{ color: colors.primary }}>← Products</Text>
        </Pressable>

        <View style={[styles.card, { borderColor: colors.cardBorder }]}>
          <View style={styles.summaryRow}>
            {imageSource ? <CategoryLensBleed source={imageSource} size={88} /> : null}
            <View style={styles.summaryText}>
              <Text style={[styles.title, { color: colors.text }]}>{product.name}</Text>
              {coating ? (
                <View style={styles.coatingRow}>
                  <CoatingDot coating={coating} size={6} />
                  <Text style={{ color: colors.text, fontWeight: '600' }}>{coating}</Text>
                </View>
              ) : null}
              <Text style={{ color: colors.textMuted }}>{product.familyName}</Text>
            </View>
          </View>
        </View>

        <View style={styles.row}>
          <TextInput
            style={[styles.input, { color: colors.text, borderColor: colors.primary }]}
            placeholder="Filter powers"
            placeholderTextColor={colors.textMuted}
            value={powerSearch}
            onChangeText={setPowerSearch}
          />
          <Pressable
            style={[styles.button, { backgroundColor: colors.primary }]}
            onPress={() => {
              setPage(1);
              setSelectedPowerId('');
              setPowerQuery(powerSearch.trim());
            }}
          >
            <Text style={styles.buttonText}>Apply</Text>
          </Pressable>
        </View>

        {loading ? <ActivityIndicator color={colors.primary} /> : null}
        {powersError ? (
          <Pressable onPress={() => void refetch()}>
            <Text style={{ color: colors.text }}>Could not load powers. Tap to retry.</Text>
          </Pressable>
        ) : null}

        {data?.items.map((power) => (
          <Pressable
            key={power.id}
            onPress={() => setSelectedPowerId(power.id)}
            style={[
              styles.card,
              {
                borderColor: selectedPowerId === power.id ? colors.primary : colors.cardBorder,
              },
            ]}
          >
            <Text style={{ color: colors.text, fontWeight: '700' }}>
              {formatCatalogPowerLabel(power)}
            </Text>
            <Text style={{ color: colors.textMuted }}>
              ₹{power.price.toFixed(2)} per pair · {power.available} available
            </Text>
          </Pressable>
        ))}

        {data && data.items.length === 0 && !loading ? (
          <Text style={{ color: colors.textMuted }}>
            {powerQuery.trim()
              ? 'No in-stock powers match that filter. Clear the filter or try another power.'
              : 'Nothing in stock for this product right now. Try another product, or check back after restock.'}
          </Text>
        ) : null}

        {data && (data.total ?? 0) > (data.limit ?? 0) ? (
          <View style={styles.row}>
            <Pressable
              disabled={page <= 1}
              onPress={() => {
                setPage((value) => value - 1);
                setSelectedPowerId('');
              }}
            >
              <Text style={{ color: colors.primary }}>Previous</Text>
            </Pressable>
            <Text style={{ color: colors.text }}>
              Page {page} /{" "}
              {Math.max(
                1,
                Math.ceil((data.total ?? 0) / Math.max(1, data.limit ?? 1))
              )}
            </Text>
            <Pressable
              disabled={!data.hasMore}
              onPress={() => {
                setPage((value) => value + 1);
                setSelectedPowerId('');
              }}
            >
              <Text style={{ color: colors.primary }}>Next</Text>
            </Pressable>
          </View>
        ) : null}

        {selectedPower ? (
          <View style={[styles.card, { borderColor: colors.primary }]}>
            <Text style={{ color: colors.text }}>Quantity (pairs)</Text>
            <TextInput
              style={[styles.input, { color: colors.text, borderColor: colors.primary }]}
              keyboardType="number-pad"
              value={quantityInput}
              onChangeText={setQuantityInput}
            />
            <Pressable
              disabled={submitting || selectedPower.available <= 0}
              style={[
                styles.button,
                {
                  backgroundColor: colors.primary,
                  opacity: submitting || selectedPower.available <= 0 ? 0.5 : 1,
                },
              ]}
              onPress={() => void handleAddToCart(selectedPower)}
            >
              <Text style={styles.buttonText}>{submitting ? 'Adding…' : 'Add to cart'}</Text>
            </Pressable>
          </View>
        ) : data && data.items.length > 0 && !loading ? (
          <Text style={{ color: colors.textMuted }}>
            Select a power above to add it to your cart.
          </Text>
        ) : null}
      </ScrollView>
    </View>
  );
}

const createStyles = (c: BrandColorScheme) =>
  StyleSheet.create({
    screen: { flex: 1 },
    backPad: { paddingHorizontal: 16, paddingTop: 12 },
    content: { padding: 16, gap: 12, paddingBottom: 80 },
    title: { fontSize: 22, fontWeight: '800' },
    card: {
      borderWidth: 1,
      backgroundColor: c.card,
      borderRadius: 14,
      padding: 14,
      gap: 6,
    },
    summaryRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    summaryText: { flex: 1, gap: 6 },
    coatingRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    input: { borderWidth: 1, borderRadius: 8, padding: 10, flex: 1 },
    button: { borderRadius: 8, padding: 12, alignItems: 'center' },
    buttonText: { color: '#fff', fontWeight: '700' },
  });
