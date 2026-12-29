import { useState } from "react";
import { Lock, Mail } from "lucide-react";
import { toast } from "sonner";
import { Button, LinkButton, Input, PasswordInput, PageContainer } from "./Shared.js";
import { useAdminStore } from "./AdminData.js";

function AdminLoginPage() {
  const login = useAdminStore(s => s.login);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const submit = async e => {
    e.preventDefault();
    if (loading) return;
    setError('');
    setLoading(true);
    try {
      await login(email, password, remember);
      toast.success('Welcome back, Administrator!');
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  };
  return <PageContainer className="py-8 sm:py-12">
      <div className="mx-auto max-w-md">
        <div className="card p-6">
          <div className="mb-5 flex flex-col items-center text-center">
            <h1 className="mt-3 text-[19px] font-bold">AMS administration</h1>
            <p className="mt-1 text-[12.5px] text-muted">Sign in with your administrator account.</p>
          </div>
          <form onSubmit={submit} className="space-y-3" noValidate>
            <Input label="Email" type="email" name="email" maxLength={254} autoComplete="username" placeholder="you@example.com" icon={<Mail className="h-4 w-4" />} value={email} onChange={e => setEmail(e.target.value)} />
            <PasswordInput label="Password" name="password" maxLength={128} autoComplete="current-password" placeholder="Enter your password" icon={<Lock className="h-4 w-4" />} value={password} onChange={e => setPassword(e.target.value)} />
            <label className="-my-3 flex min-h-11 cursor-pointer items-center gap-2 py-3 text-[12.5px] text-secondary">
              <input type="checkbox" checked={remember} onChange={e => setRemember(e.target.checked)} className="h-4 w-4 rounded accent-primary" />
              Remember session
            </label>
            {error && <p role="alert" className="tone-danger rounded-lg border px-3 py-2 text-[12px]">{error}</p>}
            <Button type="submit" loading={loading} className="w-full" size="lg">Sign in to dashboard</Button>
          </form>
        </div>
        <div className="mt-3 text-center">
          <LinkButton to="/" variant="ghost" size="sm">← Back to home</LinkButton>
        </div>
      </div>
    </PageContainer>;
}
export { AdminLoginPage };
export default AdminLoginPage;
