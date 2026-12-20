import { Link } from 'react-router-dom';
import { LuPawPrint } from 'react-icons/lu';
import { CiMail } from 'react-icons/ci';
import './footer.css';

const Footer = () => {
  return (
    <footer className="footer">
      <div className="container">
        <div className="footer__top">
          <div className="footer__section presentation-section">
            <div className="presentation-section__logo">
              <div className="presentation-section__logo-border">
                <LuPawPrint className="presentation-section__logo-icon" />
              </div>
              <h2 className="presentation-section__logo-text">PawsStore</h2>
            </div>
            <p className="presentation-section__text">Ваш надежный источник высококачественных товаров и аксессуаров для домашних животных.</p>
          </div>
          <div className="footer__section">
            <h3 className="footer__section-title">Быстрые ссылки</h3>
            <ul className="footer__section-list">
              <li className="footer__section-item"><Link className="footer__section-link" to="/">Все товары</Link></li>
              <li className="footer__section-item"><Link className="footer__section-link" to="/">Новые поступления</Link></li>
              <li className="footer__section-item"><Link className="footer__section-link" to="/">Бестселлеры</Link></li>
              <li className="footer__section-item"><Link className="footer__section-link" to="/">Товары со скидкой</Link></li>
            </ul>
          </div>
          <div className="footer__section">
            <h3 className="footer__section-title">Служба поддержки клиентов</h3>
            <ul className="footer__section-list">
              <li className="footer__section-item"><a className="footer__section-link" href="mailto:hello@pawsstore.dev">Свяжитесь с нами</a></li>
              <li className="footer__section-item"><a className="footer__section-link" href="/#about">Информация о доставке</a></li>
              <li className="footer__section-item"><a className="footer__section-link" href="/#about">Политика возврата</a></li>
              <li className="footer__section-item"><a className="footer__section-link" href="/#about">Часто задаваемые вопросы</a></li>
            </ul>
          </div>
          <div className="footer__section newsletter-section">
            <h3 className="footer__section-title newsletter-section__title">Новостная рассылка</h3>
            <p className="newsletter-section__text">Подпишитесь, чтобы получать специальные предложения и обновления.</p>
            <form className="newsletter-section__form" onSubmit={(e) => e.preventDefault()}>
              <div className='newsletter-section__form-inner'>
                <input className="newsletter-section__input" type="email" placeholder="Ваш e-mail" aria-label="Ваш e-mail" />
                <button className="newsletter-section__button" type="submit" aria-label="Подписаться">
                  <CiMail className="newsletter-section__icon" />
                </button>
              </div>
            </form>
          </div>
        </div>
        <div className="footer__bottom">
          <p className="footer__rights">© 2026 PawsStore. Все права защищены.</p>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
