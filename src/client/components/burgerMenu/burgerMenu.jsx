import Nav from "../nav/nav.jsx";
import { Link } from "react-router-dom";
import { LuUser, LuLogOut } from "react-icons/lu";
import "./burgerMenu.css";

const BurgerMenu = ({ toggleBurger, isAuthenticated, user, onLogout }) => {
    return (
        <div className={"burger__menu " + (toggleBurger ? "burger__menu--on" : "")}>
            <Nav className="burger__menu-nav" />
            <div className="burger__menu-actions">
                {isAuthenticated ? (
                    <>
                        <div className="burger__menu-user"><LuUser /> <span>{user?.email}</span></div>
                        <button type="button" className="burger__menu-auth" onClick={onLogout}><LuLogOut /> Выйти</button>
                    </>
                ) : (
                    <Link className="burger__menu-auth burger__menu-auth--primary" to="/login"><LuUser /> Войти</Link>
                )}
            </div>
        </div>
    )
}

export default BurgerMenu;
