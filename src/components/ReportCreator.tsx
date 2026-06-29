import React, { useState, useEffect } from 'react';
import { IssueCategory, UserProfile } from '../types';
import { MapPin, Camera, Sparkles, UploadCloud, CheckCircle, Navigation, Loader2 } from 'lucide-react';

interface ReportCreatorProps {
  currentUser: UserProfile | null;
  onReportCreated: () => void;
  onCancel: () => void;
}

// Simulated real-world testing photos for easy developer testing
const SUGGESTED_PHOTOS = [
  {
    name: 'Pothole/Road',
    url: 'https://images.unsplash.com/photo-1515162305285-0293e4767cc2?auto=format&fit=crop&q=80&w=600',
    category: 'Roads & Sidewalks'
  },
  {
    name: 'Water Leak/Pipe',
    url: 'https://images.unsplash.com/photo-1542060748-10c28b629f6f?auto=format&fit=crop&q=80&w=600',
    category: 'Utilities & Streetlights'
  },
  {
    name: 'Dark Streetlight',
    url: 'https://images.unsplash.com/photo-1509114397022-ed747cca3f65?auto=format&fit=crop&q=80&w=600',
    category: 'Utilities & Streetlights'
  },
  {
    name: 'Broken Playground',
    url: 'https://images.unsplash.com/photo-1596464716127-f2a82984de30?auto=format&fit=crop&q=80&w=600',
    category: 'Parks & Public Spaces'
  },
  {
    name: 'Illegal Dumping',
    url: 'https://images.unsplash.com/photo-1611284446314-60a58ac0deb9?auto=format&fit=crop&q=80&w=600',
    category: 'Sanitation & Waste'
  }
];

