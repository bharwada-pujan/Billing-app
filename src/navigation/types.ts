// Route names + the params each screen accepts. Gives us type-safe navigation
// (auto-complete for navigation.navigate(...) and route.params).

export type AuthStackParamList = {
  Login: undefined;
  Signup: undefined;
};

export type AppTabsParamList = {
  Dashboard: undefined;
  Customers: undefined;
  Items: undefined;
  // Billing can be opened fresh (undefined) or to EDIT an existing bill (billId).
  Billing: { billId?: string } | undefined;
  History: undefined;
};

export type AdminStackParamList = {
  Admin: undefined;
};
