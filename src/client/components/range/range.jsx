import './range.css';

const Range = ({ title1, title2, filters, setFilters }) => {
    const priceChange = (key, value) => {
        setFilters(prev => ({
            ...prev,
            priceRange: { ...prev.priceRange, [key]: value }
        }));
    };

    return (
        <div className="catalog__filter-range">
            <div className="catalog__filter-min">
                <label className="catalog__filter-size" htmlFor="min-price">{title1}</label>
                <div className="catalog__filter-input-wrapper">
                    <span className="catalog__filter-currency">$</span>
                    <input
                        id="min-price"
                        value={filters.priceRange.min}
                        onChange={(e) => priceChange("min", e.target.value)}
                        type="number"
                        min="0"
                        className="catalog__filter-count"
                    />
                </div>
            </div>
            <span className="catalog__filter-blank">-</span>
            <div className="catalog__filter-max">
                <label className="catalog__filter-size" htmlFor="max-price">{title2}</label>
                <div className="catalog__filter-input-wrapper">
                    <span className="catalog__filter-currency">$</span>
                    <input
                        id="max-price"
                        value={filters.priceRange.max}
                        onChange={(e) => priceChange("max", e.target.value)}
                        type="number"
                        min="0"
                        className="catalog__filter-count"
                    />
                </div>
            </div>
        </div>
    )
}

export default Range;
