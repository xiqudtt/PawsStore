import "./cartContent.css";
import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import Counter from "../counter/counter";
import { HiOutlineTag } from "react-icons/hi2";
import { LuTrash2, LuX } from "react-icons/lu";
import { AiOutlineClockCircle } from "react-icons/ai";
import { HiOutlineLocationMarker, HiOutlineCreditCard } from "react-icons/hi";
import { useCart } from "../../contexts/CartContext";
import { useAuth } from "../../contexts/AuthContext";
import EmptyCart from "../emptyCart/emptyCart";
import { formatPrice } from "../../utils/format";

const CartContent = () => {
    const navigate = useNavigate();
    const { prods, removeFromCart, updateQuantity, applyPromo, removePromo, serverCart, isServerCart } = useCart();
    const { isAuthenticated } = useAuth() || {};
    const [promoCode, setPromoCode] = useState('');
    const [promoError, setPromoError] = useState('');
    const [promoBusy, setPromoBusy] = useState(false);

    const handleProductClick = (prodId) => {
        navigate(`/product/${prodId}`);
    };

    const handleApplyPromo = async (e) => {
        e.preventDefault();
        setPromoError('');
        if (!promoCode.trim()) {
            setPromoError('Введите промокод');
            return;
        }
        if (!isAuthenticated) {
            setPromoError('Войдите в аккаунт, чтобы применить промокод');
            return;
        }
        try {
            setPromoBusy(true);
            await applyPromo(promoCode.trim());
            setPromoCode('');
        } catch (err) {
            setPromoError(err.message || 'Неверный промокод');
        } finally {
            setPromoBusy(false);
        }
    };

    const handleRemovePromo = async () => {
        try {
            setPromoBusy(true);
            await removePromo();
            setPromoError('');
        } catch (err) {
            setPromoError(err.message || 'Не удалось удалить промокод');
        } finally {
            setPromoBusy(false);
        }
    };

    const promoApplied = Boolean(serverCart?.promo);
    const subtotal = isServerCart ? Number(serverCart.subtotal || 0) : prods.reduce((acc, prod) => acc + (Number(prod.price) * (Number(prod.quantity) || 1)), 0);
    const discount = isServerCart ? Number(serverCart.discount || 0) : 0;
    const total = isServerCart ? Number(serverCart.total || 0) : subtotal;
    const totalItems = prods.reduce((acc, prod) => acc + (Number(prod.quantity) || 1), 0);

    if (prods.length === 0) {
        return <EmptyCart/>;
    }

    return (
        <div className="cart">
            <div className="container">
                <div className="cart__inner">
                    <ul className="cart__prods-list">
                        {prods.map((prod) => {
                            const image = (prod.images && prod.images[0]) || (prod.img && prod.img[0]) || '';
                            const qty = Number(prod.quantity) || 1;
                            const price = Number(prod.price) || 0;
                            return (
                                <li key={prod.id} className="cart__prods-item">
                                    <div className="cart__prods-box" onClick={() => handleProductClick(prod.productId || prod.id)}>
                                        <img className="cart__prods-img" src={image} alt={prod.title} />
                                        <div className="cart__prods-info">
                                            <h3 className="cart__prods-title">{prod.title}</h3>
                                            <p className="cart__prods-text">В наличии: {prod.stock_quantity ?? '—'}</p>
                                        </div>
                                    </div>
                                    <div className="cart__prods-counter">
                                        <Counter
                                            count={qty}
                                            onQuantityChange={(newQuantity) => updateQuantity(prod.id, newQuantity)}
                                        />
                                    </div>
                                    <div className="cart__prods-price">
                                        <p className="cart__prods-price-text1">{formatPrice(price * qty)}</p>
                                        <p className="cart__prods-price-text2">{formatPrice(price)} за шт.</p>
                                    </div>
                                    <button className="cart__prods-remove" onClick={() => removeFromCart(prod.id)} aria-label="Удалить товар">
                                        <LuTrash2 className="cart__prods-icon" />
                                    </button>
                                </li>
                            );
                        })}
                    </ul>
                    <div className="order-summary">
                        <div className="order-summary__header">
                            <h2 className="order-summary__title">Итого</h2>
                            <p className="order-summary__count">{totalItems} {totalItems === 1 ? 'товар' : (totalItems < 5 ? 'товара' : 'товаров')} в корзине</p>
                        </div>
                        <div className="order-summary__body">
                            <div className="order-summary__promo promo-code">
                                <div className="promo-code__label">
                                    <HiOutlineTag className="promo-code__icon" />
                                    <p className="promo-code__text">Промокод</p>
                                </div>

                                {promoApplied ? (
                                    <div className="promo-code__applied">
                                        <div className="promo-code__applied-left">
                                            <div className="promo-code__check-circle">
                                                <span className="promo-code__check-mark">✓</span>
                                            </div>
                                            <div className="promo-code__applied-info">
                                                <p className="promo-code__applied-code">{serverCart.promo.code}</p>
                                                <p className="promo-code__applied-text">Скидка {serverCart.promo.discount_percentage}% применена</p>
                                            </div>
                                        </div>
                                        <button onClick={handleRemovePromo} className="promo-code__remove" disabled={promoBusy} aria-label="Убрать промокод">
                                            <LuX className="promo-code__remove-icon" />
                                        </button>
                                    </div>
                                ) : (
                                    <form className="promo-code__form" onSubmit={handleApplyPromo}>
                                        <input
                                            type="text"
                                            className="promo-code__input"
                                            placeholder="Введите код"
                                            value={promoCode}
                                            onChange={(e) => setPromoCode(e.target.value)}
                                            disabled={promoBusy}
                                        />
                                        <button type="submit" className="promo-code__button" disabled={promoBusy}>Применить</button>
                                    </form>
                                )}

                                {promoError && <div className="promo-code__error">{promoError}</div>}
                                {!isAuthenticated && <p className="promo-code__hint">Чтобы применить промокод, <Link to="/login">войдите в аккаунт</Link>.</p>}
                            </div>

                            <div className="order-summary__details">
                                <div className="order-summary__row">
                                    <span className="order-summary__label">Сумма</span>
                                    <span className="order-summary__value">{formatPrice(subtotal)}</span>
                                </div>

                                {promoApplied && (
                                    <div className="order-summary__row order-summary__row--discount">
                                        <span className="order-summary__label">Скидка ({serverCart.promo.discount_percentage}%)</span>
                                        <span className="order-summary__value discount-value">-{formatPrice(discount)}</span>
                                    </div>
                                )}

                                <div className="order-summary__row order-summary__row--total">
                                    <span className="order-summary__total-label">Итого</span>
                                    <span className="order-summary__total-value">{formatPrice(total)}</span>
                                </div>
                            </div>

                            <div className="order-summary__info-cards">
                                <div className="info-card info-card--delivery">
                                    <div className="info-card__wrapper">
                                        <AiOutlineClockCircle className="info-card__icon" />
                                    </div>
                                    <div className="info-card__content">
                                        <h4 className="info-card__title">Доставка</h4>
                                        <p className="info-card__text">3–5 рабочих дней</p>
                                    </div>
                                </div>

                                <div className="info-card info-card--shipping">
                                    <div className="info-card__wrapper">
                                        <HiOutlineLocationMarker className="info-card__icon" />
                                    </div>
                                    <div className="info-card__content">
                                        <h4 className="info-card__title">Оплата</h4>
                                        <p className="info-card__text">Безопасная оплата при оформлении</p>
                                    </div>
                                </div>
                            </div>

                            <div className="order-summary__actions">
                                <button className="order-summary__btn-checkout" type="button" onClick={() => alert('Оформление заказа в демо-версии не подключено.') }>
                                    <HiOutlineCreditCard className="order-summary__btn-icon" />
                                    <span className="order-summary__btn-text">Перейти к оформлению</span>
                                </button>
                                <button onClick={() => navigate('/')} className="order-summary__btn-continue">
                                    ← Продолжить покупки
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    )
}

export default CartContent;
