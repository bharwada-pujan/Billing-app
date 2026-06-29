// ---------------------------------------------------------------------------
// ITEMS — like Customers, but items have an optional default rate.
// Search + paginated list, add/edit modal, delete. Web port of ItemsScreen.
// ---------------------------------------------------------------------------
import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useDebounce } from '../hooks/useDebounce';
import { useToast } from '../components/Toast';
import { Button, Card, EmptyState, Modal, Spinner, TextField } from '../components/UI';
import {
  createItem,
  deleteItem,
  fetchItemsPage,
  updateItem,
} from '../services/itemService';
import type { Item } from '../types/models';
import { formatCurrency, toNumber } from '../utils/format';

const PAGE = 30;

export function ItemsPage() {
  const { user } = useAuth();
  const { toast, confirm } = useToast();
  const [query, setQuery] = useState('');
  const debounced = useDebounce(query, 300);

  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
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
      toast(e?.message ?? 'Could not load items.', 'error');
    } finally {
      setLoading(false);
    }
  }, [debounced, toast]);

  useEffect(() => {
    loadFirst();
  }, [loadFirst]);

  async function loadMore() {
    if (loadingMore || loading || !hasMore) return;
    setLoadingMore(true);
    try {
      const page = await fetchItemsPage({ search: debounced, limit: PAGE, offset: items.length });
      setItems(prev => [...prev, ...page]);
      setHasMore(page.length === PAGE);
    } finally {
      setLoadingMore(false);
    }
  }

  function openAdd() {
    setEditing(null);
    setNameInput('');
    setRateInput('');
    setModalOpen(true);
  }
  function openEdit(it: Item) {
    setEditing(it);
    setNameInput(it.item_name);
    setRateInput(it.default_rate != null ? String(it.default_rate) : '');
    setModalOpen(true);
  }

  async function save() {
    const name = nameInput.trim();
    if (!name || !user) return;
    const rate = rateInput.trim() ? toNumber(rateInput) : null;
    setSaving(true);
    try {
      if (editing) await updateItem(editing.id, { item_name: name, default_rate: rate });
      else await createItem(user.id, name, rate);
      setModalOpen(false);
      toast(editing ? 'Item updated.' : 'Item added.', 'success');
      loadFirst();
    } catch (e: any) {
      toast(e?.message ?? 'Could not save.', 'error');
    } finally {
      setSaving(false);
    }
  }

  async function remove(it: Item) {
    if (!(await confirm('Delete item', `Delete "${it.item_name}"?`, { danger: true }))) return;
    try {
      await deleteItem(it.id);
      setItems(prev => prev.filter(x => x.id !== it.id));
      toast('Item deleted.', 'success');
    } catch (e: any) {
      toast(e?.message ?? 'Could not delete.', 'error');
    }
  }

  return (
    <div>
      <div className="row spread" style={{ marginBottom: 16 }}>
        <h1 style={{ margin: 0 }}>Items</h1>
        <Button title="+ Add item" onClick={openAdd} />
      </div>

      <input
        className="input"
        value={query}
        onChange={e => setQuery(e.target.value)}
        placeholder="Search items…"
        style={{ marginBottom: 16 }}
      />

      {loading ? (
        <Spinner />
      ) : items.length === 0 ? (
        <EmptyState
          emoji="📦"
          title={debounced ? 'No matches' : 'No items yet'}
          subtitle={debounced ? 'Try a different search.' : 'Add the products you sell for quick billing.'}
          actionLabel={debounced ? undefined : 'Add item'}
          onAction={debounced ? undefined : openAdd}
        />
      ) : (
        <>
          {items.map(it => (
            <Card key={it.id}>
              <div className="row spread" style={{ flexWrap: 'wrap', gap: 10 }}>
                <div className="row gap-sm">
                  <strong style={{ fontSize: 17 }}>{it.item_name}</strong>
                  {it.default_rate != null ? (
                    <span className="badge badge-primary">{formatCurrency(it.default_rate)}</span>
                  ) : null}
                </div>
                <div className="row gap-sm">
                  <Button title="Edit" variant="ghost" small onClick={() => openEdit(it)} />
                  <Button title="Delete" variant="danger" small onClick={() => remove(it)} />
                </div>
              </div>
            </Card>
          ))}
          {hasMore ? (
            <div style={{ marginTop: 14 }}>
              <Button title="Load more" variant="ghost" block loading={loadingMore} onClick={loadMore} />
            </div>
          ) : null}
        </>
      )}

      <Modal open={modalOpen} title={editing ? 'Edit item' : 'New item'} onClose={() => setModalOpen(false)}>
        <TextField
          label="Item name"
          value={nameInput}
          autoFocus
          onChange={e => setNameInput(e.target.value)}
          placeholder="e.g. Cement bag"
        />
        <TextField
          label="Default rate (optional)"
          value={rateInput}
          inputMode="decimal"
          onChange={e => setRateInput(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && save()}
          placeholder="e.g. 350"
        />
        <div className="row gap-sm" style={{ marginTop: 8 }}>
          <Button title="Cancel" variant="ghost" block onClick={() => setModalOpen(false)} />
          <Button title="Save" block loading={saving} onClick={save} />
        </div>
      </Modal>
    </div>
  );
}
