import "./cartProgress.css";
import React from 'react';
import { HiOutlineTag } from "react-icons/hi2";
import { LuChevronRight } from "react-icons/lu";
import { useCart } from "../../contexts/CartContext";
import { formatPrice } from "../../utils/format";

const CartProgress = () => {
    const { getCartCount, getCartTotal } = useCart() || {};
    const count = getCartCount ? getCartCount() : 0;
    const subtotal = Number(getCartTotal ? getCartTotal() : 0);
    const status = subtotal >= 50 ? '✓ Бесплатная доставка' : `Ещё ${formatPrice(50 - subtotal)}`;
    const itemWord = count === 1 ? 'товар' : (count < 5 ? 'товара' : 'товаров');

    return (
        <div className="progress">
            <div className="container">
                <div className="progress__steps">
                    <div className="progress__steps-left">
                        <h2 className="progress__steps-title">Корзина товаров</h2>
                        <p className="progress__steps-text">{count} {itemWord} готово к оформлению</p>
                    </div>
                    <div className="progress__steps-right">
                        <ol className="progress__steps-list">
                            <li className="progress__steps-item--active">
                                <div className="progress__steps-border">
                                    <span className="progress__steps-num">1</span>
                                </div>
                                <p className="progress__steps-name">Корзина</p>
                                <LuChevronRight className="progress__steps-svg" />
                            </li>
                            <li className="progress__steps-item">
                                <div className="progress__steps-border">
                                    <span className="progress__steps-num">2</span>
                                </div>
                                <p className="progress__steps-name">Оформление</p>
                                <LuChevronRight className="progress__steps-svg" />
                            </li>
                            <li className="progress__steps-item">
                                <div className="progress__steps-border">
                                    <span className="progress__steps-num">3</span>
                                </div>
                                <p className="progress__steps-name">Готово</p>
                            </li>
                        </ol>
                    </div>
                </div>
                <div className="progress__promotion">
                    <div className="progress__promotion-left">
                        <HiOutlineTag className="progress__promotion-icon" />
                        <p className="progress__promotion-text">Бесплатная доставка от <span className="progress__promotion-price">50 $</span></p>
                    </div>
                    <div className="progress__promotion-right">
                        <p className="progress__promotion-status">{status}</p>
                    </div>
                </div>
            </div>
        </div>
    )
}

export default CartProgress;
