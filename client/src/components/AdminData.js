import { api, saveToken, readToken, ADMIN_TOKEN } from "../api.js";
// Admin data layer. Flights, bookings, reports and accounts are stored in MySQL
// through the Express API, which checks the admin role on every request.
// Services and announcements are saved in this browser.
import { create } from "zustand";
import { flights, services, mockReports, useSiteStore, useAccountRecords, useLostFoundStore, useUserStore, getStoredReports, load, saveOrThrow, bookingSchema, validRecords, airportByCode, isDate, uid } from "./Shared.js";
import { useProfileStore } from "./Profile.js";

const ADMIN = { sub: 'admin', email: 'ghadeer@gmail.com', fullName: 'Administrator', role: 'admin', isAdmin: true, createdAt: '2026-01-01T00:00:00.000Z' };
const SESSION = 'skyassist:admin-session';
const ADMIN_KEYS = ['smart-airport:admin', 'smart-airport:bookings', 'smart-airport:reports'];
class AuthError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}
const fail = (message, status = 400) => {
  throw new AuthError(message, status);
};

// Admin edits are stored as differences from the bundled data, so flights the
// administrator never touched keep their rolling demo dates.
const catalogs = { flights, services, mockReports };
const seeds = Object.fromEntries(Object.entries(catalogs).map(([key, list]) => [key, structuredClone(list)]));
const emptyState = () => ({
  revision: 0,
  edits: { flights: {}, services: {}, mockReports: {} },
  removed: { flights: [], services: [], mockReports: [] },
  notices: [],
  accounts: []
});
const readState = () => ({ ...emptyState(), ...load('admin', {}) });
const writeState = state => saveOrThrow('admin', state);

function applyCatalog() {
  const state = readState();
  for (const [key, list] of Object.entries(catalogs)) {
    const edits = state.edits[key];
    const seedIds = new Set(seeds[key].map(r => r.id));
    const next = [...seeds[key].map(r => ({ ...r, ...edits[r.id] })), ...Object.values(edits).filter(r => !seedIds.has(r.id))];
    list.splice(0, list.length, ...next.filter(r => !state.removed[key].includes(r.id)));
  }
  useSiteStore.setState({
    flights: [...flights],
    services: services.filter(s => s.id !== 'family'),
    notices: state.notices.filter(n => n.published),
    revision: state.revision
  });
  // Photos are only held in memory, so carry them over when reloading reports.
  const images = new Map(useLostFoundStore.getState().reports.map(r => [r.id, r.imageUrl]));
  useLostFoundStore.setState({
    reports: getStoredReports().map(r => images.get(r.id) ? { ...r, imageUrl: images.get(r.id) } : r)
  });
}
async function refreshCatalog() {
  applyCatalog();
}

function rememberAccount(user) {
  if (!user?.sub) return;
  const state = readState();
  const known = state.accounts.find(a => a.id === user.sub);
  if (known && known.fullName === user.fullName) return;
  const account = { id: user.sub, email: user.email, fullName: user.fullName, createdAt: known?.createdAt ?? new Date().toISOString() };
  try {
    writeState({ ...state, accounts: [...state.accounts.filter(a => a.id !== user.sub), account] });
  } catch {/* storage unavailable */}
}

const readBookings = () => validRecords(load('bookings', []), bookingSchema);
function allReports() {
  const images = new Map(useLostFoundStore.getState().reports.map(r => [r.id, r.imageUrl]));
  return [...getStoredReports(), ...mockReports].map(r => ({ ...r, imageUrl: images.get(r.id) ?? r.imageUrl }));
}

