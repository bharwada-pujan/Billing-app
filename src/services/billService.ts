// ---------------------------------------------------------------------------
// BILL SERVICE — create/update/list/delete bills and their line items.
// A "bill" is a header row (bills) + several line rows (bill_items).
// ---------------------------------------------------------------------------
import { supabase } from '../lib/supabase';
import type { Bill, BillItem } from '../types/models';
import { BILL_NUMBER_PREFIX } from '../config/constants';

// Shape of one line the billing screen sends us (no ids yet).
export type BillItemInput = {
  item_name: string;
  qty: number;
  rate: number;
  total: number;
};

// Everything needed to save a bill.
export type BillInput = {
  customerId: string | null;
  customerName: string;
  billNumber: string;
  total: number;
  items: BillItemInput[];
};

// A bill plus its lines, used by the History/Edit screens.
export type BillWithItems = Bill & { items: BillItem[] };

// Suggest the next bill number, e.g. "INV-1024", based on the user's latest.
export async function getNextBillNumber(): Promise<string> {
  const { data, error } = await supabase
    .from('bills')
    .select('bill_number')
    .order('created_at', { ascending: false })
    .limit(1);
  if (error) throw new Error(error.message);

  let next = 1001;
  if (data && data.length > 0) {
    const match = /(\d+)\s*$/.exec(data[0].bill_number);
    if (match) next = parseInt(match[1], 10) + 1;
  }
  return `${BILL_NUMBER_PREFIX}${next}`;
}

// All of the user's bills, newest first.
export async function listBills(): Promise<Bill[]> {
  const { data, error } = await supabase
    .from('bills')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []) as Bill[];
}

// Paginated bills for the History screen (newest first). Optional `search`
// filters by customer name CONTAINS. Loads a page at a time for scale.
export async function fetchBillsPage(params: {
  search?: string;
  limit: number;
  offset: number;
}): Promise<Bill[]> {
  let query = supabase
    .from('bills')
    .select('*')
    .order('created_at', { ascending: false })
    .range(params.offset, params.offset + params.limit - 1);
  const s = params.search?.trim();
  if (s) query = query.ilike('customer_name', `%${s}%`);
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return (data ?? []) as Bill[];
}

// Bills whose customer name contains `query` (case-insensitive), newest first.
export async function searchBills(query: string): Promise<Bill[]> {
  const q = query.trim();
  if (!q) return listBills();
  const { data, error } = await supabase
    .from('bills')
    .select('*')
    .ilike('customer_name', `%${q}%`)
    .order('created_at', { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []) as Bill[];
}

// The line items of one bill.
export async function getBillItems(billId: string): Promise<BillItem[]> {
  const { data, error } = await supabase
    .from('bill_items')
    .select('*')
    .eq('bill_id', billId);
  if (error) throw new Error(error.message);
  return (data ?? []) as BillItem[];
}

export async function getBillWithItems(billId: string): Promise<BillWithItems> {
  const { data, error } = await supabase
    .from('bills')
    .select('*')
    .eq('id', billId)
    .single();
  if (error) throw new Error(error.message);
  const items = await getBillItems(billId);
  return { ...(data as Bill), items };
}

// Create a new bill + its lines. If the lines fail to save, we remove the
// half-saved header so we never leave a broken bill behind.
export async function createBill(
  userId: string,
  input: BillInput,
): Promise<Bill> {
  const { data: bill, error } = await supabase
    .from('bills')
    .insert({
      user_id: userId,
      customer_id: input.customerId,
      customer_name: input.customerName,
      bill_number: input.billNumber,
      total_amount: input.total,
    })
    .select()
    .single();
  if (error) throw new Error(error.message);

  const rows = input.items.map(it => ({ bill_id: bill.id, ...it }));
  const { error: itemsError } = await supabase.from('bill_items').insert(rows);
  if (itemsError) {
    await supabase.from('bills').delete().eq('id', bill.id); // undo
    throw new Error(itemsError.message);
  }
  return bill as Bill;
}

// Update an existing bill: change the header, then replace ALL its lines.
export async function updateBill(
  billId: string,
  input: BillInput,
): Promise<void> {
  const { error } = await supabase
    .from('bills')
    .update({
      customer_id: input.customerId,
      customer_name: input.customerName,
      bill_number: input.billNumber,
      total_amount: input.total,
    })
    .eq('id', billId);
  if (error) throw new Error(error.message);

  // Replace the lines: delete the old ones, insert the new ones.
  const { error: delError } = await supabase
    .from('bill_items')
    .delete()
    .eq('bill_id', billId);
  if (delError) throw new Error(delError.message);

  const rows = input.items.map(it => ({ bill_id: billId, ...it }));
  const { error: insError } = await supabase.from('bill_items').insert(rows);
  if (insError) throw new Error(insError.message);
}

// Delete one bill (its lines are removed automatically via the database's
// "on delete cascade" rule).
export async function deleteBill(billId: string): Promise<void> {
  const { error } = await supabase.from('bills').delete().eq('id', billId);
  if (error) throw new Error(error.message);
}

// Delete ALL of the user's bills.
export async function deleteAllBills(userId: string): Promise<void> {
  const { error } = await supabase.from('bills').delete().eq('user_id', userId);
  if (error) throw new Error(error.message);
}
