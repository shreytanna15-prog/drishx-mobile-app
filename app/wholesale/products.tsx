'use client';

/**
 * Legacy wholesale product list — fenced for cutover families (SV/KT/V2).
 * Canonical path: /wholesale → items → catalog-products → catalog-order.
 */
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import type { BrandColorScheme } from '@/constants/brand-colors';
import { useThemedStyles } from '@/hooks/use-themed-styles';
import { useBrandColors } from '@/lib/theme-provider';
import { parseWholesaleCategory } from '@/lib/wholesale-navigation';

export default function WholesaleProductsScreen() {
  const colors = useBrandColors();
  const styles = useThemedStyles(createStyles);
  const router = useRouter();
  const params = useLocalSearchParams<{ category?: string }>();
  const category = useMemo(() => parseWholesaleCategory(params.category), [params.category]);

  useEffect(() => {
    router.replace({
      pathname: '/wholesale/items',
      params: { category },
    } as never);
  }, [category, router]);

  return (
    <View style={styles.root}>
      <SafeAreaView style={styles.safe} edges={['top']}>
        <View style={styles.centeredState}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.stateText}>Opening catalog wholesale…</Text>
        </View>
      </SafeAreaView>
    </View>
  );
}

const createStyles = (c: BrandColorScheme) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: c.background },
    safe: { flex: 1 },
    centeredState: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 12,
      padding: 24,
    },
    stateText: { color: c.textMuted, fontSize: 14, textAlign: 'center' },
  });
