"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Inbox, LayoutDashboard, Navigation } from "lucide-react";
import { apiFetch, ApiClientError, errorMessage } from "@/lib/api-client";
import type { BookingDTO, CleanerProfileDTO, DashboardDTO, FeedItemDTO } from "@/lib/dto";
import { DEMO_CITY, haversineKm, stepTowards, type LatLng } from "@/lib/geo";
import { usePolling } from "@/hooks/usePolling";
import { useSession } from "@/hooks/useSession";
import { LazyMap } from "@/components/map/LazyMap";
import type { MapMarker } from "@/components/map/types";
import { AppHeader } from "@/components/ui/AppHeader";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Alert } from "@/components/ui/Alert";
import { EmptyState } from "@/components/ui/EmptyState";
import { FullScreenLoader, Spinner } from "@/components/ui/Spinner";
import { OnlineToggle } from "./OnlineToggle";
import { FeedList } from "./FeedList";
import { ActiveMission } from "./ActiveMission";
import { DashboardPanel } from "./DashboardPanel";

type Tab = "requests" | "mission" | "dashboard";

/** Simulation GPS : fraction du trajet parcourue toutes les 3 secondes. */
const GPS_STEP_FRACTION = 0.2;
const GPS_INTERVAL_MS = 3000;

const fetchDashboard = (signal: AbortSignal) => apiFetch<DashboardDTO>("/api/cleaner/dashboard", { space: "cleaner", signal });
const fetchFeed = (signal: AbortSignal) =>
  apiFetch<{ online: boolean; items: FeedItemDTO[] }>("/api/cleaner/feed", { space: "cleaner", signal });

