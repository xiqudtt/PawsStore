import React, { useEffect, useState } from 'react';
import { BrowserRouter, Route, Routes, Navigate } from "react-router-dom";
import Home from './pages/Home';
import Product from "./pages/Product";
import Cart from "./pages/Cart";
import Login from "./pages/Login/Login";
import './App.css';
import PopupProvider from './contexts/PopupContext';
import CartProvider from './contexts/CartContext';
import AuthProvider from './contexts/AuthContext';
import { apiFetch } from './api/client';
import { formatPrice } from './utils/format';

const fallbackImg = 'https://images.unsplash.com/photo-1601758228041-f3b2795255f1?w=800';

function normalizeProduct(p) {
  const images = Array.isArray(p.images) && p.images.length > 0 ? p.images : [fallbackImg, fallbackImg, fallbackImg];
  return {
    id: p.id,
    title: p.title,
    description: p.description || '',
    price: Number(p.price),
    rating: Number(p.rating ?? 0),
    images,
    img: images,
    stock_quantity: Number(p.stock_quantity ?? 0),
    quantity: 0,
    highlights: [
      `В наличии: ${Number(p.stock_quantity ?? 0)} шт.`,
      `Рейтинг: ${Number(p.rating ?? 0)} / 5`,
      'Подходит для ежедневного использования',
    ],
    specs: [
      { title: 'Название', description: p.title },
      { title: 'Цена', description: formatPrice(p.price) },
      { title: 'Рейтинг', description: String(p.rating ?? 0) },
      { title: 'В наличии', description: `${Number(p.stock_quantity ?? 0)} шт.` },
    ],
  };
}

function App() {
  const [cards, setCards] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        setLoading(true);
        const data = await apiFetch('/api/products?limit=100&sort_by=title&order=asc');
        const items = Array.isArray(data?.items) ? data.items.map(normalizeProduct) : [];
        if (!cancelled) {
          setCards(items);
          setError('');
        }
      } catch (e) {
        if (!cancelled) setError(e.message || 'Не удалось загрузить товары. Проверьте, что backend запущен.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  return (
    <BrowserRouter>
      <AuthProvider>
        <PopupProvider>
          <CartProvider>
            <div className="wrapper">
              <Routes>
                <Route path="/" element={<Home cards={cards} loading={loading} error={error} />} />
                <Route path="/product/:id" element={<Product cards={cards} loading={loading} />} />
                <Route path="/cart" element={<Cart />} />
                <Route path="/login" element={<Login />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </div>
          </CartProvider>
        </PopupProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
