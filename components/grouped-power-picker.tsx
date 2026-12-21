import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import type { BrandColorScheme } from '@/constants/brand-colors';
import { useThemedStyles } from '@/hooks/use-themed-styles';
import { appAlert } from '@/lib/app-alert';
import type { CatalogPower } from '@/lib/catalog-stock-api';
import { sanitizePairQuantityInput } from '@/lib/cart-utils';
import { LENS_PRICE_PER_PAIR_LABEL } from '@/lib/lens-pricing';
import type { StorefrontShopProduct } from '@/lib/lenses-api';
import { resolvePowerSelection } from '@/lib/modules/product-sku-group/api';
import type { GroupedPickerGrouped } from '@/lib/modules/product-sku-group/types';
import { snapCylForSph } from '@/lib/product-sku-group-snap';
import { useBrandColors } from '@/lib/theme-provider';

type Props = {
  product: StorefrontShopProduct;
  picker: GroupedPickerGrouped;
  onAddResolved: (power: CatalogPower, qtyPairs: number) => Promise<void>;
};

function PowerChipRow({
  options,
  value,
  onChange,
  format = (n: number) => n.toFixed(2),
}: {
  options: number[];
  value: number;
  onChange: (n: number) => void;
  format?: (n: number) => string;
}) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.chipRow}>
      {options.map((opt) => {
        const selected = Math.abs(opt - value) < 1e-6;
        return (
          <Pressable
            key={opt}
            onPress={() => onChange(opt)}
            style={[styles.chip, selected && styles.chipSelected]}
          >
            <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
              {format(opt)}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function GroupedPowerPicker({ product, picker, onAddResolved }: Props) {
  const colors = useBrandColors();
  const styles = useThemedStyles(createStyles);
  const axes = picker.group.axes;
  // Auto-select only when there is exactly one axis (plan B5).
  const [axis, setAxis] = useState<number | null>(axes.length === 1 ? axes[0]! : null);
  const needsAxisChoice = axes.length > 1 && axis === null;

  const allowedMap = useMemo(() => {
    if (needsAxisChoice) return {};
    if (axis == null) return picker.allowedCylBySph;
    return picker.allowedCylBySphByAxis[String(axis)] ?? picker.allowedCylBySph;
  }, [picker, axis, needsAxisChoice]);

  const sphOptions = picker.sphValues.filter(
    (sph) => (allowedMap[sph.toFixed(2)] ?? []).length > 0
  );
  const [sph, setSph] = useState(sphOptions[0] ?? picker.sphValues[0] ?? 0);
  const cylOptions = allowedMap[sph.toFixed(2)] ?? [];
  const [cyl, setCyl] = useState(cylOptions[0] ?? 0);
  const [snapNotice, setSnapNotice] = useState(false);
  const [quantityInput, setQuantityInput] = useState('1');
  const [available, setAvailable] = useState<number | null>(null);
  const [resolving, setResolving] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const legal = allowedMap[sph.toFixed(2)] ?? [];
    const next = snapCylForSph(cyl, legal);
    setSnapNotice(legal.length > 0 && next !== cyl);
    setCyl(next);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- snap only on SPH/axis change
  }, [sph, axis, allowedMap]);

  useEffect(() => {
    let cancelled = false;
    setResolving(true);
    void (async () => {
      try {
        const res = await resolvePowerSelection({
          productId: product.productId,
          sph,
          cyl,
          axis,
        });
        if (!cancelled) setAvailable(res.available);
      } catch {
        if (!cancelled) setAvailable(null);
      } finally {
        if (!cancelled) setResolving(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [product.productId, sph, cyl, axis]);

  async function handleAdd() {
    const units = Number(quantityInput);
    if (!Number.isInteger(units) || units <= 0) {
      appAlert('Invalid quantity', 'Enter a whole number of pairs.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await resolvePowerSelection({
        productId: product.productId,
        sph,
        cyl,
        axis,
      });
      if (res.available <= 0) {
        appAlert('Not enough stock', 'This power is out of stock.');
        setAvailable(0);
        return;
      }
      if (units > res.available) {
        appAlert('Not enough stock', `Only ${res.available} pair(s) available.`);
        return;
      }
      if (!res.lensProductPowerId) {
        appAlert('Not available', 'This power is not stocked yet. Please pick another.');
        return;
      }
      const power: CatalogPower = {
        id: res.lensProductPowerId,
        productId: product.productId,
        variantId: res.variantId,
        skuCode: '',
        name: res.name,
        family: product.familyName,
        familyCode: product.familyCode,
        base: product.baseCode || product.name,
        coating: product.coatingName ?? product.coating,
        createdAt: new Date().toISOString(),
        sph: res.sph,
        cyl: res.cyl,
        axis: res.axis,
        addition: res.addition,
        eye: res.eye,
        price: res.sellingPrice,
        available: res.available,
      };
      await onAddResolved(power, units);
    } catch (err) {
      appAlert('Add to cart failed', err instanceof Error ? err.message : 'Try again.');
    } finally {
      setSubmitting(false);
    }
  }

  const canAdd =
    !submitting &&
    !resolving &&
    cylOptions.length > 0 &&
    available != null &&
    available > 0;

  return (
    <View style={styles.wrap}>
      <View style={styles.priceCard}>
        <Text style={styles.price}>
          ₹{picker.group.sellingPrice.toFixed(2)}
          {LENS_PRICE_PER_PAIR_LABEL}
        </Text>
        <Text style={styles.hint}>One card · powers across grouped ranges</Text>
      </View>

      {axes.length > 1 ? (
        <View style={styles.chipRow}>
          {axes.map((a) => (
            <Pressable
              key={a}
              onPress={() => setAxis(a)}
              style={[styles.chip, axis === a && styles.chipSelected]}
            >
              <Text style={[styles.chipText, axis === a && styles.chipTextSelected]}>
                Axis {a}
              </Text>
            </Pressable>
          ))}
        </View>
      ) : null}

      <Text style={styles.label}>SPH</Text>
      {sphOptions.length === 0 ? (
        <Text style={styles.hint}>
          {needsAxisChoice ? 'Choose an axis to see powers.' : 'No powers in this band.'}
        </Text>
      ) : (
        <PowerChipRow options={sphOptions} value={sph} onChange={setSph} />
      )}

      <Text style={styles.label}>CYL</Text>
      {cylOptions.length === 0 ? (
        <Text style={styles.hint}>No CYL for this SPH.</Text>
      ) : cylOptions.length === 1 && cylOptions[0] === 0 ? (
        <View style={[styles.chip, styles.chipDisabled]}>
          <Text style={[styles.chipText, styles.chipTextDisabled]}>CYL 0.00 (only option)</Text>
        </View>
      ) : (
        <PowerChipRow options={cylOptions} value={cyl} onChange={setCyl} />
      )}
      <Text style={styles.hint}>
        {snapNotice ? 'CYL adjusted to the closest available power.' : 'Higher SPH may reduce available CYL.'}
      </Text>

      <Text style={styles.meta}>
        {resolving
          ? 'Checking availability…'
          : available != null
            ? `${available} available`
            : '—'}
      </Text>

      <Text style={styles.label}>Quantity (pairs)</Text>
      <TextInput
        style={styles.input}
        keyboardType="number-pad"
        value={quantityInput}
        onChangeText={(text) => setQuantityInput(sanitizePairQuantityInput(text))}
        placeholderTextColor={colors.textMuted}
      />

      <Pressable
        disabled={!canAdd}
        style={[styles.addBtn, !canAdd && styles.addBtnDisabled]}
        onPress={() => void handleAdd()}
      >
        {submitting ? (
          <ActivityIndicator size="small" color={colors.primaryText} />
        ) : (
          <Text style={styles.addBtnText}>Add to cart</Text>
        )}
      </Pressable>
    </View>
  );
}

const createStyles = (c: BrandColorScheme) =>
  StyleSheet.create({
    wrap: { gap: 10 },
    priceCard: {
      borderRadius: 16,
      borderWidth: 1,
      borderColor: c.cardBorder,
      backgroundColor: c.card,
      padding: 14,
    },
    price: { fontSize: 18, fontWeight: '700', color: c.text },
    hint: { fontSize: 12, color: c.textMuted, marginTop: 4 },
    label: {
      marginTop: 6,
      fontSize: 12,
      fontWeight: '700',
      color: c.textMuted,
      textTransform: 'uppercase',
      letterSpacing: 0.6,
    },
    chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    chip: {
      borderRadius: 12,
      borderWidth: 1,
      borderColor: c.cardBorder,
      paddingHorizontal: 12,
      paddingVertical: 8,
      backgroundColor: c.card,
    },
    chipSelected: {
      borderColor: c.primary,
      backgroundColor: c.primary + '22',
    },
    chipText: { fontSize: 13, fontWeight: '600', color: c.text },
    chipTextSelected: { color: c.primary },
    chipDisabled: { borderStyle: 'dashed', opacity: 0.6 },
    chipTextDisabled: { color: c.textMuted },
    meta: { fontSize: 13, color: c.text, marginTop: 4 },
    input: {
      borderRadius: 12,
      borderWidth: 1,
      borderColor: c.cardBorder,
      backgroundColor: c.card,
      paddingHorizontal: 12,
      paddingVertical: 10,
      color: c.text,
      fontSize: 15,
    },
    addBtn: {
      marginTop: 8,
      borderRadius: 14,
      backgroundColor: c.primary,
      paddingVertical: 14,
      alignItems: 'center',
    },
    addBtnDisabled: { opacity: 0.45 },
    addBtnText: { fontWeight: '700', color: c.primaryText, fontSize: 15 },
  });
