import React, { useState, useEffect } from 'react';
import { IssueReport, IssueCategory } from '../types';
import { 
  Shield, MapPin, ZoomIn, ZoomOut, Maximize2, Sparkles, 
  Compass, Navigation, ExternalLink, Lock, Eye, CheckCircle, 
  AlertTriangle, HelpCircle, RefreshCw, Layers
} from 'lucide-react';
import { APIProvider, Map as GoogleMap, AdvancedMarker, Pin, InfoWindow } from '@vis.gl/react-google-maps';

interface InteractiveMapProps {
  reports: IssueReport[];
  selectedReportId: string | null;
  onSelectReport: (id: string) => void;
}

// Google Maps API Key retrieval from multiple possible layers
const API_KEY =
  process.env.GOOGLE_MAPS_PLATFORM_KEY ||
  (import.meta as any).env?.VITE_GOOGLE_MAPS_PLATFORM_KEY ||
  (globalThis as any).GOOGLE_MAPS_PLATFORM_KEY ||
  '';
const hasValidKey = Boolean(API_KEY) && API_KEY !== 'YOUR_API_KEY';

// Mock spots for sandbox testing (since browser GPS is often blocked in iframes)
const SIMULATED_HOTSPOTS = [
  { name: "SF City Hall Plaza", lat: 37.7793, lng: -122.4192, description: "Active Civic Admin District" },
  { name: "Mission Dolores Park", lat: 37.7601, lng: -122.4271, description: "Parks & Sanitation Area" },
  { name: "Golden Gate Park East", lat: 37.7712, lng: -122.4684, description: "Heavy Public Safety Patrols" },
  { name: "Marina District Marina", lat: 37.8037, lng: -122.4368, description: "Coastal Infrastructure Zone" }
];

