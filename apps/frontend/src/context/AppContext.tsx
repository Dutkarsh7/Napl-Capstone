import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { api } from '../api';
import { cart } from '../cart';
import { CartItem, Medicine, User } from '../types';

interface AppContextValue {
  user: User | null;
  cartItems: CartItem[];
  cartCount: number;
  cartTotal: number;
  login: (email: string, password: string) => Promise<User>;
  register: (name: string, email: string, password: string) => Promise<User>;
  logout: () => void;
  addToCart: (medicine: Medicine, qty?: number) => void;
  updateCartQty: (medicineId: string, qty: number) => void;
  removeFromCart: (medicineId: string) => void;
  clearCart: () => void;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(() => api.getCurrentUser());
  const [cartItems, setCartItems] = useState<CartItem[]>(() => cart.getItems());

  useEffect(() => {
    const syncCart = () => setCartItems(cart.getItems());
    const handleExpired = () => setUser(null);
    cart.subscribe(syncCart);
    window.addEventListener('auth-expired', handleExpired);

    if (api.getCurrentUser()) {
      api.getMe().then(setUser).catch(() => setUser(api.getCurrentUser()));
    }

    return () => {
      window.removeEventListener('auth-expired', handleExpired);
    };
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const res = await api.login(email, password);
    setUser(res.user);
    return res.user;
  }, []);

  const register = useCallback(async (name: string, email: string, password: string) => {
    const res = await api.register(name, email, password);
    setUser(res.user);
    return res.user;
  }, []);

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

  const cartCount = cartItems.reduce((sum, i) => sum + i.quantity, 0);
  const cartTotal = cartItems.reduce((sum, i) => sum + i.medicine.price * i.quantity, 0);

  return (
    <AppContext.Provider
      value={{
        user,
        cartItems,
        cartCount,
        cartTotal,
        login,
        register,
        logout,
        addToCart,
        updateCartQty,
        removeFromCart,
        clearCart,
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
