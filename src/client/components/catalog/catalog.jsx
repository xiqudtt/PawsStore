import { useMemo, useState } from 'react';
import Filter from '../filter/filter';
import Sorting from '../sorting/sorting';
import Products from '../products/products';
import './catalog.css';

const Catalog = ({ cards }) => {

    const [filters, setFilters] = useState({
        rating: [0],
        priceRange: { min: 0, max: 100 }
    });

    const [toggleFilter, setToggleFilter] = useState(false);
    const [sortType, setSortType] = useState("name(a-z)");
    const [search, setSearch] = useState("");

    const filteredAndSortedProds = useMemo(() => {
        let result = [...cards];

        const minPrice = Number(filters.priceRange.min) || 0;
        const maxPrice = filters.priceRange.max === '' || filters.priceRange.max === undefined
            ? Infinity
            : Number(filters.priceRange.max);

        const minRating = filters.rating.length > 0 ? Math.min(...filters.rating) : 0;

        result = result.filter(item =>
            item.rating >= minRating &&
            item.price >= minPrice && item.price <= maxPrice
        );

        const query = (search || '').trim().toLowerCase();
        if (query) {
            result = result.filter(item =>
                (item.title || '').toLowerCase().includes(query) ||
                (item.description || '').toLowerCase().includes(query)
            );
        }

        if (sortType === "name(a-z)") {
            result.sort((a, b) => a.title.localeCompare(b.title));
        } else if (sortType === "name(z-a)") {
            result.sort((a, b) => b.title.localeCompare(a.title));
        } else if (sortType === "priceLowToHigh") {
            result.sort((a, b) => a.price - b.price);
        } else if (sortType === "priceHighToLow") {
            result.sort((a, b) => b.price - a.price);
        }

        return result;
    }, [cards, filters, sortType, search]);

    return (
        <section className="catalog" id="catalog">
            <div className="container">
                <div className="catalog__inner">
                    <Filter
                        filters={filters}
                        setFilters={setFilters}
                        toggleFilter={toggleFilter}
                        setToggleFilter={setToggleFilter}
                        search={search}
                        setSearch={setSearch}
                    />
                    <div className="catalog__content">
                        <Sorting
                            count={filteredAndSortedProds.length}
                            sortType={sortType}
                            setSortType={setSortType}
                            toggleFilter={toggleFilter}
                            setToggleFilter={setToggleFilter}
                        />
                        <Products prods={filteredAndSortedProds} />
                    </div>
                </div>
            </div>
        </section>
    )
}

export default Catalog;
