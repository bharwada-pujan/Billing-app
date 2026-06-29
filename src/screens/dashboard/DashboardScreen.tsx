// ---------------------------------------------------------------------------
// DASHBOARD — home screen: welcome, subscription/trial status, quick actions.
// ---------------------------------------------------------------------------
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { ScreenContainer } from '../../components/common/ScreenContainer';
import { Card } from '../../components/common/Card';
import { Button } from '../../components/common/Button';
import { useAuth } from '../../context/AuthContext';
import { useSubscription } from '../../context/SubscriptionContext';
import { colors, fontSize, spacing } from '../../theme';

export function DashboardScreen() {
  const { user, signOut } = useAuth();
  const { status, daysLeft, loading } = useSubscription();
  const navigation = useNavigation<any>();

  return (
    <ScreenContainer title="Dashboard" scroll>
      <Card>
        <Text style={styles.hello}>Welcome 👋</Text>
        <Text style={styles.email}>{user?.email}</Text>
      </Card>

      <Card>
        <Text style={styles.label}>Subscription</Text>
        {loading ? (
          <Text style={styles.value}>Checking…</Text>
        ) : status === 'active' ? (
          <Text style={[styles.value, styles.ok]}>Active ✓</Text>
        ) : status === 'trial' ? (
          <Text style={[styles.value, styles.ok]}>
            Free trial — {daysLeft} day{daysLeft === 1 ? '' : 's'} left
          </Text>
        ) : (
          <Text style={[styles.value, styles.bad]}>Expired — please subscribe</Text>
        )}
      </Card>

      <Text style={styles.section}>Quick actions</Text>
      <View style={styles.actions}>
        <Button title="🧾  New Bill" onPress={() => navigation.navigate('Billing')} style={styles.action} />
        <Button title="👥  Customers" variant="ghost" onPress={() => navigation.navigate('Customers')} style={styles.action} />
        <Button title="📦  Items" variant="ghost" onPress={() => navigation.navigate('Items')} style={styles.action} />
        <Button title="🗂️  Bill History" variant="ghost" onPress={() => navigation.navigate('History')} style={styles.action} />
      </View>

      <Button title="Log out" variant="danger" onPress={signOut} style={styles.logout} />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  hello: { fontSize: fontSize.lg, fontWeight: '700', color: colors.text },
  email: { fontSize: fontSize.md, color: colors.textMuted, marginTop: spacing.xs },
  label: { fontSize: fontSize.sm, color: colors.textMuted, fontWeight: '600' },
  value: { fontSize: fontSize.lg, fontWeight: '700', marginTop: spacing.xs, color: colors.text },
  ok: { color: colors.success },
  bad: { color: colors.danger },
  section: { fontSize: fontSize.md, fontWeight: '800', color: colors.text, marginTop: spacing.md, marginBottom: spacing.sm },
  actions: { gap: spacing.sm },
  action: {},
  logout: { marginTop: spacing.xl },
});
