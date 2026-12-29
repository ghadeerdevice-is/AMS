import { api } from "../api.js";
import { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { CalendarDays, CircleX } from "lucide-react";
import { toast } from "sonner";
import { useUserStore, load, saveOrThrow, bookingSchema, validRecords, flights, airlineByCode, formatDuration, contrastText, Button, LinkButton, Badge, ConfirmationDialog, EmptyState, PageContainer, PageHeader } from "./Shared.js";

const KEY = 'bookings';
const readBookings = () => validRecords(load(KEY, []), bookingSchema);

function BookingCard({ booking, onCancel, onDelete }) {
  const flight = flights.find(f => f.id === booking.flightId);
  const airline = flight ? airlineByCode[flight.airlineCode] : undefined;
  const cancelled = booking.status === 'Cancelled';
  return <article className="card p-4">
      <div className="flex items-start gap-3">
        <span aria-hidden className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary text-[11px] font-bold text-on-primary" style={airline?.color ? { background: airline.color, color: contrastText(airline.color) } : undefined}>
          {flight?.airlineCode ?? '—'}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[14px] font-bold text-ink">{flight ? `${flight.origin} → ${flight.destination}` : 'Flight no longer listed'}</p>
          {flight && <p className="text-[12px] text-muted">{flight.date} · {flight.departTime} – {flight.arriveTime} · {formatDuration(flight.durationMin)}</p>}
        </div>
        <p className="text-[13px] font-bold text-ink">${booking.total}</p>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={cancelled ? 'danger' : 'neutral'} className={cancelled ? undefined : 'kind-found'}>{booking.status}</Badge>
          <span className="rounded-md bg-primary px-2 py-0.5 text-[11px] font-medium text-on-primary">{booking.cabinClass}</span>
          <Badge>{booking.passengers.length} passenger(s)</Badge>
          <span className="flex items-center gap-1 text-[11.5px] text-muted">
            <CalendarDays className="h-3.5 w-3.5" aria-hidden /> Booked {new Date(booking.createdAt).toLocaleDateString()}
          </span>
        </div>
        <div className="flex flex-wrap gap-2">
          {flight && <LinkButton to={`/flights/${flight.id}`} variant="outline" size="sm">View flight</LinkButton>}
          {!cancelled && <Button variant="outline" size="sm" className="text-danger" onClick={onCancel} icon={<CircleX className="h-3.5 w-3.5" />}>Cancel</Button>}
          <Button variant="destructive" size="sm" onClick={onDelete}>Delete</Button>
        </div>
      </div>
      <p className="mt-2 text-[11.5px] text-muted">
        Passenger: {booking.passengers.map(p => `${p.firstName} ${p.lastName}`).join(', ')}
      </p>
    </article>;
}

function BookingsPage() {
  const user = useUserStore(s => s.user);
  const [all, setAll] = useState(readBookings);
  const [pending, setPending] = useState(null);

  useEffect(() => {
    api.get('/bookings').then(res => res.data).then(data => setAll(data)).catch(error => toast.error(error.message));
  }, []);

  if (!user) return <Navigate to="/login?returnTo=%2Fbookings" replace />;

  const mine = all.filter(b => b.ownerSub === user.sub);
  const confirm = async () => {
    const { type, id } = pending;
    try {
      if (type === 'delete') {
        await api.delete(`/bookings/${id}`);
        setAll(current => current.filter(b => b.id !== id));
      } else {
        const booking = all.find(b => b.id === id);
        const updated = { ...booking, status: 'Cancelled' };
        await api.put(`/bookings/${id}`, updated);
        setAll(current => current.map(b => b.id === id ? updated : b));
      }
      toast.success(type === 'delete' ? 'Booking deleted.' : 'Booking cancelled.');
    } catch (err) {
      toast.error(err.message);
    }
    setPending(null);
  };

  return <PageContainer className="py-4 sm:py-6">
      <PageHeader title="My Bookings" subtitle="Review and manage your saved bookings." actions={<Button variant="outline" size="sm" onClick={() => api.get('/bookings').then(res => res.data).then(setAll).catch(error => toast.error(error.message))}>Refresh</Button>} />

      {mine.length === 0 ? <EmptyState title="No bookings yet" description="Flights you book will appear here." className="mt-4" action={<LinkButton to="/flights" size="sm">Browse flights</LinkButton>} /> : <div className="mt-4 space-y-3">
          {mine.map(b => <BookingCard key={b.id} booking={b} onCancel={() => setPending({ type: 'cancel', id: b.id })} onDelete={() => setPending({ type: 'delete', id: b.id })} />)}
        </div>}

      <ConfirmationDialog open={!!pending} destructive title={pending?.type === 'delete' ? 'Delete booking?' : 'Cancel booking?'} message={pending?.type === 'delete' ? 'This removes the booking from your list.' : 'The booking will be marked as cancelled.'} confirmLabel={pending?.type === 'delete' ? 'Delete' : 'Cancel booking'} cancelLabel="Keep" onConfirm={confirm} onCancel={() => setPending(null)} />
    </PageContainer>;
}
export { BookingsPage };
export default BookingsPage;
