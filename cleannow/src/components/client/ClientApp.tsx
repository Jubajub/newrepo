"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { History, LocateFixed, Navigation, Sparkles } from "lucide-react";
import { apiFetch } from "@/lib/api-client";
import type { BookingDTO, GeocodeResultDTO, NearbyCleanerDTO } from "@/lib/dto";
import { DEMO_CITY, type LatLng } from "@/lib/geo";
import { isActiveStatus } from "@/lib/booking-ui";
import { usePolling } from "@/hooks/usePolling";
import { useSession } from "@/hooks/useSession";
import { LazyMap } from "@/components/map/LazyMap";
import type { MapMarker } from "@/components/map/types";
import { AppHeader } from "@/components/ui/AppHeader";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Alert } from "@/components/ui/Alert";
import { FullScreenLoader, Spinner } from "@/components/ui/Spinner";
import { BookingForm, type SelectedLocation } from "./BookingForm";
import { TrackingPanel } from "./TrackingPanel";
import { HistoryList } from "./HistoryList";
import { RatingModal } from "./RatingModal";

type View = "order" | "track" | "history";

const DEFAULT_LOCATION: SelectedLocation = {
  lat: DEMO_CITY.lat,
  lng: DEMO_CITY.lng,
  address: "Place Bellecour, 69002 Lyon",
};

const fetchBookings = (signal: AbortSignal) =>
  apiFetch<{ bookings: BookingDTO[] }>("/api/bookings", { space: "client", signal }).then((r) => r.bookings);

