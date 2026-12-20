import { FiX } from "react-icons/fi";
import FilterOption from '../filterOption/filterOption';
import './filter.css';

const Filter = ({ filters, setFilters, toggleFilter, setToggleFilter, search, setSearch }) => {
    return (
        <aside className={"catalog__filter " + (toggleFilter ? "catalog__filter--active" : "")}>
            <div className="catalog__filter-top">
                <h2 className="catalog__filter-logo">Фильтры</h2>
                <FiX className="catalog__filter-icon" onClick={() => setToggleFilter(false)} aria-label="Закрыть фильтры" />
            </div>
            <div className="catalog__filter-search">
                <input
                    id="catalog-search"
                    type="text"
                    value={search || ''}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Поиск"
                    aria-label="Поиск"
                    className="catalog__filter-search-input"
                />
            </div>
            <div className="catalog__filter-options">
                <FilterOption type="checkbox" title="Рейтинг" filters={filters} setFilters={setFilters} />
                <FilterOption type="range" title="Ценовой диапазон" filters={filters} setFilters={setFilters} />
            </div>
        </aside>
    )
}

export default Filter;
