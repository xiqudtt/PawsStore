import { useState, useEffect } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import Header from '../../components/header/header';
import Footer from '../../components/footer/footer';
import { useAuth } from '../../contexts/AuthContext';
import './login.css';

export default function Login() {
  const { login, register, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from || '/';

  const [mode, setMode] = useState('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (isAuthenticated) navigate(from, { replace: true });
  }, [isAuthenticated, navigate, from]);

  const onSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (mode === 'login') {
        await login(email.trim(), password);
      } else {
        await register(email.trim(), password);
      }
      navigate(from, { replace: true });
    } catch (err) {
      setError(err.message || 'Не удалось выполнить вход');
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Header />
      <main className="main auth-page">
        <div className="container">
          <div className="auth-card">
            <p className="auth-card__eyebrow">PawsStore</p>
            <h1 className="auth-card__title">{mode === 'login' ? 'Вход' : 'Регистрация'}</h1>
            <p className="auth-card__subtitle">
              {mode === 'login'
                ? 'Войдите, чтобы управлять корзиной и заказами.'
                : 'Создайте аккаунт, чтобы сохранять корзину и оформлять покупки.'}
            </p>

            <form className="auth-form" onSubmit={onSubmit}>
              <label className="auth-form__label">
                Электронная почта
                <input
                  className="auth-form__input"
                  type="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  autoComplete="email"
                />
              </label>

              <label className="auth-form__label">
                Пароль
                <input
                  className="auth-form__input"
                  type="password"
                  placeholder="Минимум 8 символов"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  minLength={8}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                />
              </label>

              {error && <div className="auth-form__error" role="alert">{error}</div>}

              <button className="auth-form__submit" type="submit" disabled={loading}>
                {loading ? 'Подождите...' : mode === 'login' ? 'Войти' : 'Создать аккаунт'}
              </button>
            </form>

            <p className="auth-card__switch">
              {mode === 'login' ? (
                <>
                  Нет аккаунта?{' '}
                  <button type="button" className="auth-card__switch-btn" onClick={() => { setMode('register'); setError(''); }}>
                    Регистрация
                  </button>
                </>
              ) : (
                <>
                  Уже есть аккаунт?{' '}
                  <button type="button" className="auth-card__switch-btn" onClick={() => { setMode('login'); setError(''); }}>
                    Войти
                  </button>
                </>
              )}
            </p>

            <p className="auth-card__hint">
              Для проверки: <span>admin@pawsstore.dev</span> / <span>Admin123!</span>
            </p>
            <p className="auth-card__back"><Link to="/">← Вернуться в магазин</Link></p>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
