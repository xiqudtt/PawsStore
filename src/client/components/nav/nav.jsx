import { Link, useLocation, useNavigate } from "react-router-dom";
import "./nav.css";

const Nav = ({ className = "" }) => {
  const location = useLocation();
  const navigate = useNavigate();

  const scrollTo = (event, id) => {
    event.preventDefault();
    const target = () => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    if (location.pathname === '/') {
      target();
    } else {
      navigate('/');
      window.setTimeout(target, 150);
    }
  };

  return (
    <nav className={"header__menu " + className} aria-label="Navigation">
      <ul className="header__menu-list">
        <li className="header__menu-item"><Link className="header__menu-link" to="/">Магазин</Link></li>
        <li className="header__menu-item"><a className="header__menu-link" href="/#catalog" onClick={(e) => scrollTo(e, 'catalog')}>Категории</a></li>
        <li className="header__menu-item"><a className="header__menu-link" href="/#catalog" onClick={(e) => scrollTo(e, 'catalog')}>Предложения</a></li>
        <li className="header__menu-item"><a className="header__menu-link" href="/#about" onClick={(e) => scrollTo(e, 'about')}>О нас</a></li>
      </ul>
    </nav>
  );
};

export default Nav;
