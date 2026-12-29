import { useMemo, useState } from "react";
import { Clock, MapPin, Search, Star } from "lucide-react";
import { serviceCategories, useSiteStore, useServicesStore, ServiceCard, serviceIcon, PageContainer, PageHeader, SearchBar, Modal, Button, LinkButton, EmptyState, cn, contrastText } from "./Shared.js";
import { useNavigate } from "react-router-dom";
import { serviceMapId } from "./MapData.js";
const PRIMARY_IDS = ['wifi', 'medical', 'currency-exchange', 'info-desks', 'charging-stations', 'baggage-services', 'car-rental', 'dining', 'duty-free'];
function ServicesPage() {
  const navigate = useNavigate();
  const services = useSiteStore(s => s.services);
  const {
    query,
    category,
    setQuery,
    setCategory,
  } = useServicesStore();
  const [selected, setSelected] = useState(null);
  const [showAll, setShowAll] = useState(false);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = services.filter(s => (category === 'All' || s.category === category) && (!q || s.title.toLowerCase().includes(q) || s.description.toLowerCase().includes(q) || s.category.toLowerCase().includes(q) || s.location.toLowerCase().includes(q)));
    list = [...list].sort((a, b) => a.title.localeCompare(b.title));
    return list;
  }, [query, category, services]);
  const visibleList = showAll || query || category !== 'All' ? filtered : PRIMARY_IDS.map(id => filtered.find(s => s.id === id)).filter(Boolean);
  const SelectedIcon = selected ? serviceIcon(selected.icon) : null;
  return <PageContainer className="py-4 sm:py-6">
      <PageHeader title="Services" subtitle="Amenities and where to find them." />

      {/* Controls */}
      <div className="mt-4 flex flex-col gap-3 lg:flex-row lg:items-center">
        <SearchBar value={query} onChange={setQuery} placeholder="Search services (e.g., lounge, Wi-Fi)" className="w-full lg:w-[320px]" />
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
          {serviceCategories.map(c => <button key={c} onClick={() => setCategory(c)} aria-pressed={category === c} className={cn('flex min-h-11 items-center whitespace-nowrap rounded-lg border px-3 text-[12.5px] font-medium transition-colors focus-ring sm:min-h-0 sm:py-1.5', category === c ? 'border-primary bg-primary text-on-primary' : 'border-line bg-card text-secondary hover:border-primary hover:text-primary')}>
              {c}
            </button>)}
        </div>
      </div>

      {/* Grid */}
      {visibleList.length === 0 ? <EmptyState title="No services match your search" description="Try a different keyword or clear the filters." className="mt-4" action={<Button size="sm" variant="outline" onClick={() => {
      setQuery('');
      setCategory('All');
    }}>
              Reset filters
            </Button>} /> : <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {visibleList.map(s => <ServiceCard key={s.id} service={s} onOpen={() => setSelected(s)} />)}
        </div>}

      {!showAll && visibleList.length > 0 && !query && category === 'All' && <button onClick={() => setShowAll(true)} className="mx-auto mt-5 flex h-11 w-full max-w-md items-center justify-center rounded-xl border border-primary/50 bg-card text-[13.5px] font-semibold text-primary transition-colors hover:bg-surface focus-ring">
          View All Services ({services.length})
        </button>}
      {showAll && <button onClick={() => setShowAll(false)} className="mx-auto mt-5 flex h-11 w-full max-w-md items-center justify-center rounded-xl border border-line bg-card text-[13.5px] font-semibold text-secondary transition-colors hover:border-primary hover:text-primary focus-ring">
          Show featured services only
        </button>}

      <p className="mt-6 text-center text-[11px] text-muted">
        Explore services by category and location.
      </p>

      {/* Detail modal */}
      <Modal open={!!selected} onClose={() => setSelected(null)} title={selected?.title} size="md" footer={selected && <>
              <Button variant="outline" onClick={() => setSelected(null)}>
                Close
              </Button>
              <Button onClick={() => navigate(`/airport-map?${new URLSearchParams({ loc: serviceMapId(selected) })}`)} icon={<MapPin className="h-4 w-4" />}>
                Show on Map
              </Button>
            </>}>
        {selected && SelectedIcon && <div className="space-y-3">
            <div className="flex items-center gap-3">
              <span className="flex h-12 w-12 items-center justify-center rounded-xl text-on-primary shadow-sm" style={{
            background: selected.color
          }}>
                <SelectedIcon className="h-6 w-6" style={{
              color: contrastText(selected.color)
            }} />
              </span>
              <div>
                <p className="text-[14px] font-semibold text-ink">{selected.title}</p>
                <span className="rounded-md bg-surface px-1.5 py-0.5 text-[11px] font-medium text-primary">
                  {selected.category}
                </span>
              </div>
            </div>

            <p className="text-[13px] leading-relaxed text-secondary">{selected.description}</p>

            <div className="grid gap-2 sm:grid-cols-2">
              <div className="flex items-center gap-2 rounded-xl bg-surface px-3 py-2.5 text-[12.5px]">
                <MapPin className="h-4 w-4 shrink-0 text-primary" />
                <span className="text-secondary">{selected.location}</span>
              </div>
              <div className="flex items-center gap-2 rounded-xl bg-surface px-3 py-2.5 text-[12.5px]">
                <Clock className="h-4 w-4 shrink-0 text-primary" />
                <span className="text-secondary">{selected.hours}</span>
              </div>
            </div>

            

            <div className="flex flex-wrap gap-2">
              <LinkButton to="/lost-and-found" variant="outline" size="sm">
                Lost something here?
              </LinkButton>
            </div>
          </div>}
      </Modal>

      <p className="sr-only">
        <Search /> {filtered.length} services listed
      </p>
    </PageContainer>;
}
export { ServicesPage };
export default ServicesPage;