import {
  RotateCcw, RotateCw,
  BusFront,
  CarTaxiFront,
  Cross,
  Info,
  Luggage,
  MapPin,
  ParkingSquare,
  Plane,
  ShieldCheck,
  ShoppingBag,
  UsersRound,
  Utensils,
  Crosshair,
  Expand,
  Minus,
  Plus,
  Search,
  X,
  ChevronRight,
  Clock3,
  Navigation,
} from "lucide-react";
import { createTerminal, viewPoint, inside, positionOf, mapCamera, screenPoint, dragOffset } from "./Terminal3D.js";
import { useEffect, useLayoutEffect, useRef, useState, useMemo } from "react";
import {
  referenceLocations,
  referenceWalkMinutes, serviceAliases,
  referenceLocation,
  serviceMapLocations,
} from "./MapData.js";
import { useSearchParams, Link } from "react-router-dom";
import { serviceIcon, lockBodyScroll, useSiteStore, cn, PageContainer, PageHeader } from "./Shared.js";
const appearances = {
  "security-screening": {
    Icon: ShieldCheck,
    color: "#2468cc",
    label: true,
  },
  "baggage-services": {
    Icon: Luggage,
    color: "#279ac5",
  },
  "food-west-wing": {
    Icon: Utensils,
    color: "#ed862a",
  },
  "restroom-dep-west": {
    Icon: UsersRound,
    color: "#2468cc",
  },
  "medical-arr": {
    Icon: Cross,
    color: "#ef4767",
  },
  "info-desk": {
    Icon: Info,
    color: "#2879d8",
  },
  "duty-free-main": {
    Icon: ShoppingBag,
    color: "#8444c6",
  },
  "departures-hall": {
    Icon: Plane,
    color: "#0766e8",
    label: true,
  },
  "arrivals-hall": {
    Icon: Luggage,
    color: "#16875e",
    label: true,
  },
  "main-entrance": {
    Icon: MapPin,
    color: "#0766e8",
    label: true,
  },
  "parking-p1": {
    Icon: ParkingSquare,
    color: "#1255b5",
    label: true,
  },
  "parking-p2": {
    Icon: ParkingSquare,
    color: "#1255b5",
    label: true,
  },
  "taxi-rank": {
    Icon: CarTaxiFront,
    color: "#e8a31c",
    label: true,
  },
  "bus-stop": {
    Icon: BusFront,
    color: "#2885bc",
    label: true,
  },
};
// Every map icon uses the same color as the A1, B1 and C1 gate markers.
const MARKER_COLOR = "var(--c-primary)";
function mapAppearance(location) {
  return { ...baseAppearance(location), color: MARKER_COLOR };
}
function baseAppearance(location) {
  if (location.belt) return appearances["baggage-services"];
  if (location.serviceIcon) {
    return {
      Icon: serviceIcon(location.serviceIcon),
      color: location.serviceColor || "#145593",
    };
  }
  return (
    appearances[location.id] || {
      Icon: Plane,
      color: "#145593",
    }
  );
}
const MAX_ZOOM = 16;
function MapActionButton({ onActivate, ...props }) {
  const down = useRef(null);
  const touchHandled = useRef(false);
  return (
    <button
      {...props}
      onPointerDown={(e) => {
        touchHandled.current = false;
        down.current = {
          x: e.clientX,
          y: e.clientY,
        };
        if (e.pointerType === "touch") {
          e.preventDefault();
          e.currentTarget.focus({
            preventScroll: true,
          });
        }
      }}
      onPointerUp={(e) => {
        if (
          e.pointerType !== "touch" ||
          !down.current ||
          Math.hypot(e.clientX - down.current.x, e.clientY - down.current.y) > 5
        ) {
          return;
        }
        touchHandled.current = true;
        e.preventDefault();
        onActivate();
      }}
      onClick={(e) => {
        if (touchHandled.current && e.detail > 0) {
          touchHandled.current = false;
          return;
        }
        onActivate();
      }}
    />
  );
}
function InteractiveMapViewport({
  selected,
  focusLocation,
  onSelect,
  locations = referenceLocations,
}) {
  const [camera, setCamera] = useState({
    zoom: 1,
    pan: {
      x: 0,
      y: 0,
    },
  });
  const cameraRef = useRef(camera);
  const [size, setSize] = useState({
    width: 960,
    height: 748,
  });
  const [expanded, setExpanded] = useState(false);
  const [search, setSearch] = useState("");
  const panel = useRef(null),
    viewport = useRef(null);
  const expandButton = useRef(null),
    closeButton = useRef(null);
  const pointers = useRef(new Map());
  const gesture = useRef(null);
  const suppressClick = useRef(false);
  const wasExpanded = useRef(false);
  const canvas = useRef(null);
  const model = useRef(null);
  const [supported, setSupported] = useState(true);
  const [mode, setMode] = useState("Airport");
  const [angle, setAngle] = useState(0.42);
  const turning = useRef();
  useEffect(() => () => cancelAnimationFrame(turning.current), []);
  const cutaway = mode === "Terminal";
  const [tilt, setTilt] = useState(0.73);
  const [showPins, setShowPins] = useState(true);
  const fit = Math.min(size.width / 1170, size.height / 870);
  const mapLocations = locations;
  const lens = useMemo(() => !fit ? null : mapCamera(size, camera, fit, angle, tilt),
    [size, camera, fit, angle, tilt]);
  function offset(place) {
    return viewPoint(place, angle, tilt);
  }
  useLayoutEffect(() => {
    const node = canvas.current;
    function fallback() {
      setSupported(false);
      setExpanded(false);
    }
    try {
      if (!node.getContext("webgl2", { antialias: true })) return fallback();
      model.current = createTerminal(node);
    } catch (error) {
      console.warn("3D airport unavailable.", error);
      fallback();
      return;
    }
    node.addEventListener("webglcontextlost", fallback);
    return () => {
      node.removeEventListener("webglcontextlost", fallback);
      model.current.dispose();
    };
  }, []);
  useLayoutEffect(() => {
    if (!supported || !model.current || !size.width || !size.height) return;
    model.current.draw({
      ...size, camera: lens, cutaway, scale: camera.zoom * fit,
    });
  }, [supported, camera, size, angle, tilt, fit, cutaway]);
  function reset(modeName = mode) {
    cancelAnimationFrame(turning.current);
    setMode(modeName);
    setTilt(modeName === "Terminal" ? 0.82 : 0.73);
    setAngle(modeName === "Terminal" ? 0.18 : 0.42);
    update({ zoom: modeName === "Terminal" ? 1.95 : 1, pan: { x: 0, y: 0 } });
  }
  function orbit(start, dx, dy) {
    const elevation = Math.max(0.245, Math.min(1.52, start.tilt + dy));
    const c = Math.cos(dx), s = Math.sin(dx);
    // Rotate around the point under the viewport center, even after panning.
    const x = start.camera.pan.x, z = start.camera.pan.y / Math.sin(start.tilt);
    setAngle(start.angle + dx);
    setTilt(elevation);
    update({zoom: start.camera.zoom, pan:{
      x: x*c - z*s, y: (x*s + z*c)*Math.sin(elevation),
    }}, true);
  }
  function rotate(step) {
    cancelAnimationFrame(turning.current);
    const start = performance.now();
    const instant = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    function turn(time) {
      const t = instant ? 1 : Math.min(1, (time - start) / 280);
      const delta = step * Math.PI / 8 * (1 - (1-t)**3);
      orbit({camera, angle, tilt}, delta, 0);
      if (t < 1) turning.current = requestAnimationFrame(turn);
    }
    turning.current = requestAnimationFrame(turn);
  }
  function update(next, rotating = false) {
    if (!rotating) cancelAnimationFrame(turning.current);
    const zoom = Math.max(1, Math.min(MAX_ZOOM, next.zoom));
    const limit = 650 * zoom;
    const value = {
      zoom,
      pan: {
        x: Math.max(-limit, Math.min(limit, next.pan.x)),
        y: Math.max(-limit, Math.min(limit, next.pan.y)),
      },
    };
    cameraRef.current = value;
    setCamera(value);
  }
  // Dragging, pinching and wheel zooming keep the same map point under the pointer.
  function moveMap(start, from, to, zoom = start.zoom) {
    const offsetAt = (point, scale) => dragOffset(point, size, scale, tilt);
    const a = offsetAt(from, start.zoom);
    const b = offsetAt(to, zoom);
    const ratio = zoom / start.zoom;
    update({
      zoom,
      pan: {
        x: start.pan.x * ratio + (b.x - a.x * ratio) / fit,
        y: start.pan.y * ratio + (b.y - a.y * ratio) / fit,
      },
    });
  }
  function zoomAt(
    next,
    point = {
      x: size.width / 2,
      y: size.height / 2,
    },
  ) {
    const current = cameraRef.current;
    const zoom = Math.max(1, Math.min(MAX_ZOOM, next));
    moveMap(current, point, point, zoom);
  }
  function focus(place, zoom = place.category === "Gates" ? 6.4 : 5.2) {
    const layer = inside(place) ? "Terminal" : "Airport";
    setShowPins(true);
    const gate = place.category === "Gates" && positionOf(place);
    const elevation = gate ? 0.54 : layer === "Terminal" ? 0.64 : 0.67;
    const heading = gate ? gate.angle + 1.86 : 0.24;
    const target = gate ? {
      x: gate.x + Math.sin(gate.angle) * 55,
      y: gate.z + Math.cos(gate.angle) * 55,
    } : place;
    if (supported && model.current) {
      setMode(layer);
      setAngle(heading);
      setTilt(elevation);
    }
    const point = viewPoint(target, heading, elevation);
    update({ zoom, pan: { x: -point.x * zoom, y: -point.y * zoom } });
  }
  function project(place) {
    return lens ? screenPoint(place, lens, size) : {x:-1000,y:-1000};
  }
  useLayoutEffect(() => {
    const node = viewport.current;
    if (!node) {
      return;
    }
    setSize({
      width: node.clientWidth,
      height: node.clientHeight,
    });
    const observer = new ResizeObserver(([entry]) => {
      setSize({
        width: entry.contentRect.width,
        height: entry.contentRect.height,
      });
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    update(cameraRef.current);
  }, [size.width, size.height]);
  useEffect(() => {
    if (focusLocation) focus(focusLocation.location);
  }, [focusLocation, supported]);
  useLayoutEffect(() => {
    if (!expanded) {
      if (wasExpanded.current) {
        expandButton.current?.focus({
          preventScroll: true,
        });
      }
      wasExpanded.current = false;
      return;
    }
    wasExpanded.current = true;
    const unlockBodyScroll = lockBodyScroll("expanded-map");
    closeButton.current?.focus();
    const escape = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setExpanded(false);
      }
    };
    document.addEventListener("keydown", escape, true);
    return () => {
      document.removeEventListener("keydown", escape, true);
      unlockBodyScroll();
    };
  }, [expanded]);
  useEffect(() => {
    const node = viewport.current;
    if (!node) {
      return;
    }
    if (!node) return;
    function wheel(event) {
      if (!(
        event.ctrlKey ||
        event.metaKey ||
        expanded ||
        node?.contains(document.activeElement)
      )) {
        return;
      }
      event.preventDefault();
      const bounds = node.getBoundingClientRect();
      zoomAt(cameraRef.current.zoom * Math.exp(-event.deltaY * 0.002), {
        x: event.clientX - bounds.left,
        y: event.clientY - bounds.top,
      });
    }
    node.addEventListener("wheel", wheel, {
      passive: false,
    });
    return () => node.removeEventListener("wheel", wheel);
  }, [size.width, size.height, expanded, supported, fit, tilt]);
  function projectStyle() {
    const {x, y} = project({x: 470, y: 300, height: 83});
    return {left: x, top: y};
  }
  const compact = !cutaway && fit * camera.zoom < 0.52;
  const clusters = [];
  for (const location of (showPins ? [...mapLocations] : []).sort(
    (a, b) => Number(b.id === selected?.id) - Number(a.id === selected?.id),
  )) {
    if (inside(location) !== cutaway) continue;
    if (location.belt && fit * camera.zoom < 1.75 && location.id !== selected?.id) continue;
    // Group each concourse into one target when gate labels would overlap.
    if (compact && location.category === "Gates") {
      const wing = location.id.split("-")[1][0].toUpperCase();
      const cluster = clusters.find(item => item.wing === wing);
      if (cluster) cluster.members.push(location);
      else clusters.push({wing, members:[location], point:project(location)});
      continue;
    }
    if (compact && location.y < 600 && location.id !== selected?.id) continue;
    const point = project(location);
    if (
      point.x < 12 ||
      point.y < 39 ||
      point.x > size.width - 12 ||
      point.y > size.height - 12
    ) {
      continue;
    }
    const overlap = clusters.find(
      (c) =>
        Math.hypot(c.point.x - point.x, c.point.y - point.y) <
        (size.width >= 640 ? 29 : 42),
    );
    if (overlap) {
      overlap.members.push(location);
    } else {
      clusters.push({
        members: [location],
        point,
      });
    }
  }
  for (const cluster of clusters) {
    if (cluster.wing) cluster.point = project(cluster.members[Math.floor(cluster.members.length/2)]);
  }
  function release(id) {
    pointers.current.delete(id);
    const remaining = [...pointers.current.values()];
    gesture.current = remaining.length
      ? {
          points: remaining,
          camera: cameraRef.current,
          moved: true,
        }
      : null;
  }
  if (!supported) {
    return (
      <p role="status" className="rounded-lg border border-line p-4 text-sm text-muted">
        The 3D map requires WebGL 2. You can still search for gates and services on this page.
      </p>
    );
  }
  const matches = search.trim()
    ? mapLocations.filter((l) =>
        l.name.toLowerCase().includes(search.trim().toLowerCase()),
      )
    : [];
  return (
    <div
      ref={panel}
      className={expanded ? "map-expanded" : "min-w-0"}
      role={expanded ? "dialog" : undefined}
      aria-modal={expanded ? true : undefined}
      aria-label={expanded ? "Expanded airport map" : undefined}
      onKeyDown={(e) => {
        if (e.key === "Escape" && expanded) {
          e.preventDefault();
          setExpanded(false);
        }
        if (e.key === "Tab" && expanded) {
          const controls = [
            ...panel.current.querySelectorAll(
              'button:not([disabled]),input,[tabindex="0"]',
            ),
          ].filter((n) => n.getClientRects().length);
          const first = controls[0],
            last = controls.at(-1);
          if (e.shiftKey && document.activeElement === first) {
            e.preventDefault();
            last?.focus();
          }
          if (!e.shiftKey && document.activeElement === last) {
            e.preventDefault();
            first?.focus();
          }
        }
      }}
    >
      <div className="map-toolbar">
        <div className="flex flex-wrap items-center gap-1">
          <MapActionButton
            className="map-control"
            aria-label="Zoom in"
            disabled={camera.zoom >= MAX_ZOOM}
            onActivate={() => zoomAt(cameraRef.current.zoom + 0.25)}
          >
            <Plus className="h-4 w-4" aria-hidden />
          </MapActionButton>
          <output
            aria-label="Map zoom level"
            className="w-14 text-center text-xs font-semibold"
          >
            {Math.round(camera.zoom * 100)}%
          </output>
          <MapActionButton
            className="map-control"
            aria-label="Zoom out"
            disabled={camera.zoom <= 1}
            onActivate={() => zoomAt(cameraRef.current.zoom - 0.25)}
          >
            <Minus className="h-4 w-4" aria-hidden />
          </MapActionButton>
          <MapActionButton
            className="map-control"
            aria-label="Reset map view"
            title="Fit whole map"
            onActivate={() => reset()}
          >
            <Crosshair className="h-4 w-4" aria-hidden />
          </MapActionButton>
        </div>
          <div className="terminal-modes" role="group" aria-label="Map view">
            {["Airport", "Terminal"].map(name => (
              <MapActionButton key={name} aria-pressed={mode === name} onActivate={() => reset(name)}>
                {name === "Airport" ? "Airport" : "Terminal"}
              </MapActionButton>
            ))}
          </div>
        {expanded ? (
          <MapActionButton
            ref={closeButton}
            className="map-control"
            aria-label="Close expanded map"
            onActivate={() => setExpanded(false)}
          >
            <X className="h-5 w-5" aria-hidden />
          </MapActionButton>
        ) : (
          <MapActionButton
            ref={expandButton}
            className="map-control"
            aria-label="Expand map"
            onActivate={() => setExpanded(true)}
          >
            <Expand className="h-4 w-4" aria-hidden />
          </MapActionButton>
        )}
      </div>
      {expanded && (
        <div className="relative px-2 pb-2">
          <label className="relative block">
            <Search
              className="absolute left-3 top-3 h-4 w-4 text-muted"
              aria-hidden
            />
            <span className="sr-only">Search expanded map</span>
            <input
              type="search"
              value={search}
              maxLength={100}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Find a gate or service…"
              className="h-11 w-full rounded-lg border border-line bg-input-bg pl-9 pr-3 text-base focus-ring"
            />
          </label>
          {search && (
            <div className="absolute left-2 right-2 top-full z-20 max-h-64 overflow-y-auto rounded-lg border border-line bg-card p-1 shadow-pop">
              {matches.map((location) => (
                <MapActionButton
                  key={location.id}
                  className="min-h-11 w-full rounded-lg px-3 text-left text-sm hover:bg-surface focus-ring"
                  onActivate={() => {
                    onSelect(location);
                    focus(location);
                    setSearch("");
                    viewport.current?.focus({
                      preventScroll: true,
                    });
                  }}
                >
                  {location.name}
                </MapActionButton>
              ))}
              {!matches.length && (
                <p className="p-3 text-sm text-muted" role="status">
                  No matching location.
                </p>
              )}
            </div>
          )}
        </div>
      )}
      <div
        ref={viewport}
        className="reference-map map-viewport focus-ring map-orbit"
        tabIndex={0}
        role="region"
        aria-label="Terminal map. Use plus and minus to zoom, arrow keys to pan, and Home to reset."
        aria-describedby="map-instructions"
        onDragStart={(e) => e.preventDefault()}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            suppressClick.current = false;
          }
          if (e.target !== e.currentTarget) {
            return;
          }
          const moves = {
            ArrowLeft: {
              x: 60,
              y: 0,
            },
            ArrowRight: {
              x: -60,
              y: 0,
            },
            ArrowUp: {
              x: 0,
              y: 60,
            },
            ArrowDown: {
              x: 0,
              y: -60,
            },
          };
          if (["+", "=", "-", "Home", ...Object.keys(moves)].includes(e.key)) {
            e.preventDefault();
          }
          if (e.key === "+" || e.key === "=") {
            zoomAt(cameraRef.current.zoom + 0.25);
          }
          if (e.key === "-") {
            zoomAt(cameraRef.current.zoom - 0.25);
          }
          if (e.key === "Home") reset();
          if (moves[e.key]) {
            update({
              ...cameraRef.current,
              pan: {
                x: cameraRef.current.pan.x + moves[e.key].x,
                y: cameraRef.current.pan.y + moves[e.key].y,
              },
            });
          }
        }}
        onContextMenu={e => e.preventDefault()}
        onPointerDown={(e) => {
          if (e.button !== 0 && e.button !== 2) {
            return;
          }
          e.preventDefault();
          cancelAnimationFrame(turning.current);
          const marker = e.target.closest("button");
          (marker || e.currentTarget).focus({
            preventScroll: true,
          });
          suppressClick.current = false;
          const box = e.currentTarget.getBoundingClientRect();
          pointers.current.set(e.pointerId, {
            x: e.clientX - box.left,
            y: e.clientY - box.top,
          });
          gesture.current = {
            points: [...pointers.current.values()],
            camera: cameraRef.current,
            angle, tilt,
            rotate: e.pointerType === "mouse" && (e.button === 2 || e.shiftKey),
            moved: false,
          };
          if (!e.target.closest("button")) {
            e.currentTarget.setPointerCapture(e.pointerId);
          }
        }}
        onPointerMove={(e) => {
          if (!pointers.current.has(e.pointerId) || !gesture.current) {
            return;
          }
          const box = e.currentTarget.getBoundingClientRect();
          pointers.current.set(e.pointerId, {
            x: e.clientX - box.left,
            y: e.clientY - box.top,
          });
          const current = [...pointers.current.values()],
            start = gesture.current;
          if (current.length >= 2 && start.points.length >= 2) {
            const [a, b] = current,
              [sa, sb] = start.points;
            const distance = Math.hypot(a.x - b.x, a.y - b.y),
              initial = Math.hypot(sa.x - sb.x, sa.y - sb.y);
            const zoom = Math.max(
              1,
              Math.min(
                MAX_ZOOM,
                (start.camera.zoom * distance) / Math.max(initial, 1),
              ),
            );
            const mid = {
                x: (a.x + b.x) / 2,
                y: (a.y + b.y) / 2,
              },
              origin = {
                x: (sa.x + sb.x) / 2,
                y: (sa.y + sb.y) / 2,
              };
            moveMap(start.camera, origin, mid, zoom);
          } else {
            const delta = {
              x: current[0].x - start.points[0].x,
              y: current[0].y - start.points[0].y,
            };
            if (!start.moved && Math.hypot(delta.x, delta.y) < 5) {
              return;
            }
            if (start.rotate) {
              orbit(start, -delta.x * Math.PI * 2 / Math.max(480, size.width), delta.y * 0.005);
            } else {
              moveMap(start.camera, start.points[0], current[0]);
            }
          }
          start.moved = true;
          suppressClick.current = true;
          if (!e.currentTarget.hasPointerCapture(e.pointerId)) {
            e.currentTarget.setPointerCapture(e.pointerId);
          }
        }}
        onPointerUp={(e) => release(e.pointerId)}
        onPointerCancel={(e) => release(e.pointerId)}
        onLostPointerCapture={(e) => {
          if (e.target === e.currentTarget) {
            release(e.pointerId);
          }
        }}
        onClickCapture={(e) => {
          if (suppressClick.current && e.detail > 0) {
            e.preventDefault();
            e.stopPropagation();
            suppressClick.current = false;
          }
        }}
        onDoubleClick={(e) => {
          if (e.target.closest("button")) {
            return;
          }
          const bounds = e.currentTarget.getBoundingClientRect();
          zoomAt(cameraRef.current.zoom * 1.5, {
            x: e.clientX - bounds.left,
            y: e.clientY - bounds.top,
          });
        }}
      >
        <canvas ref={canvas} className="map-artwork" aria-hidden="true" />
        {!cutaway && !compact && showPins && camera.zoom < 3 && (
          <MapActionButton className="terminal-entry" style={projectStyle()} onActivate={() => reset("Terminal")}>
            Terminal 1 <ChevronRight size={14} />
          </MapActionButton>
        )}
        <span className="map-compass" style={{ transform: "rotate(" + angle + "rad)" }} aria-hidden>
          <span>N</span>↑
        </span>
        {clusters.map(({ members, point, wing }) => {
            const location = members[0],
              active = members.some((l) => l.id === selected?.id);
            const clustered = members.length > 1 && (!active || wing);
            const { Icon, color, label } = mapAppearance(location);
            // A standing label needs room above its pin and below the next one.
            const roomForLabel = label && cutaway && point.y > 72 &&
              !clusters.some(other => Math.abs(other.point.x - point.x) < 84 &&
                other.point.y < point.y && point.y - other.point.y < 67);
            const showLabel = !clustered && (active || (roomForLabel && fit * camera.zoom > 0.85));
            return (
              <MapActionButton
                key={location.id}
                data-map-marker={location.id}
                className={`map-place ${active ? "is-selected" : ""} ${clustered ? "is-cluster" : ""} ${showLabel ? "has-place-label" : ""} ${location.category === "Gates" && !clustered ? "is-gate" : ""}`}
                style={{
                  left: point.x,
                  top: point.y - 25,
                  "--place-color": color,
                }}
                aria-label={
                  clustered
                    ? `Explore ${members.length} locations: ${members.map((l) => l.name).join(", ")}`
                    : `Select ${location.name} on map`
                }
                aria-pressed={active}
                title={
                  clustered
                    ? members.map((l) => l.name).join(", ")
                    : location.name
                }
                onActivate={() => {
                  if (suppressClick.current) {
                    return;
                  }
                  if (clustered) {
                    const zoom = Math.min(MAX_ZOOM, wing ? 0.94 / fit : camera.zoom * 1.75);
                    const positions = members.map(offset);
                    const mean = key => positions.reduce((sum,p) => sum + p[key], 0) / positions.length;
                    update({zoom, pan: {x: -mean("x") * zoom, y: -mean("y") * zoom}});
                  } else {
                    onSelect(location);
                  }
                }}
              >
                <span className="map-place-face">
                  {clustered ? (
                    wing || members.length
                  ) : location.belt ? (
                    String(location.belt).padStart(2, "0")
                  ) : location.category === "Gates" ? (
                    location.name.replace("Gate ", "")
                  ) : (
                    <Icon className="h-4 w-4" aria-hidden />
                  )}
                </span>
                {!clustered && (
                  <span className="map-place-label">{location.name}</span>
                )}
              </MapActionButton>
            );
          })}
      </div>
      <div className="map-pan-toolbar" aria-label="Move map">
          <MapActionButton className="map-control" title={showPins ? "Hide markers" : "Show markers"} aria-label={showPins ? "Hide markers" : "Show markers"} aria-pressed={showPins} onActivate={() => setShowPins(!showPins)}>
            <MapPin size={17} className={showPins ? "text-primary" : "opacity-40"} />
          </MapActionButton>
          <MapActionButton className="map-control" aria-label="Rotate left" title="Rotate left" onActivate={() => rotate(-1)}><RotateCcw size={16} /></MapActionButton>
          <MapActionButton className="map-control" aria-label="Rotate right" title="Rotate right" onActivate={() => rotate(1)}><RotateCw size={16} /></MapActionButton>
        {[
          ["Pan left", 60, 0, "←"],
          ["Pan up", 0, 60, "↑"],
          ["Pan down", 0, -60, "↓"],
          ["Pan right", -60, 0, "→"],
        ].map(([name, x, y, label]) => (
          <MapActionButton
            key={name}
            className="map-control"
            aria-label={String(name)}
            onActivate={() =>
              update({
                ...cameraRef.current,
                pan: {
                  x: cameraRef.current.pan.x + Number(x),
                  y: cameraRef.current.pan.y + Number(y),
                },
              })
            }
          >
            {label}
          </MapActionButton>
        ))}
        <span className="ml-auto px-2 text-xs text-muted" role="status">
          {selected ? selected.name : "Select a location"}
        </span>
      </div>
      <p
        id="map-instructions"
        className="px-2 py-2 text-xs leading-relaxed text-muted"
      >
        {compact && "Choose A, B or C to see gates. "}
        Left-drag to move across the map. Right-drag or Shift-drag to rotate and tilt. Scroll to zoom after clicking the map.
        {" "}Pinch or use + / − to zoom.
      </p>
    </div>
  );
}
const quick = [
  "security-screening",
  "baggage-services",
  "food-west-wing",
  "restroom-dep-west",
  "medical-arr",
];
function ReferenceAirportMap() {
  const [params, setParams] = useSearchParams();
  const services = useSiteStore((s) => s.services);
  const locations = useMemo(
    () => [...referenceLocations, ...serviceMapLocations(services)],
    [services],
  );
  const placeId = params.get("loc");
  const selected = locations.find(location => location.id === (serviceAliases[placeId] || placeId))
    || referenceLocation(placeId);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("Gates");
  const [focusLocation, setFocusLocation] = useState();
  const selectedFocus = useMemo(
    () =>
      selected
        ? {
            location: selected,
          }
        : undefined,
    [selected],
  );
  const results = locations.filter(
    (l) =>
      (query ? true : l.category === category) &&
      `${l.name} ${l.description}`
        .toLowerCase()
        .includes(query.toLowerCase().trim()),
  );
  function choose(location, center = false) {
    setParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        next.set("loc", location.id);
        return next;
      },
      {
        replace: true,
      },
    );
    if (center) {
      setFocusLocation({
        location,
      });
    }
  }
  return (
    <div className="grid min-w-0 grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_300px]">
      <section
        className="card min-w-0 p-3 sm:p-4"
        aria-label="Interactive terminal map"
      >
        <div className="mb-3 flex flex-wrap items-center gap-3">
          <span className="flex items-center gap-2 text-sm font-semibold">
            <MapPin className="h-5 w-5 text-primary" aria-hidden />
            Terminal 1
          </span>
          <label className="min-w-0 flex-1">
            <span className="sr-only">Search a gate, terminal, service</span>
            <span className="relative block">
              <Search
                className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-muted"
                aria-hidden
              />
              <input
                type="search"
                name="map-search"
                placeholder="Search a gate or service…"
                maxLength={100}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="h-11 w-full min-w-0 rounded-lg border border-line bg-input-bg pl-9 pr-3 text-base focus-ring"
              />
            </span>
          </label>
        </div>
        <InteractiveMapViewport
          selected={selected}
          focusLocation={
            focusLocation?.location.id === selected?.id
              ? focusLocation
              : selectedFocus
          }
          locations={locations}
          onSelect={(location) => choose(location, true)}
        />
        {selected && (
          <div
            className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-surface px-3 py-2"
            role="status"
          >
            <span className="text-sm font-semibold">{selected.name}</span>
            <span className="text-xs text-secondary">
              {selected.category} · Selected on map
            </span>
          </div>
        )}
        
      </section>
      <aside className="min-w-0 space-y-4" aria-label="Find your way">
        <section className="card p-4">
          <h2 className="flex items-center gap-2 font-semibold">
            <Navigation className="h-4 w-4 text-primary" aria-hidden />
            Find your way
          </h2>
          <div className="mt-3 grid grid-cols-3 gap-1">
            {["Gates", "Services", "Facilities"].map((c) => (
              <button
                key={c}
                onClick={() => {
                  setCategory(c);
                  setQuery("");
                }}
                aria-pressed={category === c}
                className={cn(
                  "min-h-11 rounded-lg border px-1 text-xs focus-ring",
                  category === c
                    ? "border-primary bg-primary text-on-primary"
                    : "border-line text-secondary",
                )}
              >
                {c}
              </button>
            ))}
          </div>
          <label className="mt-3 block">
            <span className="sr-only">Find a map location</span>
            <input
              type="search"
              value={query}
              maxLength={100}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                category === "Gates"
                  ? "Search gate (e.g. A1, B6…)"
                  : "Search services or facilities…"
              }
              className="h-11 w-full rounded-lg border border-line bg-input-bg px-3 text-base focus-ring"
            />
          </label>
          <p className="mt-4 text-xs font-semibold text-secondary">
            Quick links
          </p>
          <p className="mt-1 text-xs text-muted">
            Walking time · from Main Entrance
          </p>
          <div className="mt-2 divide-y divide-line rounded-lg border border-line">
            {quick.map((id) => {
              const location = referenceLocation(id);
              return (
                <button
                  key={id}
                  className="flex min-h-14 w-full items-center gap-3 px-3 py-2 text-left text-sm hover:bg-surface focus-ring"
                  onClick={() => choose(location, true)}
                >
                  <span className="min-w-0 flex-1">
                    <span className="block text-xs font-medium">
                      {location.name}
                    </span>
                    <span className="mt-1 flex items-center gap-1 text-xs text-muted">
                      <Clock3 className="h-3 w-3" aria-hidden />
                      {referenceWalkMinutes[id]} min walk
                    </span>
                  </span>
                  <ChevronRight
                    className="h-4 w-4 shrink-0 text-secondary"
                    aria-hidden
                  />
                </button>
              );
            })}
          </div>
          <details
            open={Boolean(query) || category !== "Gates"}
            className="mt-3"
          >
            <summary className="flex min-h-11 cursor-pointer items-center text-xs font-semibold text-primary focus-ring">
              Browse {category.toLowerCase()}
            </summary>
            <p className="mt-2 text-xs font-semibold text-secondary">
              {query ? "Search results" : category}
            </p>
            <ul className="mt-2 max-h-64 overflow-y-auto overscroll-contain">
              {results.map((location) => (
                <li key={location.id}>
                  <button
                    onClick={() => choose(location, true)}
                    aria-pressed={selected?.id === location.id}
                    className="min-h-11 w-full rounded-lg px-3 py-2 text-left text-sm text-primary hover:bg-surface focus-ring"
                  >
                    {location.name}
                  </button>
                </li>
              ))}
            </ul>
            {!results.length && (
              <p role="status" className="mt-3 text-sm text-muted">
                No locations match. Try a gate code or a service name.
              </p>
            )}
          </details>
        </section>
        {selected && (
          <section className="card p-4" aria-live="polite">
            <h2 className="font-semibold">{selected.name}</h2>
            <p className="mt-2 text-sm leading-relaxed text-secondary">
              {selected.description}
            </p>
            <p className="mt-2 text-xs text-muted">
              {referenceWalkMinutes[selected.id]
                ? `About ${referenceWalkMinutes[selected.id]} min walk from Main Entrance.`
                : "Use the map controls to explore this location."}
            </p>
            <button
              className="mt-3 min-h-11 text-sm text-primary underline focus-ring"
              onClick={() =>
                setParams(
                  (p) => {
                    const next = new URLSearchParams(p);
                    next.delete("loc");
                    return next;
                  },
                  {
                    replace: true,
                  },
                )
              }
            >
              Clear selection
            </button>
          </section>
        )}
        {params.has("loc") && !selected && (
          <p role="status" className="card p-4 text-sm text-secondary">
            This location is not identified in the supplied reference. Search
            for a visible gate or service.
          </p>
        )}
      </aside>
    </div>
  );
}
function AirportMapPage() {
  return (
    <PageContainer className="py-4 sm:py-6">
      <div className="min-w-0">
        <PageHeader
          title="Interactive Airport Map"
          subtitle="Explore the terminal, find a gate, and locate services."
        />
        <p className="my-4 max-w-4xl text-sm leading-relaxed text-secondary">
          
        </p>
        <ReferenceAirportMap />
        
      </div>
    </PageContainer>
  );
}
export {
  mapAppearance,
  InteractiveMapViewport,
  ReferenceAirportMap,
  AirportMapPage,
};
