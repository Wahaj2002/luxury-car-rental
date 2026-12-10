import React, { Component, type ReactNode, useEffect, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Float, OrbitControls, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import {
  CarFront,
  Calendar,
  ShieldCheck,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Trash2,
  Lock,
  LogOut,
  MessageCircle,
  ArrowLeft,
} from 'lucide-react';

const API_BASE = 'https://luxury-car-rental-production.up.railway.app';

interface CarItem {
  id: string;
  slug: string;
  name: string;
  brand: string;
  category: string;
  daily_rate: number;
  security_deposit: number;
  horsepower: number;
  zero_to_hundred: string;
  top_speed: string;
  transmission: string;
  status: string;
  model_3d_url?: string;
}

interface BookingItem {
  id: string;
  car_id?: string;
  car_name?: string;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  pickup_location: string;
  dropoff_location: string;
  start_date: string;
  end_date: string;
  total_amount?: number;
  status?: string;
  created_at?: string;
}

const MODEL_BY_SLUG: Record<string, string> = {
  'bugatti-chiron-super-sport': '/models/chiron.glb',
  'bentley-continental-gt-speed': '/models/bentley.glb',
  'porsche-911-gt3-rs': '/models/porsche.glb',
};

function resolveCarModelUrl(car: CarItem): string {
  if (MODEL_BY_SLUG[car.slug]) return MODEL_BY_SLUG[car.slug];
  const lower = `${car.brand} ${car.name}`.toLowerCase();
  if (lower.includes('bentley')) return '/models/bentley.glb';
  if (lower.includes('porsche') || lower.includes('911')) return '/models/porsche.glb';
  return '/models/chiron.glb';
}

const DEFAULT_CARS: CarItem[] = [
  {
    id: '11111111-1111-1111-1111-111111111111',
    slug: 'bugatti-chiron-super-sport',
    name: 'Chiron Super Sport',
    brand: 'Bugatti',
    category: 'Hypercar',
    daily_rate: 4500,
    security_deposit: 10000,
    horsepower: 1578,
    zero_to_hundred: '2.4s',
    top_speed: '440 km/h',
    transmission: '7-Speed Dual-Clutch',
    status: 'available',
    model_3d_url: '/models/chiron.glb',
  },
  {
    id: '22222222-2222-2222-2222-222222222222',
    slug: 'bentley-continental-gt-speed',
    name: 'Continental GT Speed',
    brand: 'Bentley',
    category: 'Grand Tourer',
    daily_rate: 1650,
    security_deposit: 4000,
    horsepower: 650,
    zero_to_hundred: '3.6s',
    top_speed: '335 km/h',
    transmission: '8-Speed Dual-Clutch',
    status: 'available',
    model_3d_url: '/models/bentley.glb',
  },
  {
    id: '33333333-3333-3333-3333-333333333333',
    slug: 'porsche-911-gt3-rs',
    name: '911 GT3 RS Weissach',
    brand: 'Porsche',
    category: 'Track Coupe',
    daily_rate: 1850,
    security_deposit: 5000,
    horsepower: 518,
    zero_to_hundred: '3.2s',
    top_speed: '296 km/h',
    transmission: '7-Speed PDK',
    status: 'available',
    model_3d_url: '/models/porsche.glb',
  },
];

function isAdminPath(): boolean {
  const path = window.location.pathname.toLowerCase().replace(/\/+$/, '') || '/';
  const hash = window.location.hash.toLowerCase();
  return path === '/admin' || hash === '#/admin';
}

function formatWhatsAppPhone(rawPhone: string): string {
  const digits = rawPhone.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('0') && digits.length === 11) {
    return '92' + digits.slice(1);
  }
  return digits;
}

