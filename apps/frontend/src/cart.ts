import { CartItem, Medicine } from './types';

const CART_STORAGE_KEY = 'smart_pharmacy_cart';

class CartStore {
  private items: CartItem[] = [];
  private listeners: Array<() => void> = [];

  constructor() {
    this.load();
  }

  private load() {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    if (raw) {
      try {
        this.items = JSON.parse(raw);
      } catch {
        this.items = [];
      }
    }
  }

  private save() {
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(this.items));
    this.notify();
  }

  public subscribe(fn: () => void) {
    this.listeners.push(fn);
  }

  private notify() {
    this.listeners.forEach((fn) => fn());
  }

  public getItems(): CartItem[] {
    return [...this.items];
  }

  public getItemCount(): number {
    return this.items.reduce((sum, item) => sum + item.quantity, 0);
  }

  public getTotal(): number {
    return this.items.reduce((sum, item) => sum + item.medicine.price * item.quantity, 0);
  }

  public requiresPrescription(): boolean {
    return this.items.some((item) => item.medicine.requires_rx);
  }

  public addItem(medicine: Medicine, qty: number = 1) {
    const existing = this.items.find((i) => i.medicine.medicine_id === medicine.medicine_id);
    if (existing) {
      existing.quantity += qty;
    } else {
      this.items.push({ medicine, quantity: qty });
    }
    this.save();
  }

  public updateQuantity(medicineId: string, qty: number) {
    if (qty <= 0) {
      this.removeItem(medicineId);
      return;
    }
    const existing = this.items.find((i) => i.medicine.medicine_id === medicineId);
    if (existing) {
      existing.quantity = qty;
      this.save();
    }
  }

  public removeItem(medicineId: string) {
    this.items = this.items.filter((i) => i.medicine.medicine_id !== medicineId);
    this.save();
  }

  public clear() {
    this.items = [];
    this.save();
  }
}

export const cart = new CartStore();
