import './checkbox.css'

const Checkbox = ({ option, value, filters, setFilters }) => {

    const rangeFilters = (e) => {
        let result;

        if (e.target.checked) {
            result = [...filters.rating.filter(val => val !== 0), value];
        } else {
            result = filters.rating.filter(val => val !== value);
            if (result.length === 0) result = [0];
        }

        setFilters(prev => ({ ...prev, rating: result }))
    }

    return (
        <label className="catalog__filter-checkbox">
            <input
                className="catalog__filter-input"
                type="checkbox"
                checked={filters.rating.includes(value)}
                onChange={rangeFilters}
            />
            <span className="catalog__filter-text">{option}</span>
        </label>
    )
}

export default Checkbox;
