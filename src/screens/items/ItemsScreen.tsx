// ---------------------------------------------------------------------------
// ITEMS SCREEN — like Customers, but items have an optional default rate.
// Search + paginated FlatList (scales to thousands), add/edit, delete.
// ---------------------------------------------------------------------------
import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  FlatList,
  Modal,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { ScreenContainer } from '../../components/common/ScreenContainer';
import { Card } from '../../components/common/Card';
import { Button } from '../../components/common/Button';
import { Loading } from '../../components/common/Loading';
import { EmptyState } from '../../components/common/EmptyState';
import { useAuth } from '../../context/AuthContext';
import { useDebounce } from '../../hooks/useDebounce';
import {
  createItem,
  deleteItem,
  fetchItemsPage,
  updateItem,
} from '../../services/itemService';
import type { Item } from '../../types/models';
import { formatCurrency, toNumber } from '../../utils/format';
import { colors, fontSize, radius, spacing } from '../../theme';

const PAGE = 30;

export function ItemsScreen() {
  const { user } = useAuth();
  const [query, setQuery] = useState('');
  const debounced = useDebounce(query, 300);

  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);

  const [modalVisible, setModalVisible] = useState(false);
  const [editing, setEditing] = useState<Item | null>(null);
  const [nameInput, setNameInput] = useState('');
  const [rateInput, setRateInput] = useState('');
  const [saving, setSaving] = useState(false);

  const loadFirst = useCallback(async () => {
    setLoading(true);
    try {
      const page = await fetchItemsPage({ search: debounced, limit: PAGE, offset: 0 });
      setItems(page);
      setHasMore(page.length === PAGE);
    } catch (e: any) {
      Alert.alert('Error', e?.message ?? 'Could not load items.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [debounced]);

  const loadMore = useCallback(async () => {
    if (loadingMore || loading || !hasMore) return;
    setLoadingMore(true);
    try {
      const page = await fetchItemsPage({
        search: debounced,
        limit: PAGE,
        offset: items.length,
      });
      setItems(prev => [...prev, ...page]);
      setHasMore(page.length === PAGE);
    } catch {
      // ignore
    } finally {
      setLoadingMore(false);
    }
  }, [debounced, items.length, hasMore, loading, loadingMore]);

  useEffect(() => {
    loadFirst();
  }, [loadFirst]);

  function openAdd() {
    setEditing(null);
    setNameInput('');
    setRateInput('');
    setModalVisible(true);
  }
  function openEdit(it: Item) {
    setEditing(it);
    setNameInput(it.item_name);
    setRateInput(it.default_rate != null ? String(it.default_rate) : '');
    setModalVisible(true);
  }

  async function save() {
    const name = nameInput.trim();
    if (!name || !user) return;
    const rate = rateInput.trim() ? toNumber(rateInput) : null;
    setSaving(true);
    try {
      if (editing) {
        await updateItem(editing.id, { item_name: name, default_rate: rate });
      } else {
        await createItem(user.id, name, rate);
      }
      setModalVisible(false);
      loadFirst();
    } catch (e: any) {
      Alert.alert('Error', e?.message ?? 'Could not save.');
    } finally {
      setSaving(false);
    }
  }

  function confirmDelete(it: Item) {
    Alert.alert('Delete item', `Delete "${it.item_name}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteItem(it.id);
            setItems(prev => prev.filter(x => x.id !== it.id));
          } catch (e: any) {
            Alert.alert('Error', e?.message ?? 'Could not delete.');
          }
        },
      },
    ]);
  }

  function renderRow({ item }: { item: Item }) {
    return (
      <Card>
        <View style={styles.rowTop}>
          <Text style={styles.name}>{item.item_name}</Text>
          {item.default_rate != null ? (
            <Text style={styles.rate}>{formatCurrency(item.default_rate)}</Text>
          ) : null}
        </View>
        <View style={styles.actions}>
          <Button title="Edit" variant="ghost" onPress={() => openEdit(item)} style={styles.actionBtn} />
          <Button title="Delete" variant="danger" onPress={() => confirmDelete(item)} style={styles.actionBtn} />
        </View>
      </Card>
    );
  }

  return (
    <ScreenContainer
      title="Items"
      right={<Button title="＋ Add" onPress={openAdd} style={styles.addBtn} />}
    >
      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder="Search items…"
        placeholderTextColor={colors.textMuted}
        autoCapitalize="none"
        style={styles.search}
      />

      {loading ? (
        <Loading />
      ) : items.length === 0 ? (
        <EmptyState
          emoji="📦"
          title={debounced ? 'No matches' : 'No items yet'}
          subtitle={debounced ? 'Try a different search.' : 'Tap ＋ Add to create one.'}
          actionLabel={debounced ? undefined : 'Add item'}
          onAction={debounced ? undefined : openAdd}
        />
      ) : (
        <FlatList
          data={items}
          keyExtractor={i => i.id}
          renderItem={renderRow}
          onEndReached={loadMore}
          onEndReachedThreshold={0.4}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                loadFirst();
              }}
            />
          }
          ListFooterComponent={loadingMore ? <Loading /> : null}
          contentContainerStyle={styles.listContent}
        />
      )}

      <Modal
        visible={modalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.overlay}>
          <Card style={styles.modalCard}>
            <Text style={styles.modalTitle}>{editing ? 'Edit item' : 'New item'}</Text>
            <TextInput
              value={nameInput}
              onChangeText={setNameInput}
              placeholder="Item name"
              placeholderTextColor={colors.textMuted}
              autoFocus
              style={styles.search}
            />
            <TextInput
              value={rateInput}
              onChangeText={setRateInput}
              placeholder="Default rate (optional)"
              placeholderTextColor={colors.textMuted}
              keyboardType="numeric"
              style={styles.search}
            />
            <View style={styles.modalActions}>
              <Button title="Cancel" variant="ghost" onPress={() => setModalVisible(false)} style={styles.modalBtn} />
              <Button title="Save" onPress={save} loading={saving} style={styles.modalBtn} />
            </View>
          </Card>
        </View>
      </Modal>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  addBtn: { height: 38, paddingHorizontal: spacing.md },
  search: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    height: 46,
    fontSize: fontSize.md,
    color: colors.text,
    marginBottom: spacing.sm,
  },
  listContent: { paddingBottom: spacing.xl },
  rowTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  name: { fontSize: fontSize.lg, fontWeight: '700', color: colors.text, flex: 1 },
  rate: { fontSize: fontSize.md, fontWeight: '700', color: colors.primary, marginLeft: spacing.sm },
  actions: { flexDirection: 'row', marginTop: spacing.sm, gap: spacing.sm },
  actionBtn: { flex: 1, height: 40 },
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  modalCard: { marginBottom: 0 },
  modalTitle: { fontSize: fontSize.lg, fontWeight: '800', color: colors.text, marginBottom: spacing.md },
  modalActions: { flexDirection: 'row', gap: spacing.sm },
  modalBtn: { flex: 1 },
});
