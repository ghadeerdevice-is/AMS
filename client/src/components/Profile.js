import { useEffect, useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { Lock, LogOut } from "lucide-react";
import { toast } from "sonner";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import {
  useUserStore,
  useAccountRecords,
  loadAccountRecords,
  profileSchema,
  changePasswordSchema,
  persistStorage,
  Button,
  Input,
  PasswordInput,
  PageContainer,
  PageHeader
} from "./Shared.js";
import { api } from "../api.js";

// Profile details are kept in this browser, one record per email address.
export const useProfileStore = create()(persist(set => ({
  profiles: {},
  saveProfile: (key, data) => set(s => ({
    profiles: {
      ...s.profiles,
      [key]: { ...s.profiles[key], ...data }
    }
  }))
}), {
  name: 'ams-profiles',
  storage: persistStorage
}));

const EMPTY_PASSWORDS = { current: '', next: '', confirm: '' };

function InfoBox({ label, value }) {
  return <div className="rounded-xl bg-surface px-3 py-2.5">
      <p className="text-[11px] text-muted">{label}</p>
      <p className="break-words text-[13px] text-ink">{value || 'Not set'}</p>
    </div>;
}

function CountCard({ count, label }) {
  return <div className="card flex flex-col items-center p-4">
      <p className="mt-2 text-[17px] font-bold text-ink">{count}</p>
      <p className="text-[11px] text-muted">{label}</p>
    </div>;
}

function ProfilePage() {
  const navigate = useNavigate();
  const user = useUserStore(s => s.user);
  const logout = useUserStore(s => s.logout);
  const profiles = useProfileStore(s => s.profiles);
  const serverBookings = useAccountRecords(s => s.bookings);
const serverReports = useAccountRecords(s => s.reports);
  const saveProfile = useProfileStore(s => s.saveProfile);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ fullName: '', phone: '', city: '' });
  const [errors, setErrors] = useState({});
  const [passwords, setPasswords] = useState(EMPTY_PASSWORDS);
  const [passwordErrors, setPasswordErrors] = useState({});

  const key = user?.email?.toLowerCase();
  const profile = key ? profiles[key] : undefined;
useEffect(() => {
  if (user?.sub) {
    loadAccountRecords(user.sub);
  }
}, [user?.sub]);

  useEffect(() => {
    if (!key) return;
    const saved = useProfileStore.getState().profiles[key];
    if (!saved?.since) saveProfile(key, { since: new Date().toISOString() });
  }, [key, saveProfile]);

  if (!user) return <Navigate to="/login?returnTo=%2Fprofile" replace />;

  const bookings = serverBookings.length;
