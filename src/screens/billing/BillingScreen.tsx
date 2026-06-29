// ---------------------------------------------------------------------------
// BILLING SCREEN — create OR edit a bill.
// • Customer autocomplete (tap to fill, or type a new name).
// • Dynamic item rows: item autocomplete + qty + rate → live line total.
// • Grand total auto-calculates.
// • One popup lists EVERY validation error together.
// • Blocks frozen customers and expired subscriptions.
// • Opened with a billId param → "edit mode" (button becomes "Update Bill").
// ---------------------------------------------------------------------------
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import { ScreenContainer } from '../../components/common/ScreenContainer';
import { Card } from '../../components/common/Card';
import { Button } from '../../components/common/Button';
import { Loading } from '../../components/common/Loading';
import { AutocompleteInput } from '../../components/common/AutocompleteInput';
import { useAuth } from '../../context/AuthContext';
import { useSubscription } from '../../context/SubscriptionContext';
import type { AppTabsParamList } from '../../navigation/types';
import { searchCustomers, findCustomerByName, findOrCreateCustomer } from '../../services/customerService';
import { searchItems, findOrCreateItem } from '../../services/itemService';
import {
  createBill,
  getBillWithItems,
  getNextBillNumber,
  updateBill,
} from '../../services/billService';
import type { Customer, Item } from '../../types/models';
import { validateBill } from '../../utils/validation';
import { formatCurrency, toNumber } from '../../utils/format';
import { colors, fontSize, radius, spacing } from '../../theme';

type Row = { key: string; item_name: string; qty: string; rate: string };

