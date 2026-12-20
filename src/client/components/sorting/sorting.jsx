import './sorting.css';
import { FiSliders } from "react-icons/fi";

const Sorting = ({ count, sortType, setSortType, toggleFilter, setToggleFilter }) => {

    return (
        <div className="catalog__sorting">
            <div className="catalog__sorting-left-side">
                <button className={"catalog__sorting-button " + (toggleFilter ? "catalog__sorting-button--active" : "")} type="button" onClick={() => setToggleFilter(!toggleFilter)}>
                    <FiSliders className="catalog__sorting-icon" />
                    <span className="catalog__sorting-title">Фильтры</span>
                </button>
                <p className="catalog__sorting-count">{count} товаров</p>
            </div>
            <div className="catalog__sort">
                <label className="catalog__sort-title" htmlFor="sort-select">Сортировать по:</label>
                <div className="catalog__sort-select-wrapper">
                    <select id="sort-select" value={sortType} onChange={(e) => setSortType(e.target.value)} className="catalog__sort-select">
                        <option value="name(a-z)" className="catalog__sort-option">Название (AZ)</option>
                        <option value="name(z-a)" className="catalog__sort-option">Название (ZA)</option>
                        <option value="priceLowToHigh" className="catalog__sort-option">Цена (по возрастанию)</option>
                        <option value="priceHighToLow" className="catalog__sort-option">Цена (по убыванию)</option>
                    </select>
                </div>
            </div>
        </div>
    )

}

export default Sorting;
