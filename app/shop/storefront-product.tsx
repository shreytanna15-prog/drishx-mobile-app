import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { CoatingDot } from '@/components/coating-dot';
import { GroupedPowerPicker } from '@/components/grouped-power-picker';
import { KeyboardAwareScroll } from '@/components/keyboard-aware-scroll';
import { CategoryLensBleed } from '@/components/shop-category-card';
import type { BrandColorScheme } from '@/constants/brand-colors';
import { useThemedStyles } from '@/hooks/use-themed-styles';
import { useTopContentInset } from '@/hooks/use-top-content-inset';
import { appAlert } from '@/lib/app-alert';
import { useCart } from '@/lib/cart';
import { buildCartLineId, sanitizePairQuantityInput } from '@/lib/cart-utils';
import { catalogImageSourceForLensType } from '@/lib/catalog-images-api';
import { fetchCatalogPowers, type CatalogPower } from '@/lib/catalog-stock-api';
import { catalogPowerToShopProduct } from '@/lib/catalog-power-lens';
import { LENS_PRICE_PER_PAIR_LABEL } from '@/lib/lens-pricing';
import { useBrandColors, useResolvedColorScheme } from '@/lib/theme-provider';
import { fetchStorefrontProducts, type StorefrontShopProduct } from '@/lib/lenses-api';
import { useGetCatalogPowers } from '@/lib/modules/catalog-stock/query/use-get-catalog-powers';
import { useGetProductPowerPicker } from '@/lib/modules/product-sku-group/query/use-get-product-power-picker';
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

  const cutoverReady =
    Boolean(productId) &&
    Boolean(product) &&
    isStorefrontCutoverFamily(product?.familyCode);
  const { data: picker, loading: pickerLoading } = useGetProductPowerPicker(
    productId,
    cutoverReady
  );
  const groupedMode = picker?.mode === 'grouped';

  // Use route productId immediately — waiting on `product` caused an unscoped
  // /api/catalog/powers fetch (all priced leaves) before the product loaded.
  const { data, loading, error: powersError, refetch } = useGetCatalogPowers({
    productId: productId || undefined,
    q: powerQuery.trim() || undefined,
    page,
    limit: 20,
    enabled: Boolean(productId) && !groupedMode && !pickerLoading,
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

  const header = (
    <View style={styles.headerRow}>
      <Pressable onPress={() => router.back()} hitSlop={8} style={styles.backBtn}>
        <MaterialIcons name="arrow-back" size={22} color={colors.primary} />
      </Pressable>
      <Text style={styles.headerTitle}>Lens details</Text>
      <View style={styles.backBtn} />
    </View>
  );

  if (loadingProduct && productId) {
    return (
      <View style={styles.container}>
        <View style={[styles.safeArea, { paddingTop: topInset }]}>
          {header}
          <ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} />
        </View>
      </View>
    );
  }

  if (!product || loadProductError) {
    return (
      <View style={styles.container}>
        <View style={[styles.safeArea, { paddingTop: topInset }]}>
          {header}
          <View style={styles.emptyWrap}>
            <Text style={styles.errorText}>
              {loadProductError ?? (!productId ? 'Missing product.' : 'Unable to load product details.')}
            </Text>
          </View>
        </View>
      </View>
    );
  }

  if (!isStorefrontCutoverFamily(product.familyCode)) {
    return (
      <View style={styles.container}>
        <View style={[styles.safeArea, { paddingTop: topInset }]}>
          {header}
          <View style={styles.emptyWrap}>
            <Text style={styles.errorText}>
              This product is not available for online purchase here yet.
            </Text>
          </View>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={[styles.safeArea, { paddingTop: topInset }]}>
        {header}
        <KeyboardAwareScroll contentContainerStyle={styles.content}>
          <View style={styles.summaryCard}>
            <View style={styles.summaryRow}>
              {imageSource ? (
                <View style={styles.summaryImageWrap}>
                  <CategoryLensBleed source={imageSource} size={72} />
                </View>
              ) : null}
              <View style={styles.summaryText}>
                <Text style={styles.summaryBrand}>{product.name}</Text>
                {coating ? (
                  <View style={styles.coatingRow}>
                    <CoatingDot coating={coating} size={6} />
                    <Text style={styles.summaryMeta}>{coating}</Text>
                  </View>
                ) : null}
                <Text style={styles.summaryType}>{product.familyName}</Text>
              </View>
            </View>
          </View>

          {pickerLoading ? <ActivityIndicator color={colors.primary} /> : null}

          {groupedMode && picker?.mode === 'grouped' ? (
            <GroupedPowerPicker
              product={product}
              picker={picker}
              onAddResolved={async (power, qtyPairs) => {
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
                if (existing) {
                  await updateQuantity(lineId, qtyPairs);
                } else {
                  await addToCart(lensItem, qtyPairs);
                }
                router.push('/(tabs)/cart');
              }}
            />
          ) : null}

          {!groupedMode && !pickerLoading ? (
            <>
          <Text style={styles.sectionTitle}>Select power</Text>
          <View style={styles.filterRow}>
            <TextInput
              style={styles.input}
              placeholder="Filter powers"
              placeholderTextColor={colors.textMuted}
              value={powerSearch}
              onChangeText={setPowerSearch}
            />
            <Pressable
              style={styles.filterBtn}
              onPress={() => {
                setPage(1);
                setSelectedPowerId('');
                setPowerQuery(powerSearch.trim());
              }}
            >
              <Text style={styles.filterBtnText}>Apply</Text>
            </Pressable>
          </View>

          {loading ? <ActivityIndicator color={colors.primary} /> : null}
          {powersError ? (
            <Pressable onPress={() => void refetch()}>
              <Text style={styles.errorText}>Could not load powers. Tap to retry.</Text>
            </Pressable>
          ) : null}

          {data?.items.map((power) => {
            const selected = selectedPowerId === power.id;
            return (
              <Pressable
                key={power.id}
                onPress={() => setSelectedPowerId(power.id)}
                style={[styles.powerCard, selected && styles.powerCardSelected]}
              >
                <Text style={styles.powerLabel}>{formatCatalogPowerLabel(power)}</Text>
                <Text style={styles.powerMeta}>
                  ₹{power.price.toFixed(2)}
                  {LENS_PRICE_PER_PAIR_LABEL} · {power.available} available
                </Text>
              </Pressable>
            );
          })}

          {data && data.items.length === 0 && !loading ? (
            <Text style={styles.hint}>
              {powerQuery.trim()
                ? 'No in-stock powers match that filter. Clear the filter or try another power.'
                : 'Nothing in stock for this product right now. Try another product, or check back after restock.'}
            </Text>
          ) : null}

          {data && (data.total ?? 0) > (data.limit ?? 0) ? (
            <View style={styles.filterRow}>
              <Pressable
                disabled={page <= 1}
                onPress={() => {
                  setPage((value) => value - 1);
                  setSelectedPowerId('');
                }}
              >
                <Text style={styles.link}>Previous</Text>
              </Pressable>
              <Text style={styles.hint}>
                Page {page} /{' '}
                {Math.max(1, Math.ceil((data.total ?? 0) / Math.max(1, data.limit ?? 1)))}
              </Text>
              <Pressable
                disabled={!data.hasMore}
                onPress={() => {
                  setPage((value) => value + 1);
                  setSelectedPowerId('');
                }}
              >
                <Text style={styles.link}>Next</Text>
              </Pressable>
            </View>
          ) : null}

          {selectedPower ? (
            <View style={styles.qtyCard}>
              <Text style={styles.sectionTitle}>Quantity (pairs)</Text>
              <TextInput
                style={styles.input}
                keyboardType="number-pad"
                value={quantityInput}
                onChangeText={(text) => setQuantityInput(sanitizePairQuantityInput(text))}
              />
              <Pressable
                disabled={submitting || selectedPower.available <= 0}
                style={[
                  styles.addBtn,
                  (submitting || selectedPower.available <= 0) && styles.addBtnDisabled,
                ]}
                onPress={() => void handleAddToCart(selectedPower)}
              >
                {submitting ? (
                  <ActivityIndicator size="small" color={colors.primaryText} />
                ) : (
                  <MaterialIcons name="add-shopping-cart" size={20} color={colors.primaryText} />
                )}
                <Text style={styles.addBtnText}>{submitting ? 'Adding…' : 'Add to cart'}</Text>
              </Pressable>
            </View>
          ) : data && data.items.length > 0 && !loading ? (
            <Text style={styles.hint}>Select a power above to add it to your cart.</Text>
          ) : null}
            </>
          ) : null}
        </KeyboardAwareScroll>
      </View>
    </View>
  );
}

const createStyles = (c: BrandColorScheme) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: c.background },
    safeArea: { flex: 1 },
    headerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 16,
      paddingTop: 6,
      paddingBottom: 12,
      borderBottomWidth: 1,
      borderBottomColor: c.cardBorder,
    },
    backBtn: { width: 28, height: 28, alignItems: 'center', justifyContent: 'center' },
    headerTitle: { color: c.text, fontSize: 18, fontWeight: '700' },
    content: { padding: 16, paddingBottom: 32, gap: 12 },
    emptyWrap: { padding: 24, alignItems: 'center' },
    errorText: { color: c.danger, fontSize: 14, fontWeight: '600', textAlign: 'center' },
    summaryCard: {
      backgroundColor: c.card,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: c.cardBorder,
      padding: 14,
      marginBottom: 6,
    },
    summaryRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    summaryImageWrap: {
      flexShrink: 0,
      alignItems: 'center',
      justifyContent: 'center',
    },
    summaryText: { flex: 1, minWidth: 0, justifyContent: 'center' },
    summaryBrand: { color: c.text, fontSize: 18, fontWeight: '800', lineHeight: 24 },
    summaryMeta: { color: c.textMuted, fontSize: 13, fontWeight: '600' },
    summaryType: { color: c.text, fontSize: 15, marginTop: 6, fontWeight: '600' },
    coatingRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
    sectionTitle: {
      color: c.label,
      fontSize: 13,
      fontWeight: '700',
      textTransform: 'uppercase',
      letterSpacing: 0.4,
    },
    filterRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    input: {
      flex: 1,
      borderWidth: 1,
      borderColor: c.cardBorder,
      borderRadius: 10,
      paddingHorizontal: 12,
      paddingVertical: 10,
      color: c.text,
      backgroundColor: c.card,
      fontWeight: '600',
    },
    filterBtn: {
      backgroundColor: c.primary,
      borderRadius: 10,
      paddingHorizontal: 14,
      paddingVertical: 12,
    },
    filterBtnText: { color: c.primaryText, fontWeight: '700' },
    powerCard: {
      borderWidth: 1,
      borderColor: c.cardBorder,
      backgroundColor: c.card,
      borderRadius: 14,
      padding: 14,
      gap: 4,
    },
    powerCardSelected: { borderColor: c.primary },
    powerLabel: { color: c.text, fontWeight: '700', fontSize: 15 },
    powerMeta: { color: c.textMuted, fontWeight: '600', fontSize: 13 },
    qtyCard: {
      borderWidth: 1,
      borderColor: c.primary,
      backgroundColor: c.card,
      borderRadius: 14,
      padding: 14,
      gap: 10,
      marginTop: 4,
    },
    addBtn: {
      marginTop: 4,
      backgroundColor: c.primary,
      borderRadius: 12,
      paddingVertical: 14,
      paddingHorizontal: 16,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
    },
    addBtnDisabled: { opacity: 0.5 },
    addBtnText: { color: c.primaryText, fontWeight: '800', fontSize: 16 },
    hint: { color: c.textMuted, fontSize: 13, fontWeight: '600' },
    link: { color: c.primary, fontWeight: '700' },
  });