const text = (value, label, max) => {
  const clean = String(value ?? '').trim();
  if (!clean) fail(`${label} is required.`);
  if (clean.length > max) fail(`${label} is too long.`);
  return clean;
};
const number = (value, label) => {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) fail(`${label} must be zero or more.`);
  return n;
};
function buildFlight(patch, previous) {
  if (!isDate(patch.date)) fail('Enter a valid date.');
  if (!patch.cabinClasses?.length) fail('Select at least one cabin class.');
  const legs = patch.legs.map((leg, i) => {
    const from = String(leg.from).trim().toUpperCase();
    const to = String(leg.to).trim().toUpperCase();
    for (const code of [from, to]) if (!airportByCode(code)) fail(`Segment ${i + 1}: "${code}" is not an airport this site knows.`);
    if (from === to) fail(`Segment ${i + 1}: departure and arrival must differ.`);
    if (i && from !== String(patch.legs[i - 1].to).trim().toUpperCase()) fail(`Segment ${i + 1} must start where segment ${i} ends.`);
    if (!leg.departTime || !leg.arriveTime) fail(`Segment ${i + 1}: enter both times.`);
    if (!(Number(leg.durationMin) > 0)) fail(`Segment ${i + 1}: enter the flight duration.`);
    const last = i === patch.legs.length - 1;
    const stop = airportByCode(to);
    const next = { ...leg, from, to, durationMin: Number(leg.durationMin), aircraft: text(leg.aircraft, 'Aircraft', 100) };
    if (last) {
      delete next.layoverAirport;
      delete next.layoverCity;
      delete next.layoverMin;
    } else {
      if (!(Number(leg.layoverMin) > 0)) fail(`Segment ${i + 1}: enter the connection wait.`);
      Object.assign(next, { layoverAirport: to, layoverCity: stop.city, layoverMin: Number(leg.layoverMin) });
    }
    return next;
  });
  const stops = legs.length - 1;
  return {
    amenities: { wifi: false, entertainment: false, power: false, meals: false, accessible: false },
    ...previous,
    ...patch,
    flightNumber: text(patch.flightNumber, 'Flight number', 20),
    airlineCode: text(patch.airlineCode, 'Airline code', 3).toUpperCase(),
    price: number(patch.price, 'Price'),
    legs,
    origin: legs[0].from,
    destination: legs.at(-1).to,
    departTime: legs[0].departTime,
    arriveTime: legs.at(-1).arriveTime,
    durationMin: legs.reduce((sum, l) => sum + l.durationMin + (l.layoverMin || 0), 0),
    aircraft: legs[0].aircraft,
    stops,
    stopLabels: stops ? [`${stops} Stop${stops > 1 ? 's' : ''} · ${legs.slice(0, -1).map(l => l.to).join(', ')}`] : ['Direct']
  };
}
function buildService(patch, previous) {
  return {
    ...previous,
    ...patch,
    title: text(patch.title, 'Service name', 100),
    description: text(patch.description, 'Description', 1000),
    location: text(patch.location, 'Location', 200),
    hours: text(patch.hours, 'Opening hours', 200)
  };
}

// Writes one add/edit/delete and returns the label of the change.
async function change(state, kind, id, body, method) {
  const remove = method === 'DELETE';
  if (kind === 'flights' || kind === 'services') {
    const previous = catalogs[kind].find(r => r.id === id);
    if (id !== 'new' && !previous) fail('Record not found.', 404);
    if (remove) {
      if (kind === 'flights' && readBookings().some(b => b.flightId === id)) fail('This flight has bookings. Set its status to Cancelled instead.');
      delete state.edits[kind][id];
      state.removed[kind].push(id);
      return;
    }
    const recordId = id === 'new' ? uid(kind === 'flights' ? 'flight' : 'service') : id;
    const build = kind === 'flights' ? buildFlight : buildService;
    const record = { ...build(body.patch, previous), id: recordId };
    const seed = seeds[kind].find(r => r.id === recordId);
    // An unchanged date keeps following the rolling demo date.
    if (kind === 'flights' && seed?.date === record.date) delete record.date;
    state.edits[kind][recordId] = record;
    return;
  }
  if (kind === 'notices') {
    const rest = state.notices.filter(n => n.id !== id);
    if (remove) state.notices = rest;
    else {
      const notice = {
        id: id === 'new' ? uid('notice') : id,
        title: text(body.patch.title, 'Title', 100),
        message: text(body.patch.message, 'Message', 600),
        level: body.patch.level,
        published: Boolean(body.patch.published)
      };
      state.notices = [notice, ...rest];
    }
    return;
  }
  if (kind === 'bookings') {
    const all = readBookings();
    if (!all.some(b => b.id === id)) fail('Record not found.', 404);
    saveOrThrow('bookings', remove ? all.filter(b => b.id !== id) : all.map(b => b.id === id ? { ...b, status: body.patch.status } : b));
    return;
  }
  if (kind === 'reports') {
    const own = getStoredReports();
    if (own.some(r => r.id === id)) {
      saveOrThrow('reports', remove ? own.filter(r => r.id !== id) : own.map(r => r.id === id ? { ...r, status: body.patch.status } : r));
      return;
    }
    const sample = mockReports.find(r => r.id === id);
    if (!sample) fail('Record not found.', 404);
    if (remove) state.removed.mockReports.push(id);
    else state.edits.mockReports[id] = { ...sample, status: body.patch.status };
    return;
  }
  if (kind === 'users' && remove) {
    if (id === ADMIN.sub) fail('The active administrator cannot delete their own account.');
    const account = state.accounts.find(a => a.id === id);
    if (!account) fail('Record not found.', 404);
    if (body.confirmation?.trim().toLowerCase() !== account.email.toLowerCase()) fail('The email does not match.');
    const key = account.email.toLowerCase();
    state.accounts = state.accounts.filter(a => a.id !== id);
    saveOrThrow('bookings', readBookings().filter(b => b.ownerSub !== id));
    saveOrThrow('reports', getStoredReports().filter(r => r.ownerSub !== id));
    useUserStore.setState(s => {
      const names = { ...s.names };
      delete names[key];
      return { names, user: s.user?.sub === id ? null : s.user };
    });
    useProfileStore.setState(s => {
      const profiles = { ...s.profiles };
      delete profiles[key];
      return { profiles };
    });
    return;
  }
  fail('This action is not available.', 404);
}

