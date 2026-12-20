import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import Header from '../components/header/header';
import Footer from '../components/footer/footer';
import Prod from '../components/prod/prod'
import Breadcrumbs from '../components/breadcrumbs/breadcrumbs';
import { apiFetch } from '../api/client';
import { formatPrice } from '../utils/format';

function normalizeProduct(p) {
  const images = Array.isArray(p.images) && p.images.length > 0 ? p.images : [];
  return {
    id: p.id,
    title: p.title,
    description: p.description || '',
    price: Number(p.price),
    rating: Number(p.rating ?? 0),
    images,
    img: images,
    stock_quantity: Number(p.stock_quantity ?? 0),
    highlights: [
      `В наличии: ${Number(p.stock_quantity ?? 0)} шт.`,
      `Рейтинг: ${Number(p.rating ?? 0)} / 5`,
      'Доставка по всей России',
    ],
    specs: [
      { title: 'Название', description: p.title },
      { title: 'Цена', description: formatPrice(p.price) },
      { title: 'Рейтинг', description: String(p.rating ?? 0) },
      { title: 'В наличии', description: `${Number(p.stock_quantity ?? 0)} шт.` },
    ],
  };
}

const Product = ({ cards, loading }) => {
    const { id } = useParams();
    const fromList = cards.find(item => String(item.id) === String(id));
    const [product, setProduct] = useState(fromList || null);
    const [fetching, setFetching] = useState(!fromList);
    const [error, setError] = useState('');

    useEffect(() => {
        if (fromList) { setProduct(fromList); setFetching(false); return; }
        let cancelled = false;
        (async () => {
            try {
                setFetching(true);
                const data = await apiFetch(`/api/products/${id}`);
                if (!cancelled) setProduct(normalizeProduct(data));
            } catch (e) {
                if (!cancelled) setError(e.message || 'Товар не найден');
            } finally {
                if (!cancelled) setFetching(false);
            }
        })();
        return () => { cancelled = true; };
    }, [id, fromList]);

    return (
        <React.Fragment>
            <Header />
            <main className="main">
                {(loading || fetching) && <div className="container" style={{padding:'48px 0', color:'#6a7282'}}>Загрузка товара...</div>}
                {!loading && !fetching && error && <div className="container" style={{padding:'48px 0', color:'#dc2626'}}>{error}</div>}
                {!loading && !fetching && product && (
                    <>
                        <Breadcrumbs title={product.title}/>
                        <Prod prod={product}></Prod>
                    </>
                )}
            </main>
            <Footer />
        </React.Fragment>
    )
}

export default Product;
