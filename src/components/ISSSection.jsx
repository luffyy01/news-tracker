import React, { useState, useEffect, useRef } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from 'react-leaflet';
import { Line } from 'react-chartjs-2';
import { Chart as ChartJS, CategoryScale, LinearScale, PointElement, LineElement, Title, Tooltip, Legend, Filler } from 'chart.js';
import { calculateDistance, calculateSpeed } from '../utils/haversine';
import { RefreshCw, Users, Navigation, MapPin, Gauge } from 'lucide-react';
import toast from 'react-hot-toast';
import axios from 'axios';
import L from 'leaflet';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Title, Tooltip, Legend, Filler);

// Component to dynamically update map center
const MapUpdater = ({ center }) => {
  const map = useMap();
  useEffect(() => {
    map.setView(center, map.getZoom());
  }, [center, map]);
  return null;
};

const customIcon = new L.Icon({
  iconUrl: 'https://upload.wikimedia.org/wikipedia/commons/d/d0/International_Space_Station.svg',
  iconSize: [40, 40],
  iconAnchor: [20, 20],
});

const ISSSection = () => {
  const [positions, setPositions] = useState([]);
  const [speeds, setSpeeds] = useState([]);
  const [locationName, setLocationName] = useState('Detecting...');
  const [astronauts, setAstronauts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [lastFetchTime, setLastFetchTime] = useState(Date.now());

  const fetchAstronauts = async () => {
    try {
      const res = await axios.get('/api/iss/astros.json');
      if (res.data.message === 'success') {
        const issCrew = res.data.people.filter(p => p.craft === 'ISS');
        setAstronauts(issCrew);
        localStorage.setItem('athena_astronauts', JSON.stringify(issCrew.map(a => a.name)));
      }
    } catch (err) {
      console.error('Failed to fetch astronauts', err);
    }
  };

  const fetchISSLocation = async (isManual = false) => {
    try {
      if (isManual) setLoading(true);
      const res = await axios.get('/api/iss/iss-now.json');
      
      if (res.data.message === 'success') {
        const { latitude, longitude } = res.data.iss_position;
        const newLat = parseFloat(latitude);
        const newLon = parseFloat(longitude);
        const now = Date.now();
        const timestamp = new Date().toLocaleTimeString();
        
        // Reverse Geocoding
        let currentLocationName = 'Over Ocean / Unknown';
        try {
          const geoRes = await axios.get(`https://nominatim.openstreetmap.org/reverse?lat=${newLat}&lon=${newLon}&format=json&zoom=10`);
          currentLocationName = geoRes.data.display_name || 'Over Ocean / Unknown';
          setLocationName(currentLocationName);
        } catch (e) {
          setLocationName(currentLocationName);
        }

        setPositions(prev => {
          const newPos = { lat: newLat, lon: newLon, timestamp };
          const updated = [...prev, newPos].slice(-15);
          
          if (prev.length > 0) {
            const lastPos = prev[prev.length - 1];
            const dist = calculateDistance(lastPos.lat, lastPos.lon, newLat, newLon);
            const timeDiff = (now - lastFetchTime) / 1000;
            const speed = calculateSpeed(dist, timeDiff); // km/h
            
            if (speed > 0) {
              setSpeeds(prevSpeeds => {
                const s = { speed: Math.round(speed), timestamp };
                const newSpeeds = [...prevSpeeds, s].slice(-30);
                
                // Update localStorage for Chatbot
                localStorage.setItem('athena_iss_data', JSON.stringify({
                  lat: newLat.toFixed(4),
                  lon: newLon.toFixed(4),
                  speed: Math.round(speed),
                  locationName: currentLocationName
                }));
                
                return newSpeeds;
              });
            }
          } else {
             localStorage.setItem('athena_iss_data', JSON.stringify({
                lat: newLat.toFixed(4),
                lon: newLon.toFixed(4),
                speed: 0,
                locationName: currentLocationName
             }));
          }
          
          return updated;
        });
        
        setLastFetchTime(now);
        if (isManual) {
          toast.success('ISS Location Updated!');
          setLoading(false);
        }
      }
    } catch (err) {
      console.error(err);
      if (isManual) {
        toast.error('Failed to update ISS location');
        setLoading(false);
      }
    }
  };

  useEffect(() => {
    // Initial fetch
    fetchAstronauts();
    fetchISSLocation(true);
    
    const interval = setInterval(() => {
      fetchISSLocation();
    }, 15000); // Every 15 seconds
    
    return () => clearInterval(interval);
  }, []);

  const currentPos = positions.length > 0 ? positions[positions.length - 1] : null;
  const currentSpeed = speeds.length > 0 ? speeds[speeds.length - 1].speed : 0;
  
  const chartData = {
    labels: speeds.map(s => s.timestamp),
    datasets: [
      {
        label: 'ISS Speed (km/h)',
        data: speeds.map(s => s.speed),
        borderColor: '#3b82f6',
        backgroundColor: 'rgba(59, 130, 246, 0.2)',
        fill: true,
        tension: 0.4,
      }
    ]
  };

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      title: { display: false }
    },
    scales: {
      y: {
        beginAtZero: false,
        grid: { color: 'rgba(148, 163, 184, 0.1)' }
      },
      x: {
        grid: { display: false }
      }
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 animate-in fade-in slide-in-from-bottom-4 duration-700">
        <div className="bg-white dark:bg-slate-800 p-4 rounded-xl shadow-sm hover:shadow-md transition-shadow border border-gray-100 dark:border-slate-700">
          <div className="flex items-center space-x-3 text-blue-500 mb-2">
            <Navigation size={20} />
            <h3 className="font-semibold text-gray-700 dark:text-gray-200">Current Position</h3>
          </div>
          {currentPos ? (
            <div className="text-sm font-medium text-gray-800 dark:text-gray-100">
              <p>Lat: {currentPos.lat.toFixed(4)}°</p>
              <p>Lon: {currentPos.lon.toFixed(4)}°</p>
            </div>
          ) : <p className="text-sm text-gray-400">Loading...</p>}
        </div>

        <div className="bg-white dark:bg-slate-800 p-4 rounded-xl shadow-sm border border-gray-100 dark:border-slate-700">
          <div className="flex items-center space-x-3 text-green-500 mb-2">
            <Gauge size={20} />
            <h3 className="font-semibold text-gray-700 dark:text-gray-200">Current Speed</h3>
          </div>
          <div className="text-2xl font-bold text-gray-800 dark:text-gray-100">
            {currentSpeed > 0 ? `${currentSpeed.toLocaleString()} km/h` : 'Calculating...'}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-800 p-4 rounded-xl shadow-sm border border-gray-100 dark:border-slate-700">
          <div className="flex items-center space-x-3 text-purple-500 mb-2">
            <MapPin size={20} />
            <h3 className="font-semibold text-gray-700 dark:text-gray-200">Nearest Place</h3>
          </div>
          <p className="text-sm font-medium text-gray-800 dark:text-gray-100 line-clamp-2" title={locationName}>
            {locationName}
          </p>
        </div>

        <div className="bg-white dark:bg-slate-800 p-4 rounded-xl shadow-sm border border-gray-100 dark:border-slate-700">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center space-x-3 text-orange-500">
              <Users size={20} />
              <h3 className="font-semibold text-gray-700 dark:text-gray-200">Crew (ISS)</h3>
            </div>
            <span className="bg-orange-100 text-orange-600 dark:bg-orange-900/30 dark:text-orange-400 text-xs font-bold px-2 py-1 rounded-full">
              {astronauts.length}
            </span>
          </div>
          <div className="text-xs text-gray-600 dark:text-gray-300">
            {astronauts.slice(0, 3).map(a => a.name).join(', ')}
            {astronauts.length > 3 && ` +${astronauts.length - 3} more`}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Map Section */}
        <div className="lg:col-span-2 bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-gray-100 dark:border-slate-700 overflow-hidden h-[400px] relative">
          <div className="absolute top-4 left-4 z-[400] bg-white dark:bg-slate-800 px-3 py-1 rounded-lg shadow border border-gray-200 dark:border-slate-600 text-xs font-semibold text-gray-700 dark:text-gray-200">
            Path Tracked: {positions.length}
          </div>
          <div className="absolute top-4 right-4 z-[400]">
            <button 
              onClick={() => fetchISSLocation(true)}
              className="bg-white dark:bg-slate-800 p-2 rounded-lg shadow-md border border-gray-200 dark:border-slate-600 text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-slate-700 transition"
              title="Refresh Location"
            >
              <RefreshCw size={20} className={loading ? 'animate-spin' : ''} />
            </button>
          </div>
          
          {currentPos && (
            <MapContainer 
              center={[currentPos.lat, currentPos.lon]} 
              zoom={4} 
              scrollWheelZoom={false}
              className="h-full w-full"
            >
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                className="map-tiles"
              />
              <MapUpdater center={[currentPos.lat, currentPos.lon]} />
              
              {/* Path / Trajectory */}
              {positions.length > 1 && (
                <Polyline 
                  positions={positions.map(p => [p.lat, p.lon])} 
                  color="#ef4444" 
                  weight={3} 
                  dashArray="10, 10" 
                />
              )}
              
              <Marker position={[currentPos.lat, currentPos.lon]} icon={customIcon}>
                <Popup>
                  <div className="text-center">
                    <strong>ISS Current Location</strong><br/>
                    Lat: {currentPos.lat.toFixed(4)}<br/>
                    Lon: {currentPos.lon.toFixed(4)}
                  </div>
                </Popup>
              </Marker>
            </MapContainer>
          )}
        </div>

        {/* Speed Chart Section */}
        <div className="bg-white dark:bg-slate-800 p-5 rounded-xl shadow-sm border border-gray-100 dark:border-slate-700 h-[400px] flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-gray-800 dark:text-gray-100 flex items-center">
              <Gauge size={18} className="mr-2 text-blue-500" />
              Speed History (km/h)
            </h3>
            <span className="text-xs text-gray-500">{speeds.length}/30 updates</span>
          </div>
          <div className="flex-1 w-full min-h-0">
            {speeds.length > 1 ? (
              <Line data={chartData} options={chartOptions} />
            ) : (
              <div className="h-full flex items-center justify-center text-gray-400 text-sm">
                Collecting data...
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default ISSSection;
