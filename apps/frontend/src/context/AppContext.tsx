import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { api } from '../api';
import { cart } from '../cart';
import { CartItem, Medicine, ProposedMedicineForReview, ReviewQueueItem, User } from '../types';

const LOCAL_REVIEW_KEY = 'smart_pharmacy_local_review_queue';

interface AppContextValue {
  user: User | null;
  cartItems: CartItem[];
  cartCount: number;
  cartTotal: number;
  pendingReviewItems: ReviewQueueItem[];
  login: (email: string, password: string) => Promise<User>;
  register: (name: string, email: string, password: string) => Promise<User>;
  logout: () => void;
  addToCart: (medicine: Medicine, qty?: number) => void;
  updateCartQty: (medicineId: string, qty: number) => void;
  removeFromCart: (medicineId: string) => void;
  clearCart: () => void;
  addToReviewQueue: (proposal: ProposedMedicineForReview) => Promise<ReviewQueueItem>;
  refreshReviewQueue: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(() => api.getCurrentUser());
  const [cartItems, setCartItems] = useState<CartItem[]>(() => cart.getItems());
  const [pendingReviewItems, setPendingReviewItems] = useState<ReviewQueueItem[]>(() => {
    try {
      const saved = localStorage.getItem(LOCAL_REVIEW_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const refreshReviewQueue = useCallback(async () => {
    const current = api.getCurrentUser();
    if (!current) return;
    try {
      const serverItems = await api.getMyReviewQueue();
      setPendingReviewItems(serverItems);
      localStorage.setItem(LOCAL_REVIEW_KEY, JSON.stringify(serverItems));
    } catch {
      // ignore if offline
    }
  }, []);

  useEffect(() => {
    const syncCart = () => setCartItems(cart.getItems());
    cart.subscribe(syncCart);
    refreshReviewQueue();
  }, [refreshReviewQueue]);

  const login = useCallback(
    async (email: string, password: string) => {
      const res = await api.login(email, password);
      setUser(res.user);
      await refreshReviewQueue();
      return res.user;
    },
    [refreshReviewQueue]
  );

  const register = useCallback(
    async (name: string, email: string, password: string) => {
      const res = await api.register(name, email, password);
      setUser(res.user);
      await refreshReviewQueue();
      return res.user;
    },
    [refreshReviewQueue]
  );

  const logout = useCallback(() => {
    api.logout();
    setUser(null);
  }, []);

  const addToCart = useCallback((medicine: Medicine, qty: number = 1) => {
    cart.addItem(medicine, qty);
    setCartItems(cart.getItems());
  }, []);

  const updateCartQty = useCallback((medicineId: string, qty: number) => {
    cart.updateQuantity(medicineId, qty);
    setCartItems(cart.getItems());
  }, []);

  const removeFromCart = useCallback((medicineId: string) => {
    cart.removeItem(medicineId);
    setCartItems(cart.getItems());
  }, []);

  const clearCart = useCallback(() => {
    cart.clear();
    setCartItems([]);
  }, []);

  const addToReviewQueue = useCallback(async (proposal: ProposedMedicineForReview): Promise<ReviewQueueItem> => {
    const current = api.getCurrentUser();
    if (current) {
      const created = await api.addToReviewQueue(proposal);
      setPendingReviewItems((prev) => {
        const next = [created, ...prev];
        localStorage.setItem(LOCAL_REVIEW_KEY, JSON.stringify(next));
        return next;
      });
      return created;
    }

    // Guest fallback stored locally until signed in
    const localItem: ReviewQueueItem = {
      item_id: `local-${Date.now()}`,
      user_id: 'guest',
      student_name: 'Guest User',
      student_email: '',
      raw_medicine_input: proposal.rawMedicineInput,
      suggested_salt_or_composition: proposal.suggestedSaltOrComposition,
      strength: proposal.strength,
      quantity: proposal.quantity || 10,
      user_notes: proposal.userNotes,
      status: 'PENDING_REVIEW',
      fsharp_validation_status: 'MANUAL_REVIEW',
      fsharp_notes: ['Sign in as Demo Student to sync with F# validator & pharmacist'],
      created_at: new Date().toISOString(),
    };
    setPendingReviewItems((prev) => {
      const next = [localItem, ...prev];
      localStorage.setItem(LOCAL_REVIEW_KEY, JSON.stringify(next));
      return next;
    });
    return localItem;
  }, []);

  const cartCount = cartItems.reduce((sum, i) => sum + i.quantity, 0);
  const cartTotal = cartItems.reduce((sum, i) => sum + i.medicine.price * i.quantity, 0);

  return (
    <AppContext.Provider
      value={{
        user,
        cartItems,
        cartCount,
        cartTotal,
        pendingReviewItems,
        login,
        register,
        logout,
        addToCart,
        updateCartQty,
        removeFromCart,
        clearCart,
        addToReviewQueue,
        refreshReviewQueue,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useAppContext(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useAppContext must be used inside AppProvider');
  }
  return ctx;
}
