import React from 'react';
import Header from '../components/header/header';
import About from '../components/about/about';
import Catalog from '../components/catalog/catalog';
import Footer from '../components/footer/footer';

const Home = ({ cards, loading, error }) => {
    return (
        <React.Fragment>
            <Header />
            <main className="main">
                <About />
                {loading && <div className="container" style={{padding:'32px 0', color:'#6a7282'}}>Загрузка товаров...</div>}
                {error && !loading && <div className="container" style={{padding:'32px 0', color:'#dc2626'}}>{error}</div>}
                {!loading && !error && <Catalog cards={cards} />}
            </main>
            <Footer />
        </React.Fragment>
    )
}

export default Home;
