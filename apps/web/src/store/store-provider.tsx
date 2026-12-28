'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { Provider } from 'react-redux';
import { hydrateCart, type CartItem, type PersistedCartPayload } from './cart-slice';
import { makeStore, type AppStore } from './index';

const CART_STORAGE_KEY = 'green-harvest:cart:v1';

function isValidCartItem(value: unknown): value is CartItem {
  if (typeof value !== 'object' || value === null) return false;
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.productId === 'string' &&
    typeof candidate.title === 'string' &&
    typeof candidate.titleBn === 'string' &&
    typeof candidate.unitPrice === 'string' &&
    typeof candidate.unit === 'string' &&
    typeof candidate.quantity === 'number' &&
    typeof candidate.maxStock === 'number' &&
    Array.isArray(candidate.cityIds)
  );
}

function readStoredCart(): PersistedCartPayload {
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) {
      return { items: [], selectedCityId: null, selectedCityName: null };
    }
    const parsed: unknown = JSON.parse(raw);

    // Backwards-compatible if older array format was stored
    if (Array.isArray(parsed)) {
      return {
        items: parsed.filter(isValidCartItem),
        selectedCityId: null,
        selectedCityName: null,
      };
    }

    if (typeof parsed === 'object' && parsed !== null) {
      const record = parsed as Record<string, unknown>;
      return {
        items: Array.isArray(record.items) ? record.items.filter(isValidCartItem) : [],
        selectedCityId: typeof record.selectedCityId === 'string' ? record.selectedCityId : null,
        selectedCityName:
          typeof record.selectedCityName === 'string' ? record.selectedCityName : null,
      };
    }

    return { items: [], selectedCityId: null, selectedCityName: null };
  } catch {
    return { items: [], selectedCityId: null, selectedCityName: null };
  }
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const storeRef = useRef<AppStore | null>(null);
  if (!storeRef.current) {
    storeRef.current = makeStore();
  }

  useEffect(() => {
    const store = storeRef.current;
    if (!store) return;

    store.dispatch(hydrateCart(readStoredCart()));

    const unsubscribe = store.subscribe(() => {
      const state = store.getState().cart;
      if (!state.hydrated) return;

      const payload: PersistedCartPayload = {
        items: state.items,
        selectedCityId: state.selectedCityId,
        selectedCityName: state.selectedCityName,
      };

      try {
        window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(payload));
      } catch {
        // Ignore storage quota or private-browsing errors.
      }
    });

    return unsubscribe;
  }, []);

  return <Provider store={storeRef.current}>{children}</Provider>;
}