// Helper: Distance calculation in miles (Haversine Formula)
function calculateDistanceMiles(lat1: number, lon1: number, lat2: number, lon2: number) {
  const R = 3958.8; // Earth's radius in miles
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = 
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * 
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export default function InteractiveMap({ reports, selectedReportId, onSelectReport }: InteractiveMapProps) {
  // Tab view: 'vector' (SVG) | 'google' (Google Maps Platform)
  const [mapMode, setMapMode] = useState<'vector' | 'google'>('vector');

  // Vector SVG Map adjustments
  const [zoom, setZoom] = useState(1);
  const [panX, setPanX] = useState(0);
  const [panY, setPanY] = useState(0);

  // Live Location State
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [locationSource, setLocationSource] = useState<'gps' | 'mock' | null>(null);
  const [locationName, setLocationName] = useState<string>('');
  const [isLocating, setIsLocating] = useState(false);
  const [locatingError, setLocatingError] = useState<string | null>(null);

  // Selected report details
  const selectedReport = reports.find(r => r.id === selectedReportId);

  // Map Limits for SVG rendering mapping
  const latMin = 37.74;
  const latMax = 37.80;
  const lngMin = -122.50;
  const lngMax = -122.38;

  const mapX = (lng: number) => {
    const ratio = (lng - lngMin) / (lngMax - lngMin);
    return 50 + ratio * 700; // 700 width span, 50px margins
  };

  const mapY = (lat: number) => {
    const ratio = (lat - latMin) / (latMax - latMin);
    return 450 - ratio * 400; // Invert Y for cartesian map layout
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'Critical': return '#ef4444'; // red
      case 'High': return '#f97316'; // orange
      case 'Medium': return '#eab308'; // yellow
      case 'Low': return '#3b82f6'; // blue
      default: return '#64748b';
    }
  };

  // Trigger real-time browser GPS tracking
  const trackLiveLocationGPS = () => {
    setIsLocating(true);
    setLocatingError(null);

    if (!navigator.geolocation) {
      setLocatingError("This browser doesn't support live Geolocation.");
      setIsLocating(false);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setUserLocation({
          lat: position.coords.latitude,
          lng: position.coords.longitude
        });
        setLocationSource('gps');
        setLocationName('Live GPS Position');
        setIsLocating(false);
      },
      (error) => {
        console.warn("Geolocation acquisition failed:", error);
        setLocatingError("GPS permission denied or unavailable (Typical in sandboxed iFrames). Switch to simulated hotspots below to test!");
        setIsLocating(false);
      },
      { enableHighAccuracy: true, timeout: 6000 }
    );
  };

  // Choose a simulated field hotspot
  const selectSimulatedHotspot = (spot: typeof SIMULATED_HOTSPOTS[0]) => {
    setUserLocation({ lat: spot.lat, lng: spot.lng });
    setLocationSource('mock');
    setLocationName(spot.name);
    setLocatingError(null);
  };

  // Calculate distance if both user location and report location are present
  const distanceToSelected = (userLocation && selectedReport)
    ? calculateDistanceMiles(userLocation.lat, userLocation.lng, selectedReport.latitude, selectedReport.longitude)
    : null;

  // Render variables for the user pin on Vector Map
  const userX = userLocation ? mapX(userLocation.lng) : 0;
  const userY = userLocation ? mapY(userLocation.lat) : 0;
  const isUserInVectorBounds = userLocation 
    ? (userLocation.lat >= latMin && userLocation.lat <= latMax && userLocation.lng >= lngMin && userLocation.lng <= lngMax)
    : false;

  return (
    <div className="space-y-4">
      {/* Dynamic Header & Switch Row */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-xs">
        <div>
          <h2 className="text-sm font-bold font-display text-slate-800 flex items-center gap-1.5">
            <Compass size={16} className="text-emerald-600 animate-spin-slow" /> Real-Time GIS Workspace
          </h2>
          <p className="text-[10px] font-mono text-slate-400 mt-0.5 uppercase tracking-wider">
            Connected to Live Infrastructure Monitors
          </p>
        </div>

        {/* View Switch Controller */}
        <div className="flex bg-slate-100 p-1 rounded-xl self-start md:self-auto">
          <button
            onClick={() => setMapMode('vector')}
            className={`flex items-center gap-1.5 text-[11px] font-bold px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
              mapMode === 'vector' 
                ? 'bg-white text-slate-800 shadow-xs' 
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <Layers size={13} />
            Civic Vector Map
          </button>
          <button
            onClick={() => setMapMode('google')}
            className={`flex items-center gap-1.5 text-[11px] font-bold px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
              mapMode === 'google' 
                ? 'bg-white text-slate-800 shadow-xs' 
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <Compass size={13} />
            Google Maps Live
          </button>
        </div>
      </div>

      {/* Main Map Box */}
      <div className="bg-slate-900 rounded-2xl border border-slate-800 shadow-xl overflow-hidden relative group">
        
        {/* Floating Controls Overlay (Only on Vector map) */}
        {mapMode === 'vector' && (
          <>
            <div className="absolute top-4 left-4 bg-slate-950/85 backdrop-blur-md border border-slate-800 rounded-xl px-3 py-2 flex items-center gap-3 z-10">
              <span className="text-xs font-semibold text-slate-200 flex items-center gap-1.5 font-display">
                <MapPin size={14} className="text-emerald-500" /> Civic Hub Hub
              </span>
              <div className="h-4 w-px bg-slate-800" />
              <button 
                onClick={() => setZoom(z => Math.min(1.8, z + 0.1))}
                className="p-1 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 cursor-pointer transition-all"
                title="Zoom In"
              >
                <ZoomIn size={14} />
              </button>
              <button 
                onClick={() => {
                  setZoom(1);
                  setPanX(0);
                  setPanY(0);
                }}
                className="p-1 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 cursor-pointer transition-all"
                title="Reset View"
              >
                <Maximize2 size={14} />
              </button>
              <button 
                onClick={() => setZoom(z => Math.max(0.8, z - 0.1))}
                className="p-1 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 cursor-pointer transition-all"
                title="Zoom Out"
              >
                <ZoomOut size={14} />
              </button>
            </div>

            {/* Map Legend */}
            <div className="absolute bottom-4 left-4 bg-slate-950/85 backdrop-blur-md border border-slate-800 rounded-xl p-3 z-10 text-[10px] space-y-1.5 text-slate-400">
              <span className="font-mono uppercase font-bold tracking-wider text-slate-300 block mb-1">AI Urgency Legend</span>
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-red-500" /> Critical (Direct Safety Threat)
              </div>
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-orange-500" /> High (Severe Outages/Blocks)
              </div>
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-yellow-500" /> Medium (Standard Repair)
              </div>
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-blue-500" /> Low (Minor Maintenance)
              </div>
            </div>
          </>
        )}

        {/* Dynamic Map Content Frame */}
        {mapMode === 'vector' ? (
          /* VECTOR CANVAS MAP */
          <div className="w-full overflow-hidden aspect-[16/10] bg-[#0c1322] relative select-none">
            {/* Ambient Bay water gradient */}
            <div className="absolute top-0 right-0 w-1/3 h-1/2 bg-blue-950/30 blur-2xl rounded-full" />
            
            <svg 
              viewBox="0 0 800 500" 
              className="w-full h-full transform transition-all duration-300 origin-center"
              style={{
                transform: `scale(${zoom}) translate(${panX}px, ${panY}px)`
              }}
            >
              {/* Simulated SF landmass paths */}
              <path 
                d="M 50,450 C 100,420 180,410 250,430 C 320,450 400,460 450,400 C 500,340 540,250 620,210 C 700,170 750,120 780,50 L 50,50 Z" 
                fill="#111827" 
                stroke="#1e293b" 
                strokeWidth="2" 
              />
              
              {/* Simulated San Francisco Coastlines & Bay Water */}
              <path 
                d="M 450,400 C 490,430 550,410 590,440 L 800,440 L 800,50 L 780,50 C 750,120 700,170 620,210 C 540,250 500,340 450,400 Z" 
                fill="#172554" 
                opacity="0.3"
              />

              {/* Major simulated roadways for visual anchoring */}
              <path d="M 50,180 L 750,180" stroke="#1e293b" strokeWidth="1.5" strokeDasharray="4 4" opacity="0.6" />
              <path d="M 50,320 L 750,320" stroke="#1e293b" strokeWidth="1.5" strokeDasharray="4 4" opacity="0.6" />
              <path d="M 280,50 L 280,450" stroke="#1e293b" strokeWidth="1.5" strokeDasharray="4 4" opacity="0.6" />
              <path d="M 550,50 L 550,450" stroke="#1e293b" strokeWidth="1.5" strokeDasharray="4 4" opacity="0.6" />

              {/* Dolores Park green rectangle simulation */}
              <rect x="250" y="280" width="80" height="60" rx="4" fill="#064e3b" opacity="0.4" />
              <text x="290" y="315" fill="#059669" fontSize="9" fontWeight="bold" fontFamily="monospace" textAnchor="middle" opacity="0.7">Dolores Park</text>

              {/* Golden Gate park simulation */}
              <rect x="50" y="100" width="160" height="50" rx="4" fill="#064e3b" opacity="0.3" />
              <text x="130" y="130" fill="#059669" fontSize="9" fontWeight="bold" fontFamily="monospace" textAnchor="middle" opacity="0.7">Golden Gate Park</text>

              {/* User Live Location Pin on SVG Map */}
              {userLocation && isUserInVectorBounds && (
                <g className="animate-fadeIn">
                  {/* Pulsing beacon circle */}
                  <circle cx={userX} cy={userY} r="18" fill="#3b82f6" opacity="0.18">
                    <animate attributeName="r" values="8;22" dur="2s" repeatCount="indefinite" />
                    <animate attributeName="opacity" values="0.7;0" dur="2s" repeatCount="indefinite" />
                  </circle>
                  
                  {/* Static blue dot outer ring */}
                  <circle cx={userX} cy={userY} r="7" fill="#ffffff" stroke="#3b82f6" strokeWidth="2" />
                  <circle cx={userX} cy={userY} r="4" fill="#3b82f6" />
                  
                  {/* Indicator text line */}
                  <text 
                    x={userX} 
                    y={userY - 12} 
                    fill="#3b82f6" 
                    fontSize="8" 
                    fontWeight="black" 
                    fontFamily="monospace"
                    textAnchor="middle"
                    className="drop-shadow-md filter bg-slate-950 px-1 rounded"
                  >
                    YOU (Live)
                  </text>
                </g>
              )}

              {/* Map pins of reported issues */}
              {reports.map((report) => {
                const x = mapX(report.longitude);
                const y = mapY(report.latitude);
                const isSelected = selectedReportId === report.id;
                const pinColor = getPriorityColor(report.aiAssessment.priority);

                return (
                  <g 
                    key={report.id} 
                    onClick={() => onSelectReport(report.id)}
                    className="cursor-pointer"
                  >
                    {/* Concentric expanding ripples for critical items */}
                    {report.aiAssessment.priority === 'Critical' && (
                      <circle 
                        cx={x} 
                        cy={y} 
                        r="12" 
                        fill="none" 
                        stroke={pinColor} 
                        strokeWidth="1" 
                        opacity="0.5"
                      >
                        <animate attributeName="r" values="8;20" dur="2s" repeatCount="indefinite" />
                        <animate attributeName="opacity" values="0.8;0" dur="2s" repeatCount="indefinite" />
                      </circle>
                    )}

                    {/* Pin hover backdrop card connector */}
                    {isSelected && (
                      <circle cx={x} cy={y} r="22" fill={pinColor} opacity="0.15" />
                    )}

                    {/* Real-time map pins */}
                    <path 
                      d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z"
                      fill={pinColor}
                      transform={`translate(${x - 12}, ${y - 20}) scale(1)`}
                      stroke="#ffffff"
                      strokeWidth="1"
                    />

                    {/* Tiny ID Label */}
                    <text 
                      x={x} 
                      y={y - 24} 
                      fill={isSelected ? '#ffffff' : '#94a3b8'} 
                      fontSize="8" 
                      fontWeight="bold" 
                      fontFamily="monospace"
                      textAnchor="middle"
                      className="bg-slate-950 px-1 rounded filter drop-shadow-md"
                    >
                      {report.id}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        ) : (
          /* GOOGLE MAPS PLATFORM LIVE VIEW */
          <div className="w-full h-[450px] bg-[#0c1322] relative">
            {!hasValidKey ? (
              /* COMPLIANT SETUP SPLASH SCREEN (MANDATORY RULE 1C) */
              <div className="absolute inset-0 flex items-center justify-center bg-slate-900 px-6 py-8 text-slate-200">
                <div className="max-w-md w-full text-center space-y-4">
                  <div className="h-12 w-12 bg-amber-500/10 border border-amber-500/20 text-amber-500 rounded-2xl flex items-center justify-center mx-auto mb-2">
                    <Lock size={24} className="stroke-[2.5]" />
                  </div>
                  <h3 className="text-base font-bold font-display text-white">Google Maps API Key Required</h3>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    To connect this applet with real Google Maps and unlock live street routing, you must configure a Google Maps Platform API key in AI Studio.
                  </p>
                  
                  <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-3 text-left space-y-2 text-xs font-mono">
                    <p className="text-slate-300 font-semibold flex items-center gap-1">
                      <span className="flex items-center justify-center h-4 w-4 rounded-full bg-emerald-600 text-[10px] text-white">1</span>
                      Get an API Key:
                    </p>
                    <a 
                      href="https://console.cloud.google.com/google/maps-apis/start?utm_campaign=gmp-code-assist-ais" 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="text-emerald-400 hover:underline text-[10px] block break-all"
                    >
                      console.cloud.google.com/google/maps-apis/start
                    </a>
                    
                    <p className="text-slate-300 font-semibold flex items-center gap-1 pt-1">
                      <span className="flex items-center justify-center h-4 w-4 rounded-full bg-emerald-600 text-[10px] text-white">2</span>
                      Add key as a workspace secret:
                    </p>
                    <ul className="text-[10px] text-slate-400 pl-5 list-disc space-y-1">
                      <li>Open <strong className="text-slate-200">Settings</strong> (⚙️ gear icon, top-right)</li>
                      <li>Select <strong className="text-slate-200">Secrets</strong></li>
                      <li>Save secret name as <code className="bg-slate-800 text-amber-400 px-1 py-0.5 rounded">GOOGLE_MAPS_PLATFORM_KEY</code></li>
                    </ul>
                  </div>
                  
                  <p className="text-[10px] text-slate-500 font-mono">
                    * The applet will rebuild automatically on saving — no refresh needed.
                  </p>
                </div>
              </div>
            ) : (
              /* REAL GOOGLE MAPS RENDERING (COMPLIANT ATTR & POLICY) */
              <APIProvider apiKey={API_KEY} version="weekly">
                <GoogleMap
                  defaultCenter={{ lat: 37.7749, lng: -122.4194 }}
                  defaultZoom={13}
                  mapId="DEMO_MAP_ID"
                  internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
                  style={{ width: '100%', height: '100%' }}
                >
                  {/* Render real-time issue markers */}
                  {reports.map((report) => (
                    <AdvancedMarker
                      key={report.id}
                      position={{ lat: report.latitude, lng: report.longitude }}
                      onClick={() => onSelectReport(report.id)}
                    >
                      <Pin 
                        background={getPriorityColor(report.aiAssessment.priority)} 
                        borderColor="#ffffff" 
                        glyphColor="#ffffff" 
                      />
                    </AdvancedMarker>
                  ))}

                  {/* Render User live position marker if active */}
                  {userLocation && (
                    <AdvancedMarker
                      position={{ lat: userLocation.lat, lng: userLocation.lng }}
                      title={locationName || "You"}
                    >
                      <div className="relative flex items-center justify-center h-8 w-8">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75"></span>
                        <div className="relative rounded-full h-4 w-4 bg-blue-600 border-2 border-white shadow-md"></div>
                      </div>
                    </AdvancedMarker>
                  )}

                  {/* Selected report information window anchor */}
                  {selectedReport && (
                    <InfoWindow 
                      position={{ lat: selectedReport.latitude, lng: selectedReport.longitude }}
                      headerDisabled={true}
                    >
                      <div className="p-2 min-w-[220px] text-slate-800 font-sans">
                        <div className="flex items-center gap-1.5 mb-1.5">
                          <span className="text-[9px] font-mono font-bold bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded">
                            {selectedReport.id}
                          </span>
                          <span className={`text-[8px] font-mono font-bold uppercase px-1.5 py-0.5 rounded ${
                            selectedReport.aiAssessment.priority === 'Critical' ? 'bg-red-100 text-red-800' :
                            selectedReport.aiAssessment.priority === 'High' ? 'bg-orange-100 text-orange-800' :
                            selectedReport.aiAssessment.priority === 'Medium' ? 'bg-yellow-100 text-yellow-800' :
                            'bg-blue-100 text-blue-800'
                          }`}>
                            {selectedReport.aiAssessment.priority}
                          </span>
                        </div>
                        <h4 className="text-xs font-bold font-display text-slate-900 truncate">{selectedReport.title}</h4>
                        <p className="text-[10px] text-slate-500 line-clamp-2 mt-0.5 leading-snug">{selectedReport.description}</p>
                        <div className="text-[9px] text-slate-400 mt-1 font-mono">{selectedReport.address}</div>
                      </div>
                    </InfoWindow>
                  )}
                </GoogleMap>
              </APIProvider>
            )}
          </div>
        )}
      </div>

      {/* Geolocation Live Tracker Panel */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <div className="h-7 w-7 rounded-lg bg-blue-50 flex items-center justify-center text-blue-600">
              <Navigation size={15} className={isLocating ? "animate-pulse" : ""} />
            </div>
            <div>
              <h3 className="text-xs font-bold text-slate-700 font-display">Live Location tracking</h3>
              <p className="text-[10px] text-slate-500 font-mono">
                {userLocation 
                  ? `Active on map via: ${locationName}` 
                  : "Check and display your live inspector coordinates"
                }
              </p>
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={trackLiveLocationGPS}
              disabled={isLocating}
              className="bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs px-3.5 py-1.5 rounded-xl cursor-pointer transition-all flex items-center gap-1.5 shadow-2xs active:scale-[0.98] disabled:opacity-50"
            >
              {isLocating ? (
                <>
                  <RefreshCw size={12} className="animate-spin" />
                  Acquiring GPS...
                </>
              ) : (
                <>
                  <Navigation size={12} />
                  Use Current Device GPS
                </>
              )}
            </button>
          </div>
        </div>

        {/* GPS Error Warning */}
        {locatingError && (
          <div className="bg-amber-50 border border-amber-200/60 rounded-xl p-3 flex gap-2.5 text-amber-800 text-xs leading-relaxed animate-fadeIn">
            <AlertTriangle size={15} className="text-amber-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">GPS Permission Alert</p>
              <p className="text-[10px] text-amber-700 mt-0.5">{locatingError}</p>
            </div>
          </div>
        )}

        {/* Simulated Hotspots for Sandbox testing */}
        <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3.5 space-y-2.5">
          <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider font-mono">
            Test Hotspots (Iframe Bypass / Mock Inspector Location)
          </p>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
            {SIMULATED_HOTSPOTS.map((spot, idx) => {
              const isSelected = userLocation?.lat === spot.lat && userLocation?.lng === spot.lng;
              return (
                <button
                  key={idx}
                  onClick={() => selectSimulatedHotspot(spot)}
                  className={`text-left p-2 rounded-lg border transition-all cursor-pointer text-xs ${
                    isSelected 
                      ? 'bg-blue-50 border-blue-400 text-blue-900 ring-1 ring-blue-400/35' 
                      : 'bg-white hover:bg-slate-50 border-slate-200 text-slate-700'
                  }`}
                >
                  <p className="font-semibold truncate">{spot.name}</p>
                  <p className="text-[9px] text-slate-400 truncate mt-0.5">{spot.description}</p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Distance & Directions Overlay */}
        {userLocation && (
          <div className="bg-emerald-50/40 border border-emerald-100/80 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-fadeIn">
            <div className="space-y-1">
              <p className="text-xs font-bold text-emerald-800 flex items-center gap-1.5">
                <CheckCircle size={14} className="text-emerald-600" /> Location tracking established
              </p>
              <div className="text-[10px] text-slate-600 space-y-0.5 font-mono">
                <p>Coordinates: {userLocation.lat.toFixed(5)}, {userLocation.lng.toFixed(5)} ({locationName})</p>
                {selectedReport ? (
                  <p className="font-semibold text-emerald-900">
                    Distance to {selectedReport.id}: <span className="bg-emerald-100 text-emerald-800 px-1.5 py-0.5 rounded font-bold">{distanceToSelected?.toFixed(2)} miles</span>
                  </p>
                ) : (
                  <p className="text-slate-400 italic">* Select any issue card in the feed to calculate live response distance</p>
                )}
              </div>
            </div>

            {selectedReport && (
              <div className="flex flex-wrap items-center gap-2">
                {/* Street View Link */}
                <a
                  href={`https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${selectedReport.latitude},${selectedReport.longitude}`}
                  target="_blank"
                  referrerPolicy="no-referrer"
                  className="bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 font-bold text-[10px] px-3 py-1.5 rounded-lg flex items-center gap-1 shadow-2xs transition-all"
                >
                  <Eye size={12} />
                  Street View
                </a>

                {/* Pre-routed directions in Google Maps */}
                <a
                  href={`https://www.google.com/maps/dir/?api=1&origin=${userLocation.lat},${userLocation.lng}&destination=${selectedReport.latitude},${selectedReport.longitude}&travelmode=driving`}
                  target="_blank"
                  referrerPolicy="no-referrer"
                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[10px] px-3 py-1.5 rounded-lg flex items-center gap-1 shadow-xs transition-all"
                >
                  <ExternalLink size={11} />
                  Route in Google Maps
                </a>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
