import { describe, it, expect, beforeEach } from 'vitest';
import { cart } from '../cart';
import { Medicine } from '../types';

describe('CartStore Logic', () => {
  const otcMedicine: Medicine = {
    medicine_id: 'med-otc-1',
    name: 'Paracetamol 500mg',
    generic_name: 'Paracetamol',
    description: 'Pain relief',
    price: 5.0,
    stock_qty: 100,
    requires_rx: false,
    is_ethical: false,
  };

  const ethicalMedicine: Medicine = {
    medicine_id: 'med-eth-1',
    name: 'Amoxicillin + Clavulanic Acid 625mg',
    generic_name: 'Amoxicillin + Clavulanic Acid',
    description: 'Ethical generic antibiotic',
    price: 45.0,
    stock_qty: 50,
    requires_rx: true,
    is_ethical: true,
    source_brand: 'Augmentin 625 Duo',
  };

  beforeEach(() => {
    cart.clear();
  });

  it('starts empty and adds medicines with total calculation', () => {
    expect(cart.getItemCount()).toBe(0);
    cart.addItem(otcMedicine, 2);
    cart.addItem(ethicalMedicine, 1);

    expect(cart.getItemCount()).toBe(3);
    expect(cart.getTotal()).toBe(55.0);
    expect(cart.requiresPrescription()).toBe(true);
  });

  it('updates quantities and removes items', () => {
    cart.addItem(otcMedicine, 1);
    cart.updateQuantity(otcMedicine.medicine_id, 4);
    expect(cart.getTotal()).toBe(20.0);

    cart.updateQuantity(otcMedicine.medicine_id, 0);
    expect(cart.getItemCount()).toBe(0);
  });
});