const reports = serverReports.length;

  const startEditing = () => {
    setForm({ fullName: user.fullName, phone: user.phone ?? '', city: profile?.city ?? '' });
    setErrors({});
    setEditing(true);
  };
  const change = field => e => setForm(f => ({ ...f, [field]: e.target.value }));
  const submitProfile = async e => {
    e.preventDefault();
    const parsed = profileSchema.safeParse(form);
    if (!parsed.success) {
      setErrors(Object.fromEntries(parsed.error.issues.map(i => [i.path[0], i.message])));
      return;
    }
    try {
      await api.put('/profile', { fullName: parsed.data.fullName, phone: parsed.data.phone ?? '' });
    } catch (err) {
      toast.error(err.message);
      return;
    }
    saveProfile(key, parsed.data);
    useUserStore.setState(s => ({
      user: { ...user, fullName: parsed.data.fullName, phone: parsed.data.phone }
    }));
    setEditing(false);
    toast.success('Profile updated.');
  };
  const changePassword = field => e => setPasswords(p => ({ ...p, [field]: e.target.value }));
  const submitPassword = async e => {
    e.preventDefault();
    const parsed = changePasswordSchema.safeParse({ current: passwords.current, next: passwords.next });
    const found = parsed.success ? {} : Object.fromEntries(parsed.error.issues.map(i => [i.path[0], i.message]));
    if (!passwords.current) found.current = 'Enter your current password.';
    if (passwords.confirm !== passwords.next) found.confirm = 'Passwords do not match.';
    setPasswordErrors(found);
    if (Object.keys(found).length) return;
    try {
      await api.put('/password', { current: passwords.current, next: passwords.next });
      setPasswords(EMPTY_PASSWORDS);
      toast.success('Password changed.');
    } catch (err) {
      toast.error(err.message);
    }
  };
  const signOut = () => {
    navigate('/');
    setTimeout(logout, 0);
  };

  return <PageContainer className="py-4 sm:py-6">
      <PageHeader title="Profile" subtitle="Your account" actions={<Button variant="outline" size="sm" onClick={signOut} icon={<LogOut className="h-3.5 w-3.5" />}>Logout</Button>} />

      <div className="mt-4 grid items-start gap-4 lg:grid-cols-[1.65fr_1fr]">
        <div className="card p-4">
          <div className="flex flex-wrap items-center gap-3">
            <span aria-hidden className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-primary text-[20px] font-bold text-on-primary">
              {user.fullName.charAt(0).toUpperCase()}
            </span>
            <div className="min-w-0 flex-1">
              <p className="break-words text-[16px] font-bold text-ink">{user.fullName}</p>
              <p className="break-words text-[12.5px] text-secondary">{user.email}</p>
              {profile?.since && <p className="text-[11px] text-muted">Member since {new Date(profile.since).toLocaleDateString()}</p>}
            </div>
            {!editing && <Button variant="outline" size="sm" onClick={startEditing}>Edit profile</Button>}
          </div>

          <div className="mt-4 border-t border-line pt-4">
            {editing ? <form onSubmit={submitProfile} className="space-y-3" noValidate>
                <Input label="Full name" name="fullName" maxLength={100} value={form.fullName} onChange={change('fullName')} error={errors.fullName} />
                <div className="grid gap-3 sm:grid-cols-2">
                  <Input label="Phone" name="phone" type="tel" maxLength={32} value={form.phone} onChange={change('phone')} error={errors.phone} />
                  <Input label="City" name="city" maxLength={100} value={form.city} onChange={change('city')} error={errors.city} />
                </div>
                <div className="flex gap-2">
                  <Button type="submit" size="sm">Save</Button>
                  <Button type="button" variant="outline" size="sm" onClick={() => setEditing(false)}>Cancel</Button>
                </div>
              </form> : <div className="grid gap-2 sm:grid-cols-2">
                <InfoBox label="Phone" value={user.phone} />
                <InfoBox label="City" value={profile?.city} />
              </div>}
          </div>

          <form onSubmit={submitPassword} className="mt-4 border-t border-line pt-4" noValidate>
            <h2 className="flex items-center gap-2 text-[13.5px] font-semibold text-ink">
              <Lock className="h-4 w-4" aria-hidden /> Change password
            </h2>
            <div className="mt-3 grid items-start gap-3 sm:grid-cols-[1fr_1fr_1fr_auto]">
              <PasswordInput label="Current" name="current" maxLength={128} autoComplete="current-password" value={passwords.current} onChange={changePassword('current')} error={passwordErrors.current} />
              <PasswordInput label="New" name="next" maxLength={128} autoComplete="new-password" value={passwords.next} onChange={changePassword('next')} error={passwordErrors.next} />
              <PasswordInput label="Confirm" name="confirm" maxLength={128} autoComplete="new-password" value={passwords.confirm} onChange={changePassword('confirm')} error={passwordErrors.confirm} />
            </div>
            <Button type="submit" variant="outline" size="sm" className="mt-3">Update password</Button>
          </form>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Link to="/bookings" aria-label="Open my bookings" className="rounded-xl focus-ring">
            <CountCard count={bookings} label="Bookings" />
          </Link>
          <Link to="/reports" aria-label="Open my reports" className="rounded-xl focus-ring">
            <CountCard count={reports} label="Reports" />
          </Link>
        </div>
      </div>
    </PageContainer>;
}
export { ProfilePage };
export default ProfilePage;
