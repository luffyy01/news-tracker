import React, { useState, useEffect, useMemo } from 'react';
import axios from 'axios';
import { Doughnut } from 'react-chartjs-2';
import { Chart as ChartJS, ArcElement, Tooltip, Legend } from 'chart.js';
import { Search, RefreshCw, ExternalLink, Calendar, Filter, Image as ImageIcon } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import toast from 'react-hot-toast';

ChartJS.register(ArcElement, Tooltip, Legend);

const CACHE_KEY = 'athena_news_cache';
const CACHE_EXPIRY = 15 * 60 * 1000; // 15 minutes

const NewsSection = () => {
  const [articles, setArticles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('date'); // 'date' or 'source'
  const [selectedCategory, setSelectedCategory] = useState(null);
  
  const fetchNews = async (forceRefresh = false) => {
    try {
      setLoading(true);
      setError('');
      
      // Check cache first
      if (!forceRefresh) {
        const cached = localStorage.getItem(CACHE_KEY);
        if (cached) {
          const { data, timestamp } = JSON.parse(cached);
          if (Date.now() - timestamp < CACHE_EXPIRY) {
            setArticles(data);
            setLoading(false);
            return;
          }
        }
      }

      let fetchedData = [];
      const apiKey = import.meta.env.VITE_NEWS_API_KEY;

      if (apiKey) {
        // Try GNews.io API
        try {
          const res = await axios.get(`https://gnews.io/api/v4/search?q=space OR NASA OR ISS&lang=en&apikey=${apiKey}`);
          if (res.data && res.data.articles) {
            fetchedData = res.data.articles.map(item => ({
              title: item.title,
              description: item.description,
              url: item.url,
              urlToImage: item.image,
              publishedAt: item.publishedAt,
              source: { name: item.source.name },
              author: item.source.name || 'GNews'
            }));
          }
        } catch (err) {
          console.warn("GNews API failed, trying Spaceflight News API fallback", err);
        }
      } 
      
      // Fallback if no API key or GNews failed
      if (fetchedData.length === 0) {
        const res = await axios.get('https://api.spaceflightnewsapi.net/v4/articles/?limit=20');
        fetchedData = res.data.results.map(item => ({
          title: item.title,
          description: item.summary,
          url: item.url,
          urlToImage: item.image_url,
          publishedAt: item.published_at,
          source: { name: item.news_site },
          author: 'Spaceflight News'
        }));
      }

      const finalData = fetchedData.slice(0, 10); // Keep max 10 as per requirements
      setArticles(finalData);
      
      // Cache the result
      localStorage.setItem(CACHE_KEY, JSON.stringify({
        data: finalData,
        timestamp: Date.now()
      }));

      if (forceRefresh) toast.success('News refreshed!');
    } catch (err) {
      console.error(err);
      setError('Failed to fetch news. Please try again later.');
      toast.error('Failed to load news');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchNews();
  }, []);

  // Filter and Sort Logic
  const processedArticles = useMemo(() => {
    let result = [...articles];

    // Search filter
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      result = result.filter(a => 
        a.title?.toLowerCase().includes(q) || 
        a.description?.toLowerCase().includes(q) ||
        a.source.name?.toLowerCase().includes(q)
      );
    }

    // Category filter (from chart click)
    if (selectedCategory) {
      result = result.filter(a => a.source.name === selectedCategory);
    }

    // Sort
    if (sortBy === 'date') {
      result.sort((a, b) => new Date(b.publishedAt) - new Date(a.publishedAt));
    } else if (sortBy === 'source') {
      result.sort((a, b) => a.source.name.localeCompare(b.source.name));
    }

    return result.slice(0, 5); // Display 5 articles as requested
  }, [articles, searchQuery, sortBy, selectedCategory]);

  // Chart Data Preparation
  const categoryCounts = useMemo(() => {
    const counts = {};
    articles.forEach(a => {
      counts[a.source.name] = (counts[a.source.name] || 0) + 1;
    });
    return counts;
  }, [articles]);

  const chartData = {
    labels: Object.keys(categoryCounts),
    datasets: [{
      data: Object.values(categoryCounts),
      backgroundColor: [
        '#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#14b8a6'
      ],
      borderWidth: 0,
      hoverOffset: 4
    }]
  };

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { position: 'right', labels: { color: document.documentElement.classList.contains('dark') ? '#cbd5e1' : '#475569' } }
    },
    onClick: (event, elements) => {
      if (elements.length > 0) {
        const index = elements[0].index;
        const category = Object.keys(categoryCounts)[index];
        setSelectedCategory(prev => prev === category ? null : category); // Toggle filter
      }
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mt-8">
      {/* News List Section */}
      <div className="lg:col-span-2 bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-gray-100 dark:border-slate-700 p-5 flex flex-col min-h-[500px]">
        <div className="flex flex-col md:flex-row justify-between items-center mb-6 gap-4">
          <h2 className="text-xl font-bold text-gray-800 dark:text-white flex items-center">
            Latest Space News
            {selectedCategory && (
              <span className="ml-3 text-xs bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400 px-2 py-1 rounded-full flex items-center">
                Filtered: {selectedCategory}
                <button onClick={() => setSelectedCategory(null)} className="ml-1 hover:text-blue-900 font-bold">×</button>
              </span>
            )}
          </h2>
          
          <div className="flex items-center space-x-3 w-full md:w-auto">
            <div className="relative flex-1 md:w-48">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
              <input 
                type="text" 
                placeholder="Search news..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-sm bg-gray-50 dark:bg-slate-900 border border-gray-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-800 dark:text-gray-200"
              />
            </div>
            
            <select 
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="py-2 pl-3 pr-8 text-sm bg-gray-50 dark:bg-slate-900 border border-gray-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-800 dark:text-gray-200 cursor-pointer appearance-none"
            >
              <option value="date">Sort by Date</option>
              <option value="source">Sort by Source</option>
            </select>
            
            <button 
              onClick={() => fetchNews(true)}
              disabled={loading}
              className="p-2 bg-gray-50 dark:bg-slate-900 border border-gray-200 dark:border-slate-700 rounded-lg hover:bg-gray-100 dark:hover:bg-slate-700 transition"
              title="Refresh News"
            >
              <RefreshCw size={18} className={`text-gray-600 dark:text-gray-300 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {error ? (
          <div className="flex-1 flex items-center justify-center flex-col text-red-500">
            <p>{error}</p>
            <button onClick={() => fetchNews(true)} className="mt-4 px-4 py-2 bg-red-100 dark:bg-red-900/30 rounded-lg font-medium hover:bg-red-200 dark:hover:bg-red-900/50 transition">Retry</button>
          </div>
        ) : loading && articles.length === 0 ? (
          <div className="flex-1 space-y-4">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="animate-pulse flex space-x-4">
                <div className="rounded-lg bg-gray-200 dark:bg-slate-700 h-24 w-24"></div>
                <div className="flex-1 space-y-3 py-1">
                  <div className="h-4 bg-gray-200 dark:bg-slate-700 rounded w-3/4"></div>
                  <div className="h-3 bg-gray-200 dark:bg-slate-700 rounded w-1/4"></div>
                  <div className="h-3 bg-gray-200 dark:bg-slate-700 rounded w-5/6"></div>
                </div>
              </div>
            ))}
          </div>
        ) : processedArticles.length === 0 ? (
          <div className="flex-1 flex items-center justify-center text-gray-500 dark:text-gray-400">
            No articles found matching your criteria.
          </div>
        ) : (
          <div className="flex-1 space-y-5 overflow-y-auto pr-2">
            {processedArticles.map((article, idx) => (
              <article key={idx} className="flex flex-col sm:flex-row gap-4 p-4 rounded-xl hover:bg-gray-50 dark:hover:bg-slate-700/50 transition border border-transparent hover:border-gray-100 dark:hover:border-slate-600">
                <div className="sm:w-32 h-32 shrink-0 rounded-lg overflow-hidden bg-gray-100 dark:bg-slate-800 flex items-center justify-center border border-gray-200 dark:border-slate-700">
                  {article.urlToImage ? (
                    <img src={article.urlToImage} alt={article.title} className="w-full h-full object-cover" />
                  ) : (
                    <ImageIcon size={32} className="text-gray-300 dark:text-slate-600" />
                  )}
                </div>
                
                <div className="flex flex-col flex-1">
                  <div className="flex items-center space-x-2 text-xs text-gray-500 dark:text-gray-400 mb-1">
                    <span className="font-semibold text-blue-600 dark:text-blue-400">{article.source.name}</span>
                    <span>•</span>
                    <span className="flex items-center"><Calendar size={12} className="mr-1"/> {formatDistanceToNow(new Date(article.publishedAt))} ago</span>
                  </div>
                  
                  <h3 className="font-bold text-gray-900 dark:text-white leading-tight mb-2 line-clamp-2">
                    {article.title}
                  </h3>
                  
                  <p className="text-sm text-gray-600 dark:text-gray-300 line-clamp-2 mb-3 flex-1">
                    {article.description || 'No description available for this article.'}
                  </p>
                  
                  <div className="flex items-center justify-between mt-auto">
                    <span className="text-xs text-gray-500 dark:text-gray-400">
                      By {article.author || 'Unknown'}
                    </span>
                    <a 
                      href={article.url} 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="inline-flex items-center text-sm font-medium text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300 transition"
                    >
                      Read More <ExternalLink size={14} className="ml-1" />
                    </a>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      {/* Charts Section */}
      <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-gray-100 dark:border-slate-700 p-5">
        <h3 className="font-semibold text-gray-800 dark:text-gray-100 mb-6 flex items-center">
          <Filter size={18} className="mr-2 text-purple-500" />
          News Distribution
        </h3>
        
        <div className="h-[250px] w-full flex items-center justify-center relative">
          {Object.keys(categoryCounts).length > 0 ? (
            <Doughnut data={chartData} options={chartOptions} />
          ) : (
            <span className="text-sm text-gray-500">Not enough data</span>
          )}
        </div>
        <p className="text-xs text-center text-gray-500 dark:text-gray-400 mt-6">
          Click on a slice to filter articles by source
        </p>
      </div>
    </div>
  );
};

export default NewsSection;
