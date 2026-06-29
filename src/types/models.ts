// ---------------------------------------------------------------------------
// DATA MODELS (TypeScript types)
// ---------------------------------------------------------------------------
// These describe the SHAPE of your data — what fields each thing has and what
// type each field is. They will match the database tables we build in Phase 2,
// one-to-one. Defining them now gives you auto-complete and catches mistakes
// like a typo'd field name BEFORE the app ever runs.
//
// 🔑 Notice `user_id` on Customer, Item, and Bill. That single field is the
//    heart of your privacy requirement: every row is stamped with its owner,
//    and the database will only ever let a user read rows where user_id = them.
// ---------------------------------------------------------------------------

// A business owner / shopkeeper who signs up and logs in.
export interface UserProfile {
  id: string; // unique user id (from Supabase Auth)
  email: string;
  created_at: string; // ISO date string, e.g. "2026-06-13T10:00:00Z"
}

// Tracks each user's free trial and subscription state.
export interface Subscription {
  id: string;
  user_id: string; // owner
  trial_start: string; // when the 21-day trial began
  trial_end: string; // when it ends
  status: 'frozen' | 'trial' | 'active' | 'expired';
}

// A customer/account that the shopkeeper bills.
export interface Customer {
  id: string;
  user_id: string; // owner — keeps customers private per user
  customer_name: string;
  is_frozen: boolean; // frozen accounts cannot be billed
  created_at: string;
}

// A product/item the shopkeeper sells (used for item autocomplete).
export interface Item {
  id: string;
  user_id: string; // owner — keeps items private per user
  item_name: string;
  default_rate: number | null; // optional default price (null = none yet)
  created_at: string;
}

// A single generated bill (the header / summary).
export interface Bill {
  id: string;
  user_id: string; // owner
  customer_id: string | null; // which customer (null if that customer was deleted)
  customer_name: string; // snapshot of the name at bill time (stays correct in history)
  bill_number: string; // e.g. "INV-1024"
  total_amount: number; // the grand total
  created_at: string;
}

// One row inside a bill (item name + qty + rate + line total).
export interface BillItem {
  id: string;
  bill_id: string; // which bill this line belongs to
  item_name: string;
  qty: number;
  rate: number;
  total: number; // qty * rate
}
