import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { StorefrontProductCard } from '@/components/storefront-product-card';
import type { BrandColorScheme } from '@/constants/brand-colors';
import { useThemedStyles } from '@/hooks/use-themed-styles';
import { useTopContentInset } from '@/hooks/use-top-content-inset';
import { useBrandColors } from '@/lib/theme-provider';
import { useGetWholesaleStorefrontProducts } from '@/lib/modules/catalog-stock/query/use-get-wholesale-storefront-products';

export default function CatalogWholesaleProductsScreen() {
  const params = useLocalSearchParams<{ category?: string; cardId?: string }>();
  const cardId = Array.isArray(params.cardId) ? params.cardId[0] ?? '' : params.cardId ?? '';
  const category = Array.isArray(params.category) ? params.category[0] ?? '' : params.category ?? '';
  const styles = useThemedStyles(createStyles);
  const colors = useBrandColors();
  const topInset = useTopContentInset();
  const router = useRouter();
  const [search, setSearch] = useState('');
  const { data, loading, error, refetch } = useGetWholesaleStorefrontProducts(cardId);
  const products = useMemo(() => (data ?? []).filter((item) =>
    `${item.name} ${item.coatingName ?? ''} ${item.familyName}`.toLowerCase().includes(search.trim().toLowerCase())
  ), [data, search]);

  return (
    <View style={[styles.screen, { paddingTop: topInset }]}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={10}><MaterialIcons name="arrow-back" size={22} color={colors.primary} /></Pressable>
        <Text style={styles.title}>Wholesale products</Text>
      </View>
      <TextInput style={styles.search} placeholder="Search product or coating" placeholderTextColor={colors.textMuted} value={search} onChangeText={setSearch} />
      {loading ? <ActivityIndicator color={colors.primary} style={styles.state} /> : null}
      {error ? <Pressable onPress={() => void refetch()} style={styles.state}><Text style={styles.muted}>Could not load products. Tap to retry.</Text></Pressable> : null}
      {!cardId ? <Text style={styles.muted}>Select a storefront card first.</Text> : null}
      <FlatList
        data={products}
        keyExtractor={(item) => item.productId}
        contentContainerStyle={styles.list}
        ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
        ListEmptyComponent={!loading && !error ? <Text style={styles.muted}>No catalog products found for this card.</Text> : null}
        renderItem={({ item }) => <StorefrontProductCard item={item} onPress={() => router.push({ pathname: '/wholesale/catalog-order', params: { category, cardId, productId: item.productId } } as never)} />}
      />
    </View>
  );
}

const createStyles = (c: BrandColorScheme) => StyleSheet.create({
  screen: { flex: 1, backgroundColor: c.background, paddingHorizontal: 16 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingVertical: 12 },
  title: { color: c.text, fontSize: 18, fontWeight: '800' },
  search: { borderColor: c.cardBorder, borderWidth: 1, borderRadius: 12, padding: 12, color: c.text, marginBottom: 12 },
  list: { paddingBottom: 32 },
  state: { marginVertical: 24 },
  muted: { color: c.textMuted, fontSize: 14 },
});
