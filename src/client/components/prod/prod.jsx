import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Highlights from "../highlights/highlights";
import Counter from "../counter/counter";
import Specs from "../specs/specs";
import { AiFillStar, AiOutlineStar } from 'react-icons/ai';
import { LuShoppingCart, LuBox, LuChevronLeft, LuChevronRight } from "react-icons/lu";
import { Swiper, SwiperSlide } from 'swiper/react';
import { Navigation, Pagination } from 'swiper/modules';
import { useCart } from '../../contexts/CartContext';
import { usePopup } from '../../contexts/PopupContext';
import { formatPrice } from '../../utils/format';
import './prod.css';
import 'swiper/css';
import 'swiper/css/navigation';
import 'swiper/css/pagination';

export const Prod = ({ prod }) => {
    const prevRef = useRef(null);
    const nextRef = useRef(null);
    const navigate = useNavigate();
    const { addToCart } = useCart();
    const { showAddToCartPopup } = usePopup();
    const [quantity, setQuantity] = useState(1);
    const [adding, setAdding] = useState(false);

    if (!prod) {
        return <div className="container" style={{padding:'48px 0'}}>Товар не найден</div>;
    }

    const rating = Number(prod.rating || 0);
    const fullStarsCount = Math.floor(rating);
    const hasHalfStar = rating % 1 >= 0.25 && rating % 1 <= 0.75;
    const emptyStarsCount = 5 - fullStarsCount - (hasHalfStar ? 1 : 0);

    const HalfStar = () => (
        <span className="half-star-clip">
            <AiFillStar className="prod__rating-icon--fill half-star-fill" />
        </span>
    );

    const filledStars = [...Array(fullStarsCount)].map((_, i) => <AiFillStar key={`full-${i}`} className="prod__rating-icon--fill" />);
    const halfStar = hasHalfStar ? <HalfStar key="half" /> : null;
    const emptyStars = [...Array(emptyStarsCount)].map((_, i) => <AiOutlineStar key={`empty-${i}`} className="prod__rating-icon--outline" />);
    const images = prod.img && prod.img.length ? prod.img : (prod.images || []);

    const handleAddToCart = async () => {
        try {
            setAdding(true);
            await addToCart(prod, quantity);
            showAddToCartPopup(prod.title, quantity);
        } catch (err) {
            alert(err.message || 'Не удалось добавить товар в корзину');
        } finally {
            setAdding(false);
        }
    };

    return (
        <section className="prod">
            <div className="container">
                <div className="prod__inner">
                    <div className="prod__left">
                        <Swiper
                            className="prod__slider"
                            modules={[Navigation, Pagination]}
                            spaceBetween={10}
                            slidesPerView={1}
                            navigation={{ prevEl: prevRef.current, nextEl: nextRef.current }}
                            pagination={{ clickable: true }}
                            loop={images.length > 1}
                            onBeforeInit={(swiper) => {
                                swiper.params.navigation.prevEl = prevRef.current;
                                swiper.params.navigation.nextEl = nextRef.current;
                            }}
                        >
                            {images.map((img, idx) => (
                                <SwiperSlide key={idx} className="prod__slider-item">
                                    <img className="prod__slider-img" src={img} alt={`${prod.title} ${idx + 1}`} />
                                </SwiperSlide>
                            ))}
                            {images.length > 1 && (
                                <>
                                    <button ref={prevRef} className="prev-btn prod__slider-arrow" type="button" aria-label="Предыдущее фото"><LuChevronLeft /></button>
                                    <button ref={nextRef} className="next-btn prod__slider-arrow" type="button" aria-label="Следующее фото"><LuChevronRight /></button>
                                </>
                            )}
                        </Swiper>
                    </div>
                    <div className="prod__right">
                        <p className="prod__category">Все товары</p>
                        <h2 className="prod__title">{prod.title}</h2>
                        <div className="prod__rating">
                            <div className="prod__rating-icons">
                                {filledStars}
                                {halfStar}
                                {emptyStars}
                            </div>
                            <span className="prod__rating-count">{rating} из 5 звезд</span>
                        </div>
                        <p className="prod__price">{formatPrice(prod.price)}</p>
                        <div className="prod__highlights">
                            <h3 className="prod__highlights-title">Ключевые моменты</h3>
                            <Highlights highlights={prod.highlights || []} />
                        </div>
                        <div className="prod__description">
                            <h3 className="prod__description-title">Описание</h3>
                            <p className="prod__description-text">{prod.description || "Описание товара скоро появится."}</p>
                        </div>
                        <div className="prod__amount">
                            <p className="prod__amount-text">Количество:</p>
                            <Counter count={quantity} onQuantityChange={setQuantity} />
                        </div>
                        <button className="prod__btn" onClick={handleAddToCart} disabled={adding}>
                            <LuShoppingCart className="prod__btn-cart" />
                            <span className="prod__btn-text">{adding ? 'Добавляем...' : 'Добавить в корзину'}</span>
                        </button>
                        <div className="prod__specs">
                            <div className="prod__specs-title">
                                <div className="prod__specs-border">
                                    <LuBox className="prod__specs-icon" />
                                </div>
                                <h3 className="prod__specs-text">Технические характеристики</h3>
                            </div>
                            <Specs specs={prod.specs || []} />
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
};

export default Prod;
