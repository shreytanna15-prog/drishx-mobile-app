'use client';

import { MaterialIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CustomerCartDetail } from '@/components/customer-cart-detail';
import { appAlert } from '@/lib/app-alert';
import { OrderPlacedModal } from '@/components/order-placed-modal';
import type { BrandColorScheme } from '@/constants/brand-colors';
import { useThemedStyles } from '@/hooks/use-themed-styles';
import { useBrandColors } from '@/lib/theme-provider';
import { useAuth } from '@/lib/auth';
import { useCart } from '@/lib/cart';
import { getCartSummary, partitionCartItems } from '@/lib/cart-display';
import { useOrderMode } from '@/lib/order-mode';
import {
  getQuantityStep,
} from '@/lib/order-quantity';
import { mapCheckoutErrorMessage } from '@/lib/checkout-errors';
import { createOrder, ORDER_NOTES_MAX_LENGTH, wholesaleCheckout } from '@/lib/orders-api';
import { applyTierDiscountDisplay } from '@/lib/pricing-tier-display';
import { DeliveryServicePicker } from '@/lib/delivery-api';

export default function CartTabScreen() {
  const colors = useBrandColors();
  const styles = useThemedStyles(createStyles);
  const router = useRouter();
  const { getAuthHeaders, user } = useAuth();
  const {
    items,
    totalPrice,
    loading,
    adjustQuantity,
    removeFromCart,
    removeLinesFromCart,
    clearCart,
    refreshCart,
  } = useCart();
  const { mode: orderMode, isWholesale } = useOrderMode();
  const quantityStep = getQuantityStep(orderMode);
  const [placingOrder, setPlacingOrder] = useState(false);
  const [orderNotes, setOrderNotes] = useState('');
  const [deliveryServiceId, setDeliveryServiceId] = useState('');
  const [orderPlacedModal, setOrderPlacedModal] = useState<{
    message: string;
    notes?: string;
  } | null>(null);

  const summary = getCartSummary(items, orderMode);
  const tierBreakdown = useMemo(
    () =>
      applyTierDiscountDisplay(totalPrice, user?.pricingTierDiscountPercent ?? null),
    [totalPrice, user?.pricingTierDiscountPercent]
  );

  async function handlePlaceOrder() {
    if (items.length === 0) {
      return;
    }

    const trimmedNotes = orderNotes.trim();
    if (trimmedNotes.length > ORDER_NOTES_MAX_LENGTH) {
      appAlert(
        'Notes too long',
        `Order notes must be at most ${ORDER_NOTES_MAX_LENGTH} characters.`
      );
      return;
    }

    setPlacingOrder(true);
    const failures: string[] = [];
    let successCount = 0;
    let queuedCount = 0;
    let procurementCount = 0;
    const checkoutBatchId = `batch_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
    const { retailItems, wholesaleItems } = partitionCartItems(items);

    if (wholesaleItems.length > 0) {
      const wholesaleResult = await wholesaleCheckout(
        wholesaleItems.map((item) => item.cartLineKey),
        getAuthHeaders(),
        trimmedNotes || undefined,
        checkoutBatchId,
        deliveryServiceId || undefined
      );

      successCount += wholesaleResult.successCount ?? 0;
      procurementCount += wholesaleResult.procurementCount ?? 0;
      if (wholesaleResult.success) {
        if (wholesaleResult.queued) {
          queuedCount += 1;
        }
      } else {
        if (wholesaleResult.partialFailures?.length) {
          failures.push(
            ...wholesaleResult.partialFailures.map(mapCheckoutErrorMessage)
          );
        } else {
          failures.push(mapCheckoutErrorMessage(wholesaleResult.error));
        }
      }
    }

    for (const item of retailItems) {
      const result = await createOrder(
        item,
        getAuthHeaders(),
        trimmedNotes || undefined,
        checkoutBatchId,
        undefined,
        deliveryServiceId || undefined
      );
      if (result.success) {
        successCount += 1;
        if (result.queued) {
          queuedCount += 1;
        }
        if (result.status === 'AWAITING_PROCUREMENT') {
          procurementCount += 1;
        }
      } else {
        failures.push(
          `${item.lensType ?? 'Lens'} (SPH ${item.sph}): ${mapCheckoutErrorMessage(result.error)}`
        );
      }
    }

    setPlacingOrder(false);

    if (successCount > 0) {
      await clearCart();
      await refreshCart();
      setOrderNotes('');
    }

    if (failures.length === 0) {
      const procurementNote =
        procurementCount > 0
          ? ` ${procurementCount} order(s) are in procurement (out of stock). Check My Orders for updates.`
          : '';
      const offlineNote =
        queuedCount > 0
          ? ` ${queuedCount} order(s) saved offline and will sync when you're back online.`
          : '';
      setOrderPlacedModal({
        message: `Successfully placed ${successCount} order(s).${procurementNote}${offlineNote}`,
        notes: trimmedNotes || undefined,
      });
      return;
    }

    if (successCount > 0) {
      appAlert(
        'Partial success',
        `${successCount} order(s) placed. Some items failed:\n\n${failures.join('\n')}`
      );
      return;
    }

    appAlert('Order failed', failures.join('\n\n'));
  }

  return (
    <View style={styles.container}>
      <OrderPlacedModal
        visible={orderPlacedModal !== null}
        message={orderPlacedModal?.message ?? ''}
        notes={orderPlacedModal?.notes}
        onViewOrders={() => {
          setOrderPlacedModal(null);
          router.replace('/(tabs)/my-orders');
        }}
        onContinueShopping={() => {
          setOrderPlacedModal(null);
          router.push('/(tabs)/shop');
        }}
      />

      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <View style={styles.header}>
          <Text style={styles.screenTitle}>Cart</Text>
        </View>

        {loading ? (
          <View style={styles.centeredState}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={styles.stateText}>Loading your cart...</Text>
          </View>
        ) : items.length === 0 ? (
          <View style={styles.centeredState}>
            <MaterialIcons name="shopping-cart" size={56} color={colors.textMuted} />
            <Text style={styles.emptyTitle}>Your cart is empty</Text>
            <Text style={styles.stateText}>Add lenses from the Shop tab to get started.</Text>
            <Pressable style={styles.primaryButton} onPress={() => router.push('/(tabs)/shop')}>
              <Text style={styles.primaryButtonText}>Browse shop</Text>
            </Pressable>
          </View>
        ) : (
          <KeyboardAvoidingView
            style={styles.flex}
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            keyboardVerticalOffset={Platform.OS === 'ios' ? 8 : 0}>
            <ScrollView
              contentContainerStyle={styles.scrollContent}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled">
              {isWholesale ? (
                <Text style={styles.pairsHint}>Wholesale orders use even quantities (pairs only).</Text>
              ) : null}

              <CustomerCartDetail
                items={items}
                companyName={user?.businessName ?? user?.name}
                orderMode={orderMode}
                onIncrease={(cartLineId) => {
                  void adjustQuantity(cartLineId, quantityStep);
                }}
                onDecrease={(cartLineId) => {
                  void adjustQuantity(cartLineId, -quantityStep);
                }}
                onRemove={(cartLineId) => {
                  appAlert('Remove item', 'Are you sure you want to remove this item?', [
                    { text: 'Cancel', style: 'cancel' },
                    {
                      text: 'Remove',
                      style: 'destructive',
                      onPress: () => {
                        void removeFromCart(cartLineId);
                      },
                    },
                  ]);
                }}
                onRemoveSection={(cartLineIds) => {
                  appAlert(
                    'Remove product',
                    'Are you sure you want to remove this product and all its variants?',
                    [
                      { text: 'Cancel', style: 'cancel' },
                      {
                        text: 'Remove',
                        style: 'destructive',
                        onPress: () => {
                          void removeLinesFromCart(cartLineIds);
                        },
                      },
                    ]
                  );
                }}
                onClearCart={() => {
                  appAlert(
                    'Clear cart',
                    'Are you sure you want to clear the entire cart?',
                    [
                      { text: 'Cancel', style: 'cancel' },
                      {
                        text: 'Clear',
                        style: 'destructive',
                        onPress: () => {
                          void clearCart();
                        },
                      },
                    ]
                  );
                }}
              />

              <Pressable style={styles.addMoreBtn} onPress={() => router.push('/(tabs)/shop')}>
                <MaterialIcons name="add" size={20} color={colors.primary} />
                <Text style={styles.addMoreBtnText}>Add more items</Text>
              </Pressable>

              <Text style={styles.notesTitle}>Order notes</Text>
              <TextInput
                style={styles.notesInput}
                placeholder="Enter any special instructions..."
                placeholderTextColor={colors.placeholder}
                value={orderNotes}
                onChangeText={setOrderNotes}
                multiline
                numberOfLines={4}
                maxLength={ORDER_NOTES_MAX_LENGTH}
                textAlignVertical="top"
              />

              <DeliveryServicePicker value={deliveryServiceId} onChange={setDeliveryServiceId} />
            </ScrollView>

            <View style={styles.summaryBar}>
              <View style={{ flex: 1, paddingRight: 8 }}>
                <Text style={styles.summaryLabel}>
                  {summary.productCount} product{summary.productCount === 1 ? '' : 's'} ·{' '}
                  {summary.pairCount} {isWholesale ? 'pair' : 'pc'}
                  {summary.pairCount === 1 ? '' : 's'}
                </Text>
                {tierBreakdown.discountAmount > 0 ? (
                  <>
                    <Text style={styles.summaryLabel}>
                      Subtotal ₹{totalPrice.toLocaleString('en-IN')}
                    </Text>
                    <Text style={styles.summaryLabel}>
                      Tier {user?.pricingTierCode ?? ''} ({tierBreakdown.discountPercent}
                      %) −₹{tierBreakdown.discountAmount.toLocaleString('en-IN')}
                    </Text>
                    <Text style={styles.summaryTotal}>
                      ₹{tierBreakdown.afterDiscount.toLocaleString('en-IN')}
                    </Text>
                  </>
                ) : (
                  <Text style={styles.summaryTotal}>₹{totalPrice.toLocaleString('en-IN')}</Text>
                )}
              </View>
              <Pressable
                style={[styles.placeOrderButton, placingOrder && styles.buttonDisabled]}
                onPress={handlePlaceOrder}
                disabled={placingOrder}>
                {placingOrder ? (
                  <ActivityIndicator color={colors.primaryText} />
                ) : (
                  <>
                    <MaterialIcons name="shopping-bag" size={20} color={colors.primaryText} />
                    <Text style={styles.primaryButtonText}>Place order</Text>
                  </>
                )}
              </Pressable>
            </View>
          </KeyboardAvoidingView>
        )}
      </SafeAreaView>
    </View>
  );
}

