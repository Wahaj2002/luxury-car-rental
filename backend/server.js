import express from 'express';
import cors from 'cors';
import crypto from 'crypto';
import dotenv from 'dotenv';
import rateLimit from 'express-rate-limit';
import { createClient } from '@supabase/supabase-js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'apexadmin123';
const ADMIN_TOKEN_SECRET = process.env.ADMIN_TOKEN_SECRET || 'change-this-secret-key';
const ALLOWED_ORIGIN = process.env.CORS_ORIGIN || 'http://localhost:5173';

app.use(
  cors({
    origin: (origin, cb) => {
      if (!origin || origin === ALLOWED_ORIGIN) return cb(null, true);
      return cb(new Error('Not allowed by CORS'));
    },
    credentials: true,
  })
);
app.use(express.json({ limit: '50kb' }));

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests, please try again later.' },
});

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many login attempts. Try again in 15 minutes.' },
});

app.use('/api', apiLimiter);

// Optional Supabase client (works even before .env keys are added using fallback fleet)
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY;
const supabase = supabaseUrl && supabaseKey ? createClient(supabaseUrl, supabaseKey) : null;

const fallbackCars = [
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
    featured: true,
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
    featured: true,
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
    featured: true,
  },
];

const memoryBookings = [];
const memoryInquiries = [];

function signToken(payloadObj) {
  const payload = Buffer.from(JSON.stringify(payloadObj)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', ADMIN_TOKEN_SECRET)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function verifyToken(token) {
  if (!token || typeof token !== 'string' || !token.includes('.')) return null;
  const [payload, sig] = token.split('.');
  const expected = crypto
    .createHmac('sha256', ADMIN_TOKEN_SECRET)
    .update(payload)
    .digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!data.exp || Date.now() > data.exp) return null;
    return data;
  } catch {
    return null;
  }
}

function requireAdmin(req, res, next) {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const verified = verifyToken(token);
  if (!verified || verified.role !== 'admin') {
    return res.status(401).json({ error: 'Unauthorized: Admin access required.' });
  }
  next();
}

function calculateDays(startDate, endDate) {
  const start = new Date(startDate);
  const end = new Date(endDate);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return 0;
  const diffMs = end.getTime() - start.getTime();
  const days = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
  return days > 0 ? days : 0;
}

function datesOverlap(startA, endA, startB, endB) {
  return new Date(startA) < new Date(endB) && new Date(endA) > new Date(startB);
}

app.post('/api/admin/login', loginLimiter, (req, res) => {
  const { password } = req.body || {};
  if (typeof password !== 'string' || password !== ADMIN_PASSWORD) {
    return res.status(401).json({ error: 'Invalid admin password.' });
  }
  const token = signToken({
    role: 'admin',
    exp: Date.now() + 24 * 60 * 60 * 1000,
  });
  return res.json({ token });
});

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'luxury-car-rental-api',
    databaseConnected: Boolean(supabase),
  });
});

// Get all cars (optional ?category= & ?featured=true)
app.get('/api/cars', async (req, res) => {
  try {
    const { category, featured } = req.query;

    if (supabase) {
      let query = supabase.from('cars').select('*').order('created_at', { ascending: true });
      if (category && category !== 'All') query = query.eq('category', category);
      if (featured === 'true') query = query.eq('featured', true);
      const { data, error } = await query;
      if (error) throw error;
      return res.json({ cars: data });
    }

    let list = [...fallbackCars];
    if (category && category !== 'All') {
      list = list.filter((c) => c.category.toLowerCase() === String(category).toLowerCase());
    }
    if (featured === 'true') {
      list = list.filter((c) => c.featured);
    }
    return res.json({ cars: list });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to fetch cars' });
  }
});