async function adminRequest(path, body, method = body === undefined ? 'GET' : 'POST') {
  if (!useAdminStore.getState().user) fail('Sign in as administrator.', 401);
  const [, kind, rawId] = path.split('/');
  const state = readState();
  if (kind === 'workspace') {
    applyCatalog();
    const [serverFlights, serverBookings, serverReports, serverUsers] = await Promise.all([
      api.get('/flights').then(res => res.data),
      api.get('/bookings').then(res => res.data),
      api.get('/reports').then(res => res.data),
      api.get('/admin/users').then(res => res.data)
    ]);
    flights.splice(0, flights.length, ...serverFlights);
    useSiteStore.setState({ flights: [...serverFlights] });
    useAccountRecords.setState({ bookings: serverBookings, reports: serverReports });
    return {
      revision: state.revision,
      flights: serverFlights,
      services: services.filter(s => s.id !== 'family'),
      notices: state.notices,
      bookings: serverBookings,
      reports: serverReports,
      users: serverUsers.map(u => ({ ...u, sub: String(u.id) }))
    };
  }
  if (body.revision !== state.revision) fail('The data changed. Refresh before saving.', 409);
  const id = rawId && decodeURIComponent(rawId);

  // Persistent records are managed by the Express/MySQL backend.
  if (kind === 'users') {
    await api.delete(`/admin/users/${encodeURIComponent(id)}`);
    return { ok: true };
  }
  if (['flights', 'bookings', 'reports'].includes(kind)) {
    const collection = kind;
    if (method === 'DELETE') {
      await api.delete(`/${collection}/${encodeURIComponent(id)}`);
    } else {
      let record;
      if (kind === 'flights') {
        const previous = flights.find(f => f.id === id);
        record = { ...buildFlight(body.patch, previous), id: id === 'new' ? uid('flight') : id };
      } else if (kind === 'bookings') {
        const previous = readBookings().find(b => b.id === id);
        record = { ...previous, status: body.patch.status };
      } else {
        const previous = allReports().find(r => r.id === id);
        record = { ...previous, status: body.patch.status };
      }
      if (id === 'new' && kind === 'flights') {
        await api.post('/flights', record);
      } else {
        await api.put(`/${collection}/${encodeURIComponent(id)}`, record);
      }
    }
    if (kind === 'flights') {
      const data = await api.get('/flights').then(res => res.data);
      flights.splice(0, flights.length, ...data);
      useSiteStore.setState({ flights: [...data] });
    }
    if (kind === 'bookings') useAccountRecords.setState({ bookings: await api.get('/bookings').then(res => res.data) });
    if (kind === 'reports') useAccountRecords.setState({ reports: await api.get('/reports').then(res => res.data) });
    state.revision += 1;
    writeState(state);
    return { ok: true };
  }

  await change(state, kind, id, body, method);
  state.revision += 1;
  writeState(state);
  applyCatalog();
  return { ok: true };
}

const readSession = () => {
  try {
    return readToken(ADMIN_TOKEN) ? JSON.parse(localStorage.getItem(SESSION)) : null;
  } catch {
    return null;
  }
};
const useAdminStore = create(set => ({
  user: readSession(),
  login: async (email, password, remember) => {
    const result = await api.post('/login', { username: email, password }).then(res => res.data);
    if (result.role !== 'admin') fail('This account does not have administrator access.', 403);
    // Authorization: the server checks the token and role before opening the dashboard
    await api.get('/dashboard', { headers: { Authorization: `Bearer ${result.token}` } });
    const admin = { ...ADMIN, sub: String(result.id), email: result.username };
    saveToken(ADMIN_TOKEN, result.token, remember);
    localStorage.setItem(SESSION, JSON.stringify(admin));
    set({ user: admin });
  },
  logout: () => {
    api.post('/logout').catch(() => {}).finally(() => {
      saveToken(ADMIN_TOKEN, null);
      localStorage.removeItem(SESSION);
      set({ user: null });
    });
  }
}));
window.addEventListener('session-ended', event => {
  if (event.detail.admin) useAdminStore.setState({ user: null });
});

applyCatalog();
rememberAccount(useUserStore.getState().user);
useUserStore.subscribe(state => rememberAccount(state.user));
window.addEventListener('storage', event => {
  if (ADMIN_KEYS.includes(event.key)) applyCatalog();
  if (event.key === 'pure-preferences') void useUserStore.persist.rehydrate();
});

export { adminRequest, refreshCatalog, useAdminStore, AuthError, ADMIN_KEYS };
