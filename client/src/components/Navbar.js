import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { LogOut, Menu, Plane, User } from "lucide-react";
import { cn, Drawer, useUserStore } from "./Shared.js";
const navigation = [['/', 'Home'], ['/flights', 'Flights'], ['/airport-map', 'Airport Map'], ['/services', 'Services'], ['/lost-and-found', 'Lost & Found']];
function Navbar() {
  const {
    user,
    logout
  } = useUserStore();
  const [open, setOpen] = useState(false);
  const {
    pathname
  } = useLocation();
  const navigate = useNavigate();
  const clicks = useRef(0);
  const homeTimer = useRef();
  useEffect(() => () => clearTimeout(homeTimer.current), []);
  // Triple-clicking the brand opens the administrator sign-in in a new tab.
  const openBrand = event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    clearTimeout(homeTimer.current);
    if (event.detail === 0) {
      clicks.current = 0;
      navigate('/');
      return;
    }
    clicks.current += 1;
    if (clicks.current === 3) {
      clicks.current = 0;
      window.open('#/admin', '_blank', 'noopener');
      return;
    }
    homeTimer.current = setTimeout(() => {
      if (clicks.current === 1) navigate('/');
      clicks.current = 0;
    }, 450);
  };
  useEffect(() => {
    setOpen(false);
  }, [pathname]);
  const active = to => to === '/' ? pathname === '/' : pathname.startsWith(to);
  return <header className="sticky top-0 z-40 border-b border-line bg-header/95 backdrop-blur">
    <div className="page-gutter flex h-[52px] items-center gap-2 sm:gap-4">
      <Link to="/" onClick={openBrand} title="Triple-click for administrator sign-in" aria-label="AMS home" className="flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-2 rounded-lg focus-ring sm:justify-start">
  <span className="select-none text-[15.5px] font-bold tracking-tight text-ink">AMS</span>
</Link>
      <nav aria-label="Main navigation" className="ml-2 hidden h-full flex-1 items-center gap-0.5 lg:flex">
        {navigation.map(([to, label]) => <NavLink key={to} to={to} end={to === '/'} className={cn('relative flex h-full items-center whitespace-nowrap px-2 text-[13px] font-medium transition-colors focus-ring xl:px-2.5', active(to) ? 'text-primary' : 'text-secondary hover:text-ink')}>{label}<span className={cn('absolute inset-x-2 bottom-0 h-0.5 rounded-full', active(to) ? 'bg-primary' : 'bg-transparent')} /></NavLink>)}
      </nav>
      <div className="ml-auto flex min-w-0 items-center gap-1 sm:gap-2">
        {user ? <><Link to="/profile" aria-label="My profile" className="flex h-9 items-center gap-2 rounded-lg border border-line px-3 text-[12.5px] font-semibold text-primary hover:bg-hover focus-ring"><User className="h-4 w-4" /><span className="hidden sm:inline">{user.fullName.split(' ')[0]}</span></Link><button onClick={logout} className="flex h-9 items-center gap-2 rounded-lg border border-line px-3 text-[12.5px] text-secondary focus-ring"><LogOut className="h-4 w-4" /><span>Log out</span></button></> : <div className="hidden items-center gap-2 sm:flex"><Link to="/login" className="flex h-9 items-center rounded-lg px-3 text-[12.5px] font-semibold text-secondary hover:bg-hover focus-ring">Log in</Link><Link to="/register" className="flex h-9 items-center rounded-lg bg-primary px-3 text-[12.5px] font-semibold text-on-primary hover:bg-primary-hover focus-ring">Sign up</Link></div>}
        <button onClick={() => setOpen(true)} aria-label="Open navigation" className="flex h-11 w-11 items-center justify-center rounded-lg text-secondary hover:bg-hover focus-ring lg:hidden"><Menu className="h-5 w-5" /></button>
      </div>
    </div>
    <Drawer open={open} onClose={() => setOpen(false)} title="Menu">
      <nav aria-label="Mobile navigation" className="space-y-1">{navigation.map(([to, label]) => <Link to={to} key={to} onClick={() => setOpen(false)} className={cn('block rounded-lg px-3 py-3 text-sm', active(to) ? 'bg-surface font-semibold text-primary' : 'text-secondary hover:bg-hover')}>{label}</Link>)}</nav>
      {!user && <div className="mt-4 grid grid-cols-2 gap-2 border-t border-line pt-4"><Link to="/login" onClick={() => setOpen(false)} className="rounded-lg border border-line p-3 text-center text-sm font-semibold">Log in</Link><Link to="/register" onClick={() => setOpen(false)} className="rounded-lg bg-primary p-3 text-center text-sm font-semibold text-on-primary">Sign up</Link></div>}
    </Drawer>
  </header>;
}
export { Navbar };
export default Navbar;