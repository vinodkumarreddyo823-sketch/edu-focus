import React, { useState, useEffect, useRef } from 'react';
import { 
  Users, 
  Brain, 
  AlertCircle, 
  TrendingUp, 
  Camera, 
  LayoutDashboard, 
  History, 
  Settings,
  MoreVertical,
  Search,
  Bell,
  ChevronRight,
  Play,
  Square
} from 'lucide-react';
import { 
  LineChart, 
  Line, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer, 
  AreaChart, 
  Area 
} from 'recharts';
import { motion, AnimatePresence } from 'motion/react';
import { Student, AttentionDataPoint } from './types';
import { cn } from './lib/utils';
import { analyzeClassroomImage } from './services/geminiService';

// Mock Data
const INITIAL_STUDENTS: Student[] = [
  { id: '1', name: 'Nandhini Reddy Koncha', avatar: 'https://i.pravatar.cc/150?u=nandhini', attentionScore: 85, status: 'focused', lastActive: '2m ago', attendancePercentage: 95, isPresent: true, feedback: 'Excellent participation today.' },
  { id: '2', name: 'Sruthi Jana', avatar: 'https://i.pravatar.cc/150?u=sruthi', attentionScore: 92, status: 'focused', lastActive: 'Just now', attendancePercentage: 98, isPresent: true, feedback: 'Very attentive during the lecture.' },
  { id: '3', name: 'Tejaswini Burra', avatar: 'https://i.pravatar.cc/150?u=tejaswini', attentionScore: 45, status: 'distracted', lastActive: '5m ago', attendancePercentage: 82, isPresent: true, feedback: 'Needs to focus more on the current topic.' },
  { id: '4', name: 'Odduru Vinod Kumar Reddy', avatar: 'https://i.pravatar.cc/150?u=vinod', attentionScore: 78, status: 'focused', lastActive: '1m ago', attendancePercentage: 91, isPresent: true, feedback: 'Good understanding of concepts.' },
  { id: '5', name: 'Bukke Sravanti', avatar: 'https://i.pravatar.cc/150?u=sravanti', attentionScore: 30, status: 'idle', lastActive: '10m ago', attendancePercentage: 75, isPresent: false, feedback: 'Absent from the current session.' },
  { id: '6', name: 'Varun Teja M', avatar: 'https://i.pravatar.cc/150?u=varun', attentionScore: 88, status: 'focused', lastActive: 'Just now', attendancePercentage: 94, isPresent: true, feedback: 'Consistently high engagement.' },
  { id: '7', name: 'Sai Charitesh C', avatar: 'https://i.pravatar.cc/150?u=sai', attentionScore: 65, status: 'focused', lastActive: '3m ago', attendancePercentage: 89, isPresent: true, feedback: 'Steady progress observed.' },
  { id: '8', name: 'Tilak K', avatar: 'https://i.pravatar.cc/150?u=tilak', attentionScore: 55, status: 'distracted', lastActive: '8m ago', attendancePercentage: 85, isPresent: true, feedback: 'Easily distracted by surroundings.' },
  { id: '9', name: 'Shanmugam K', avatar: 'https://i.pravatar.cc/150?u=shanmugam', attentionScore: 90, status: 'focused', lastActive: 'Just now', attendancePercentage: 96, isPresent: true, feedback: 'Top performer in the class.' },
];

const ATTENTION_HISTORY: AttentionDataPoint[] = [
  { time: '09:00', score: 80 },
  { time: '09:15', score: 85 },
  { time: '09:30', score: 70 },
  { time: '09:45', score: 65 },
  { time: '10:00', score: 75 },
  { time: '10:15', score: 82 },
  { time: '10:30', score: 88 },
];