export function CleanerApp() {
  const router = useRouter();
  const { me, error: sessionError, retry, logout } = useSession("cleaner");
  const [tab, setTab] = useState<Tab | null>(null);
  const [toggling, setToggling] = useState(false);
  const [acceptingId, setAcceptingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [highlightedId, setHighlightedId] = useState<string | null>(null);

  const dashboardPoll = usePolling(fetchDashboard, 3000, me !== null);
  const { refresh: refreshDashboard, setData: setDashboard } = dashboardPoll;
  const dashboard = dashboardPoll.data;
  const profile = dashboard?.profile ?? null;
  const active = dashboard?.activeBooking ?? null;
  const online = profile?.isAvailable ?? false;

  const feedPoll = usePolling(fetchFeed, 3000, me !== null && online && active === null);
  const feedItems = online && active === null ? (feedPoll.data?.items ?? []) : [];

  useEffect(() => {
    if (dashboardPoll.errorStatus === 401) router.replace("/login");
  }, [dashboardPoll.errorStatus, router]);

  const setProfile = useCallback(
    (next: CleanerProfileDTO) => {
      if (dashboard) setDashboard({ ...dashboard, profile: next });
    },
    [dashboard, setDashboard],
  );

  const setActive = useCallback(
    (booking: BookingDTO) => {
      if (!dashboard) return;
      const finished = booking.status === "COMPLETED" || booking.status === "CANCELLED";
      setDashboard({ ...dashboard, activeBooking: finished ? null : booking });
      void refreshDashboard();
    },
    [dashboard, setDashboard, refreshDashboard],
  );

  // --- Simulation GPS pendant le trajet (ON_THE_WAY) ---
  const positionRef = useRef<LatLng | null>(null);
  useEffect(() => {
    if (profile && profile.lat !== null && profile.lng !== null) positionRef.current = { lat: profile.lat, lng: profile.lng };
  }, [profile]);

  const travelling = active?.status === "ON_THE_WAY";
  const targetLat = active?.lat;
  const targetLng = active?.lng;
  useEffect(() => {
    if (!travelling || targetLat === undefined || targetLng === undefined) return;
    const target: LatLng = { lat: targetLat, lng: targetLng };
    const timer = window.setInterval(() => {
      const from = positionRef.current;
      if (!from) return;
      const remaining = haversineKm(from, target);
      if (remaining < 0.03) return;
      const next = remaining < 0.15 ? target : stepTowards(from, target, GPS_STEP_FRACTION);
      positionRef.current = next;
      apiFetch<{ profile: CleanerProfileDTO }>("/api/cleaner/location", { method: "POST", space: "cleaner", body: next })
        .then(() => refreshDashboard())
        .catch(() => undefined);
    }, GPS_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [travelling, targetLat, targetLng, refreshDashboard]);

  async function toggleOnline() {
    setToggling(true);
    setActionError(null);
    try {
      const { profile: next } = await apiFetch<{ profile: CleanerProfileDTO }>("/api/cleaner/availability", {
        method: "POST",
        space: "cleaner",
        body: { isAvailable: !online },
      });
      setProfile(next);
      if (next.isAvailable) void feedPoll.refresh();
    } catch (err) {
      setActionError(errorMessage(err));
    } finally {
      setToggling(false);
    }
  }

  async function accept(id: string) {
    setAcceptingId(id);
    setActionError(null);
    try {
      const { booking } = await apiFetch<{ booking: BookingDTO }>(`/api/bookings/${id}/accept`, {
        method: "POST",
        space: "cleaner",
      });
      setActive(booking);
      setTab("mission");
    } catch (err) {
      setActionError(errorMessage(err));
      if (err instanceof ApiClientError && err.status === 409) void feedPoll.refresh();
    } finally {
      setAcceptingId(null);
    }
  }

  if (sessionError) {
    return (
      <div className="flex h-dvh items-center justify-center p-6">
        <Alert onRetry={() => void retry()}>{sessionError}</Alert>
      </div>
    );
  }
  if (!me) return <FullScreenLoader label="Connexion à votre espace…" />;

  const currentTab: Tab = tab ?? (active ? "mission" : "requests");

  // --- Carte ---
  const myPosition: LatLng | null = profile && profile.lat !== null && profile.lng !== null ? { lat: profile.lat, lng: profile.lng } : null;
  const markers: MapMarker[] = [];
  let route: [LatLng, LatLng] | null = null;
  let fitKey: string | undefined;
  let fitPoints: LatLng[] | undefined;
  if (myPosition) {
    markers.push({ id: "me", position: myPosition, kind: "me", label: "Vous", title: online ? "En ligne" : "Hors ligne" });
  }
  if (active) {
    const home = { lat: active.lat, lng: active.lng };
    markers.push({ id: `job-${active.id}`, position: home, kind: "home", label: active.client.fullName, title: active.address });
    if (myPosition && (active.status === "ACCEPTED" || active.status === "ON_THE_WAY")) route = [myPosition, home];
    fitKey = `active-${active.id}-${active.status}`;
    fitPoints = myPosition ? [myPosition, home] : [home];
  } else {
    for (const item of feedItems) {
      markers.push({ id: item.id, position: item, kind: "job", label: `${item.durationHours} h · ${item.cleanerPayout.toFixed(2)} €`, title: item.address });
    }
    const highlighted = feedItems.find((i) => i.id === highlightedId);
    if (highlighted) {
      fitKey = `highlight-${highlighted.id}`;
      fitPoints = myPosition ? [myPosition, highlighted] : [highlighted];
    } else if (myPosition) {
      fitKey = `me-${online ? "on" : "off"}`;
      fitPoints = [myPosition];
    }
  }

  const tabs: { key: Tab; label: string; icon: typeof Inbox; badge?: number }[] = [
    { key: "requests", label: "Demandes", icon: Inbox, badge: feedItems.length },
    { key: "mission", label: "Mission", icon: Navigation, badge: active ? 1 : 0 },
    { key: "dashboard", label: "Tableau", icon: LayoutDashboard },
  ];

  return (
    <main className="relative h-dvh w-full overflow-hidden bg-slate-100">
      <div className="absolute inset-0">
        <LazyMap
          center={myPosition ?? DEMO_CITY}
          zoom={13}
          markers={markers}
          route={route}
          fitKey={fitKey}
          fitPoints={fitPoints}
          onMarkerClick={(id) => {
            if (!active && feedItems.some((i) => i.id === id)) {
              setHighlightedId(id);
              setTab("requests");
            }
          }}
        />
      </div>

      <AppHeader
        subtitle="Espace prestataire"
        userName={me.fullName}
        onLogout={() => void logout()}
        right={profile ? <OnlineToggle online={online} pending={toggling} disabled={active !== null && online} onToggle={() => void toggleOnline()} /> : null}
      />

      <BottomSheet
        header={
          <nav className="grid grid-cols-3 gap-1 rounded-2xl bg-slate-100 p-1" aria-label="Navigation">
            {tabs.map((t) => {
              const Icon = t.icon;
              const isActive = currentTab === t.key;
              return (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setTab(t.key)}
                  aria-current={isActive ? "page" : undefined}
                  className={`relative flex items-center justify-center gap-1.5 rounded-xl px-2 py-2 text-sm font-medium transition ${
                    isActive ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  <Icon className="h-4 w-4" aria-hidden /> {t.label}
                  {t.badge ? (
                    <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-amber-500 px-1 text-[10px] font-bold text-white">
                      {t.badge}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </nav>
        }
      >
        <div className="space-y-3 pt-2">
          {dashboardPoll.error && dashboardPoll.errorStatus !== 401 ? (
            <Alert onRetry={() => void dashboardPoll.refresh()}>{dashboardPoll.error}</Alert>
          ) : null}
          {feedPoll.error && online && !active ? <Alert onRetry={() => void feedPoll.refresh()}>{feedPoll.error}</Alert> : null}
          {actionError ? <Alert>{actionError}</Alert> : null}

          {!dashboard ? (
            <Spinner label="Chargement de votre tableau de bord…" />
          ) : currentTab === "requests" ? (
            active ? (
              <Alert tone="info">Vous avez une mission en cours. Terminez-la pour recevoir de nouvelles demandes.</Alert>
            ) : (
              <FeedList
                online={online}
                loading={feedPoll.loading}
                items={feedItems}
                acceptingId={acceptingId}
                blocked={active !== null}
                highlightedId={highlightedId}
                onAccept={(id) => void accept(id)}
                onHighlight={setHighlightedId}
              />
            )
          ) : currentTab === "mission" ? (
            active ? (
              <ActiveMission booking={active} onUpdated={setActive} />
            ) : (
              <EmptyState icon={Navigation} title="Aucune mission en cours">
                Acceptez une demande dans l&apos;onglet « Demandes ».
              </EmptyState>
            )
          ) : (
            <DashboardPanel dashboard={dashboard} />
          )}
        </div>
      </BottomSheet>
    </main>
  );
}
