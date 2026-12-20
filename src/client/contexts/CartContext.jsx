import { createContext, useContext, useState, useEffect, useCallback } from "react";
import { useAuth } from "./AuthContext";
import { apiFetch } from "../api/client";

const CartContext = createContext();
export const useCart = () => useContext(CartContext);

const STORAGE_KEY = "cart";

function readLocal() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocal(items) {
  if (items.length > 0) localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  else localStorage.removeItem(STORAGE_KEY);
}

function normalizeLocalItem(p, quantity = 1) {
  return {
    id: p.id,
    productId: p.productId || p.id,
    title: p.title,
    price: Number(p.price),
    images: p.images || (p.img ? p.img : []),
    rating: p.rating ?? 0,
    stock_quantity: p.stock_quantity ?? p.stockQuantity ?? 9999,
    quantity: Math.max(1, Number(quantity) || 1),
  };
}

function mapServerCart(cart) {
  if (!cart) return { items: [], subtotal: 0, discount: 0, total: 0, promo: null, id: null };
  const items = (cart.items || []).map((item) => ({
    id: item.id,
    productId: item.productId,
    title: item.product?.title || 'Товар',
    price: Number(item.unitPrice ?? item.product?.price ?? 0),
    images: item.product?.images || [],
    rating: item.product?.rating ?? 0,
    stock_quantity: item.product?.stock_quantity ?? 9999,
    quantity: item.quantity,
    lineTotal: item.lineTotal,
  }));
  const summary = cart.summary || {};
  const promo = cart.promo || cart.promoCode || null;
  return {
    id: cart.id,
    items,
    subtotal: Number(summary.subtotal ?? cart.subtotal ?? 0),
    discount: Number(summary.discount ?? cart.discount ?? 0),
    total: Number(summary.total ?? cart.total ?? 0),
    promo: promo ? { code: promo.code, discount_percentage: promo.discount_percentage } : null,
  };
}

const CartProvider = ({ children }) => {
  const { isAuthenticated } = useAuth() || { isAuthenticated: false };
  const [prods, setProds] = useState(() => readLocal());
  const [serverCart, setServerCart] = useState({ items: [], subtotal: 0, discount: 0, total: 0, promo: null, id: null });
  const [loading, setLoading] = useState(false);

  const refreshServerCart = useCallback(async () => {
    if (!isAuthenticated) return null;
    const data = await apiFetch('/api/cart');
    const mapped = mapServerCart(data);
    setServerCart(mapped);
    setProds(mapped.items);
    return mapped;
  }, [isAuthenticated]);

  useEffect(() => {
    if (!isAuthenticated) {
      setServerCart({ items: [], subtotal: 0, discount: 0, total: 0, promo: null, id: null });
      setProds(readLocal());
      return;
    }
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const local = readLocal();
        for (const item of local) {
          const productId = item.productId || item.id;
          const qty = Math.max(1, Number(item.quantity) || 1);
          try {
            await apiFetch('/api/cart/items', { method: 'POST', body: JSON.stringify({ productId, quantity: qty }) });
          } catch {
          }
        }
        if (local.length > 0) localStorage.removeItem(STORAGE_KEY);
        if (!cancelled) await refreshServerCart();
      } catch {
        if (!cancelled) setProds([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [isAuthenticated, refreshServerCart]);

  useEffect(() => {
    if (!isAuthenticated) writeLocal(prods);
  }, [prods, isAuthenticated]);

  const addToCart = async (product, quantity = 1) => {
    const qty = Math.max(1, Number(quantity) || 1);
    if (isAuthenticated) {
      await apiFetch('/api/cart/items', { method: 'POST', body: JSON.stringify({ productId: product.productId || product.id, quantity: qty }) });
      await refreshServerCart();
      return;
    }
    setProds((prev) => {
      const pid = product.productId || product.id;
      const existing = prev.find((p) => (p.productId || p.id) === pid);
      if (existing) {
        return prev.map((p) => (p.productId || p.id) === pid ? { ...p, quantity: p.quantity + qty } : p);
      }
      return [...prev, normalizeLocalItem({ ...product, productId: pid }, qty)];
    });
  };

  const removeFromCart = async (id) => {
    if (isAuthenticated) {
      await apiFetch(`/api/cart/items/${id}`, { method: 'DELETE' });
      await refreshServerCart();
      return;
    }
    setProds((prev) => prev.filter((p) => p.id !== id));
  };

  const updateQuantity = async (id, newQuantity) => {
    const qty = Math.max(1, Number(newQuantity) || 1);
    if (isAuthenticated) {
      await apiFetch(`/api/cart/items/${id}`, { method: 'PATCH', body: JSON.stringify({ quantity: qty }) });
      await refreshServerCart();
      return;
    }
    setProds((prev) => prev.map((p) => p.id === id ? { ...p, quantity: qty } : p));
  };

  const clearCart = async () => {
    if (isAuthenticated) {
      const current = serverCart.items.length ? serverCart.items : (await refreshServerCart())?.items || [];
      for (const item of current) {
        try { await apiFetch(`/api/cart/items/${item.id}`, { method: 'DELETE' }); } catch {}
      }
      await refreshServerCart();
      return;
    }
    setProds([]);
  };

  const getCartCount = () => prods.reduce((total, p) => total + (Number(p.quantity) || 0), 0);
  const getCartTotal = () => prods.reduce((total, p) => total + (Number(p.price) * (Number(p.quantity) || 0)), 0);

  const applyPromo = async (code) => {
    if (!isAuthenticated) throw new Error('Войдите в аккаунт, чтобы применить промокод');
    const data = await apiFetch('/api/cart/apply-promo', { method: 'POST', body: JSON.stringify({ code }) });
    const mapped = mapServerCart(data);
    setServerCart(mapped);
    setProds(mapped.items);
    return mapped;
  };

  const removePromo = async () => {
    if (!isAuthenticated) return;
    const data = await apiFetch('/api/cart/promo', { method: 'DELETE' });
    const mapped = mapServerCart(data);
    setServerCart(mapped);
    setProds(mapped.items);
    return mapped;
  };

  return (
    <CartContext.Provider value={{
      prods, setProds, loading,
      serverCart,
      addToCart, removeFromCart, updateQuantity, clearCart,
      getCartCount, getCartTotal,
      applyPromo, removePromo,
      refreshServerCart,
      isServerCart: isAuthenticated,
    }}>
      {children}
    </CartContext.Provider>
  );
};

export default CartProvider;