export default function App() {
  const [students, setStudents] = useState<Student[]>(INITIAL_STUDENTS);
  const [history, setHistory] = useState<AttentionDataPoint[]>(ATTENTION_HISTORY);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [activeTab, setActiveTab] = useState<'dashboard' | 'students' | 'history'>('dashboard');
  const [isCameraOn, setIsCameraOn] = useState(false);
  const [cameraPermission, setCameraPermission] = useState<'prompt' | 'granted' | 'denied'>('prompt');
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Check camera permission on mount
  useEffect(() => {
    if (navigator.permissions && navigator.permissions.query) {
      navigator.permissions.query({ name: 'camera' as PermissionName }).then(status => {
        setCameraPermission(status.state as any);
        status.onchange = () => setCameraPermission(status.state as any);
      });
    }
  }, []);

  // Simulate real-time attention changes
  useEffect(() => {
    const interval = setInterval(() => {
      setStudents(prev => prev.map(s => ({
        ...s,
        attentionScore: Math.max(0, Math.min(100, s.attentionScore + (Math.random() * 10 - 5)))
      })));
    }, 5000);
    return () => clearInterval(interval);
  }, []);

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        setIsCameraOn(true);
        setCameraPermission('granted');
      }
    } catch (err) {
      console.error("Error accessing camera:", err);
      setCameraPermission('denied');
      sendAlert("Camera access denied. Please check your browser settings.", "warning");
    }
  };

  const stopCamera = () => {
    if (videoRef.current && videoRef.current.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream;
      stream.getTracks().forEach(track => track.stop());
      videoRef.current.srcObject = null;
      setIsCameraOn(false);
    }
  };

  const [recommendations, setRecommendations] = useState<string[]>([]);
  const [lastAnalysis, setLastAnalysis] = useState<any>(null);
  const [currentSubject, setCurrentSubject] = useState('Advanced Mathematics');
  const [alerts, setAlerts] = useState<{ id: string, message: string, type: 'warning' | 'info' }[]>([]);

  const sendAlert = (message: string, type: 'warning' | 'info' = 'info') => {
    const id = Math.random().toString(36).substr(2, 9);
    setAlerts(prev => [{ id, message, type }, ...prev]);
    setTimeout(() => {
      setAlerts(prev => prev.filter(a => a.id !== id));
    }, 5000);
  };

  const subjects = ['Advanced Mathematics', 'Physics', 'Computer Science', 'History', 'Literature'];

  const handleAnalyze = async () => {
    if (!isCameraOn || !videoRef.current || !canvasRef.current) return;
    
    setIsAnalyzing(true);
    const canvas = canvasRef.current;
    const video = videoRef.current;
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    ctx?.drawImage(video, 0, 0);
    
    const base64Image = canvas.toDataURL('image/jpeg').split(',')[1];
    const result = await analyzeClassroomImage(base64Image);
    
    setLastAnalysis({
      ...result,
      timestamp: new Date().toLocaleTimeString(),
      image: canvas.toDataURL('image/jpeg')
    });

    // Update history with new overall score
    setHistory(prev => [...prev.slice(-10), { 
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }), 
      score: result.overallScore 
    }]);

    // Update recommendations
    setRecommendations(result.recommendations);

    // Update students based on AI analysis (simulated mapping)
    if (result.studentStates && result.studentStates.length > 0) {
      setStudents(prev => prev.map((s, idx) => {
        const aiState = result.studentStates[idx % result.studentStates.length];
        return {
          ...s,
          status: aiState.state,
          attentionScore: aiState.state === 'focused' ? 90 : aiState.state === 'distracted' ? 40 : 20
        };
      }));
    }
    
    setIsAnalyzing(false);
  };

  const avgAttention = Math.round(students.reduce((acc, s) => acc + s.attentionScore, 0) / students.length);

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 font-sans flex">
      {/* Alert System */}
      <div className="fixed top-4 right-4 z-50 flex flex-col gap-2 pointer-events-none">
        <AnimatePresence>
          {alerts.map(alert => (
            <motion.div
              key={alert.id}
              initial={{ opacity: 0, x: 100 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 100 }}
              className={cn(
                "p-4 rounded-xl shadow-lg border pointer-events-auto flex items-center gap-3 min-w-[300px]",
                alert.type === 'warning' ? "bg-rose-50 border-rose-100 text-rose-800" : "bg-indigo-50 border-indigo-100 text-indigo-800"
              )}
            >
              {alert.type === 'warning' ? <AlertCircle size={20} /> : <Bell size={20} />}
              <p className="text-sm font-semibold">{alert.message}</p>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* Sidebar */}
      <aside className="w-64 bg-white border-r border-slate-200 flex flex-col hidden md:flex">
        <div className="p-6 flex items-center gap-3">
          <div className="w-10 h-10 bg-indigo-600 rounded-xl flex items-center justify-center text-white shadow-lg shadow-indigo-200">
            <Brain size={24} />
          </div>
          <h1 className="font-bold text-xl tracking-tight text-slate-800">EduFocus</h1>
        </div>

        <nav className="flex-1 px-4 py-4 space-y-2">
          <SidebarLink 
            icon={<LayoutDashboard size={20} />} 
            label="Dashboard" 
            active={activeTab === 'dashboard'} 
            onClick={() => setActiveTab('dashboard')}
          />
          <SidebarLink 
            icon={<Users size={20} />} 
            label="Students" 
            active={activeTab === 'students'} 
            onClick={() => setActiveTab('students')}
          />
          <SidebarLink 
            icon={<History size={20} />} 
            label="History" 
            active={activeTab === 'history'} 
            onClick={() => setActiveTab('history')}
          />
          <SidebarLink 
            icon={<Settings size={20} />} 
            label="Settings" 
            active={false} 
          />
        </nav>

          <div className="p-4 border-t border-slate-100">
            <div className="bg-indigo-50 rounded-2xl p-4">
              <p className="text-xs font-semibold text-indigo-600 uppercase tracking-wider mb-1">Current Session</p>
              <select 
                value={currentSubject}
                onChange={(e) => setCurrentSubject(e.target.value)}
                className="w-full bg-transparent border-none p-0 text-sm font-medium text-slate-700 focus:ring-0 cursor-pointer"
              >
                {subjects.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
              <div className="mt-3 flex items-center gap-2">
                <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
                <span className="text-xs text-slate-500">Live Monitoring</span>
              </div>
            </div>
          </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col h-screen overflow-hidden">
        {/* Header */}
        <header className="h-16 bg-white border-b border-slate-200 flex items-center justify-between px-8 shrink-0">
          <div className="flex items-center gap-4 flex-1 max-w-xl">
            <div className="relative w-full">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
              <input 
                type="text" 
                placeholder="Search students, sessions..." 
                className="w-full pl-10 pr-4 py-2 bg-slate-50 border-none rounded-lg focus:ring-2 focus:ring-indigo-500 text-sm transition-all"
              />
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className={cn(
              "flex items-center gap-2 px-3 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-wider border",
              cameraPermission === 'granted' ? "bg-emerald-50 text-emerald-600 border-emerald-100" :
              cameraPermission === 'denied' ? "bg-rose-50 text-rose-600 border-rose-100" :
              "bg-slate-50 text-slate-500 border-slate-100"
            )}>
              <Camera size={12} />
              Camera: {cameraPermission}
            </div>
            <button className="p-2 text-slate-500 hover:bg-slate-50 rounded-full relative transition-colors">
              <Bell size={20} />
              <span className="absolute top-2 right-2 w-2 h-2 bg-red-500 rounded-full border-2 border-white" />
            </button>
            <div className="h-8 w-px bg-slate-200 mx-2" />
            <div className="flex items-center gap-3">
              <div className="text-right hidden sm:block">
                <p className="text-sm font-semibold text-slate-800">Dr. Sarah Miller</p>
                <p className="text-xs text-slate-500">Senior Lecturer</p>
              </div>
              <img src="https://i.pravatar.cc/150?u=miller" className="w-9 h-9 rounded-full border-2 border-white shadow-sm" alt="Profile" />
            </div>
          </div>
        </header>

        {/* Dashboard Scrollable Area */}
        <div className="flex-1 overflow-y-auto p-8 space-y-8">
          {/* Stats Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <StatCard 
              title="Avg. Attention" 
              value={`${avgAttention}%`} 
              trend="+4.2%" 
              icon={<Brain className="text-indigo-600" size={24} />}
              color="indigo"
            />
            <StatCard 
              title="Active Students" 
              value={students.length.toString()} 
              trend="0" 
              icon={<Users className="text-emerald-600" size={24} />}
              color="emerald"
            />
            <StatCard 
              title="Distraction Alerts" 
              value="2" 
              trend="-12%" 
              icon={<AlertCircle className="text-rose-600" size={24} />}
              color="rose"
            />
            <StatCard 
              title="Engagement Rate" 
              value="88%" 
              trend="+2.1%" 
              icon={<TrendingUp className="text-amber-600" size={24} />}
              color="amber"
            />
            <StatCard 
              title="Attendance" 
              value={`${Math.round((students.filter(s => s.isPresent).length / students.length) * 100)}%`} 
              trend="0" 
              icon={<Users className="text-blue-600" size={24} />}
              color="blue"
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Attention Chart */}
            <div className="lg:col-span-2 bg-white rounded-3xl p-6 border border-slate-200 shadow-sm">
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h3 className="font-bold text-lg text-slate-800">Attention Trends</h3>
                  <p className="text-sm text-slate-500">Real-time engagement analysis</p>
                </div>
                <select className="bg-slate-50 border-none rounded-lg text-sm font-medium px-3 py-1.5 focus:ring-2 focus:ring-indigo-500">
                  <option>Last 1 hour</option>
                  <option>Last 24 hours</option>
                  <option>Last 7 days</option>
                </select>
              </div>
              <div className="h-[300px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={history}>
                    <defs>
                      <linearGradient id="colorScore" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#4F46E5" stopOpacity={0.1}/>
                        <stop offset="95%" stopColor="#4F46E5" stopOpacity={0}/>
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F1F5F9" />
                    <XAxis dataKey="time" axisLine={false} tickLine={false} tick={{fill: '#94A3B8', fontSize: 12}} dy={10} />
                    <YAxis axisLine={false} tickLine={false} tick={{fill: '#94A3B8', fontSize: 12}} domain={[0, 100]} />
                    <Tooltip 
                      contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                    />
                    <Area 
                      type="monotone" 
                      dataKey="score" 
                      stroke="#4F46E5" 
                      strokeWidth={3}
                      fillOpacity={1} 
                      fill="url(#colorScore)" 
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Camera Feed & AI Analysis */}
            <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm flex flex-col">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <h3 className="font-bold text-lg text-slate-800">Classroom Feed</h3>
                  {cameraPermission === 'denied' && (
                    <span className="flex items-center gap-1 text-[10px] font-bold text-rose-500 bg-rose-50 px-2 py-0.5 rounded-md">
                      <AlertCircle size={10} /> Access Denied
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {!isCameraOn ? (
                    <button 
                      onClick={startCamera}
                      className="flex items-center gap-2 px-3 py-1.5 bg-indigo-600 text-white rounded-lg text-xs font-semibold hover:bg-indigo-700 transition-colors"
                    >
                      <Play size={14} /> Start
                    </button>
                  ) : (
                    <button 
                      onClick={stopCamera}
                      className="flex items-center gap-2 px-3 py-1.5 bg-slate-100 text-slate-600 rounded-lg text-xs font-semibold hover:bg-slate-200 transition-colors"
                    >
                      <Square size={14} /> Stop
                    </button>
                  )}
                </div>
              </div>

              <div className="relative aspect-video bg-slate-900 rounded-2xl overflow-hidden mb-4 group">
                {isCameraOn ? (
                  <video 
                    ref={videoRef} 
                    autoPlay 
                    playsInline 
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center text-slate-500 gap-3">
                    <Camera size={48} className="opacity-20" />
                    <p className="text-sm font-medium">Camera is offline</p>
                  </div>
                )}
                
                {isAnalyzing && (
                  <div className="absolute inset-0 bg-indigo-600/20 backdrop-blur-sm flex items-center justify-center">
                    <div className="flex flex-col items-center gap-3">
                      <div className="w-10 h-10 border-4 border-white border-t-transparent rounded-full animate-spin" />
                      <p className="text-white font-bold text-sm">AI Analyzing...</p>
                    </div>
                  </div>
                )}

                <canvas ref={canvasRef} className="hidden" />
              </div>

              <button 
                disabled={!isCameraOn || isAnalyzing}
                onClick={handleAnalyze}
                className={cn(
                  "w-full py-3 rounded-xl font-bold text-sm flex items-center justify-center gap-2 transition-all",
                  isCameraOn && !isAnalyzing 
                    ? "bg-indigo-600 text-white hover:bg-indigo-700 shadow-lg shadow-indigo-100" 
                    : "bg-slate-100 text-slate-400 cursor-not-allowed"
                )}
              >
                <Brain size={18} />
                Run AI Attention Analysis
              </button>

              <div className="mt-6 space-y-4">
                <h4 className="text-xs font-bold text-slate-400 uppercase tracking-widest">AI Insights</h4>
                <div className="space-y-3">
                  <InsightItem 
                    label="Focus Level" 
                    value={avgAttention > 70 ? "High" : avgAttention > 40 ? "Medium" : "Low"} 
                    desc={avgAttention > 70 ? "Students are actively engaged." : "Engagement is dropping."}
                    color={avgAttention > 70 ? "emerald" : avgAttention > 40 ? "amber" : "rose"}
                  />
                </div>
              </div>

              {recommendations.length > 0 && (
                <div className="mt-6 space-y-3">
                  <h4 className="text-xs font-bold text-slate-400 uppercase tracking-widest">Recommendations</h4>
                  <div className="space-y-2">
                    {recommendations.map((rec, i) => (
                      <div key={i} className="flex gap-2 items-start bg-indigo-50/50 p-2 rounded-lg border border-indigo-100">
                        <div className="w-1.5 h-1.5 bg-indigo-500 rounded-full mt-1.5 shrink-0" />
                        <p className="text-[11px] text-indigo-900 font-medium leading-tight">{rec}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {lastAnalysis && (
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden"
            >
              <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
                <div>
                  <h3 className="font-bold text-lg text-slate-800">Detailed Camera Assessment</h3>
                  <p className="text-xs text-slate-500">Last analyzed at {lastAnalysis.timestamp}</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-slate-700">Score:</span>
                  <span className={cn(
                    "px-3 py-1 rounded-lg text-sm font-bold",
                    lastAnalysis.overallScore > 70 ? "bg-emerald-100 text-emerald-700" : 
                    lastAnalysis.overallScore > 40 ? "bg-amber-100 text-amber-700" : "bg-rose-100 text-rose-700"
                  )}>
                    {lastAnalysis.overallScore}/100
                  </span>
                </div>
              </div>
              <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-8">
                <div className="space-y-4">
                  <h4 className="text-sm font-bold text-slate-800">Visual Evidence</h4>
                  <div className="aspect-video rounded-2xl overflow-hidden border border-slate-200 bg-slate-100 relative group">
                    <img src={lastAnalysis.image} className="w-full h-full object-cover" alt="Last analysis" referrerPolicy="no-referrer" />
                    <div className="absolute inset-0 bg-indigo-600/10 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                      <p className="text-white text-xs font-bold bg-indigo-600 px-3 py-1.5 rounded-full shadow-lg">Analyzed Frame</p>
                    </div>
                  </div>
                </div>
                <div className="space-y-6">
                  <div>
                    <h4 className="text-sm font-bold text-slate-800 mb-2">Executive Summary</h4>
                    <p className="text-sm text-slate-600 leading-relaxed bg-slate-50 p-4 rounded-2xl border border-slate-100 italic">
                      "{lastAnalysis.summary}"
                    </p>
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-slate-800 mb-3">Action Plan</h4>
                    <div className="space-y-2">
                      {lastAnalysis.recommendations.map((rec: string, i: number) => (
                        <div key={i} className="flex items-start gap-3 p-3 rounded-xl bg-indigo-50/30 border border-indigo-100/50">
                          <div className="w-6 h-6 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-600 text-xs font-bold shrink-0">
                            {i + 1}
                          </div>
                          <p className="text-sm text-slate-700 font-medium">{rec}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {/* Student List */}
          <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="p-6 border-b border-slate-100 flex items-center justify-between">
              <h3 className="font-bold text-lg text-slate-800">Student Engagement</h3>
              <button className="text-indigo-600 text-sm font-semibold hover:underline">View All Students</button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="bg-slate-50/50">
                    <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Student</th>
                    <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Attendance %</th>
                    <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Presence</th>
                    <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Attention Score</th>
                    <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Status</th>
                    <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Feedback</th>
                    <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {students.map((student) => (
                    <tr key={student.id} className="hover:bg-slate-50/50 transition-colors group">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <img src={student.avatar} className="w-10 h-10 rounded-full" alt="" />
                          <div>
                            <p className="text-sm font-bold text-slate-800">{student.name}</p>
                            <p className="text-xs text-slate-500">ID: #{student.id.padStart(4, '0')}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2">
                          <div className="w-12 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                            <div 
                              className="h-full bg-blue-500" 
                              style={{ width: `${student.attendancePercentage}%` }}
                            />
                          </div>
                          <span className="text-xs font-bold text-slate-700">{student.attendancePercentage}%</span>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <span className={cn(
                          "px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider",
                          student.isPresent ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"
                        )}>
                          {student.isPresent ? 'Present' : 'Absent'}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="flex-1 h-2 bg-slate-100 rounded-full max-w-[100px] overflow-hidden">
                            <motion.div 
                              initial={{ width: 0 }}
                              animate={{ width: `${student.attentionScore}%` }}
                              className={cn(
                                "h-full rounded-full",
                                student.attentionScore > 70 ? "bg-emerald-500" : 
                                student.attentionScore > 40 ? "bg-amber-500" : "bg-rose-500"
                              )}
                            />
                          </div>
                          <span className="text-sm font-bold text-slate-700">{Math.round(student.attentionScore)}%</span>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <span className={cn(
                          "px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider",
                          student.status === 'focused' ? "bg-emerald-100 text-emerald-700" :
                          student.status === 'distracted' ? "bg-amber-100 text-amber-700" :
                          "bg-slate-100 text-slate-600"
                        )}>
                          {student.status}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <p className="text-xs text-slate-500 max-w-[200px] truncate" title={student.feedback}>
                          {student.feedback || 'No feedback yet.'}
                        </p>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button 
                            onClick={() => sendAlert(`Alert sent to teacher regarding ${student.name}`, 'warning')}
                            className="p-2 text-rose-500 hover:bg-rose-50 rounded-lg transition-all"
                            title="Send Alert to Teacher"
                          >
                            <AlertCircle size={18} />
                          </button>
                          <button className="p-2 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-all">
                            <MoreVertical size={18} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

function SidebarLink({ icon, label, active, onClick }: { icon: React.ReactNode, label: string, active: boolean, onClick?: () => void }) {
  return (
    <button 
      onClick={onClick}
      className={cn(
        "w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all",
        active 
          ? "bg-indigo-600 text-white shadow-md shadow-indigo-100" 
          : "text-slate-500 hover:bg-slate-50 hover:text-slate-800"
      )}
    >
      {icon}
      {label}
    </button>
  );
}

function StatCard({ title, value, trend, icon, color }: { title: string, value: string, trend: string, icon: React.ReactNode, color: string }) {
  const isPositive = trend.startsWith('+');
  const isNeutral = trend === '0';

  return (
    <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm hover:shadow-md transition-shadow">
      <div className="flex items-center justify-between mb-4">
        <div className={cn("p-3 rounded-2xl", `bg-${color}-50`)}>
          {icon}
        </div>
        {!isNeutral && (
          <div className={cn(
            "flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-bold",
            isPositive ? "bg-emerald-50 text-emerald-600" : "bg-rose-50 text-rose-600"
          )}>
            {isPositive ? <TrendingUp size={12} /> : <TrendingUp size={12} className="rotate-180" />}
            {trend}
          </div>
        )}
      </div>
      <p className="text-sm font-medium text-slate-500 mb-1">{title}</p>
      <h4 className="text-2xl font-bold text-slate-800">{value}</h4>
    </div>
  );
}

function InsightItem({ label, value, desc, color }: { label: string, value: string, desc: string, color: 'emerald' | 'indigo' | 'rose' }) {
  return (
    <div className="flex gap-3">
      <div className={cn("w-1 shrink-0 rounded-full", color === 'emerald' ? "bg-emerald-500" : color === 'indigo' ? "bg-indigo-500" : "bg-rose-500")} />
      <div>
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-slate-800">{label}:</span>
          <span className={cn("text-xs font-bold", color === 'emerald' ? "text-emerald-600" : color === 'indigo' ? "text-indigo-600" : "text-rose-600")}>{value}</span>
        </div>
        <p className="text-[11px] text-slate-500 leading-tight mt-0.5">{desc}</p>
      </div>
    </div>
  );
}
