import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Header from './components/Header';
import Footer from './components/Footer';
import HomePage from './pages/HomePage';
import PoemsPage from './pages/PoemsPage';
import PoemPage from './pages/PoemPage';
import NewsPage from './pages/NewsPage';
import NewsDetailPage from './pages/NewsDetailPage';
import AdminPage from './pages/AdminPage';
import AboutPage from './pages/AboutPage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import ProfilePage from './pages/ProfilePage';
import ContactPage from './pages/ContactPage';
import ScrollToTop from './components/ScrollToTop';
import BackToTop from './components/BackToTop';
import { AuthProvider } from './context/AuthContext';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <ScrollToTop />
        <div className="min-h-screen flex flex-col bg-parchment">
          <Header />
          <div className="flex-1 w-full">
            <div className="w-full max-w-8xl mx-auto page-padding">
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/poemas" element={<PoemsPage />} />
              <Route path="/poema/:slug" element={<PoemPage />} />
              <Route path="/noticias" element={<NewsPage />} />
              <Route path="/noticias/:slug" element={<NewsDetailPage />} />
              <Route path="/sobre-mi" element={<AboutPage />} />
              <Route path="/admin" element={<AdminPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/registro" element={<RegisterPage />} />
              <Route path="/recuperar-contrasena" element={<ForgotPasswordPage />} />
              <Route path="/perfil" element={<ProfilePage />} />
              <Route path="/contacto" element={<ContactPage />} />
            </Routes>
            </div>
          </div>
          <Footer />
          <BackToTop />
        </div>
      </BrowserRouter>
    </AuthProvider>
  );
}