export function ClientApp() {
  const router = useRouter();
  const { me, error: sessionError, retry, logout } = useSession("client");
  const [view, setView] = useState<View | null>(null);
  const [focusId, setFocusId] = useState<string | null>(null);
  const [location, setLocation] = useState<SelectedLocation>(DEFAULT_LOCATION);
  const [resolvingAddress, setResolvingAddress] = useState(false);
  const [recenterKey, setRecenterKey] = useState("initial");
  const [dismissedRatings, setDismissedRatings] = useState<ReadonlySet<string>>(new Set());
  const [ratingOpenFor, setRatingOpenFor] = useState<string | null>(null);
  const [geoError, setGeoError] = useState<string | null>(null);
  const reverseRequest = useRef(0);

  const bookingsPoll = usePolling(fetchBookings, 3000, me !== null);
  const setBookings = bookingsPoll.setData;
  const bookings = useMemo(() => bookingsPoll.data ?? [], [bookingsPoll.data]);

  const fetchNearby = useCallback(
    (signal: AbortSignal) =>
      apiFetch<{ cleaners: NearbyCleanerDTO[] }>(`/api/cleaners/nearby?lat=${location.lat}&lng=${location.lng}`, {
        space: "client",
        signal,
      }).then((r) => r.cleaners),
    [location.lat, location.lng],
  );
  const nearbyPoll = usePolling(fetchNearby, 5000, me !== null);

  useEffect(() => {
    if (bookingsPoll.errorStatus === 401) router.replace("/login");
  }, [bookingsPoll.errorStatus, router]);

  const activeBooking = useMemo(() => bookings.find((b) => isActiveStatus(b.status) && b.scheduledAt === null) ?? bookings.find((b) => isActiveStatus(b.status)) ?? null, [bookings]);
  // Dès qu'une réservation active est détectée, on l'« épingle » pour continuer
  // à l'afficher une fois terminée (notation). Mise à jour d'état dérivée pendant le rendu.
  if (focusId === null && view === null && activeBooking) {
    setFocusId(activeBooking.id);
    setView("track");
  }
  const tracked = focusId ? (bookings.find((b) => b.id === focusId) ?? null) : activeBooking;
  const currentView: View = view ?? (activeBooking ? "track" : "order");

  const replaceBooking = useCallback(
    (updated: BookingDTO) => {
      const exists = bookings.some((b) => b.id === updated.id);
      setBookings(exists ? bookings.map((b) => (b.id === updated.id ? updated : b)) : [updated, ...bookings]);
    },
    [bookings, setBookings],
  );

  const selectPoint = useCallback(async (point: LatLng) => {
    const requestId = ++reverseRequest.current;
    setLocation((prev) => ({ ...prev, lat: point.lat, lng: point.lng }));
    setResolvingAddress(true);
    try {
      const { result } = await apiFetch<{ result: GeocodeResultDTO }>(
        `/api/geocode/reverse?lat=${point.lat}&lng=${point.lng}`,
        { space: "client" },
      );
      if (requestId === reverseRequest.current) setLocation({ lat: point.lat, lng: point.lng, address: result.label });
    } catch {
      if (requestId === reverseRequest.current) {
        setLocation({ lat: point.lat, lng: point.lng, address: `Position sélectionnée (${point.lat.toFixed(5)}, ${point.lng.toFixed(5)})` });
      }
    } finally {
      if (requestId === reverseRequest.current) setResolvingAddress(false);
    }
  }, []);

  function onAddressSelected(result: GeocodeResultDTO) {
    reverseRequest.current++;
    setResolvingAddress(false);
    setLocation({ lat: result.lat, lng: result.lng, address: result.label });
    setRecenterKey(`${result.lat},${result.lng}`);
  }

  function locateMe() {
    setGeoError(null);
    if (!("geolocation" in navigator)) {
      setGeoError("La géolocalisation n'est pas disponible sur cet appareil.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const point = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setRecenterKey(`${point.lat},${point.lng}`);
        void selectPoint(point);
      },
      () => setGeoError("Position refusée ou indisponible. Touchez la carte pour choisir l'adresse."),
      { enableHighAccuracy: true, timeout: 8000 },
    );
  }

  if (sessionError) {
    return (
      <div className="flex h-dvh items-center justify-center p-6">
        <Alert onRetry={() => void retry()}>{sessionError}</Alert>
      </div>
    );
  }
  if (!me) return <FullScreenLoader label="Connexion à votre espace…" />;

  // --- Carte ---
  const markers: MapMarker[] = [];
  let route: [LatLng, LatLng] | null = null;
  let fitPoints: LatLng[] | undefined;
  let fitKey: string | undefined;
  const showNearby = currentView !== "track" || !tracked || tracked.status === "PENDING";
  if (currentView === "track" && tracked) {
    const home = { lat: tracked.lat, lng: tracked.lng };
    markers.push({ id: "home", position: home, kind: "home", label: "Adresse d'intervention", title: tracked.address });
    const c = tracked.cleaner;
    const cleanerVisible = c && c.lat !== null && c.lng !== null && (tracked.status === "ACCEPTED" || tracked.status === "ON_THE_WAY");
    if (c && cleanerVisible && c.lat !== null && c.lng !== null) {
      const pos = { lat: c.lat, lng: c.lng };
      markers.push({ id: `cleaner-${c.id}`, position: pos, kind: "cleaner", label: c.fullName, title: "Votre prestataire" });
      if (tracked.status === "ON_THE_WAY") route = [pos, home];
      fitPoints = [home, pos];
    } else {
      fitPoints = [home];
    }
    fitKey = `${tracked.id}-${tracked.status}`;
  } else {
    markers.push({ id: "home", position: location, kind: "home", label: "Adresse d'intervention", title: location.address });
    fitKey = `order-${currentView}-${recenterKey}`;
    fitPoints = [location];
  }
  if (showNearby) {
    for (const c of nearbyPoll.data ?? []) {
      markers.push({ id: `nearby-${c.id}`, position: c, kind: "cleaner", label: c.firstName, title: `★ ${c.ratingAvg.toFixed(1)} · ${c.distanceKm} km` });
    }
  }

  const showRating =
    tracked !== null &&
    tracked.status === "COMPLETED" &&
    !tracked.review &&
    (ratingOpenFor === tracked.id || !dismissedRatings.has(tracked.id));

  const tabs: { key: View; label: string; icon: typeof Sparkles; disabled?: boolean }[] = [
    { key: "order", label: "Commander", icon: Sparkles },
    { key: "track", label: "Suivi", icon: Navigation, disabled: !tracked },
    { key: "history", label: "Historique", icon: History },
  ];

  return (
    <main className="relative h-dvh w-full overflow-hidden bg-slate-100">
      <div className="absolute inset-0">
        <LazyMap
          center={currentView === "track" && tracked ? { lat: tracked.lat, lng: tracked.lng } : location}
          markers={markers}
          route={route}
          fitKey={fitKey}
          fitPoints={fitPoints}
          onMapClick={currentView === "order" ? (p) => void selectPoint(p) : undefined}
        />
      </div>

      <AppHeader
        subtitle="Espace client"
        userName={me.fullName}
        onLogout={() => void logout()}
        right={
          currentView === "order" ? (
            <button
              type="button"
              onClick={locateMe}
              className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/95 text-slate-600 shadow-md backdrop-blur hover:text-emerald-600"
              aria-label="Utiliser ma position"
              title="Utiliser ma position"
            >
              <LocateFixed className="h-5 w-5" aria-hidden />
            </button>
          ) : null
        }
      />

      <BottomSheet
        header={
          <nav className="grid grid-cols-3 gap-1 rounded-2xl bg-slate-100 p-1" aria-label="Navigation">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const active = currentView === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  disabled={tab.disabled}
                  onClick={() => setView(tab.key)}
                  aria-current={active ? "page" : undefined}
                  className={`flex items-center justify-center gap-1.5 rounded-xl px-2 py-2 text-sm font-medium transition disabled:opacity-40 ${
                    active ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  <Icon className="h-4 w-4" aria-hidden /> {tab.label}
                </button>
              );
            })}
          </nav>
        }
      >
        <div className="space-y-3 pt-2">
          {bookingsPoll.error && bookingsPoll.errorStatus !== 401 ? (
            <Alert onRetry={() => void bookingsPoll.refresh()}>{bookingsPoll.error}</Alert>
          ) : null}
          {geoError ? <Alert tone="info">{geoError}</Alert> : null}

          {currentView === "order" ? (
            <BookingForm
              location={location}
              resolvingAddress={resolvingAddress}
              nearbyCount={nearbyPoll.data ? nearbyPoll.data.length : null}
              onAddressSelected={onAddressSelected}
              onCreated={(booking) => {
                replaceBooking(booking);
                setFocusId(booking.id);
                setView("track");
              }}
            />
          ) : null}

          {currentView === "track" ? (
            tracked ? (
              <TrackingPanel
                booking={tracked}
                onUpdated={replaceBooking}
                onRate={() => setRatingOpenFor(tracked.id)}
                onNewBooking={() => {
                  setFocusId(null);
                  setView("order");
                }}
              />
            ) : bookingsPoll.loading ? (
              <Spinner label="Chargement de votre réservation…" />
            ) : (
              <Alert tone="info">Aucune réservation en cours.</Alert>
            )
          ) : null}

          {currentView === "history" ? (
            bookingsPoll.loading && !bookingsPoll.data ? (
              <Spinner label="Chargement de l'historique…" />
            ) : (
              <HistoryList
                bookings={bookings}
                onSelect={(b) => {
                  setFocusId(b.id);
                  setView("track");
                }}
              />
            )
          ) : null}
        </div>
      </BottomSheet>

      {showRating && tracked ? (
        <RatingModal
          booking={tracked}
          onClose={() => {
            setRatingOpenFor(null);
            setDismissedRatings((prev) => new Set(prev).add(tracked.id));
          }}
          onRated={(updated) => {
            replaceBooking(updated);
            setRatingOpenFor(null);
          }}
        />
      ) : null}
    </main>
  );
}
