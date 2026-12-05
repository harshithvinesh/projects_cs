import { createContext, useContext, useMemo, useState } from 'react';

// While the owner drags the budget slider, the unsaved amount lives here so the Budget card and the
// Rainy sky both follow it. null = no draft (use the saved budget). It lives only as long as the page.
const DraftContext = createContext({ draftPaise: null, setDraftPaise: () => {} });

export function BudgetDraftProvider({ children }) {
  const [draftPaise, setDraftPaise] = useState(null);
  const value = useMemo(() => ({ draftPaise, setDraftPaise }), [draftPaise]);
  return <DraftContext.Provider value={value}>{children}</DraftContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export const useBudgetDraft = () => useContext(DraftContext);
