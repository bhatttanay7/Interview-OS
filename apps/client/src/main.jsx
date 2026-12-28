import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './presentation/App';
import './styles.css';
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        void navigator.serviceWorker.register('/sw.js').catch((error) => {
            console.error('Could not register the offline app shell:', error);
        });
    });
}
ReactDOM.createRoot(document.getElementById('root')).render(<React.StrictMode>
    <App />
  </React.StrictMode>);
