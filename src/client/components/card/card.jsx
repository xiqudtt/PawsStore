import { AiFillStar, AiOutlineStar } from "react-icons/ai";
import { LuShoppingCart } from "react-icons/lu";
import './card.css';
import { usePopup } from "../../contexts/PopupContext";
import { useCart } from "../../contexts/CartContext";
import { formatPrice } from "../../utils/format";

const Card = ({ onClick, prod }) => {
    const { showAddToCartPopup } = usePopup();
    const { addToCart } = useCart();

    const cartOnClick = async (e) => {
        e.stopPropagation();
        try {
            await addToCart(prod, 1);
            showAddToCartPopup(prod.title, 1);
        } catch (err) {
            alert(err.message || 'Не удалось добавить товар в корзину');
        }
    };

    const normalizedRating = Math.min(5, Math.max(0, Number(prod.rating) || 0));
    const roundedRating = Math.round(normalizedRating * 2) / 2;
    const fullStars = Math.floor(roundedRating);
    const hasHalfStar = roundedRating % 1 !== 0;
    const emptyStars = 5 - fullStars - (hasHalfStar ? 1 : 0);

    const renderStars = (iconClass) => {
        const stars = [];
        for (let i = 0; i < fullStars; i++) stars.push(<AiFillStar key={`full-${i}`} className={iconClass} />);
        if (hasHalfStar) {
            stars.push(
                <span key="half" className="half-star-clip">
                    <AiFillStar className={iconClass} style={{ clipPath: 'inset(0 50% 0 0)', width: '100%', height: '100%' }} />
                </span>
            );
        }
        for (let i = 0; i < emptyStars; i++) stars.push(<AiOutlineStar key={`empty-${i}`} className={iconClass} />);
        return stars;
    };

    const image = (prod.img && prod.img[0]) || (prod.images && prod.images[0]) || '';

    return (
        <div className="catalog__cards-item" onClick={onClick}>
            <div className="catalog__cards-top">
                <img className="catalog__cards-img" src={image} alt={prod.title} loading="lazy" />

                <div className="catalog__cards-overlay" />
                <div className="catalog__cards-hover">
                    <div className="catalog__cards-hover-inner">
                        <h3 className="catalog__cards-hover-title">{prod.title}</h3>
                        <div className="catalog__cards-hover-rating">
                            <div className="catalog__cards-hover-stars">{renderStars("catalog__cards-hover-star")}</div>
                            <span className="catalog__cards-hover-rating-count">({prod.rating})</span>
                        </div>
                        <div className="catalog__cards-hover-bottom">
                            <p className="catalog__cards-hover-price">{formatPrice(prod.price)}</p>
                            <button className="catalog__cards-hover-btn" type="button" onClick={cartOnClick} aria-label="Добавить в корзину">
                                <LuShoppingCart className="catalog__cards-hover-btn-icon" />
                            </button>
                        </div>
                    </div>
                </div>

                <div className="catalog__cards-price">{formatPrice(prod.price)}</div>
            </div>

            <div className="catalog__cards-bottom">
                <h2 className="catalog__cards-title">{prod.title}</h2>
                <div className="catalog__rating">
                    <div className="catalog__rating-icons">{renderStars("catalog__rating-icon")}</div>
                    <p className="catalog__rating-count">({prod.rating})</p>
                </div>
            </div>
        </div>
    );
};

export default Card;
