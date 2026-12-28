import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

export interface CartItem {
  productId: string;
  title: string;
  titleBn: string;
  unitPrice: string;
  unit: string;
  quantity: number;
  maxStock: number;
  imageUrl: string | null;
  cityIds: string[];
}

export interface PersistedCartPayload {
  items: CartItem[];
  selectedCityId: string | null;
  selectedCityName: string | null;
}

export interface CartState extends PersistedCartPayload {
  hydrated: boolean;
}

const initialState: CartState = {
  items: [],
  selectedCityId: null,
  selectedCityName: null,
  hydrated: false,
};

const cartSlice = createSlice({
  name: 'cart',
  initialState,
  reducers: {
    hydrateCart(state, action: PayloadAction<PersistedCartPayload>) {
      state.items = action.payload.items;
      state.selectedCityId = action.payload.selectedCityId;
      state.selectedCityName = action.payload.selectedCityName;
      state.hydrated = true;
    },
    setSelectedCity(state, action: PayloadAction<{ id: string | null; name: string | null }>) {
      state.selectedCityId = action.payload.id;
      state.selectedCityName = action.payload.name;
    },
    addToCart(state, action: PayloadAction<CartItem>) {
      const incoming = action.payload;
      const existing = state.items.find((item) => item.productId === incoming.productId);

      if (existing) {
        const nextQuantity = Math.min(existing.quantity + incoming.quantity, incoming.maxStock);
        existing.quantity = Number(nextQuantity.toFixed(3));
        existing.unitPrice = incoming.unitPrice;
        existing.maxStock = incoming.maxStock;
        existing.imageUrl = incoming.imageUrl;
        existing.cityIds = incoming.cityIds;
      } else {
        state.items.push({
          ...incoming,
          quantity: Number(Math.min(incoming.quantity, incoming.maxStock).toFixed(3)),
        });
      }
    },
    updateCartQuantity(state, action: PayloadAction<{ productId: string; quantity: number }>) {
      const target = state.items.find((item) => item.productId === action.payload.productId);
      if (!target) {
        return;
      }
      if (action.payload.quantity <= 0) {
        state.items = state.items.filter((item) => item.productId !== action.payload.productId);
        return;
      }
      target.quantity = Number(Math.min(action.payload.quantity, target.maxStock).toFixed(3));
    },
    removeFromCart(state, action: PayloadAction<string>) {
      state.items = state.items.filter((item) => item.productId !== action.payload);
    },
    removeUnavailableForCity(state, action: PayloadAction<string>) {
      const cityId = action.payload;
      state.items = state.items.filter((item) => item.cityIds.includes(cityId));
    },
    clearCart(state) {
      state.items = [];
    },
  },
});

export const {
  hydrateCart,
  setSelectedCity,
  addToCart,
  updateCartQuantity,
  removeFromCart,
  removeUnavailableForCity,
  clearCart,
} = cartSlice.actions;

export const cartReducer = cartSlice.reducer;

export function selectCartItems(state: { cart: CartState }): CartItem[] {
  return state.cart.items;
}

export function selectCartHydrated(state: { cart: CartState }): boolean {
  return state.cart.hydrated;
}

export function selectCartItemCount(state: { cart: CartState }): number {
  if (!state.cart.hydrated) {
    return 0;
  }
  return state.cart.items.length;
}

export function selectUnavailableItemsForCity(
  items: readonly CartItem[],
  cityId: string | null,
): CartItem[] {
  if (!cityId) {
    return [];
  }
  return items.filter((item) => !item.cityIds.includes(cityId));
}
