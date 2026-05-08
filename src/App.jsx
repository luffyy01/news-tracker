import React, { useState, useEffect } from 'react';
import Header from './components/Header';
import ISSSection from './components/ISSSection';
import NewsSection from './components/NewsSection';
import Chatbot from './components/Chatbot';
import { Toaster } from 'react-hot-toast';

function App() {
  const [darkMode, setDarkMode] = useState(() => {
    const saved = localStorage.getItem('darkMode');
    return saved ? JSON.parse(saved) : true;
  });

  useEffect(() => {
    localStorage.setItem('darkMode', JSON.stringify(darkMode));
    if (darkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [darkMode]);

  const toggleDarkMode = () => setDarkMode(!darkMode);

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-slate-900 transition-colors duration-300">
      <Header darkMode={darkMode} toggleDarkMode={toggleDarkMode} />
      
      <main className="container mx-auto px-4 py-8 max-w-7xl">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Main Content Area */}
          <div className="lg:col-span-8 space-y-8">
            <ISSSection />
            <NewsSection />
          </div>
          
          {/* Sidebar / Additional Info */}
          <div className="lg:col-span-4 space-y-8">
            {/* Visuals can go here or inside their respective sections */}
            {/* Let's put the ISS map and astronauts in the ISS Section, but charts could be here */}
            {/* Will structure accordingly */}
          </div>
        </div>
      </main>

      <Chatbot />
      
      <Toaster position="bottom-left" toastOptions={{
        className: 'dark:bg-slate-800 dark:text-white',
      }} />
    </div>
  );
}

export default App;