export function BillingScreen() {
  const { user } = useAuth();
  const { isUsable } = useSubscription();
  const navigation = useNavigation<any>();
  const route = useRoute<RouteProp<AppTabsParamList, 'Billing'>>();

  const keyRef = useRef(0);
  const newKey = () => String(keyRef.current++);
  const emptyRow = (): Row => ({ key: newKey(), item_name: '', qty: '', rate: '' });

  const [billNumber, setBillNumber] = useState('…');
  const [editingBillId, setEditingBillId] = useState<string | null>(null);
  const [customerName, setCustomerName] = useState('');
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [rows, setRows] = useState<Row[]>([emptyRow()]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const resetForm = useCallback(async () => {
    setEditingBillId(null);
    setCustomerName('');
    setSelectedCustomer(null);
    setRows([emptyRow()]);
    try {
      setBillNumber(await getNextBillNumber());
    } catch {
      setBillNumber('INV-1001');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Load an existing bill when opened in edit mode; otherwise suggest a number.
  useEffect(() => {
    const billId = route.params?.billId;
    if (!billId) {
      resetForm();
      return;
    }
    let active = true;
    (async () => {
      setLoading(true);
      try {
        const bill = await getBillWithItems(billId);
        if (!active) return;
        setEditingBillId(bill.id);
        setBillNumber(bill.bill_number);
        setCustomerName(bill.customer_name);
        setSelectedCustomer(null);
        setRows(
          bill.items.length
            ? bill.items.map(it => ({
                key: newKey(),
                item_name: it.item_name,
                qty: String(it.qty),
                rate: String(it.rate),
              }))
            : [emptyRow()],
        );
      } catch (e: any) {
        Alert.alert('Error', e?.message ?? 'Could not load bill.');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [route.params?.billId]);

  function updateRow(key: string, patch: Partial<Row>) {
    setRows(prev => prev.map(r => (r.key === key ? { ...r, ...patch } : r)));
  }
  function addRow() {
    setRows(prev => [...prev, emptyRow()]);
  }
  function removeRow(key: string) {
    setRows(prev => (prev.length > 1 ? prev.filter(r => r.key !== key) : prev));
  }

  const grandTotal = rows.reduce(
    (sum, r) => sum + toNumber(r.qty) * toNumber(r.rate),
    0,
  );

  async function handleSubmit() {
    if (!user) return;

    // Resolve an existing customer (to learn if it's frozen) WITHOUT creating.
    let existing: Customer | null = selectedCustomer;
    if (!existing && customerName.trim()) {
      try {
        existing = await findCustomerByName(customerName);
      } catch {
        existing = null;
      }
    }

    // Collect ALL problems, then show them together.
    const errors = validateBill({
      customerName,
      rows: rows.map(r => ({ item_name: r.item_name, qty: r.qty, rate: r.rate })),
      isFrozen: !!existing?.is_frozen,
      isSubscriptionActive: isUsable,
    });
    if (errors.length > 0) {
      Alert.alert(
        'Please fix the following',
        errors.map(e => `•  ${e}`).join('\n'),
      );
      return;
    }

    setSaving(true);
    try {
      const customer = existing ?? (await findOrCreateCustomer(user.id, customerName));
      const validRows = rows.filter(
        r => r.item_name.trim() && r.qty.trim() && r.rate.trim(),
      );

      // Remember any new items for future autocomplete.
      await Promise.all(
        validRows.map(r => findOrCreateItem(user!.id, r.item_name, toNumber(r.rate))),
      );

      const billItems = validRows.map(r => {
        const qty = toNumber(r.qty);
        const rate = toNumber(r.rate);
        return { item_name: r.item_name.trim(), qty, rate, total: qty * rate };
      });
      const total = billItems.reduce((s, it) => s + it.total, 0);

      const input = {
        customerId: customer.id,
        customerName: customer.customer_name,
        billNumber,
        total,
        items: billItems,
      };

      if (editingBillId) {
        await updateBill(editingBillId, input);
      } else {
        await createBill(user.id, input);
      }

      Alert.alert('Saved ✅', editingBillId ? 'Bill updated.' : `Bill ${billNumber} created.`);
      await resetForm();
      navigation.navigate('History');
    } catch (e: any) {
      Alert.alert('Error', e?.message ?? 'Could not save the bill.');
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <Loading text="Loading bill…" />;

  return (
    <ScreenContainer
      title={editingBillId ? 'Edit Bill' : 'New Bill'}
      scroll
      right={
        editingBillId ? (
          <Button title="New" variant="ghost" onPress={resetForm} style={styles.topBtn} />
        ) : undefined
      }
    >
      {!isUsable ? (
        <View style={styles.banner}>
          <Text style={styles.bannerText}>
            ⚠️ Your trial/subscription has expired — billing is disabled.
          </Text>
        </View>
      ) : null}

      <View style={styles.metaRow}>
        <Text style={styles.meta}>Bill #: <Text style={styles.metaStrong}>{billNumber}</Text></Text>
      </View>

      {/* Customer */}
      <AutocompleteInput<Customer>
        label="Customer"
        value={customerName}
        onChangeText={t => {
          setCustomerName(t);
          setSelectedCustomer(null);
        }}
        fetchSuggestions={q => searchCustomers(q)}
        getKey={c => c.id}
        getLabel={c => c.customer_name}
        onSelect={c => {
          setCustomerName(c.customer_name);
          setSelectedCustomer(c);
        }}
        placeholder="Type or pick a customer"
      />
      {selectedCustomer?.is_frozen ? (
        <Text style={styles.frozenWarn}>This customer is FROZEN and cannot be billed.</Text>
      ) : null}

      {/* Item rows */}
      <Text style={styles.sectionTitle}>Items</Text>
      {rows.map((row, index) => {
        const lineTotal = toNumber(row.qty) * toNumber(row.rate);
        return (
          <Card key={row.key}>
            <View style={styles.rowHeader}>
              <Text style={styles.rowLabel}>Row {index + 1}</Text>
              {rows.length > 1 ? (
                <Pressable onPress={() => removeRow(row.key)}>
                  <Text style={styles.remove}>Remove ✕</Text>
                </Pressable>
              ) : null}
            </View>

            <AutocompleteInput<Item>
              value={row.item_name}
              onChangeText={t => updateRow(row.key, { item_name: t })}
              fetchSuggestions={q => searchItems(q)}
              getKey={it => it.id}
              getLabel={it => it.item_name}
              onSelect={it =>
                updateRow(row.key, {
                  item_name: it.item_name,
                  // fill the rate from the item's default if rate is still empty
                  rate:
                    row.rate.trim() === '' && it.default_rate != null
                      ? String(it.default_rate)
                      : row.rate,
                })
              }
              placeholder="Item name"
            />

            <View style={styles.qtyRate}>
              <View style={styles.qtyRateField}>
                <Text style={styles.smallLabel}>Qty</Text>
                <TextInput
                  value={row.qty}
                  onChangeText={t => updateRow(row.key, { qty: t })}
                  keyboardType="numeric"
                  placeholder="0"
                  placeholderTextColor={colors.textMuted}
                  style={styles.smallInput}
                />
              </View>
              <View style={styles.qtyRateField}>
                <Text style={styles.smallLabel}>Rate</Text>
                <TextInput
                  value={row.rate}
                  onChangeText={t => updateRow(row.key, { rate: t })}
                  keyboardType="numeric"
                  placeholder="0"
                  placeholderTextColor={colors.textMuted}
                  style={styles.smallInput}
                />
              </View>
              <View style={styles.qtyRateField}>
                <Text style={styles.smallLabel}>Total</Text>
                <Text style={styles.lineTotal}>{formatCurrency(lineTotal)}</Text>
              </View>
            </View>
          </Card>
        );
      })}

      <Button title="＋ Add item" variant="ghost" onPress={addRow} style={styles.addItem} />

      {/* Grand total */}
      <View style={styles.grandRow}>
        <Text style={styles.grandLabel}>Grand Total</Text>
        <Text style={styles.grandValue}>{formatCurrency(grandTotal)}</Text>
      </View>

      <Button
        title={editingBillId ? 'Update Bill' : 'Generate Bill'}
        onPress={handleSubmit}
        loading={saving}
        style={styles.submit}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  topBtn: { height: 38, paddingHorizontal: spacing.md },
  banner: {
    backgroundColor: '#FEF2F2',
    borderColor: colors.danger,
    borderWidth: 1,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  bannerText: { color: colors.danger, fontWeight: '600' },
  metaRow: { marginBottom: spacing.sm },
  meta: { color: colors.textMuted, fontSize: fontSize.md },
  metaStrong: { color: colors.text, fontWeight: '700' },
  frozenWarn: { color: colors.danger, fontWeight: '600', marginBottom: spacing.sm },
  sectionTitle: {
    fontSize: fontSize.lg,
    fontWeight: '800',
    color: colors.text,
    marginTop: spacing.sm,
    marginBottom: spacing.sm,
  },
  rowHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  rowLabel: { fontWeight: '700', color: colors.textMuted },
  remove: { color: colors.danger, fontWeight: '700' },
  qtyRate: { flexDirection: 'row', gap: spacing.sm },
  qtyRateField: { flex: 1 },
  smallLabel: { fontSize: fontSize.sm, color: colors.textMuted, marginBottom: spacing.xs, fontWeight: '600' },
  smallInput: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.sm,
    height: 44,
    fontSize: fontSize.md,
    color: colors.text,
  },
  lineTotal: {
    height: 44,
    textAlignVertical: 'center',
    fontSize: fontSize.md,
    fontWeight: '700',
    color: colors.text,
    paddingTop: spacing.sm,
  },
  addItem: { marginTop: spacing.xs },
  grandRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: spacing.lg,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  grandLabel: { fontSize: fontSize.lg, fontWeight: '800', color: colors.text },
  grandValue: { fontSize: fontSize.xl, fontWeight: '800', color: colors.primary },
  submit: { marginTop: spacing.lg, marginBottom: spacing.xl },
});