function buildWhatsAppConfirmUrl(booking: BookingItem, carName: string): string {
  const phone = formatWhatsAppPhone(booking.customer_phone);
  const totalText =
    booking.total_amount !== undefined
      ? `$${Number(booking.total_amount).toLocaleString()}`
      : 'Confirmed upon dispatch';

  const message =
    `Dear *${booking.customer_name}*,\n\n` +
    `Your *APEX ATELIER* reservation is officially *CONFIRMED*.\n\n` +
    `▪️ *Machine:* ${carName}\n` +
    `▪️ *Schedule:* ${booking.start_date} → ${booking.end_date}\n` +
    `▪️ *Pick-Up:* ${booking.pickup_location}\n` +
    `▪️ *Drop-Off:* ${booking.dropoff_location}\n` +
    `▪️ *Total Charter Value:* ${totalText}\n\n` +
    `Our private concierge team is preparing your vehicle for bespoke delivery and will reach out shortly with handover coordinates.\n\n` +
    `*APEX ATELIER* — Private Exotic Fleet`;

  const encoded = encodeURIComponent(message);
  return phone ? `https://wa.me/${phone}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
}

class CanvasErrorBoundary extends Component<{ children: ReactNode; fallback: ReactNode }, { hasError: boolean }> {
  constructor(props: { children: ReactNode; fallback: ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    return this.state.hasError ? this.props.fallback : this.props.children;
  }
}

function GlbCarModel({ url }: { url: string }) {
  const { scene } = useGLTF(url);
  const outerRef = useRef<THREE.Group>(null);
  const innerRef = useRef<THREE.Group>(null);

  useEffect(() => {
    const inner = innerRef.current;
    if (!inner || !scene) return;
    try {
      inner.scale.set(1, 1, 1);
      inner.position.set(0, 0, 0);
      inner.updateMatrixWorld(true);

      const box = new THREE.Box3().setFromObject(inner);
      const size = new THREE.Vector3();
      box.getSize(size);
      const maxDim = Math.max(size.x, size.y, size.z);
      if (!maxDim || !Number.isFinite(maxDim)) return;

      inner.scale.setScalar(4.3 / maxDim);
      inner.updateMatrixWorld(true);

      const scaledBox = new THREE.Box3().setFromObject(inner);
      const scaledCenter = new THREE.Vector3();
      scaledBox.getCenter(scaledCenter);
      inner.position.set(-scaledCenter.x, -0.35 - scaledBox.min.y, -scaledCenter.z);
    } catch {
      // Ignore invalid model bounds
    }
  }, [scene, url]);

  useFrame((_state, delta) => {
    if (outerRef.current) outerRef.current.rotation.y += Math.min(delta, 0.05) * 0.22;
  });

  return (
    <group ref={outerRef} position={[0, 0, 0]}>
      <group ref={innerRef}>
        <primitive object={scene} />
      </group>
    </group>
  );
}

function StudioTurntableRing({ accentColor }: { accentColor: string }) {
  const ringRef = useRef<THREE.Mesh>(null);
  useFrame((_state, delta) => {
    if (ringRef.current) ringRef.current.rotation.z += Math.min(delta, 0.05) * 0.3;
  });

  return (
    <Float speed={1} rotationIntensity={0.04} floatIntensity={0.08}>
      <group position={[0, -0.25, 0]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.2, 0]}>
          <ringGeometry args={[1.85, 1.92, 36]} />
          <meshStandardMaterial color="#eab308" emissive="#f59e0b" emissiveIntensity={1.4} side={THREE.DoubleSide} />
        </mesh>
        <mesh ref={ringRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.21, 0]}>
          <ringGeometry args={[2.25, 2.27, 36]} />
          <meshStandardMaterial color={accentColor} emissive={accentColor} emissiveIntensity={0.7} metalness={0.7} roughness={0.3} side={THREE.DoubleSide} />
        </mesh>
      </group>
    </Float>
  );
}

function SmartScrollVideo({
  src,
  className = '',
  loop = false,
}: {
  src: string;
  className?: string;
  loop?: boolean;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const playedOnceRef = useRef(false);

  useEffect(() => {
    playedOnceRef.current = false;
    const el = videoRef.current;
    if (!el) return;

    const handleEnded = () => {
      if (!loop) {
        playedOnceRef.current = true;
        el.pause();
      }
    };

    el.addEventListener('ended', handleEnded);

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting && (loop || (!playedOnceRef.current && !el.ended))) {
            el.play().catch(() => {});
          } else if (!entry.isIntersecting && !el.paused) {
            el.pause();
          }
        });
      },
      { threshold: 0.15 }
    );

    observer.observe(el);
    return () => {
      observer.disconnect();
      el.removeEventListener('ended', handleEnded);
      el.pause();
    };
  }, [src, loop]);

  return <video ref={videoRef} src={src} loop={loop} muted playsInline preload="metadata" className={className} />;
}

export function App() {
  const pageRef = useRef<HTMLDivElement>(null);
  const [onAdminRoute, setOnAdminRoute] = useState<boolean>(() => isAdminPath());
  const [isAdminAuthed, setIsAdminAuthed] = useState<boolean>(() => Boolean(sessionStorage.getItem('apex_admin_token')));
  const [passwordInput, setPasswordInput] = useState('');
  const [loginError, setLoginError] = useState('');
  const [cars, setCars] = useState<CarItem[]>(DEFAULT_CARS);
  const [selectedCar, setSelectedCar] = useState<CarItem>(DEFAULT_CARS[0]);
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [loadingBookings, setLoadingBookings] = useState(false);
  const [navVisible, setNavVisible] = useState(true);
  const [formData, setFormData] = useState({
    customer_name: '',
    customer_email: '',
    customer_phone: '',
    pickup_location: 'Dubai International Airport (DXB)',
    dropoff_location: 'Downtown Dubai',
    start_date: '2026-12-15',
    end_date: '2026-12-18',
    notes: '',
  });
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function getAdminHeaders(): HeadersInit {
    const token = sessionStorage.getItem('apex_admin_token') || '';
    return {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
  }

  function navigateTo(targetPath: string) {
    window.history.pushState({}, '', targetPath);
    setOnAdminRoute(isAdminPath());
  }

  useEffect(() => {
    const syncRoute = () => setOnAdminRoute(isAdminPath());
    window.addEventListener('popstate', syncRoute);
    window.addEventListener('hashchange', syncRoute);
    return () => {
      window.removeEventListener('popstate', syncRoute);
      window.removeEventListener('hashchange', syncRoute);
    };
  }, []);

  async function fetchBookings() {
    const token = sessionStorage.getItem('apex_admin_token');
    if (!token) return;

    setLoadingBookings(true);
    try {
      const res = await fetch(`${API_BASE}/api/bookings`, {
        headers: getAdminHeaders(),
      });
      if (res.status === 401) {
        sessionStorage.removeItem('apex_admin_token');
        setIsAdminAuthed(false);
        return;
      }
      if (!res.ok) throw new Error('Failed to load bookings');
      const data = await res.json();
      setBookings(Array.isArray(data) ? data : Array.isArray(data.bookings) ? data.bookings : []);
    } catch {
      // Keep current list
    } finally {
      setLoadingBookings(false);
    }
  }

  useEffect(() => {
    let lastScrollY = window.scrollY;
    let idleTimer: number | undefined;
    let currentVisible = true;

    const updateNav = (next: boolean) => {
      if (next !== currentVisible) {
        currentVisible = next;
        setNavVisible(next);
      }
    };

    const handleScroll = () => {
      const currentY = window.scrollY;
      if (currentY <= 30) {
        updateNav(true);
      } else if (currentY > lastScrollY + 6) {
        updateNav(false);
      }
      lastScrollY = currentY;
      window.clearTimeout(idleTimer);
      idleTimer = window.setTimeout(() => updateNav(true), 450);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleScroll);
      window.clearTimeout(idleTimer);
    };
  }, []);

  useEffect(() => {
    fetch(`${API_BASE}/api/cars`)
      .then((res) => (res.ok ? res.json() : Promise.reject()))
      .then((data) => {
        if (Array.isArray(data.cars) && data.cars.length > 0) {
          const normalized = data.cars.map((car: CarItem) => ({
            ...car,
            model_3d_url: resolveCarModelUrl(car),
          }));
          setCars(normalized);
          setSelectedCar(normalized[0]);
        }
      })
      .catch(() => {});

    if (sessionStorage.getItem('apex_admin_token')) {
      fetchBookings();
    }
  }, []);

  useEffect(() => {
    if (onAdminRoute && isAdminAuthed) fetchBookings();
  }, [onAdminRoute, isAdminAuthed]);

  const accentMap: Record<string, string> = {
    'bugatti-chiron-super-sport': '#38bdf8',
    'bentley-continental-gt-speed': '#f59e0b',
    'porsche-911-gt3-rs': '#f43f5e',
  };
  const currentAccent = accentMap[selectedCar.slug] || '#38bdf8';
  const activeModelUrl = resolveCarModelUrl(selectedCar);

  async function handleAdminLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoginError('');
    try {
      const res = await fetch(`${API_BASE}/api/admin/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: passwordInput }),
      });
      const data = await res.json();
      if (!res.ok || !data.token) {
        setLoginError(data.error || 'Incorrect password! Please try again.');
        return;
      }
      sessionStorage.setItem('apex_admin_token', data.token);
      setIsAdminAuthed(true);
      setPasswordInput('');
    } catch {
      setLoginError('Cannot reach authentication server.');
    }
  }

  function handleAdminLogout() {
    setIsAdminAuthed(false);
    sessionStorage.removeItem('apex_admin_token');
    navigateTo('/');
  }

  async function handleBookingSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch(`${API_BASE}/api/bookings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ car_id: selectedCar.id, ...formData }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Booking failed');

      const created: BookingItem = data.booking || {
        id: String(Date.now()),
        car_name: selectedCar.name,
        ...formData,
        status: 'pending',
      };
      setBookings((prev) => [created, ...prev]);
      setFeedback({
        type: 'success',
        message: `Reservation request created for ${selectedCar.name}${data.booking?.total_amount ? ` (Total: $${data.booking.total_amount})` : ''}.`,
      });
      fetchBookings();
    } catch (err: any) {
      setFeedback({ type: 'error', message: err.message || 'Could not connect to backend server on :5000.' });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleConfirmAndWhatsApp(booking: BookingItem, carName: string) {
    setBookings((prev) => prev.map((b) => (b.id === booking.id ? { ...b, status: 'confirmed' } : b)));
    try {
      await fetch(`${API_BASE}/api/bookings/${booking.id}/status`, {
        method: 'PATCH',
        headers: getAdminHeaders(),
        body: JSON.stringify({ status: 'confirmed' }),
      });
    } catch {}
    window.open(buildWhatsAppConfirmUrl(booking, carName), '_blank', 'noopener,noreferrer');
  }

  async function handleCancelBooking(bookingId: string) {
    setBookings((prev) => prev.map((b) => (b.id === bookingId ? { ...b, status: 'cancelled' } : b)));
    try {
      await fetch(`${API_BASE}/api/bookings/${bookingId}/status`, {
        method: 'PATCH',
        headers: getAdminHeaders(),
        body: JSON.stringify({ status: 'cancelled' }),
      });
    } catch {}
  }

  async function handleDeleteBooking(bookingId: string) {
    setBookings((prev) => prev.filter((b) => b.id !== bookingId));
    try {
      await fetch(`${API_BASE}/api/bookings/${bookingId}`, {
        method: 'DELETE',
        headers: getAdminHeaders(),
      });
    } catch {}
  }

  const totalRevenue = bookings.reduce((sum, item) => sum + Number(item.total_amount || 0), 0);
  const confirmedCount = bookings.filter((b) => (b.status || '').toLowerCase() === 'confirmed').length;

  if (onAdminRoute) {
    return (
      <div ref={pageRef} className="min-h-screen bg-[#06070a] text-white selection:bg-amber-500/30">
        {!isAdminAuthed ? (
          <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6 py-12">
            <div className="rounded-3xl border border-white/15 bg-white/[0.03] p-8 shadow-[0_20px_60px_rgba(0,0,0,0.75)] space-y-6">
              <div className="space-y-2 text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-amber-400/30 bg-amber-400/15 text-amber-400">
                  <Lock className="h-5 w-5" />
                </div>
                <div className="text-[11px] font-bold tracking-[0.24em] text-amber-400 uppercase">Private Admin Portal</div>
                <h1 className="text-2xl font-black uppercase">Admin Login</h1>
                <p className="text-xs text-zinc-400">Enter your password to view bookings and send WhatsApp confirmations.</p>
              </div>
              <form onSubmit={handleAdminLogin} className="space-y-4">
                <input
                  type="password"
                  required
                  placeholder="Enter Admin Password"
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  className="w-full rounded-xl border border-white/15 bg-black/60 px-4 py-3 text-sm text-white placeholder:text-zinc-500 outline-none focus:border-amber-400"
                />
                {loginError && (
                  <div className="flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>{loginError}</span>
                  </div>
                )}
                <button type="submit" className="w-full rounded-xl bg-amber-400 py-3 text-xs font-extrabold tracking-[0.2em] text-black uppercase hover:bg-amber-300 transition">
                  Unlock Admin Panel
                </button>
              </form>
              <div className="flex items-center justify-between border-t border-white/10 pt-4 text-[11px] text-zinc-500">
                <span>Protected Session</span>
                <button type="button" onClick={() => navigateTo('/')} className="inline-flex items-center gap-1 text-zinc-300 hover:text-white transition">
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Client Site</span>
                </button>
              </div>
            </div>
          </main>
        ) : (
          <main className="mx-auto max-w-7xl px-6 py-10 space-y-8">
            <div className="flex flex-col justify-between gap-4 border-b border-white/10 pb-6 sm:flex-row sm:items-center">
              <div>
                <div className="text-xs font-bold tracking-[0.22em] text-amber-400 uppercase">APEX ATELIER • ADMIN DESK</div>
                <h1 className="mt-1 text-3xl font-black tracking-tight uppercase sm:text-5xl">Bookings & Reservations</h1>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <button type="button" onClick={fetchBookings} disabled={loadingBookings} className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/5 px-4 py-2.5 text-xs font-bold tracking-wider uppercase hover:bg-white/10 transition">
                  <RefreshCw className={`h-4 w-4 ${loadingBookings ? 'animate-spin' : ''}`} />
                  <span>{loadingBookings ? 'Refreshing...' : 'Refresh'}</span>
                </button>
                <button type="button" onClick={() => navigateTo('/')} className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/5 px-4 py-2.5 text-xs font-bold tracking-wider uppercase hover:bg-white/10 transition">
                  <ArrowLeft className="h-4 w-4" />
                  <span>Client View</span>
                </button>
                <button type="button" onClick={handleAdminLogout} className="inline-flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs font-bold tracking-wider text-rose-300 uppercase hover:bg-rose-500/20 transition">
                  <LogOut className="h-4 w-4" />
                  <span>Logout</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
                <div className="text-xs tracking-widest text-zinc-400 uppercase">Total Bookings</div>
                <div className="mt-2 text-3xl font-black text-white">{bookings.length}</div>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
                <div className="text-xs tracking-widest text-zinc-400 uppercase">Confirmed</div>
                <div className="mt-2 text-3xl font-black text-emerald-400">{confirmedCount}</div>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
                <div className="text-xs tracking-widest text-zinc-400 uppercase">Total Booking Value</div>
                <div className="mt-2 text-3xl font-black text-sky-400">${totalRevenue.toLocaleString()}</div>
              </div>
            </div>

            {bookings.length === 0 ? (
              <div className="rounded-3xl border border-white/10 bg-white/[0.02] p-12 text-center space-y-2">
                <p className="text-base font-semibold text-zinc-300">No bookings recorded yet.</p>
                <p className="text-xs text-zinc-500">Submit a booking from the client website or click Refresh.</p>
              </div>
            ) : (
              <div className="space-y-4">
                {bookings.map((b, index) => {
                  const currentStatus = (b.status || 'pending').toLowerCase();
                  const matchedCarName = b.car_name || cars.find((c) => c.id === b.car_id)?.name || selectedCar.name;
                  return (
                    <div key={b.id || index} className="rounded-2xl border border-white/15 bg-white/[0.03] p-6 transition hover:border-white/25">
                      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2.5">
                            <span className="text-xs font-bold tracking-widest text-sky-400 uppercase">#{index + 1} • {matchedCarName}</span>
                            <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold tracking-wider uppercase ${
                              currentStatus === 'confirmed'
                                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                                : currentStatus === 'cancelled'
                                ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                                : 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                            }`}>
                              {currentStatus}
                            </span>
                            {b.total_amount !== undefined && (
                              <span className="rounded-full bg-sky-500/15 px-2.5 py-0.5 text-xs font-extrabold text-sky-300">${Number(b.total_amount).toLocaleString()}</span>
                            )}
                          </div>
                          <div className="text-lg font-extrabold text-white">{b.customer_name}</div>
                          <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-zinc-400">
                            <span>Email: <strong className="text-zinc-200">{b.customer_email}</strong></span>
                            <span>WhatsApp: <strong className="text-emerald-300">{b.customer_phone}</strong></span>
                            <span>Dates: <strong className="text-zinc-200">{b.start_date} → {b.end_date}</strong></span>
                          </div>
                          <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-zinc-400">
                            <span>Pickup: <strong className="text-zinc-200">{b.pickup_location}</strong></span>
                            <span>Drop-off: <strong className="text-zinc-200">{b.dropoff_location}</strong></span>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <button type="button" onClick={() => handleConfirmAndWhatsApp(b, matchedCarName)} className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3.5 py-2 text-xs font-extrabold text-black hover:bg-emerald-400 transition">
                            <MessageCircle className="h-3.5 w-3.5" />
                            <span>Confirm & Send WhatsApp</span>
                          </button>
                          <button type="button" onClick={() => handleCancelBooking(b.id)} className="rounded-lg border border-amber-500/40 bg-amber-500/15 px-3 py-2 text-xs font-bold text-amber-300 hover:bg-amber-500/25 transition">
                            Cancel
                          </button>
                          <button type="button" onClick={() => handleDeleteBooking(b.id)} className="inline-flex items-center gap-1 rounded-lg border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-xs font-bold text-rose-300 hover:bg-rose-500/25 transition">
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>Delete</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </main>
        )}
      </div>
    );
  }

  return (
    <div ref={pageRef} className="min-h-screen bg-[#06070a] text-white selection:bg-sky-500/30">
      <header className={`fixed top-4 left-1/2 z-40 w-[94%] max-w-6xl -translate-x-1/2 transition-transform duration-300 ease-out will-change-transform ${navVisible ? 'translate-y-0 opacity-100 pointer-events-auto' : '-translate-y-24 opacity-0 pointer-events-none'}`}>
        <div className="flex items-center justify-between gap-3 rounded-full border border-white/15 bg-[#090c12]/85 px-6 py-3 shadow-[0_12px_40px_rgba(0,0,0,0.65)]">
          <a href="#hero-video" className="flex items-center gap-3">
            <span className="h-2.5 w-2.5 rounded-full bg-sky-400" />
            <span className="text-xs font-extrabold tracking-[0.3em] text-white uppercase sm:text-sm">APEX ATELIER</span>
          </a>
          <nav className="hidden items-center gap-8 text-[11px] font-semibold tracking-[0.24em] text-zinc-300 uppercase md:flex">
            <a href="#hero-video" className="hover:text-sky-400 transition-colors">Motion</a>
            <a href="#stage" className="hover:text-sky-400 transition-colors">3D Stage</a>
            <a href="#fleet-reserve" className="hover:text-sky-400 transition-colors">Reserve</a>
          </nav>
          <a href="#fleet-reserve" className="rounded-full bg-sky-400 px-4 py-2 text-[11px] font-extrabold tracking-[0.18em] text-black uppercase hover:bg-sky-300 transition">
            Book Now
          </a>
        </div>
      </header>

      <section id="hero-video" className="relative flex h-screen w-full items-end overflow-hidden">
        <SmartScrollVideo src="/videos/video_1.mp4" loop className="absolute inset-0 h-full w-full object-cover object-center opacity-90" />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#06070a]/75 via-[#06070a]/15 to-transparent" />
        <div className="relative z-10 mx-auto w-full max-w-7xl px-6 pb-16 pt-28">
          <div className="max-w-2xl space-y-5">
            <div className="inline-flex items-center gap-2 text-xs font-semibold tracking-[0.22em] text-sky-300 uppercase">
              <Sparkles className="h-3.5 w-3.5" /> Private Exotic Fleet
            </div>
            <h1 className="text-5xl font-black tracking-tight uppercase sm:text-7xl leading-[0.95]">
              Command <span className="text-zinc-300">The</span> Night
            </h1>
            <p className="max-w-xl text-sm leading-relaxed text-zinc-100 sm:text-base">
              Curated hypercars, grand tourers, and track machines with direct concierge delivery, live date conflict checks, and full booking management.
            </p>
            <div className="flex flex-wrap items-center gap-4 pt-2">
              <a href="#fleet-reserve" className="rounded-xl bg-sky-400 px-6 py-3 text-xs font-extrabold tracking-[0.2em] text-black uppercase hover:bg-sky-300 transition">
                Reserve Fleet
              </a>
              <a href="#stage" className="px-4 py-3 text-xs font-bold tracking-[0.2em] text-white uppercase underline underline-offset-8 decoration-white/60 hover:decoration-sky-400 transition">
                Explore 3D Stage
              </a>
            </div>
          </div>
        </div>
      </section>

      <section id="stage" className="relative min-h-screen overflow-hidden py-20">
        <img src="/images/stage_bg.jpg" alt="3D Stage Backdrop" loading="lazy" className="absolute inset-0 h-full w-full object-cover object-center opacity-75" />
        <div className="pointer-events-none absolute inset-0 bg-[#06070a]/45" />
        <div className="relative z-10 mx-auto grid max-w-7xl grid-cols-1 items-center gap-10 px-6 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-5">
            <div className="inline-flex items-center gap-2 text-xs font-bold tracking-[0.22em] text-sky-300 uppercase">
              <CarFront className="h-3.5 w-3.5" /> Interactive 3D Stage
            </div>
            <h2 className="text-4xl font-black tracking-tight uppercase sm:text-5xl leading-[1]">
              Select Your <span className="text-zinc-300">Machine</span>
            </h2>
            <p className="text-sm leading-relaxed text-zinc-100">
              Switch vehicles to update telemetry specs, stage accent lighting, and reservation pricing.
            </p>
            <div className="flex flex-wrap gap-4 pt-2">
              {cars.map((car) => {
                const active = car.id === selectedCar.id;
                return (
                  <button
                    key={car.id}
                    type="button"
                    onClick={() => setSelectedCar(car)}
                    className={`border-b-2 pb-2 pr-3 text-left text-xs transition ${
                      active ? 'border-sky-400 text-white font-extrabold' : 'border-white/25 text-zinc-200 hover:border-white hover:text-white'
                    }`}
                  >
                    <div className="font-bold tracking-wide uppercase">{car.name}</div>
                    <div className="text-[11px] text-zinc-300">${car.daily_rate}/day • {car.horsepower} HP</div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="relative h-[420px] lg:col-span-7 sm:h-[480px]">
            <div className="pointer-events-none absolute top-3 left-2 z-10 flex items-center gap-2 text-xs font-semibold tracking-[0.2em] text-zinc-200 uppercase">
              <CarFront className="h-4 w-4 text-sky-400" />
              <span>{selectedCar.brand} • {selectedCar.category} • {selectedCar.name}</span>
            </div>
            <Canvas camera={{ position: [4.6, 2.0, 4.6], fov: 36 }} dpr={[1, 1]} gl={{ alpha: true, antialias: false, powerPreference: 'high-performance' }}>
              <ambientLight intensity={0.65} />
              <directionalLight position={[5, 8, 5]} intensity={2.2} color="#ffffff" />
              <pointLight position={[-4, 2, -3]} intensity={2.4} color={currentAccent} />
              <StudioTurntableRing accentColor={currentAccent} />
              <CanvasErrorBoundary fallback={null}>
                <React.Suspense fallback={null}>
                  <GlbCarModel key={activeModelUrl} url={activeModelUrl} />
                </React.Suspense>
              </CanvasErrorBoundary>
              <OrbitControls enableZoom={false} enablePan={false} minPolarAngle={0.8} maxPolarAngle={1.45} />
            </Canvas>
          </div>
        </div>
      </section>

      <section id="fleet-reserve" className="relative min-h-screen overflow-hidden py-20">
        <img src="/images/reserve_bg.jpg" alt="Fleet Reservation Backdrop" loading="lazy" className="absolute inset-0 h-full w-full object-cover object-center opacity-75" />
        <div className="pointer-events-none absolute inset-0 bg-[#06070a]/45" />
        <div className="relative z-10 mx-auto max-w-7xl space-y-14 px-6">
          <div className="grid grid-cols-2 gap-6 border-b border-white/20 pb-8 sm:grid-cols-4">
            <div>
              <div className="text-xs tracking-widest text-zinc-200 uppercase">0–100 km/h</div>
              <div className="mt-1 text-3xl font-black">{selectedCar.zero_to_hundred}</div>
            </div>
            <div>
              <div className="text-xs tracking-widest text-zinc-200 uppercase">Top Speed</div>
              <div className="mt-1 text-3xl font-black">{selectedCar.top_speed}</div>
            </div>
            <div>
              <div className="text-xs tracking-widest text-zinc-200 uppercase">Output</div>
              <div className="mt-1 text-3xl font-black">{selectedCar.horsepower} HP</div>
            </div>
            <div>
              <div className="text-xs tracking-widest text-zinc-200 uppercase">Daily Rate</div>
              <div className="mt-1 text-3xl font-black text-sky-400">${selectedCar.daily_rate}</div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-5">
              <div className="inline-flex items-center gap-2 text-xs font-bold tracking-[0.22em] text-sky-300 uppercase">
                <Calendar className="h-4 w-4" /> Instant Reservation
              </div>
              <h2 className="text-3xl font-black uppercase sm:text-4xl">Reserve {selectedCar.name}</h2>
              <p className="text-sm text-zinc-100">
                Submit dates and pickup/drop-off points. Backend checks availability automatically and calculates total rental cost.
              </p>
              <div className="flex items-center gap-2 text-xs text-zinc-200 pt-2">
                <ShieldCheck className="h-4 w-4 text-emerald-400" />
                <span>Security Deposit: ${selectedCar.security_deposit} • {selectedCar.transmission}</span>
              </div>
            </div>

            <form onSubmit={handleBookingSubmit} className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-7">
              <input type="text" required placeholder="Full Name" value={formData.customer_name} onChange={(e) => setFormData({ ...formData, customer_name: e.target.value })} className="border-b border-white/40 bg-black/40 px-3 py-3 text-sm text-white placeholder:text-zinc-300 outline-none focus:border-sky-400" />
              <input type="email" required placeholder="Email Address" value={formData.customer_email} onChange={(e) => setFormData({ ...formData, customer_email: e.target.value })} className="border-b border-white/40 bg-black/40 px-3 py-3 text-sm text-white placeholder:text-zinc-300 outline-none focus:border-sky-400" />
              <input type="tel" required placeholder="WhatsApp Number (e.g. 03001234567)" value={formData.customer_phone} onChange={(e) => setFormData({ ...formData, customer_phone: e.target.value })} className="border-b border-white/40 bg-black/40 px-3 py-3 text-sm text-white placeholder:text-zinc-300 outline-none focus:border-sky-400" />
              <input type="text" required placeholder="Pickup Location" value={formData.pickup_location} onChange={(e) => setFormData({ ...formData, pickup_location: e.target.value })} className="border-b border-white/40 bg-black/40 px-3 py-3 text-sm text-white placeholder:text-zinc-300 outline-none focus:border-sky-400" />

              <div className="flex flex-col gap-1.5">
                <label className="px-1 text-[11px] font-bold tracking-[0.18em] text-sky-300 uppercase">Pick-up Date (From)</label>
                <input type="date" required value={formData.start_date} onChange={(e) => setFormData({ ...formData, start_date: e.target.value })} className="w-full border-b border-white/40 bg-black/40 px-3 py-3 text-sm text-white outline-none focus:border-sky-400" />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="px-1 text-[11px] font-bold tracking-[0.18em] text-sky-300 uppercase">Return Date (Until)</label>
                <input type="date" required value={formData.end_date} onChange={(e) => setFormData({ ...formData, end_date: e.target.value })} className="w-full border-b border-white/40 bg-black/40 px-3 py-3 text-sm text-white outline-none focus:border-sky-400" />
              </div>

              <input type="text" required placeholder="Drop-off Location" value={formData.dropoff_location} onChange={(e) => setFormData({ ...formData, dropoff_location: e.target.value })} className="border-b border-white/40 bg-black/40 px-3 py-3 text-sm text-white placeholder:text-zinc-300 outline-none focus:border-sky-400 sm:col-span-2" />

              <button type="submit" disabled={submitting} className="mt-2 rounded-xl bg-sky-400 px-6 py-3.5 text-xs font-extrabold tracking-[0.2em] text-black uppercase hover:bg-sky-300 disabled:opacity-50 transition sm:col-span-2">
                {submitting ? 'Checking Availability...' : 'Confirm Reservation Request'}
              </button>

              {feedback && (
                <div className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-xs sm:col-span-2 ${feedback.type === 'success' ? 'border-emerald-400/60 bg-black/50 text-emerald-300' : 'border-rose-400/60 bg-black/50 text-rose-300'}`}>
                  {feedback.type === 'success' ? <CheckCircle2 className="h-4 w-4 shrink-0" /> : <AlertCircle className="h-4 w-4 shrink-0" />}
                  <span>{feedback.message}</span>
                </div>
              )}
            </form>
          </div>
        </div>
      </section>
    </div>
  );
}

export default App;