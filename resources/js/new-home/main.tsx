import { createRoot } from 'react-dom/client';
import './home.css';
import NewHome from './NewHome';

const root = document.getElementById('new-home-root');

if (root) {
    createRoot(root).render(<NewHome />);
}
