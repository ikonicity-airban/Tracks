import React, { useState, useEffect, useRef } from 'react';
import { 
  collection, 
  addDoc, 
  updateDoc, 
  deleteDoc, 
  doc, 
  onSnapshot, 
  query, 
  where, 
  orderBy 
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { LocationReminder } from '../types';
import { 
  MapPin, 
  Navigation, 
  Bell, 
  Plus, 
  Trash2, 
  Calendar, 
  Activity, 
  Compass, 
  Sliders, 
  Check, 
  Loader2,
  AlertTriangle,
  ArrowUpRight
} from 'lucide-react';

interface RemindersTabProps {
  userId: string | null;
  accessToken: string | null;
  darkMode: boolean;
}

// Preset locations to make adding reminders easy for the user
const PRESET_LOCATIONS = [
  { name: 'Office / HQ', lat: 37.7749, lng: -122.4194, address: 'Market St, San Francisco, CA' },
  { name: 'Local Grocery Store', lat: 37.7833, lng: -122.4167, address: 'Polk St, San Francisco, CA' },
  { name: 'Fitness Gym', lat: 37.7699, lng: -122.4468, address: 'Castro St, San Francisco, CA' },
  { name: 'Central Coffee House', lat: 37.7891, lng: -122.4014, address: 'Union Square, San Francisco, CA' },
];

export default function RemindersTab({ userId, accessToken, darkMode }: RemindersTabProps) {
  const [reminders, setReminders] = useState<LocationReminder[]>([]);
  const [title, setTitle] = useState('');
  const [address, setAddress] = useState('');
  const [lat, setLat] = useState(37.7749); // Default SF
  const [lng, setLng] = useState(-122.4194);
  const [radius, setRadius] = useState(200); // 200m radius

  // GPS / Geolocation state
  const [currentLat, setCurrentLat] = useState<number | null>(null);
  const [currentLng, setCurrentLng] = useState<number | null>(null);
  const [gpsError, setGpsError] = useState('');
  const [isWatchingGps, setIsWatchingGps] = useState(false);

  // Simulation mode states
  const [simulationMode, setSimulationMode] = useState(false);
  const [simulatedLat, setSimulatedLat] = useState(37.7749);
  const [simulatedLng, setSimulatedLng] = useState(-122.4194);

  // In-app Notification banner
  const [activeNotification, setActiveNotification] = useState<string | null>(null);
  
  // Calendar Integration status
  const [syncingCalendarId, setSyncingCalendarId] = useState<string | null>(null);

  // Subscribe to reminders
  useEffect(() => {
    if (userId) {
      const q = query(
        collection(db, 'reminders'),
        where('userId', '==', userId),
        orderBy('createdAt', 'desc')
      );
      const unsubscribe = onSnapshot(q, (snapshot) => {
        const loaded: LocationReminder[] = [];
        snapshot.forEach((doc) => {
          loaded.push({ id: doc.id, ...doc.data() } as LocationReminder);
        });
        setReminders(loaded);
      });
      return () => unsubscribe();
    } else {
      const local = localStorage.getItem('daymanager_local_reminders');
      if (local) {
        setReminders(JSON.parse(local));
      }
    }
  }, [userId]);

  // Activate Live Browser Geolocation Watcher
  useEffect(() => {
    if (!navigator.geolocation) {
      setGpsError('Geolocation is not supported by your browser.');
      return;
    }

    setIsWatchingGps(true);
    const watchId = navigator.geolocation.watchPosition(
      (position) => {
        setCurrentLat(position.coords.latitude);
        setCurrentLng(position.coords.longitude);
        setGpsError('');
      },
      (err) => {
        console.warn('Geolocation error:', err);
        setGpsError('Could not acquire GPS lock. Try testing with Simulated Location below!');
        setIsWatchingGps(false);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );

    return () => navigator.geolocation.clearWatch(watchId);
  }, []);

  // Compute distance between 2 points using Haversine formula
  const getDistanceInMeters = (lat1: number, lon1: number, lat2: number, lon2: number) => {
    const R = 6371000; // Radius of earth in meters
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = 
      Math.sin(dLat/2) * Math.sin(dLat/2) +
      Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * 
      Math.sin(dLon/2) * Math.sin(dLon/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    return R * c;
  };

  // Run location checker whenever GPS coordinates or simulation coords change
  useEffect(() => {
    const activeLat = simulationMode ? simulatedLat : currentLat;
    const activeLng = simulationMode ? simulatedLng : currentLng;

    if (activeLat === null || activeLng === null) return;

    reminders.forEach(async (rem) => {
      if (rem.triggered) return;

      const dist = getDistanceInMeters(activeLat, activeLng, rem.latitude, rem.longitude);
      if (dist <= rem.radius) {
        // Trigger reminder!
        setActiveNotification(`📍 GEOFENCE ALERT: You arrived at "${rem.title}"! (${rem.address || 'Target Location'})`);
        
        // Update triggered state
        if (userId) {
          await updateDoc(doc(db, 'reminders', rem.id), { triggered: true });
        } else {
          const updated = reminders.map(r => r.id === rem.id ? { ...r, triggered: true } : r);
          setReminders(updated);
          localStorage.setItem('daymanager_local_reminders', JSON.stringify(updated));
        }
      }
    });
  }, [currentLat, currentLng, simulatedLat, simulatedLng, simulationMode, reminders]);

  const saveLocalReminders = (updated: LocationReminder[]) => {
    setReminders(updated);
    localStorage.setItem('daymanager_local_reminders', JSON.stringify(updated));
  };

  const handleCreateReminder = async () => {
    if (!title.trim()) return;

    const newReminder = {
      userId: userId || 'guest',
      title: title.trim(),
      address: address.trim() || 'Custom Coordinates',
      latitude: lat,
      longitude: lng,
      radius: radius,
      createdAt: Date.now(),
      triggered: false
    };

    if (userId) {
      await addDoc(collection(db, 'reminders'), newReminder);
    } else {
      const r: LocationReminder = { id: 'local_' + Date.now(), ...newReminder };
      saveLocalReminders([r, ...reminders]);
    }

    setTitle('');
    setAddress('');
  };

  const handleDeleteReminder = async (remId: string) => {
    if (!window.confirm('Delete this location reminder?')) return;

    if (userId) {
      await deleteDoc(doc(db, 'reminders', remId));
    } else {
      const updated = reminders.filter(r => r.id !== remId);
      saveLocalReminders(updated);
    }
  };

  const selectPreset = async (preset: typeof PRESET_LOCATIONS[0]) => {
    const presetTitle = `Arrive at ${preset.name}`;
    const presetAddress = preset.address;
    
    const newReminder = {
      userId: userId || 'guest',
      title: presetTitle,
      address: presetAddress,
      latitude: preset.lat,
      longitude: preset.lng,
      radius: radius,
      createdAt: Date.now(),
      triggered: false
    };

    if (userId) {
      await addDoc(collection(db, 'reminders'), newReminder);
    } else {
      const r: LocationReminder = { id: 'local_' + Date.now(), ...newReminder };
      saveLocalReminders([r, ...reminders]);
    }

    // Prefill the inputs for visual feedback
    setTitle(presetTitle);
    setAddress(presetAddress);
    setLat(preset.lat);
    setLng(preset.lng);
  };

  // Google Calendar Integration - Sync Reminder to Google Calendar
  const handleExportToGoogleCalendar = async (rem: LocationReminder) => {
    if (!accessToken) {
      alert('Please connect Google Calendar first inside the Workspace tab.');
      return;
    }

    // Must obtain explicit user consent before mutating Workspace state
    const confirmed = window.confirm(
      `Do you grant permission to save this location reminder "${rem.title}" directly as an all-day event on your Google Calendar?`
    );
    if (!confirmed) return;

    setSyncingCalendarId(rem.id);

    try {
      const today = new Date().toISOString().split('T')[0];
      const eventPayload = {
        summary: rem.title,
        description: `Location-based Reminder.\nAddress: ${rem.address || 'Custom Lng/Lat'}\nGeofence Trigger Radius: ${rem.radius} meters.`,
        location: rem.address || `${rem.latitude}, ${rem.longitude}`,
        start: { date: today },
        end: { date: today }, // All day event
      };

      const res = await fetch('https://www.googleapis.com/calendar/v3/calendars/primary/events', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(eventPayload),
      });

      if (!res.ok) {
        throw new Error('Google Calendar insertion failed');
      }

      alert('Location Reminder successfully synced as an all-day Google Calendar event!');
    } catch (err: any) {
      console.error(err);
      alert('Failed to export to calendar: ' + err.message);
    } finally {
      setSyncingCalendarId(null);
    }
  };

  const getDistanceDisplay = (rem: LocationReminder) => {
    const activeLat = simulationMode ? simulatedLat : currentLat;
    const activeLng = simulationMode ? simulatedLng : currentLng;

    if (activeLat === null || activeLng === null) return 'GPS searching...';

    const dist = getDistanceInMeters(activeLat, activeLng, rem.latitude, rem.longitude);
    if (dist < 1000) {
      return `${Math.round(dist)}m away`;
    }
    return `${(dist / 1000).toFixed(1)}km away`;
  };

  return (
    <div className="flex flex-col lg:flex-row h-full gap-5 p-3 md:p-5 overflow-hidden relative z-10 animate-fadeIn">
      
      {/* Reminders Creation Form & List */}
      <div className="flex-1 flex flex-col gap-5 bg-transparent overflow-y-auto pr-1">
        <div className="flex items-center justify-between border-b border-slate-200/40 dark:border-slate-800/45 pb-3">
          <h2 className="text-base md:text-lg font-black text-slate-800 dark:text-slate-100 flex items-center gap-2 uppercase tracking-wider">
            <MapPin className="w-5 h-5 text-indigo-500 animate-pulse" />
            Location Reminders
          </h2>
          <span className="text-[10px] font-black bg-indigo-50/80 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 px-2.5 py-1 rounded-full flex items-center gap-1.5 animate-pulse uppercase tracking-widest border border-indigo-200/20 dark:border-indigo-850/20 shadow-sm">
            <Navigation className="w-3.5 h-3.5" />
            Geofencing Active
          </span>
        </div>

        {/* Dynamic Alerts Banner */}
        {activeNotification && (
          <div className="bg-indigo-600 text-white p-3.5 rounded-xl flex items-center justify-between gap-3 shadow-lg">
            <div className="flex items-center gap-2">
              <Bell className="w-5 h-5 animate-bounce shrink-0" />
              <span className="text-xs font-medium">{activeNotification}</span>
            </div>
            <button 
              onClick={() => setActiveNotification(null)}
              className="text-xs font-bold hover:underline shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Input box */}
        <div className="flex flex-col gap-3 bg-slate-50 dark:bg-slate-900/50 p-4 rounded-xl border border-slate-100 dark:border-slate-800">
          <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Create Location Boundary</h3>
          
          {/* Presets Grid */}
          <div className="flex flex-wrap gap-1.5 py-1">
            {PRESET_LOCATIONS.map(p => (
              <button
                key={p.name}
                onClick={() => selectPreset(p)}
                className="text-[10px] bg-slate-200/60 dark:bg-slate-800 hover:bg-indigo-50 dark:hover:bg-indigo-950 hover:text-indigo-600 dark:hover:text-indigo-400 text-slate-600 dark:text-slate-400 font-semibold px-2 py-1 rounded-md transition-colors"
              >
                + {p.name}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="What to remind (e.g. Buy grocery milk)"
              className="bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs rounded-lg p-2.5 text-slate-800 dark:text-slate-100 placeholder-slate-400 outline-none"
            />
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Location/Address Description"
              className="bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs rounded-lg p-2.5 text-slate-800 dark:text-slate-100 placeholder-slate-400 outline-none"
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="flex flex-col gap-1">
              <label className="text-[10px] text-slate-400 font-bold uppercase">Latitude</label>
              <input
                type="number"
                value={lat}
                onChange={(e) => setLat(parseFloat(e.target.value) || 0)}
                className="bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs rounded-lg p-2 text-slate-800 dark:text-slate-100 outline-none"
                step="0.0001"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-[10px] text-slate-400 font-bold uppercase">Longitude</label>
              <input
                type="number"
                value={lng}
                onChange={(e) => setLng(parseFloat(e.target.value) || 0)}
                className="bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs rounded-lg p-2 text-slate-800 dark:text-slate-100 outline-none"
                step="0.0001"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-[10px] text-slate-400 font-bold uppercase">Geofence Radius (m)</label>
              <input
                type="number"
                value={radius}
                onChange={(e) => setRadius(parseInt(e.target.value) || 100)}
                className="bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs rounded-lg p-2 text-slate-800 dark:text-slate-100 outline-none"
                min="50"
                max="5000"
              />
            </div>
          </div>

          <button
            onClick={handleCreateReminder}
            disabled={!title.trim()}
            className="w-full bg-indigo-600 hover:bg-indigo-700 active:scale-95 text-white text-xs font-semibold py-2.5 rounded-lg shadow transition-transform flex items-center justify-center gap-1.5 disabled:opacity-50"
          >
            <Plus className="w-4 h-4" />
            Establish Geofence Alert
          </button>
        </div>

        {/* Reminders List */}
        <div className="flex flex-col gap-2 mt-2">
          {reminders.length === 0 ? (
            <div className="text-center py-10 text-slate-400 dark:text-slate-500 text-sm">
              No reminders created. Select a preset above or tap custom boundary coordinate triggers!
            </div>
          ) : (
            reminders.map(rem => (
              <div 
                key={rem.id}
                className={`p-3.5 border rounded-xl flex items-center justify-between gap-3 transition-all ${
                  rem.triggered 
                    ? 'bg-emerald-50/40 dark:bg-emerald-950/20 border-emerald-100 dark:border-emerald-950'
                    : 'bg-white dark:bg-slate-950 border-slate-150 dark:border-slate-900'
                }`}
              >
                <div className="flex items-start gap-3 flex-1 min-w-0">
                  <span className={`p-2 rounded-xl shrink-0 ${
                    rem.triggered 
                      ? 'bg-emerald-100 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400' 
                      : 'bg-indigo-50 text-indigo-500 dark:bg-indigo-950 dark:text-indigo-400'
                  }`}>
                    <Bell className="w-4 h-4" />
                  </span>
                  <div className="flex flex-col min-w-0">
                    <span className={`font-semibold text-sm ${rem.triggered ? 'text-slate-500 dark:text-slate-400 line-through' : 'text-slate-800 dark:text-slate-100'}`}>
                      {rem.title}
                    </span>
                    <span className="text-[10px] text-slate-400 truncate">{rem.address}</span>
                    
                    <div className="flex flex-wrap items-center gap-2 mt-1">
                      <span className="text-[9px] bg-slate-100 dark:bg-slate-900 text-slate-500 px-1 rounded">
                        Radius: {rem.radius}m
                      </span>
                      <span className="text-[9px] font-bold text-indigo-500">
                        {getDistanceDisplay(rem)}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  {accessToken && (
                    <button
                      onClick={() => handleExportToGoogleCalendar(rem)}
                      disabled={syncingCalendarId === rem.id}
                      className="p-1.5 text-indigo-500 hover:bg-indigo-50 dark:hover:bg-indigo-950/30 rounded-lg transition-colors"
                      title="Sync with Google Calendar"
                    >
                      {syncingCalendarId === rem.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <ArrowUpRight className="w-4 h-4" />
                      )}
                    </button>
                  )}
                  
                  <button
                    onClick={() => handleDeleteReminder(rem.id)}
                    className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-slate-50 dark:hover:bg-slate-900 rounded-lg transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Location / Geolocation Status & Coordinates Simulation Tool */}
      <div className="w-full lg:w-80 flex flex-col gap-4 bg-white/50 dark:bg-slate-900/30 backdrop-blur-xl border border-slate-200/40 dark:border-slate-800/40 rounded-3xl p-5 shrink-0 shadow-xl shadow-slate-100/5 dark:shadow-black/20">
        
        {/* GPS Live Tracker Dashboard */}
        <div className="flex flex-col gap-2.5 bg-white/60 dark:bg-slate-950/40 p-3 rounded-2xl border border-slate-200/20 dark:border-slate-800/25">
          <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-1.5 border-b border-slate-200/20 dark:border-slate-800/25 pb-2">
            <Compass className="w-4 h-4 text-indigo-500 animate-spin" />
            System GPS Sensor
          </h3>

          <div className="flex flex-col gap-1 text-xs">
            <div className="flex justify-between items-center text-slate-500">
              <span>Status:</span>
              <span className={`font-semibold ${isWatchingGps ? 'text-emerald-500' : 'text-amber-500'}`}>
                {isWatchingGps ? '● Online & Tracking' : '● Offline / Stopped'}
              </span>
            </div>
            
            <div className="flex justify-between items-center text-slate-500 mt-1">
              <span>Active Lat:</span>
              <span className="font-mono font-medium text-slate-700 dark:text-slate-300">
                {currentLat ? currentLat.toFixed(5) : 'Unknown'}
              </span>
            </div>

            <div className="flex justify-between items-center text-slate-500">
              <span>Active Lng:</span>
              <span className="font-mono font-medium text-slate-700 dark:text-slate-300">
                {currentLng ? currentLng.toFixed(5) : 'Unknown'}
              </span>
            </div>
          </div>
          
          {gpsError && (
            <div className="mt-1 flex items-start gap-1 p-2 bg-amber-50 dark:bg-amber-950/20 rounded border border-amber-100 dark:border-amber-950 text-[10px] text-amber-600">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              <span>{gpsError}</span>
            </div>
          )}
        </div>

        {/* Location Simulator Tool (Crucial for test environments!) */}
        <div className="flex flex-col gap-3 bg-white dark:bg-slate-950 p-3.5 rounded-xl border border-slate-150 dark:border-slate-850">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-900 pb-1.5">
            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
              <Sliders className="w-4 h-4 text-indigo-500" />
              Coordinate Simulator
            </h3>
            
            <button
              onClick={() => setSimulationMode(!simulationMode)}
              className={`text-[9px] font-bold px-2 py-0.5 rounded-full ${simulationMode ? 'bg-indigo-600 text-white' : 'bg-slate-200 dark:bg-slate-850 text-slate-600 dark:text-slate-400'}`}
            >
              {simulationMode ? 'ENABLED' : 'DISABLED'}
            </button>
          </div>

          <p className="text-[10px] text-slate-400 leading-normal">
            Inside sandboxed environments, live GPS data can be static. Enable simulation mode below and adjust sliders to simulate moving your device across SF to trigger your reminders!
          </p>

          {simulationMode && (
            <div className="flex flex-col gap-3.5 mt-1.5 text-xs">
              <div className="flex flex-col gap-1">
                <div className="flex justify-between font-semibold">
                  <span>Simulated Latitude</span>
                  <span className="font-mono text-indigo-500">{simulatedLat.toFixed(4)}</span>
                </div>
                <input
                  type="range"
                  min="37.75"
                  max="37.81"
                  step="0.0005"
                  value={simulatedLat}
                  onChange={(e) => setSimulatedLat(parseFloat(e.target.value))}
                  className="w-full accent-indigo-600 h-1.5 bg-slate-200 dark:bg-slate-800 rounded-lg cursor-pointer"
                />
              </div>

              <div className="flex flex-col gap-1">
                <div className="flex justify-between font-semibold">
                  <span>Simulated Longitude</span>
                  <span className="font-mono text-indigo-500">{simulatedLng.toFixed(4)}</span>
                </div>
                <input
                  type="range"
                  min="-122.46"
                  max="-122.39"
                  step="0.0005"
                  value={simulatedLng}
                  onChange={(e) => setSimulatedLng(parseFloat(e.target.value))}
                  className="w-full accent-indigo-600 h-1.5 bg-slate-200 dark:bg-slate-800 rounded-lg cursor-pointer"
                />
              </div>

              {/* Presets to quickly jump close to targets */}
              <div className="flex flex-col gap-1 border-t border-slate-100 dark:border-slate-900 pt-2.5">
                <span className="text-[9px] text-slate-400 uppercase font-bold">Warp topreset locations:</span>
                <div className="grid grid-cols-2 gap-1.5 mt-1">
                  {PRESET_LOCATIONS.map(p => (
                    <button
                      key={p.name}
                      onClick={() => {
                        setSimulatedLat(p.lat);
                        setSimulatedLng(p.lng);
                      }}
                      className="text-[9px] text-slate-600 dark:text-slate-400 bg-slate-100 dark:bg-slate-900 hover:bg-slate-200 rounded p-1 text-center font-medium truncate"
                    >
                      {p.name.split(' ')[0]}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
