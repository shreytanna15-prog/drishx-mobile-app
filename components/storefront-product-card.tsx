import { Pressable, StyleSheet, Text, View } from 'react-native';

import { CoatingDot } from '@/components/coating-dot';
import { CategoryLensBleed } from '@/components/shop-category-card';
import type { BrandColorScheme } from '@/constants/brand-colors';
import { useThemedStyles } from '@/hooks/use-themed-styles';
import { catalogImageSourceForLensType } from '@/lib/catalog-images-api';
import { getCoatingDotColor } from '@/lib/coating-color';
import type { StorefrontShopProduct } from '@/lib/lenses-api';
import { storefrontFamilyToLensType } from '@/lib/storefront-buy';
import { useResolvedColorScheme } from '@/lib/theme-provider';

/**
 * PHASE-C presentation baseline: a0ff572d084bd89e2f30b1295a395bc0e9ea1bbd
 * (parent of 4095b63). Layout matches LensProductListCard chrome; data is storefront.
 */
type StorefrontProductCardProps = {
  item: StorefrontShopProduct;
  onPress?: (item: StorefrontShopProduct) => void;
};

export function StorefrontProductCard({ item, onPress }: StorefrontProductCardProps) {
  const styles = useThemedStyles(createStyles);
  const colorScheme = useResolvedColorScheme();
  const coating = item.coatingName?.trim() || item.coating?.trim() || '';
  const coatingColor = getCoatingDotColor(coating);
  const variants = Math.max(0, Number(item.variantCount) || 0);
  const detailLine = [item.familyName, coating].filter(Boolean).join(' · ');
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
      <View style={styles.compactTopRow}>
        <View style={styles.compactTopLeft}>
          <Text style={styles.brandText} numberOfLines={2}>
            {item.name}
          </Text>
          <View style={styles.detailRow}>
            {coatingColor ? (
              <View style={styles.coatingDotWrap}>
                <CoatingDot coating={coating} size={6} />
              </View>
            ) : null}
            <Text style={styles.powerText} numberOfLines={2}>
              {detailLine || item.summary}
            </Text>
          </View>
          <Text style={styles.variants}>
            {variants} variant{variants === 1 ? '' : 's'}
          </Text>
        </View>
      </View>
    </View>
  );

  if (onPress) {
    return (
      <Pressable style={styles.productCard} onPress={() => onPress(item)}>
        {content}
      </Pressable>
    );
  }

  return <View style={styles.productCard}>{content}</View>;
}

const createStyles = (c: BrandColorScheme) =>
  StyleSheet.create({
    productCard: {
      padding: 12,
      borderRadius: 16,
      backgroundColor: c.card,
      borderWidth: 1,
      borderColor: c.cardBorder,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 10,
    },
    thumbFallback: {
      width: 56,
      height: 56,
      backgroundColor: 'transparent',
    },
    compactTopRow: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'flex-start',
      justifyContent: 'space-between',
      marginBottom: 6,
      gap: 8,
    },
    compactTopLeft: {
      flex: 1,
      minWidth: 0,
      gap: 2,
    },
    detailRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 6,
    },
    coatingDotWrap: {
      marginTop: 7,
    },
    brandText: {
      fontSize: 15,
      color: c.text,
      fontWeight: '700',
      lineHeight: 20,
      flexShrink: 1,
    },
    powerText: {
      flex: 1,
      fontSize: 15,
      color: c.text,
      fontWeight: '800',
      lineHeight: 20,
    },
    variants: {
      marginTop: 4,
      fontSize: 12,
      fontWeight: '600',
      color: c.textMuted,
    },
  });
