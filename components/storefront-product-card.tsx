import { Pressable, StyleSheet, Text, View } from 'react-native';

import { CoatingDot } from '@/components/coating-dot';
import { CategoryLensBleed } from '@/components/shop-category-card';
import type { BrandColorScheme } from '@/constants/brand-colors';
import { useThemedStyles } from '@/hooks/use-themed-styles';
import { catalogImageSourceForLensType } from '@/lib/catalog-images-api';
import type { StorefrontShopProduct } from '@/lib/lenses-api';
import { storefrontFamilyToLensType } from '@/lib/storefront-buy';
import { useResolvedColorScheme } from '@/lib/theme-provider';

// PHASE-C card presentation baseline: 4095b63^ (a0ff572d084bd89e2f30b1295a395bc0e9ea1bbd).

type StorefrontProductCardProps = {
  item: StorefrontShopProduct;
  onPress?: (item: StorefrontShopProduct) => void;
};

/** Storefront parent row — optional onPress opens catalog power buy flow. */
export function StorefrontProductCard({ item, onPress }: StorefrontProductCardProps) {
  const styles = useThemedStyles(createStyles);
  const colorScheme = useResolvedColorScheme();
  const coating = item.coatingName?.trim() || item.coating?.trim() || null;
  const variants = Math.max(0, Number(item.variantCount) || 0);
  const imageSource = catalogImageSourceForLensType(
    storefrontFamilyToLensType(item.familyCode),
    colorScheme
  );

  const content = (
    <View style={styles.row}>
      {imageSource ? (
        <CategoryLensBleed source={imageSource} size={56} />
      ) : (
        <View style={styles.thumbFallback} />
      )}
      <View style={styles.body}>
        <Text style={styles.title} numberOfLines={2}>
          {item.name}
        </Text>
        <View style={styles.detailRow}>
          {coating ? <CoatingDot coating={coating} size={6} /> : null}
          <Text style={styles.detail} numberOfLines={1}>
            {[item.familyName, coating].filter(Boolean).join(' · ')}
          </Text>
        </View>
        <Text style={styles.variants}>
          {variants} variant{variants === 1 ? '' : 's'}
        </Text>
      </View>
    </View>
  );

  if (onPress) {
    return (
      <Pressable
        onPress={() => onPress(item)}
        style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
      >
        {content}
      </Pressable>
    );
  }

  return <View style={styles.card}>{content}</View>;
}

const createStyles = (c: BrandColorScheme) =>
  StyleSheet.create({
    card: {
      padding: 12,
      borderWidth: 1,
      borderColor: c.cardBorder,
      backgroundColor: c.card,
      borderRadius: 16,
    },
    cardPressed: {
      opacity: 0.92,
      borderColor: c.primary,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 10,
    },
    thumbFallback: { width: 56, height: 56 },
    body: {
      flex: 1,
      minWidth: 0,
      gap: 2,
    },
    title: {
      fontSize: 15,
      fontWeight: '700',
      color: c.text,
      lineHeight: 20,
    },
    detailRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    detail: {
      flex: 1,
      fontSize: 14,
      fontWeight: '700',
      color: c.text,
      lineHeight: 20,
    },
    variants: {
      fontSize: 12,
      fontWeight: '700',
      color: c.primary,
    },
  });
