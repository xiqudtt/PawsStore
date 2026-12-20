import { useState } from "react";
import { LuPawPrint, LuLogOut, LuUser } from "react-icons/lu";
import { RiSearchLine } from "react-icons/ri";
import { LuShoppingCart } from "react-icons/lu";
import Nav from '../nav/nav';
import Burger from "../burger/burger";
import BurgerMenu from "../burgerMenu/burgerMenu";
import "./header.css"
import { Link, useNavigate } from "react-router-dom";
import { useCart } from "../../contexts/CartContext";
import { useAuth } from "../../contexts/AuthContext";

const Header = ({ onSearch }) => {
  const navigate = useNavigate();
  const [toggleBurger, setToggleBurger] = useState(false);
  const { getCartCount } = useCart();
  const { user, logout, isAuthenticated } = useAuth() || {};

  const cartCount = getCartCount();

  return (
    <header className="header">
      <div className="container">
        <div className="header__inner">
          <Link className="header__logo" to="/" aria-label="PawsStore home">
            <div className="header__logo-border">
              <LuPawPrint className="header__logo-icon"/>
            </div>
            <span className="header__logo-text">PawsStore</span>
          </Link>
          <Nav />
          <div className="header__actions">
            <button className="header__icon-btn header__search-btn" type="button" aria-label="Search" onClick={() => { const el = document.getElementById('catalog-search'); if (el) { el.focus(); el.scrollIntoView({behavior:'smooth', block:'center'}); } else { navigate('/'); } }}>
              <RiSearchLine className="header__actions-icon" />
            </button>

            {isAuthenticated ? (
              <div className="header__user">
                <span className="header__user-name" title={user?.email}>
                  <LuUser className="header__user-icon" />
                  <span className="header__user-email">{user?.email}</span>
                </span>
                <button className="header__auth-btn header__auth-btn--ghost" type="button" onClick={() => { logout(); navigate('/'); }}>
                  <LuLogOut />
                  <span>Выйти</span>
                </button>
              </div>
            ) : (
              <Link className="header__auth-btn" to="/login">
                <LuUser />
                <span>Войти</span>
              </Link>
            )}

            <Link className="header__cart-wrapper" to="/cart" aria-label="Cart">
              <LuShoppingCart className="header__actions-icon cart-icon" />
              {cartCount > 0 && <span className="header__cart-badge">{cartCount}</span>}
            </Link>
            <Burger toggleBurger={toggleBurger} setToggleBurger={setToggleBurger} />
          </div>
        </div>
        <BurgerMenu toggleBurger={toggleBurger} isAuthenticated={isAuthenticated} user={user} onLogout={() => { logout(); setToggleBurger(false); navigate('/'); }} />
      </div>
    </header>
  )
}

export default Header;