// Create a booking with date overlap check
app.post('/api/bookings', async (req, res) => {
  try {
    const {
      car_id,
      customer_name,
      customer_email,
      customer_phone,
      pickup_location,
      dropoff_location,
      start_date,
      end_date,
      notes,
    } = req.body || {};

    const cleanName = String(customer_name || '').trim();
    const cleanEmail = String(customer_email || '').trim();
    const cleanPhone = String(customer_phone || '').trim();
    const cleanPickup = String(pickup_location || '').trim();
    const cleanDropoff = String(dropoff_location || '').trim();

    if (!car_id || !cleanName || !cleanEmail || !cleanPhone || !cleanPickup || !cleanDropoff || !start_date || !end_date) {
      return res.status(400).json({ error: 'All required booking fields must be provided.' });
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return res.status(400).json({ error: 'Please provide a valid email address.' });
    }

    if (cleanPhone.replace(/\D/g, '').length < 7) {
      return res.status(400).json({ error: 'Please provide a valid phone/WhatsApp number.' });
    }

    const totalDays = calculateDays(start_date, end_date);
    if (totalDays <= 0) {
      return res.status(400).json({ error: 'End date must be after start date.' });
    }

    if (supabase) {
      const { data: car, error: carError } = await supabase.from('cars').select('*').eq('id', car_id).single();
      if (carError || !car) return res.status(404).json({ error: 'Car not found.' });
      if (car.status !== 'available') return res.status(409).json({ error: `Car is currently ${car.status}.` });

      const { data: existingBookings, error: bookingCheckError } = await supabase
        .from('bookings')
        .select('start_date, end_date, status')
        .eq('car_id', car_id)
        .in('status', ['pending', 'confirmed', 'active']);

      if (bookingCheckError) throw bookingCheckError;

      const hasConflict = (existingBookings || []).some((b) =>
        datesOverlap(start_date, end_date, b.start_date, b.end_date)
      );
      if (hasConflict) {
        return res.status(409).json({ error: 'Selected dates conflict with an existing booking.' });
      }

      const totalAmount = totalDays * Number(car.daily_rate);
      const { data: created, error: insertError } = await supabase
        .from('bookings')
        .insert([
          {
            car_id,
            customer_name: cleanName,
            customer_email: cleanEmail,
            customer_phone: cleanPhone,
            pickup_location: cleanPickup,
            dropoff_location: cleanDropoff,
            start_date,
            end_date,
            total_days: totalDays,
            total_amount: totalAmount,
            status: 'pending',
            notes: notes ? String(notes).trim().slice(0, 500) : null,
          },
        ])
        .select()
        .single();

      if (insertError) throw insertError;
      return res.status(201).json({ booking: created });
    }

    const car = fallbackCars.find((c) => c.id === car_id);
    if (!car) return res.status(404).json({ error: 'Car not found.' });
    if (car.status !== 'available') return res.status(409).json({ error: `Car is currently ${car.status}.` });

    const conflict = memoryBookings.some(
      (b) => b.car_id === car_id && ['pending', 'confirmed', 'active'].includes(b.status) && datesOverlap(start_date, end_date, b.start_date, b.end_date)
    );
    if (conflict) {
      return res.status(409).json({ error: 'Selected dates conflict with an existing booking.' });
    }

    const booking = {
      id: `bk_${Date.now()}`,
      car_id,
      customer_name: cleanName,
      customer_email: cleanEmail,
      customer_phone: cleanPhone,
      pickup_location: cleanPickup,
      dropoff_location: cleanDropoff,
      start_date,
      end_date,
      total_days: totalDays,
      total_amount: totalDays * car.daily_rate,
      status: 'pending',
      notes: notes ? String(notes).trim().slice(0, 500) : null,
      created_at: new Date().toISOString(),
    };

    memoryBookings.push(booking);
    return res.status(201).json({ booking });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to create booking' });
  }
});

// Admin: list bookings (protected)
app.get('/api/bookings', requireAdmin, async (_req, res) => {
  try {
    if (supabase) {
      const { data, error } = await supabase
        .from('bookings')
        .select('*, cars(name, brand, daily_rate)')
        .order('created_at', { ascending: false });
      if (error) throw error;
      return res.json({ bookings: data });
    }
    return res.json({ bookings: memoryBookings });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load bookings' });
  }
});

// Admin: update booking status (protected)
app.patch('/api/bookings/:id/status', requireAdmin, async (req, res) => {
  const { status } = req.body || {};
  const allowed = ['pending', 'confirmed', 'active', 'completed', 'cancelled'];
  if (!allowed.includes(status)) {
    return res.status(400).json({ error: 'Invalid booking status.' });
  }

  if (supabase) {
    const { data, error } = await supabase
      .from('bookings')
      .update({ status })
      .eq('id', req.params.id)
      .select()
      .single();
    if (error) return res.status(500).json({ error: 'Failed to update booking status' });
    return res.json({ booking: data });
  }

  const booking = memoryBookings.find((b) => b.id === req.params.id);
  if (!booking) return res.status(404).json({ error: 'Booking not found.' });
  booking.status = status;
  return res.json({ booking });
});

// Concierge inquiry endpoint
app.post('/api/inquiries', async (req, res) => {
  const { full_name, email, phone, car_id, message } = req.body || {};
  const cleanName = String(full_name || '').trim();
  const cleanEmail = String(email || '').trim();
  const cleanMessage = String(message || '').trim();

  if (!cleanName || !cleanEmail || !cleanMessage) {
    return res.status(400).json({ error: 'Name, email, and message are required.' });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return res.status(400).json({ error: 'Please provide a valid email address.' });
  }

  if (supabase) {
    const { data, error } = await supabase
      .from('inquiries')
      .insert([{ full_name: cleanName, email: cleanEmail, phone: phone || null, car_id: car_id || null, message: cleanMessage.slice(0, 1000) }])
      .select()
      .single();
    if (error) return res.status(500).json({ error: 'Failed to submit inquiry' });
    return res.status(201).json({ inquiry: data });
  }

  const inquiry = {
    id: `inq_${Date.now()}`,
    full_name: cleanName,
    email: cleanEmail,
    phone: phone || null,
    car_id: car_id || null,
    message: cleanMessage.slice(0, 1000),
    created_at: new Date().toISOString(),
  };
  memoryInquiries.push(inquiry);
  return res.status(201).json({ inquiry });
});

app.listen(PORT, () => {
  console.log(`Backend server running on http://localhost:${PORT}`);
});