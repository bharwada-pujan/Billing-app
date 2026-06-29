// ---------------------------------------------------------------------------
// ADMIN SCREEN — the app owner's control panel.
// Lists every BUSINESS account that registered. Each has two controls:
//   • Unfreeze → approve the account (starts/refreshes their 21-day trial)
//   • Freeze   → suspend the account (blocks their access)
// (Admins never make bills, and their own account is hidden from this list.)
// ---------------------------------------------------------------------------
import React, { useCallback, useEffect, useState } from 'react';
import { Alert, FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { ScreenContainer } from '../../components/common/ScreenContainer';
import { Card } from '../../components/common/Card';
import { Button } from '../../components/common/Button';
import { Loading } from '../../components/common/Loading';
import { EmptyState } from '../../components/common/EmptyState';
import { useAuth } from '../../context/AuthContext';
import { listAllUsers, freezeUser, unfreezeUser, type AdminUserRow } from '../../services/adminService';
import { computeStatus } from '../../services/subscriptionService';
import { formatDate } from '../../utils/format';
import { colors, fontSize, spacing } from '../../theme';

export function AdminScreen() {
  const { user, signOut } = useAuth();
  const [rows, setRows] = useState<AdminUserRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      setRows(await listAllUsers());
    } catch (e: any) {
      Alert.alert('Error', e?.message ?? 'Could not load accounts.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function run(action: () => Promise<void>) {
    try {
      await action();
      await load();
    } catch (e: any) {
      Alert.alert('Error', e?.message ?? 'Could not update.');
    }
  }

  function statusInfo(row: AdminUserRow): { label: string; color: string } {
    const { status, daysLeft } = computeStatus(row.subscription);
    switch (status) {
      case 'frozen':
        return { label: 'FROZEN', color: colors.danger };
      case 'trial':
        return { label: `TRIAL · ${daysLeft}d left`, color: colors.success };
      case 'active':
        return { label: 'ACTIVE', color: colors.success };
      default:
        return { label: 'EXPIRED', color: colors.warning };
    }
  }

  // Only business accounts (customers) — never admin accounts.
  const visibleRows = rows.filter(r => r.role !== 'admin');

  function renderRow({ item }: { item: AdminUserRow }) {
    const info = statusInfo(item);
    const isFrozen = computeStatus(item.subscription).status === 'frozen';
    return (
      <Card>
        <Text style={styles.email}>{item.email ?? '(no email)'}</Text>
        <Text style={[styles.status, { color: info.color }]}>{info.label}</Text>
        <Text style={styles.dates}>
          Joined {formatDate(item.created_at)}
          {!isFrozen && item.subscription ? ` · trial ends ${formatDate(item.subscription.trial_end)}` : ''}
        </Text>
        <View style={styles.actions}>
          <Button
            title="Unfreeze"
            onPress={() => run(() => unfreezeUser(item.id))}
            style={styles.btn}
          />
          <Button
            title="Freeze"
            variant="danger"
            onPress={() => run(() => freezeUser(item.id))}
            style={styles.btn}
          />
        </View>
      </Card>
    );
  }

  return (
    <ScreenContainer
      title="Admin"
      right={<Button title="Log out" variant="danger" onPress={signOut} style={styles.topBtn} />}
    >
      <Text style={styles.intro}>Registered accounts — unfreeze to approve, freeze to suspend.</Text>
      <Text style={styles.me}>You: {user?.email}</Text>

      {loading ? (
        <Loading />
      ) : visibleRows.length === 0 ? (
        <EmptyState emoji="🧑‍💼" title="No accounts yet" subtitle="When a customer registers, they'll appear here." />
      ) : (
        <FlatList
          data={visibleRows}
          keyExtractor={r => r.id}
          renderItem={renderRow}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                load();
              }}
            />
          }
          contentContainerStyle={styles.listContent}
        />
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  topBtn: { height: 38, paddingHorizontal: spacing.md },
  intro: { fontSize: fontSize.md, color: colors.text, fontWeight: '600' },
  me: { color: colors.textMuted, marginTop: spacing.xs, marginBottom: spacing.sm },
  listContent: { paddingBottom: spacing.xl },
  email: { fontSize: fontSize.md, fontWeight: '700', color: colors.text },
  status: { fontWeight: '800', fontSize: fontSize.sm, marginTop: spacing.xs },
  dates: { color: colors.textMuted, fontSize: fontSize.sm, marginTop: 2, marginBottom: spacing.sm },
  actions: { flexDirection: 'row', gap: spacing.sm },
  btn: { flex: 1, height: 44 },
});