export default function ReportCreator({ currentUser, onReportCreated, onCancel }: ReportCreatorProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<IssueCategory>('Roads & Sidewalks');
  const [selectedPhoto, setSelectedPhoto] = useState<string>('');
  const [isDragging, setIsDragging] = useState(false);
  
  // Category auto-suggestion states
  const [hasManuallySelected, setHasManuallySelected] = useState(false);
  const [suggestedCategory, setSuggestedCategory] = useState<IssueCategory | null>(null);

  // Geolocation states
  const [latitude, setLatitude] = useState<number>(37.7749);
  const [longitude, setLongitude] = useState<number>(-122.4194);
  const [address, setAddress] = useState('Dolores Park Area, San Francisco, CA');
  const [gpsStatus, setGpsStatus] = useState<'idle' | 'acquiring' | 'success' | 'failed'>('idle');

  // Loading states
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Auto-suggestion keyword logic
  useEffect(() => {
    if (!title && !description) {
      setSuggestedCategory(null);
      return;
    }

    const text = `${title} ${description}`.toLowerCase();
    
    const rules: { category: IssueCategory; keywords: string[] }[] = [
      {
        category: 'Roads & Sidewalks',
        keywords: ['pothole', 'road', 'street', 'pavement', 'sidewalk', 'curb', 'asphalt', 'driveway', 'crack', 'concrete', 'lane', 'potholes', 'cobblestone', 'manhole']
      },
      {
        category: 'Utilities & Streetlights',
        keywords: ['streetlight', 'street light', 'lamp', 'bulb', 'power', 'electricity', 'gas', 'pipe', 'water leak', 'hydrant', 'gush', 'burst', 'utility', 'transformer', 'wire', 'outage', 'dark', 'sewer', 'leak', 'drain', 'water main']
      },
      {
        category: 'Sanitation & Waste',
        keywords: ['dumping', 'garbage', 'trash', 'waste', 'litter', 'sanitation', 'bin', 'recycling', 'debris', 'illegal dumping', 'smell', 'odor', 'compost', 'landfill', 'refuse']
      },
      {
        category: 'Parks & Public Spaces',
        keywords: ['park', 'playground', 'bench', 'swing', 'slide', 'grass', 'tree', 'branch', 'lawn', 'garden', 'trail', 'fountain', 'canopy', 'weed', 'public space', 'recreation', 'shrub']
      },
      {
        category: 'Public Safety & Hazards',
        keywords: ['hazard', 'danger', 'safety', 'exposed', 'broken glass', 'collapse', 'fire', 'smoke', 'accident', 'blocked', 'emergency', 'obstruction', 'asbestos', 'chemicals', 'spill', 'sharp', 'unsafe']
      }
    ];

    let bestCategory: IssueCategory | null = null;
    let maxScore = 0;

    rules.forEach(({ category: cat, keywords }) => {
      let score = 0;
      keywords.forEach(keyword => {
        const regex = new RegExp(`\\b${keyword}\\b`, 'gi');
        const matches = text.match(regex);
        if (matches) {
          score += matches.length * 2; // High weight for exact word boundaries
        } else if (text.includes(keyword)) {
          score += 0.5; // Lower weight for raw substring match
        }
      });

      if (score > maxScore) {
        maxScore = score;
        bestCategory = cat;
      }
    });

    if (bestCategory) {
      setSuggestedCategory(bestCategory);
      if (!hasManuallySelected) {
        setCategory(bestCategory);
      }
    } else {
      setSuggestedCategory(null);
    }
  }, [title, description, hasManuallySelected]);

  // Auto capture GPS at submission or on mount
  useEffect(() => {
    captureLocation();
  }, []);

  const captureLocation = () => {
    if (!navigator.geolocation) {
      setGpsStatus('failed');
      return;
    }
    setGpsStatus('acquiring');
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLatitude(position.coords.latitude);
        setLongitude(position.coords.longitude);
        setGpsStatus('success');
        // Simple mock reverse geocoding
        setAddress(`Near ${position.coords.latitude.toFixed(4)}°N, ${position.coords.longitude.toFixed(4)}°W`);
      },
      (error) => {
        console.warn("GPS Permission blocked or error, fallback to simulated coordinates:", error);
        setGpsStatus('failed');
        // Set slightly offset coords of SF center to simulate realistic local placement
        const randomOffsetLat = (Math.random() - 0.5) * 0.015;
        const randomOffsetLng = (Math.random() - 0.5) * 0.015;
        setLatitude(37.7749 + randomOffsetLat);
        setLongitude(-122.4194 + randomOffsetLng);
        setAddress(`Simulated Location near Market St, San Francisco, CA`);
      },
      { enableHighAccuracy: true, timeout: 5000 }
    );
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0];
      const reader = new FileReader();
      reader.onloadend = () => {
        setSelectedPhoto(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      const reader = new FileReader();
      reader.onloadend = () => {
        setSelectedPhoto(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title || !description || !category) return;

    setIsSubmitting(true);

    const payload = {
      title,
      description,
      category,
      photos: selectedPhoto ? [selectedPhoto] : [],
      latitude,
      longitude,
      address,
      reporterId: currentUser?.id,
      reporterName: currentUser?.name,
      reporterEmail: currentUser?.email,
      reporterAvatar: currentUser?.avatar
    };

    try {
      const res = await fetch('/api/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        onReportCreated();
      } else {
        console.error("Failed to submit report");
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 max-w-2xl mx-auto">
      <div className="flex justify-between items-center pb-4 mb-4 border-b border-slate-100">
        <div>
          <h2 className="text-lg font-bold text-slate-800 font-display">Report a New Issue</h2>
          <p className="text-xs text-slate-500 mt-0.5">Your submission will be immediately prioritized by CivicBot AI</p>
        </div>
        <button 
          onClick={onCancel}
          className="text-xs font-semibold text-slate-500 hover:text-slate-800 bg-slate-100 hover:bg-slate-200 px-3 py-1.5 rounded-lg transition-colors cursor-pointer"
        >
          Cancel
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Title & Category Row */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="md:col-span-2">
            <label className="block text-xs font-bold text-slate-600 uppercase tracking-wide mb-1 font-mono">Title</label>
            <input 
              type="text" 
              required
              placeholder="e.g. Broken Water Main gushing into driveway"
              value={title}
              onChange={e => setTitle(e.target.value)}
              className="w-full text-sm border border-slate-200 rounded-lg px-3 py-2 focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 uppercase tracking-wide mb-1 font-mono">Category</label>
            <select
              value={category}
              onChange={e => {
                setCategory(e.target.value as IssueCategory);
                setHasManuallySelected(true);
              }}
              className="w-full text-sm border border-slate-200 rounded-lg px-3 py-2 focus:outline-none focus:border-emerald-500 bg-white"
            >
              <option value="Roads & Sidewalks">Roads & Sidewalks</option>
              <option value="Utilities & Streetlights">Utilities & Streetlights</option>
              <option value="Sanitation & Waste">Sanitation & Waste</option>
              <option value="Parks & Public Spaces">Parks & Public Spaces</option>
              <option value="Public Safety & Hazards">Public Safety & Hazards</option>
            </select>
          </div>
        </div>

        {/* Category Auto-Suggestion Assistant */}
        {suggestedCategory && (
          <div className="bg-emerald-50/40 border border-emerald-100/75 rounded-xl p-3 flex items-center justify-between gap-3 text-xs animate-fadeIn shadow-2xs">
            <div className="flex items-center gap-2 min-w-0">
              <Sparkles size={14} className="text-emerald-600 shrink-0" />
              <div className="min-w-0">
                <p className="font-semibold text-slate-700">
                  {suggestedCategory === category ? (
                    <span className="flex items-center gap-1">
                      Category matches CivicBot's suggestion: <strong className="text-emerald-700">{suggestedCategory}</strong>
                    </span>
                  ) : (
                    <span>CivicBot suggests: <strong className="text-emerald-700">{suggestedCategory}</strong> based on matching keywords</span>
                  )}
                </p>
                <p className="text-[10px] text-slate-500 truncate">
                  Analyzed input text for smart public routing indicators
                </p>
              </div>
            </div>
            {suggestedCategory !== category && (
              <button
                type="button"
                onClick={() => {
                  setCategory(suggestedCategory);
                  setHasManuallySelected(true);
                }}
                className="bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold px-2.5 py-1.5 rounded-lg transition-all cursor-pointer shrink-0 shadow-xs active:scale-[0.98]"
              >
                Apply Suggestion
              </button>
            )}
          </div>
        )}

        {/* Description */}
        <div>
          <label className="block text-xs font-bold text-slate-600 uppercase tracking-wide mb-1 font-mono">Description of Problem</label>
          <textarea
            required
            rows={3}
            placeholder="Please detail what the issue is, exact location cues, and any immediate physical dangers to children, residents, or traffic flow..."
            value={description}
            onChange={e => setDescription(e.target.value)}
            className="w-full text-sm border border-slate-200 rounded-lg px-3 py-2 focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500"
          />
        </div>

        {/* Location Section */}
        <div className="bg-slate-50 border border-slate-200/60 rounded-xl p-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-slate-700 font-display flex items-center gap-1.5">
              <MapPin size={14} className="text-emerald-600" /> Location Capture Verified
            </span>
            <button
              type="button"
              onClick={captureLocation}
              className="text-[10px] text-emerald-600 hover:text-emerald-700 font-semibold flex items-center gap-1 cursor-pointer"
            >
              <Navigation size={10} /> Recapture GPS
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 items-center">
            <div>
              <p className="text-[11px] font-semibold text-slate-600 font-mono">Captured Address:</p>
              <input 
                type="text"
                value={address}
                onChange={e => setAddress(e.target.value)}
                className="w-full text-xs font-medium text-slate-700 border-b border-dashed border-slate-300 focus:border-emerald-500 focus:outline-none bg-transparent py-0.5"
              />
            </div>
            <div className="flex gap-4 text-[10px] font-mono text-slate-500 justify-end md:border-l md:border-slate-200 md:pl-4">
              <div>
                <span className="text-slate-400">LAT:</span> {latitude.toFixed(6)}
              </div>
              <div>
                <span className="text-slate-400">LONG:</span> {longitude.toFixed(6)}
              </div>
              <div>
                {gpsStatus === 'acquiring' ? (
                  <span className="text-amber-600 font-semibold animate-pulse">Acquiring...</span>
                ) : gpsStatus === 'success' ? (
                  <span className="text-emerald-600 font-semibold">Live GPS Attached</span>
                ) : (
                  <span className="text-blue-600 font-semibold">Simulated GPS</span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Photo Upload and Suggestions */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-600 uppercase tracking-wide mb-1.5 font-mono">Report Photo Evidence</label>
            <div
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              className={`border-2 border-dashed rounded-xl p-6 text-center transition-all flex flex-col items-center justify-center min-h-[140px] cursor-pointer ${
                isDragging ? 'border-emerald-500 bg-emerald-50/20' : 'border-slate-200 hover:border-slate-300 bg-white'
              }`}
              onClick={() => document.getElementById('photo-upload-input')?.click()}
            >
              <input 
                id="photo-upload-input"
                type="file" 
                accept="image/*" 
                onChange={handleFileUpload} 
                className="hidden" 
              />
              {selectedPhoto ? (
                <div className="relative group w-full h-full max-h-[120px] overflow-hidden rounded-lg">
                  <img src={selectedPhoto} alt="Evidence preview" className="w-full h-full object-cover rounded-lg" />
                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity text-white text-xs font-semibold">
                    Change Image
                  </div>
                </div>
              ) : (
                <>
                  <UploadCloud size={28} className="text-slate-400 mb-1" />
                  <span className="text-xs font-bold text-slate-700">Drag photo here, or browse</span>
                  <span className="text-[10px] text-slate-400 mt-0.5">JPG, PNG up to 5MB</span>
                </>
              )}
            </div>
          </div>

          {/* Quick Testing suggestions */}
          <div>
            <label className="block text-xs font-bold text-slate-600 uppercase tracking-wide mb-1.5 font-mono">Suggested Dev Photos (For Testing)</label>
            <div className="space-y-1.5 max-h-[140px] overflow-y-auto pr-1">
              {SUGGESTED_PHOTOS.map((p, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    setSelectedPhoto(p.url);
                    setCategory(p.category as IssueCategory);
                    setHasManuallySelected(true);
                    if (title === '') {
                      setTitle(`Issue concerning ${p.name}`);
                    }
                  }}
                  className="w-full flex items-center gap-2 border border-slate-100 hover:border-emerald-200 hover:bg-emerald-50/10 p-1 rounded-lg transition-all text-left text-xs cursor-pointer"
                >
                  <img src={p.url} alt={p.name} className="w-8 h-8 rounded object-cover" />
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-700 truncate">{p.name}</p>
                    <p className="text-[9px] text-slate-400 font-mono uppercase leading-none">{p.category}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Submit Actions */}
        <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-[10px] font-mono text-slate-400 uppercase">
            <Sparkles size={11} className="text-purple-600" /> CivicBot AI priority routing active
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={onCancel}
              className="text-xs font-bold text-slate-600 hover:text-slate-800 bg-slate-100 hover:bg-slate-200 px-4 py-2 rounded-lg cursor-pointer transition-colors"
            >
              Discard
            </button>
            <button
              type="submit"
              disabled={isSubmitting || !title || !description}
              className="bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-200 disabled:text-slate-400 text-white text-xs font-display font-bold px-5 py-2 rounded-lg cursor-pointer transition-all shadow-sm flex items-center gap-2"
            >
              {isSubmitting ? (
                <>
                  <Loader2 size={12} className="animate-spin" />
                  AI Evaluating Priority...
                </>
              ) : (
                'Submit Public Report'
              )}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
