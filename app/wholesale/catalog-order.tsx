import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import type { BrandColorScheme } from '@/constants/brand-colors';
import { useThemedStyles } from '@/hooks/use-themed-styles';
import { useTopContentInset } from '@/hooks/use-top-content-inset';
import { appAlert } from '@/lib/app-alert';
import { useCart } from '@/lib/cart';
import { buildCatalogWholesaleLines, catalogWholesaleCellKey } from '@/lib/catalog-wholesale';
import { useGetWholesaleCatalogPowers } from '@/lib/modules/catalog-stock/query/use-get-wholesale-catalog-powers';
import { useGetWholesaleStorefrontProducts } from '@/lib/modules/catalog-stock/query/use-get-wholesale-storefront-products';
import { useOrderMode } from '@/lib/order-mode';
import { useBrandColors } from '@/lib/theme-provider';

export default function CatalogWholesaleOrderScreen() {
  const params = useLocalSearchParams<{ productId?: string; cardId?: string }>();
  const productId = Array.isArray(params.productId) ? params.productId[0] ?? '' : params.productId ?? '';
  const cardId = Array.isArray(params.cardId) ? params.cardId[0] ?? '' : params.cardId ?? '';
  const colors = useBrandColors();
  const styles = useThemedStyles(createStyles);
  const topInset = useTopContentInset();
  const router = useRouter();
  const { setMode } = useOrderMode();
  const { bulkSetCartQuantities } = useCart();
  const [variantId, setVariantId] = useState('');
  const [pairs, setPairs] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const { data: products, loading: productsLoading, error: productError } = useGetWholesaleStorefrontProducts(cardId);
  const { data: powers, loading: powersLoading, error: powersError, refetch } = useGetWholesaleCatalogPowers(productId);
  const product = products?.find((item) => item.productId === productId);

  useEffect(() => { setMode('wholesale'); }, [setMode]);

  const variants = useMemo(() => {
    const unique = new Map<string, string>();
    for (const power of powers ?? []) {
      if (!unique.has(power.variantId)) {
        unique.set(power.variantId, [power.name, power.axis != null ? `Axis ${power.axis}` : null,
          power.addition != null ? `ADD ${power.addition}` : null, power.eye].filter(Boolean).join(' · '));
      }
    }
    return [...unique].map(([id, label]) => ({ id, label }));
  }, [powers]);
  const selectedVariantId = variants.some((row) => row.id === variantId) ? variantId : variants[0]?.id;
  const visible = (powers ?? []).filter((power) => power.variantId === selectedVariantId);
  const sphValues = [...new Set(visible.map((power) => power.sph))].sort((a, b) => a - b);
  const cylValues = [...new Set(visible.map((power) => power.cyl))].sort((a, b) => a - b);
  const cells = new Map(visible.map((power) => [catalogWholesaleCellKey(power), power]));
  const selectedCount = Object.values(pairs).filter((value) => Number(value) > 0).length;

  async function addToCart() {
    if (!product || !powers) return;
    setSubmitting(true);
    try {
      const lines = buildCatalogWholesaleLines(powers, pairs, product);
      const result = await bulkSetCartQuantities(lines);
      if (result.message?.includes('offline')) {
        appAlert('Saved offline', result.message);
      } else {
        router.push('/(tabs)/cart');
      }
    } catch (error) {
      appAlert('Could not add wholesale powers', error instanceof Error ? error.message : 'Try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <View style={[styles.screen, { paddingTop: topInset }]}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={10}><MaterialIcons name="arrow-back" size={22} color={colors.primary} /></Pressable>
        <Text style={styles.title} numberOfLines={2}>{product?.name ?? 'Wholesale power matrix'}</Text>
      </View>
      {productsLoading || powersLoading ? <ActivityIndicator color={colors.primary} style={styles.state} /> : null}
      {productError || powersError ? <Pressable onPress={() => void refetch()} style={styles.state}><Text style={styles.muted}>Could not load the catalog matrix. Tap to retry.</Text></Pressable> : null}
      {!productsLoading && !product ? <Text style={styles.muted}>Product is unavailable on this storefront card.</Text> : null}
      {product && !powersLoading && !powers?.length ? <Text style={styles.muted}>No LIVE stock is available for this product.</Text> : null}
      {variants.length > 0 ? <>
        <Text style={styles.label}>Range / axis / addition / eye</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.variantScroll} contentContainerStyle={styles.variants}>
          {variants.map((row) => <Pressable key={row.id} onPress={() => setVariantId(row.id)} style={[styles.chip, row.id === selectedVariantId && styles.activeChip]}>
            <Text style={styles.chipText}>{row.label}</Text>
          </Pressable>)}
        </ScrollView>
        <ScrollView style={styles.gridScroll} contentContainerStyle={styles.gridContent}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View>
              <View style={styles.row}><Text style={styles.axisHead}>SPH / CYL</Text>{cylValues.map((cyl) => <Text key={cyl} style={styles.colHead}>{cyl.toFixed(2)}</Text>)}</View>
              {sphValues.map((sph) => <View style={styles.row} key={sph}>
                <Text style={styles.sphCell}>{sph.toFixed(2)}</Text>
                {cylValues.map((cyl) => {
                  const power = cells.get(`${sph.toFixed(2)}:${cyl.toFixed(2)}`);
                  return <View style={styles.cell} key={cyl}>{power ? <>
                    <TextInput accessibilityLabel={`Pairs for SPH ${sph.toFixed(2)} CYL ${cyl.toFixed(2)}`} keyboardType="decimal-pad" placeholder="0" placeholderTextColor={colors.textMuted} style={styles.input} value={pairs[power.id] ?? ''} onChangeText={(value) => setPairs((current) => ({ ...current, [power.id]: value }))} />
                    <Text style={styles.available}>{power.available / 2} pairs</Text>
                  </> : <Text style={styles.muted}>—</Text>}</View>;
                })}
              </View>)}
            </View>
          </ScrollView>
        </ScrollView>
        <Text style={styles.muted}>Enter pairs in available cells (0.5 increments). {selectedCount} selected power{selectedCount === 1 ? '' : 's'} across variants.</Text>
        <Pressable disabled={submitting || !selectedCount} onPress={() => void addToCart()} style={[styles.button, (submitting || !selectedCount) && styles.disabled]}><Text style={styles.buttonText}>{submitting ? 'Adding…' : 'Add wholesale powers to cart'}</Text></Pressable>
      </> : null}
    </View>
  );
}

const createStyles = (c: BrandColorScheme) => StyleSheet.create({
  screen: { flex: 1, backgroundColor: c.background, paddingHorizontal: 16, paddingBottom: 24 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  title: { flex: 1, color: c.text, fontSize: 18, fontWeight: '800' },
  state: { marginVertical: 24 },
  label: { color: c.text, fontSize: 14, fontWeight: '700', marginBottom: 8 },
  muted: { color: c.textMuted, fontSize: 12, marginVertical: 6 },
  variantScroll: { flexGrow: 0, marginBottom: 12 },
  variants: { gap: 8 },
  chip: { borderWidth: 1, borderColor: c.cardBorder, borderRadius: 12, padding: 10, maxWidth: 225 },
  activeChip: { borderColor: c.primary, backgroundColor: c.card },
  chipText: { color: c.text, fontSize: 12, fontWeight: '700' },
  gridScroll: { flex: 1 },
  gridContent: { paddingBottom: 16 },
  row: { flexDirection: 'row' },
  axisHead: { width: 86, padding: 12, color: c.text, fontWeight: '800', backgroundColor: c.card },
  colHead: { width: 96, padding: 12, textAlign: 'center', color: c.text, fontWeight: '800', backgroundColor: c.card },
  sphCell: { width: 86, padding: 12, color: c.text, fontWeight: '700', borderWidth: 1, borderColor: c.cardBorder },
  cell: { width: 96, minHeight: 65, padding: 5, borderWidth: 1, borderColor: c.cardBorder, alignItems: 'center', justifyContent: 'center' },
  input: { width: 76, padding: 6, borderWidth: 1, borderColor: c.cardBorder, borderRadius: 8, textAlign: 'center', color: c.text },
  available: { fontSize: 10, color: c.textMuted },
  button: { backgroundColor: c.primary, borderRadius: 12, padding: 14, alignItems: 'center' },
  disabled: { opacity: 0.5 },
  buttonText: { color: c.primaryText, fontWeight: '800' },
});