const createStyles = (c: BrandColorScheme) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: c.background },
    safeArea: { flex: 1 },
    flex: { flex: 1 },
    header: {
      paddingHorizontal: 16,
      paddingTop: 4,
      paddingBottom: 6,
    },
    screenTitle: {
      color: c.text,
      fontSize: 20,
      fontWeight: '800',
    },
    pairsHint: {
      color: c.primary,
      fontSize: 12,
      fontWeight: '600',
      marginBottom: 4,
    },
    scrollContent: {
      paddingHorizontal: 16,
      paddingBottom: 12,
      gap: 8,
    },
    centeredState: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 32,
      gap: 12,
    },
    stateText: {
      color: c.textMuted,
      fontSize: 14,
      textAlign: 'center',
    },
    emptyTitle: {
      color: c.text,
      fontSize: 18,
      fontWeight: '700',
    },
    addMoreBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingVertical: 10,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: c.primary,
      backgroundColor: 'rgba(240, 161, 50, 0.08)',
    },
    addMoreBtnText: {
      color: c.primary,
      fontSize: 13,
      fontWeight: '700',
    },
    notesTitle: {
      color: c.text,
      fontSize: 13,
      fontWeight: '700',
    },
    notesInput: {
      backgroundColor: c.card,
      borderWidth: 1,
      borderColor: c.cardBorder,
      borderRadius: 10,
      paddingHorizontal: 12,
      paddingVertical: 8,
      minHeight: 72,
      color: c.text,
      fontSize: 14,
    },
    summaryBar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 16,
      paddingVertical: 10,
      borderTopWidth: 1,
      borderTopColor: c.cardBorder,
      backgroundColor: c.card,
    },
    summaryLabel: {
      fontSize: 11,
      color: c.textMuted,
      fontWeight: '600',
    },
    summaryTotal: {
      fontSize: 18,
      fontWeight: '800',
      color: c.primary,
      marginTop: 1,
    },
    placeOrderButton: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 14,
      paddingVertical: 11,
      borderRadius: 10,
      backgroundColor: c.primary,
    },
    primaryButton: {
      marginTop: 8,
      paddingHorizontal: 20,
      paddingVertical: 14,
      borderRadius: 14,
      backgroundColor: c.primary,
    },
    primaryButtonText: {
      color: c.primaryText,
      fontSize: 16,
      fontWeight: '800',
    },
    buttonDisabled: { opacity: 0.7 },
  });
