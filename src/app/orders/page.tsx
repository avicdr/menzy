'use client';

import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ChefHat,
  Bell,
  BellOff,
  Clock,
  CheckCircle2,
  XCircle,
  AlertCircle,
  LogOut,
  RefreshCw,
  Utensils,
  History,
  Check,
  ChevronRight,
  Flame,
  Volume2,
  WifiOff,
  Eye,
  X,
  Sparkles,
  MapPin,
  Timer,
  Layers,
  FileText,
  Lock,
  CreditCard,
  Mail,
} from 'lucide-react';
import { formatCurrencyMinor } from '@/lib/payments/plans';
import { SUPPORT_EMAIL_DISPLAY, SUPPORT_EMAIL_HREF } from '@/lib/support/contact';
import { Portal } from '@/components/ui/Portal';
import { generateStaffTypographyVars } from '@/lib/theme/theme-presets';
import { useManagementLanguage } from '@/lib/i18n/management-i18n';
import { LanguagePreferenceModal } from '@/components/i18n/LanguagePreferenceModal';
import { LanguageSwitcher } from '@/components/i18n/LanguageSwitcher';
import {
  SESSION_CACHE_TTLS,
  cacheKeys,
  clearAllDashboardSessionCaches,
  dedupeClientRequest,
  invalidateRestaurantSessionCache,
  readSessionCache,
  syncCachedTablesActiveOrderCounts,
  writeSessionCache,
} from '@/lib/cache/dashboard-session-cache';

/**
 * Web Audio API synthesized order bell chime (no external audio assets required)
 */
function playOrderChime() {
  try {
    const AudioContext = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContext) return;
    const ctx = new AudioContext();

    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const gain = ctx.createGain();

    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(587.33, ctx.currentTime); // D5
    osc1.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.15); // A5

    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(880, ctx.currentTime + 0.15);
    osc2.frequency.exponentialRampToValueAtTime(1174.66, ctx.currentTime + 0.4); // D6

    gain.gain.setValueAtTime(0.35, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.85);

    osc1.connect(gain);
    osc2.connect(gain);
    gain.connect(ctx.destination);

    osc1.start(ctx.currentTime);
    osc2.start(ctx.currentTime + 0.1);
    osc1.stop(ctx.currentTime + 0.85);
    osc2.stop(ctx.currentTime + 0.85);
  } catch (err) {
    console.warn('Audio chime playback blocked or not supported:', err);
  }
}

function showTerminalNotification(title: string, body: string, tag: string) {
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;

  new Notification(title, {
    body,
    tag,
    icon: '/icon.png',
  });
}

export default function StaffOrderPortalPage() {
  const router = useRouter();
  const { t } = useManagementLanguage();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [subscriptionPaused, setSubscriptionPaused] = useState<{
    error?: string;
    code?: string;
    supportEmail?: string;
    restaurantName?: string;
  } | null>(null);

  const [restaurantData, setRestaurantData] = useState<any>(null);
  const [orders, setOrders] = useState<any[]>([]);
  const [selectedOrder, setSelectedOrder] = useState<any | null>(null);

  // Waiter Service Calls
  const [serviceCalls, setServiceCalls] = useState<any[]>([]);
  const [resolvingCallId, setResolvingCallId] = useState<string | null>(null);
  const previousCallCount = useRef(0);
  const knownOrderIdsRef = useRef<Set<string>>(new Set());
  const knownCallIdsRef = useRef<Set<string>>(new Set());
  const restaurantDataRef = useRef<any>(null);
  restaurantDataRef.current = restaurantData;
  const ordersRef = useRef<any[]>([]);
  ordersRef.current = orders;
  const serviceCallsRef = useRef<any[]>([]);
  serviceCallsRef.current = serviceCalls;
  const hasThemeRef = useRef(false);

  // Active filter tab for responsive / tablet view
  const [activeStageFilter, setActiveStageFilter] = useState<'ALL' | 'PLACED' | 'ACCEPTED' | 'PREPARING' | 'READY' | 'SERVED'>('ALL');

  // Sound settings
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [notificationPermission, setNotificationPermission] = useState<NotificationPermission | 'unsupported'>('default');
  const [lastSyncedAt, setLastSyncedAt] = useState<Date | null>(null);
  const [isOnline, setIsOnline] = useState(true);
  const soundEnabledRef = useRef(false);
  soundEnabledRef.current = soundEnabled;
  const previousPlacedCount = useRef(0);

  // Per-order optimistic transition & race-proof polling guards
  const [updatingOrders, setUpdatingOrders] = useState<Record<string, string>>({});
  const [actionError, setActionError] = useState<string | null>(null);
  const inFlightMutationsRef = useRef<Map<string, number>>(new Map());
  const recentlyUpdatedRef = useRef<Map<string, { status: string; expiresAt: number }>>(new Map());
  const mutationSeqRef = useRef(0);
  const inFlightPollRef = useRef(false);

  // Load sound setting from localStorage
  useEffect(() => {
    try {
      const savedSound = localStorage.getItem('dishora_order_sound_enabled');
      if (savedSound === 'true') setSoundEnabled(true);
    } catch { }
    setNotificationPermission(
      typeof Notification === 'undefined' ? 'unsupported' : Notification.permission
    );
    setIsOnline(navigator.onLine);
  }, []);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
    };
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const enableTerminalAlerts = async () => {
    setSoundEnabled(true);
    playOrderChime();
    try {
      localStorage.setItem('dishora_order_sound_enabled', 'true');
    } catch { }

    if (typeof Notification === 'undefined') {
      setNotificationPermission('unsupported');
      return;
    }
    const permission = await Notification.requestPermission();
    setNotificationPermission(permission);
    if (permission === 'granted') {
      showTerminalNotification(
        'Menzy terminal alerts are on',
        'New orders and table calls will appear here while this terminal is open.',
        'menzy-alerts-enabled'
      );
    }
  };

  const toggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    if (next) playOrderChime();
    try {
      localStorage.setItem('dishora_order_sound_enabled', String(next));
    } catch { }
  };

  // Hydrate from session cache on client mount (post-SSR) for instant navigation back to /orders
  useEffect(() => {
    const cached = readSessionCache<any>(
      cacheKeys.ordersLive('_auto'),
      SESSION_CACHE_TTLS.ORDERS_LIVE_MAX_MS
    );
    if (!cached?.data) return;

    const cachedPayload = cached.data;
    const cachedOrders = Array.isArray(cachedPayload.orders) ? cachedPayload.orders : [];
    const cachedCalls = Array.isArray(cachedPayload.calls) ? cachedPayload.calls : [];

    restaurantDataRef.current = cachedPayload;
    ordersRef.current = cachedOrders;
    serviceCallsRef.current = cachedCalls;
    hasThemeRef.current = Boolean(cachedPayload.restaurantTheme);
    previousPlacedCount.current = cachedOrders.filter((o: any) => o.status === 'PLACED').length;
    previousCallCount.current = cachedCalls.length;
    knownOrderIdsRef.current = new Set(cachedOrders.map((order: any) => order.id));
    knownCallIdsRef.current = new Set(cachedCalls.map((call: any) => call.id));

    setRestaurantData(cachedPayload);
    setOrders(cachedOrders);
    setServiceCalls(cachedCalls);
    setLoading(false);
  }, []);

  // Fetch active orders & service calls in 1 request via the staff-aware _auto endpoint
  const fetchOrders = async (isManual = false) => {
    if (inFlightPollRef.current && !isManual) {
      return;
    }
    inFlightPollRef.current = true;
    const fetchStartedAt = Date.now();
    try {
      if (isManual) setRefreshing(true);

      const themeQuery = hasThemeRef.current ? '' : '&includeTheme=1';
      const requestKey = `${cacheKeys.ordersLive('_auto')}:poll`;
      const result = await dedupeClientRequest(requestKey, async () => {
        const res = await fetch(
          `/api/restaurants/_auto/orders?limit=60&includeCalls=1${themeQuery}`,
          {
            headers: { 'Cache-Control': 'no-cache' },
          }
        );
        const data = await res.json().catch(() => ({}));
        return { ok: res.ok, status: res.status, data };
      });

      if (result.status === 401) {
        clearAllDashboardSessionCaches();
        router.push('/orders/login');
        return;
      }

      if (result.status === 402) {
        clearAllDashboardSessionCaches();
        const pausedJson = result.data || {};
        setSubscriptionPaused({
          error:
            pausedJson.error ||
            'Your 14-day free trial or subscription has ended. Ask the owner to activate a plan in Owner Billing.',
          code: pausedJson.code,
          supportEmail: pausedJson.supportEmail || SUPPORT_EMAIL_DISPLAY,
          restaurantName: pausedJson.restaurantName,
        });
        return;
      }

      if (result.status === 403) {
        clearAllDashboardSessionCaches();
        setError(result.data?.error || 'Access denied for this restaurant.');
        return;
      }

      if (result.ok) {
        setSubscriptionPaused(null);
        const data = result.data || {};
        const prevRestaurantId = restaurantDataRef.current?.restaurantId;
        const switchedRestaurant =
          Boolean(prevRestaurantId) && prevRestaurantId !== data.restaurantId;
        const resolvedTheme =
          data.restaurantTheme ??
          (!switchedRestaurant ? restaurantDataRef.current?.restaurantTheme : null) ??
          null;
        if (resolvedTheme) {
          hasThemeRef.current = true;
        } else if (switchedRestaurant) {
          hasThemeRef.current = false;
        }

        const fetchedOrders: any[] = Array.isArray(data.orders) ? data.orders : [];
        let merged: any[];

        if (switchedRestaurant) {
          merged = fetchedOrders;
          inFlightMutationsRef.current.clear();
          recentlyUpdatedRef.current.clear();
          previousPlacedCount.current = 0;
          previousCallCount.current = 0;
          knownOrderIdsRef.current.clear();
          knownCallIdsRef.current.clear();
        } else {
          const prevOrders = ordersRef.current;
          const now = Date.now();
          const prevById = new Map(prevOrders.map((o) => [o.id, o]));
          const handledIds = new Set<string>();
          merged = [];

          for (const serverOrder of fetchedOrders) {
            handledIds.add(serverOrder.id);
            const inFlight = inFlightMutationsRef.current.has(serverOrder.id);
            const recent = recentlyUpdatedRef.current.get(serverOrder.id);
            const localOrder = prevById.get(serverOrder.id);

            if (inFlight) {
              if (localOrder) merged.push(localOrder);
              continue;
            }
            if (recent && recent.expiresAt > now) {
              if (
                recent.status === 'COMPLETED' ||
                recent.status === 'REJECTED' ||
                recent.status === 'CANCELLED'
              ) {
                continue;
              }
              if (localOrder && serverOrder.status !== recent.status) {
                merged.push(localOrder);
                continue;
              }
            }
            merged.push(serverOrder);
          }

          // Preserve brand-new optimistic non-terminal orders during in-flight / overlap window
          for (const localOrder of prevOrders) {
            if (handledIds.has(localOrder.id)) continue;
            const inFlight = inFlightMutationsRef.current.has(localOrder.id);
            const recent = recentlyUpdatedRef.current.get(localOrder.id);
            if (inFlight || (recent && recent.expiresAt > now && recent.expiresAt > fetchStartedAt)) {
              if (!['COMPLETED', 'REJECTED', 'CANCELLED'].includes(localOrder.status)) {
                merged.unshift(localOrder);
              }
            }
          }
        }

        const activeCalls: any[] = Array.isArray(data.calls)
          ? data.calls
          : switchedRestaurant
          ? []
          : serviceCallsRef.current;

        const nextRestaurantData = {
          ...data,
          restaurantTheme: resolvedTheme,
          orders: merged,
          calls: activeCalls,
        };

        restaurantDataRef.current = nextRestaurantData;
        ordersRef.current = merged;
        serviceCallsRef.current = activeCalls;

        setRestaurantData(nextRestaurantData);
        setOrders(merged);
        setError(null);

        // Track IDs instead of counts so a replacement ticket can never be hidden by an equal count.
        const newPlacedOrders = fetchedOrders.filter(
          (order: any) => order.status === 'PLACED' && !knownOrderIdsRef.current.has(order.id)
        );
        const placedCount = fetchedOrders.filter((o: any) => o.status === 'PLACED').length;
        if (newPlacedOrders.length > 0 && soundEnabledRef.current) {
          playOrderChime();
        }
        if (newPlacedOrders.length > 0) {
          const firstOrder = newPlacedOrders[0];
          showTerminalNotification(
            newPlacedOrders.length === 1
              ? `New order #${firstOrder.orderNumber}`
              : `${newPlacedOrders.length} new orders`,
            newPlacedOrders.length === 1
              ? `${firstOrder.table?.name || 'Table'} · ${firstOrder.items?.length || 0} items`
              : 'Open the Menzy terminal to review the new tickets.',
            `menzy-orders-${newPlacedOrders.map((order: any) => order.id).join('-')}`
          );
        }
        knownOrderIdsRef.current = new Set(fetchedOrders.map((order: any) => order.id));
        previousPlacedCount.current = placedCount;

        if (Array.isArray(data.calls)) {
          setServiceCalls(activeCalls);
          const newCalls = activeCalls.filter((call: any) => !knownCallIdsRef.current.has(call.id));
          if (newCalls.length > 0 && soundEnabledRef.current) {
            playOrderChime();
          }
          for (const call of newCalls) {
            showTerminalNotification(
              `${call.tableName || 'Table'} needs service`,
              call.callType === 'BILL' ? 'Bill requested' : call.callType === 'WATER' ? 'Water requested' : call.callType === 'CUTLERY' ? 'Cutlery requested' : 'Waiter requested',
              `menzy-call-${call.id}`
            );
          }
          knownCallIdsRef.current = new Set(activeCalls.map((call: any) => call.id));
          previousCallCount.current = activeCalls.length;
        }

        writeSessionCache(cacheKeys.ordersLive('_auto'), nextRestaurantData);
        if (data.restaurantId) {
          syncCachedTablesActiveOrderCounts(data.restaurantId, merged);
        }
        setLastSyncedAt(new Date());
      }
    } catch (err: any) {
      console.error('Fetch orders error:', err);
      setError('Live sync is temporarily unavailable. Orders shown may be out of date.');
    } finally {
      inFlightPollRef.current = false;
      setLoading(false);
      setRefreshing(false);
    }
  };

  const handleResolveCall = async (callId: string) => {
    try {
      setResolvingCallId(callId);
      const res = await fetch('/api/restaurants/_auto/service-calls', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ callId }),
      });
      if (res.status === 402) {
        clearAllDashboardSessionCaches();
        const pausedJson = await res.json().catch(() => ({}));
        setSubscriptionPaused({
          error:
            pausedJson.error ||
            'Your 14-day free trial or subscription has ended. Ask the owner to activate a plan in Owner Billing.',
          code: pausedJson.code,
          supportEmail: pausedJson.supportEmail || SUPPORT_EMAIL_DISPLAY,
          restaurantName: pausedJson.restaurantName || restaurantData?.restaurantName,
        });
        return;
      }
      if (res.ok) {
        const nextCalls = serviceCallsRef.current.filter((c) => c.id !== callId);
        serviceCallsRef.current = nextCalls;
        setServiceCalls(nextCalls);
        previousCallCount.current = Math.max(0, previousCallCount.current - 1);
        if (restaurantDataRef.current) {
          const nextSnapshot = { ...restaurantDataRef.current, calls: nextCalls };
          restaurantDataRef.current = nextSnapshot;
          writeSessionCache(cacheKeys.ordersLive('_auto'), nextSnapshot);
        }
      }
    } catch (err) {
      console.error('Failed to resolve waiter call:', err);
    } finally {
      setResolvingCallId(null);
    }
  };

  useEffect(() => {
    if (subscriptionPaused) return;
    fetchOrders();

    // Keep polling while hidden so browser notifications can still surface new work.
    const interval = setInterval(() => {
      fetchOrders();
    }, 4000);

    const handleVisibilityChange = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        fetchOrders();
      }
    };
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleVisibilityChange);
    }

    return () => {
      clearInterval(interval);
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibilityChange);
      }
    };
  }, [subscriptionPaused]);

  const handleUpdateStatus = async (orderId: string, targetStatus: string, reason?: string) => {
    if (inFlightMutationsRef.current.has(orderId)) return;

    const existingOrder = orders.find((o) => o.id === orderId);
    if (!existingOrder) return;

    const seq = ++mutationSeqRef.current;
    inFlightMutationsRef.current.set(orderId, seq);
    setActionError(null);
    setUpdatingOrders((prev) => ({ ...prev, [orderId]: targetStatus }));

    const isTerminal =
      targetStatus === 'COMPLETED' || targetStatus === 'REJECTED' || targetStatus === 'CANCELLED';
    const nowIso = new Date().toISOString();

    const nextOrders = isTerminal
      ? ordersRef.current.filter((o) => o.id !== orderId)
      : ordersRef.current.map((o) =>
          o.id === orderId
            ? {
                ...o,
                status: targetStatus,
                updatedAt: nowIso,
                ...(targetStatus === 'ACCEPTED' ? { acceptedAt: nowIso } : {}),
                ...(targetStatus === 'PREPARING' ? { preparingAt: nowIso } : {}),
                ...(targetStatus === 'READY' ? { readyAt: nowIso } : {}),
                ...(targetStatus === 'SERVED' ? { servedAt: nowIso } : {}),
              }
            : o
        );

    // Immediate optimistic transition so Kanban reflects new state at 0ms
    ordersRef.current = nextOrders;
    setOrders(nextOrders);

    if (selectedOrder?.id === orderId) {
      setSelectedOrder(null);
    }

    try {
      const restId = restaurantData?.restaurantId || '_auto';

      const res = await fetch(`/api/restaurants/${restId}/orders/${orderId}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: targetStatus, reason }),
      });
      const data = await res.json().catch(() => ({}));

      if (res.status === 402) {
        clearAllDashboardSessionCaches();
        setSubscriptionPaused({
          error:
            data.error ||
            'Your 14-day free trial or subscription has ended. Ask the owner to activate a plan in Owner Billing.',
          code: data.code,
          supportEmail: data.supportEmail || SUPPORT_EMAIL_DISPLAY,
          restaurantName: data.restaurantName || restaurantData?.restaurantName,
        });
        throw new Error(data.error || 'Subscription required');
      }

      if (!res.ok) {
        throw new Error(data.error || 'Action rejected');
      }

      recentlyUpdatedRef.current.set(orderId, {
        status: targetStatus,
        expiresAt: Date.now() + 4500,
      });

      const serverOrder = data.order;
      let syncedOrders = nextOrders;
      if (serverOrder && !isTerminal) {
        syncedOrders = ordersRef.current.map((o) =>
          o.id === orderId
            ? {
                ...o,
                status: serverOrder.status,
                acceptedAt: serverOrder.acceptedAt ?? o.acceptedAt,
                preparingAt: serverOrder.preparingAt ?? o.preparingAt,
                readyAt: serverOrder.readyAt ?? o.readyAt,
                servedAt: serverOrder.servedAt ?? o.servedAt,
                updatedAt: serverOrder.updatedAt ?? o.updatedAt,
              }
            : o
        );
        ordersRef.current = syncedOrders;
        setOrders(syncedOrders);
      }

      if (restaurantDataRef.current) {
        const nextSnapshot = { ...restaurantDataRef.current, orders: syncedOrders };
        restaurantDataRef.current = nextSnapshot;
        writeSessionCache(cacheKeys.ordersLive('_auto'), nextSnapshot);
      }
      if (restaurantData?.restaurantId) {
        invalidateRestaurantSessionCache(restaurantData.restaurantId, [
          'ordersHistory',
          'ordersAnalytics',
        ]);
        syncCachedTablesActiveOrderCounts(restaurantData.restaurantId, syncedOrders);
      }
      invalidateRestaurantSessionCache('_auto', ['ordersHistory']);
    } catch (err: any) {
      // Roll back optimistic state cleanly and show non-blocking error banner
      setOrders((prev) => {
        const rolledBack = prev.some((o) => o.id === orderId)
          ? prev.map((o) => (o.id === orderId ? existingOrder : o))
          : [existingOrder, ...prev].sort(
              (a, b) => new Date(b.placedAt).getTime() - new Date(a.placedAt).getTime()
            );
        ordersRef.current = rolledBack;
        return rolledBack;
      });
      setActionError(
        `Ticket #${existingOrder.orderNumber}: ${err?.message || 'Status update failed'}`
      );
    } finally {
      if (inFlightMutationsRef.current.get(orderId) === seq) {
        inFlightMutationsRef.current.delete(orderId);
      }
      setUpdatingOrders((prev) => {
        if (!(orderId in prev)) return prev;
        const next = { ...prev };
        delete next[orderId];
        return next;
      });
    }
  };

  const handleLogout = async () => {
    clearAllDashboardSessionCaches();
    await fetch('/api/staff/logout', { method: 'POST' });
    router.push('/orders/login');
  };

  // Format relative elapsed time with urgency classification
  const getElapsedInfo = (dateStr: string) => {
    const elapsedSeconds = Math.max(0, Math.floor((Date.now() - new Date(dateStr).getTime()) / 1000));
    const mins = Math.floor(elapsedSeconds / 60);

    let text = `${elapsedSeconds}s`;
    if (mins >= 1) text = `${mins}m`;
    if (mins >= 60) text = `${Math.floor(mins / 60)}h ${mins % 60}m`;

    let urgency: 'normal' | 'warn' | 'critical' = 'normal';
    if (mins >= 15) urgency = 'critical';
    else if (mins >= 7) urgency = 'warn';

    return { text, mins, urgency };
  };

  const staffTypographyStyle = useMemo(
    () => generateStaffTypographyVars(restaurantData?.restaurantTheme),
    [restaurantData?.restaurantTheme]
  );

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0C0907] text-cream-100 font-sans">
        <div className="flex flex-col items-center gap-3">
          <div className="w-12 h-12 border-4 border-terracotta border-t-transparent rounded-full animate-spin" />
          <p className="text-sm font-serif font-semibold tracking-wide text-cream-100">
            {t('kitchen.connecting', 'Connecting to Live Kitchen Display...')}
          </p>
        </div>
      </div>
    );
  }

  if (subscriptionPaused) {
    const pausedSupportEmail = subscriptionPaused.supportEmail || SUPPORT_EMAIL_DISPLAY;
    const pausedVenueName =
      subscriptionPaused.restaurantName || restaurantData?.restaurantName || 'this venue';

    return (
      <div
        style={staffTypographyStyle}
        className="min-h-screen flex items-center justify-center bg-[#0A0705] text-cream-100 p-4 font-sans selection:bg-terracotta selection:text-white"
      >
        <div className="w-full max-w-md p-6 sm:p-8 bg-[#140E0A] border border-amber-700/50 rounded-3xl shadow-2xl text-center space-y-5">
          <div className="w-14 h-14 rounded-2xl bg-amber-500/15 border border-amber-500/40 text-amber-400 flex items-center justify-center mx-auto">
            <Lock className="w-7 h-7" />
          </div>
          <div className="space-y-1.5">
            <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-mono uppercase tracking-wider bg-amber-500/15 text-amber-300 border border-amber-500/30">
              {subscriptionPaused.code === 'TRIAL_EXPIRED' ? '14-Day Free Trial Ended' : 'Subscription Paused'}
            </span>
            <h1 className="font-serif text-2xl font-bold text-cream-50 pt-1">
              {t('kitchen.terminalPaused', 'Kitchen & Service Terminal Paused')}
            </h1>
            <p className="text-xs text-taupe-300 leading-relaxed pt-1">
              {subscriptionPaused.error ||
                `Live kitchen ticketing and table service alerts for ${pausedVenueName} are paused until the owner activates a subscription in the Billing panel.`}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
            <Link
              href="/login"
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-terracotta hover:bg-terracotta-600 text-white text-xs font-bold transition-colors shadow-lg shadow-terracotta/20"
            >
              <CreditCard className="w-3.5 h-3.5" />
              <span>Owner Billing Console</span>
            </Link>
            <button
              type="button"
              onClick={() => fetchOrders(true)}
              disabled={refreshing}
              className="px-4 py-2.5 rounded-xl bg-espresso-800 hover:bg-espresso-700 text-cream-100 text-xs font-semibold transition-colors inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              <span>{t('kitchen.checkStatus', 'Check Status')}</span>
            </button>
          </div>

          <div className="pt-3 border-t border-espresso-800/80 flex flex-col items-center gap-2 text-xs">
            <span className="text-[11px] text-taupe-400">
              Setup &amp; billing queries? Contact support:
            </span>
            <a
              href={pausedSupportEmail ? `mailto:${pausedSupportEmail}` : SUPPORT_EMAIL_HREF}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-espresso-900 border border-espresso-700 text-amber-300 hover:text-amber-200 font-mono font-semibold transition-colors"
            >
              <Mail className="w-3.5 h-3.5" />
              <span>{pausedSupportEmail}</span>
            </a>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1 text-[11px] text-taupe-400 hover:text-rose-400 transition-colors pt-1"
            >
              <LogOut className="w-3 h-3" />
              <span>{t('kitchen.switchTerminal', 'Switch or Log Out Terminal')}</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const placedOrders = orders.filter((o) => o.status === 'PLACED');
  const acceptedOrders = orders.filter((o) => o.status === 'ACCEPTED');
  const preparingOrders = orders.filter((o) => o.status === 'PREPARING');
  const readyOrders = orders.filter((o) => o.status === 'READY');
  const servedOrders = orders.filter((o) => o.status === 'SERVED');

  return (
    <div
      style={staffTypographyStyle}
      className="min-h-screen bg-[#0A0705] text-cream-100 flex flex-col font-sans selection:bg-terracotta selection:text-white"
    >
      {/* =========================================================================
          OPERATIONAL KDS HEADER BAR
      ========================================================================= */}
      <header className="px-4 sm:px-6 py-3.5 bg-[#140E0A]/95 backdrop-blur-md border-b border-espresso-800/90 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0 shadow-xl sticky top-0 z-30">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-terracotta to-terracotta-700 text-white flex items-center justify-center font-bold shadow-lg shadow-terracotta/20 border border-terracotta-400/30 shrink-0">
            <ChefHat className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="font-serif text-lg sm:text-xl font-bold text-cream-50 tracking-tight leading-tight">
                {restaurantData?.restaurantName || t('kitchen.orderTerminal', 'Order Terminal')}
              </h1>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 flex items-center gap-1.5 shadow-sm">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" /> {t('kitchen.liveKdsBadge', 'LIVE KDS')}
              </span>
            </div>
            <div className="text-[11px] text-taupe-400 flex items-center gap-2 mt-0.5">
              <span className="font-medium text-cream-200">{restaurantData?.actor?.name || 'Staff User'}</span>
              <span className="text-taupe-600">•</span>
              <span className="font-mono text-terracotta-400 font-semibold tracking-wider uppercase text-[10px]">
                {restaurantData?.actor?.role || 'TERMINAL'}
              </span>
              <span className="text-taupe-600">•</span>
              <span className="font-mono text-taupe-400 text-[10px]">
                {t('kitchen.activeTicketsBadge', '{count} Active Tickets', { count: orders.length })}
              </span>
              {serviceCalls.length > 0 && (
                <>
                  <span className="text-taupe-600">•</span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/40 animate-pulse flex items-center gap-1">
                    <Bell className="w-3 h-3 text-amber-400" />
                    {t('kitchen.tableCallsBadge', '{count} Table Calls', { count: serviceCalls.length })}
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Action Controls Strip */}
        <div className="flex items-center gap-2 sm:gap-2.5 self-end sm:self-auto">
          {/* Language Switcher */}
          <LanguageSwitcher theme="dark" variant="toggle" size="sm" />

          {/* Sound Chime Toggle */}
          <button
            onClick={toggleSound}
            className={`px-3 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition-all shadow-sm ${soundEnabled
                ? 'bg-amber-950/80 border-amber-600/70 text-amber-300 ring-1 ring-amber-500/30'
                : 'bg-espresso-900 border-espresso-800 text-taupe-400 hover:text-white hover:bg-espresso-800'
              }`}
            title={soundEnabled ? t('kitchen.soundEnabledTitle', 'Order audio chime enabled (Click to mute)') : t('kitchen.soundDisabledTitle', 'Order audio chime disabled (Click to enable)')}
          >
            {soundEnabled ? <Bell className="w-3.5 h-3.5 text-amber-400 animate-bounce" /> : <BellOff className="w-3.5 h-3.5" />}
            <span className="text-[11px] font-mono">{soundEnabled ? t('kitchen.soundChimeOn', 'CHIME ON') : t('kitchen.soundMuted', 'MUTED')}</span>
          </button>

          {/* Refresh Action */}
          <button
            onClick={() => fetchOrders(true)}
            disabled={refreshing}
            className="p-2 rounded-xl text-taupe-300 hover:text-white hover:bg-espresso-800 border border-espresso-800 transition-colors shrink-0"
            title={t('kitchen.refreshOrdersTitle', 'Refresh Live Orders')}
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin text-terracotta' : ''}`} />
          </button>

          {/* Order History */}
          <Link
            href="/orders/history"
            className="px-3 py-1.5 rounded-xl bg-espresso-800 hover:bg-espresso-700 border border-espresso-700 text-cream-100 text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-sm"
          >
            <History className="w-3.5 h-3.5 text-amber-400" />
            <span className="hidden sm:inline">{t('kitchen.orderHistoryTitle', 'Order History')}</span>
          </Link>

          {/* Logout */}
          <button
            onClick={handleLogout}
            className="p-2 rounded-xl text-taupe-400 hover:text-rose-400 hover:bg-espresso-800 border border-espresso-800 transition-colors shrink-0"
            title={t('kitchen.logoutTitle', 'Log Out Terminal')}
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      <div
        aria-live="polite"
        className="px-4 sm:px-6 py-2 bg-[#100B08] border-b border-espresso-800/80 flex flex-wrap items-center justify-between gap-2 text-[11px]"
      >
        <div className="flex items-center gap-2 text-taupe-300">
          {isOnline ? (
            <span className="w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.7)]" />
          ) : (
            <WifiOff className="w-3.5 h-3.5 text-rose-400" />
          )}
          <span className={`font-semibold ${isOnline ? 'text-emerald-300' : 'text-rose-300'}`}>
            {isOnline ? 'Live sync connected' : 'Terminal offline'}
          </span>
          <span className="text-taupe-600">•</span>
          <span className="font-mono text-taupe-400">
            {lastSyncedAt
              ? `Updated ${lastSyncedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}`
              : 'Connecting…'}
          </span>
        </div>

        {notificationPermission === 'denied' && (
          <span className="inline-flex items-center gap-1.5 text-amber-300 font-semibold">
            <AlertCircle className="w-3.5 h-3.5" />
            Desktop alerts blocked in browser settings
          </span>
        )}
        {notificationPermission !== 'denied' && (!soundEnabled || notificationPermission !== 'granted') && (
          <button
            type="button"
            onClick={enableTerminalAlerts}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-400 text-espresso-950 hover:bg-amber-300 font-bold transition-colors active:scale-[0.98]"
          >
            <Bell className="w-3.5 h-3.5" />
            Enable order &amp; table alerts
          </button>
        )}
        {soundEnabled && notificationPermission === 'granted' && (
          <span className="inline-flex items-center gap-1.5 text-emerald-300 font-semibold">
            <CheckCircle2 className="w-3.5 h-3.5" />
            Sound and desktop alerts enabled
          </span>
        )}
      </div>

      {/* Error Banner if any */}
      {error && (
        <div className="bg-rose-950 border-b border-rose-800 px-4 py-2.5 text-xs text-rose-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>{error}</span>
          </div>
          <button onClick={() => fetchOrders(true)} className="underline hover:text-white font-medium">
            {t('kitchen.retryConnection', 'Retry Connection')}
          </button>
        </div>
      )}

      {/* Non-blocking status action error banner */}
      {actionError && (
        <div role="alert" className="bg-amber-950/95 border-b border-amber-700/80 px-4 py-2 text-xs text-amber-100 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
            <span>{actionError}</span>
          </div>
          <button
            type="button"
            onClick={() => setActionError(null)}
            className="text-amber-300 hover:text-white p-0.5 rounded"
            aria-label="Dismiss status error"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Live Table Service Calls Alert Banner */}
      {serviceCalls.length > 0 && (
        <div className="bg-gradient-to-r from-[#2B1705] via-[#3D1E08] to-[#2B1705] border-b-2 border-amber-500 px-4 sm:px-6 py-3 shadow-2xl relative z-10 animate-fade-in">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 shrink-0">
              <div className="w-8 h-8 rounded-xl bg-amber-500/20 text-amber-400 border border-amber-500/40 flex items-center justify-center shrink-0 animate-bounce">
                <Bell className="w-4 h-4" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono font-bold uppercase tracking-wider text-amber-300">
                    {t('kitchen.waiterNeeded', 'Floor Waiter Needed ({count} Pending)', { count: serviceCalls.length })}
                  </span>
                </div>
                <p className="text-[11px] text-taupe-300">
                  {t('kitchen.waiterNeededDesc', 'Diners at the tables below have requested service.')}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 overflow-x-auto no-scrollbar py-1">
              {serviceCalls.map((call) => {
                const elapsed = getElapsedInfo(call.requestedAt);
                const elapsedFormatted =
                  elapsed.mins < 1
                    ? t('kitchen.justNow', 'Just now')
                    : t('kitchen.minsAgo', '{mins}m ago', { mins: elapsed.mins });
                const icon =
                  call.callType === 'WATER'
                    ? t('kitchen.waterService', '💧 Water & Glasses')
                    : call.callType === 'CUTLERY'
                      ? t('kitchen.cutleryService', '🍽️ Cutlery & Napkins')
                      : call.callType === 'BILL'
                        ? t('kitchen.billService', '🧾 Bring Bill')
                        : t('kitchen.needsWaiter', '🙋 Needs Waiter');
                return (
                  <div
                    key={call.id}
                    className="p-2.5 px-3.5 rounded-2xl bg-black/70 border border-amber-500/50 text-xs flex items-center gap-3 shrink-0 shadow-lg"
                  >
                    <div>
                      <div className="font-bold text-cream-50 flex items-center gap-1.5">
                        <span className="text-amber-300 font-mono text-sm">{call.tableName}</span>
                        {call.tableSection && (
                          <span className="text-[10px] text-taupe-400">({call.tableSection})</span>
                        )}
                        <span className="text-taupe-500">•</span>
                        <span className="text-cream-100 font-semibold">{icon}</span>
                      </div>
                      <div className="text-[10px] text-taupe-400 flex items-center gap-1.5 mt-0.5">
                        <span className="font-mono text-amber-400 font-medium">{elapsedFormatted}</span>
                        {call.notes && (
                          <>
                            <span className="text-taupe-600">•</span>
                            <span className="text-amber-200/90 italic truncate max-w-[160px]">
                              "{call.notes}"
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    <button
                      onClick={() => handleResolveCall(call.id)}
                      disabled={resolvingCallId === call.id}
                      className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-espresso-950 font-bold text-xs transition-all shadow active:scale-95 disabled:opacity-50 shrink-0"
                    >
                      {resolvingCallId === call.id
                        ? t('kitchen.attending', 'Attending...')
                        : t('kitchen.markAttended', 'Mark Attended ✓')}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Responsive View Tabs (Mobile/Tablet stage selector) */}
      <div className="px-4 py-2 bg-[#100B08] border-b border-espresso-800/80 flex items-center gap-1.5 overflow-x-auto no-scrollbar lg:hidden">
        {[
          { id: 'ALL', label: t('kitchen.allTickets', 'All Tickets'), count: orders.length },
          { id: 'PLACED', label: t('kitchen.new', 'New'), count: placedOrders.length, color: 'text-rose-400' },
          { id: 'ACCEPTED', label: t('kitchen.filterAccepted', 'Accepted'), count: acceptedOrders.length, color: 'text-amber-400' },
          { id: 'PREPARING', label: t('kitchen.filterPrep', 'Kitchen Prep'), count: preparingOrders.length, color: 'text-orange-400' },
          { id: 'READY', label: t('kitchen.filterReady', 'Ready to Serve'), count: readyOrders.length, color: 'text-blue-400' },
          { id: 'SERVED', label: t('kitchen.filterServed', 'Served'), count: servedOrders.length, color: 'text-emerald-400' },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveStageFilter(tab.id as any)}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all flex items-center gap-1.5 ${activeStageFilter === tab.id
                ? 'bg-terracotta text-white shadow-md'
                : 'bg-espresso-900/80 text-taupe-300 hover:text-white border border-espresso-800'
              }`}
          >
            <span>{tab.label}</span>
            <span className="font-mono text-[10px] px-1.5 py-0.2 rounded-full bg-black/40">
              {tab.count}
            </span>
          </button>
        ))}
      </div>

      {/* =========================================================================
          MAIN KANBAN WORKSPACE
      ========================================================================= */}
      <main className="flex-1 p-3 sm:p-4 lg:p-6 overflow-x-auto">
        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-3.5 min-w-[1160px] h-full items-start">

          {/* COLUMN 1: NEW ORDERS (PLACED) */}
          {(activeStageFilter === 'ALL' || activeStageFilter === 'PLACED') && (
            <div className="bg-[#120D0A] rounded-2xl border border-rose-900/40 flex flex-col max-h-[calc(100vh-125px)] shadow-lg ring-1 ring-rose-500/10">
              <div className="p-3.5 border-b border-espresso-800/90 flex items-center justify-between bg-gradient-to-r from-[#1B110D] to-[#140D09] rounded-t-2xl">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-pulse" />
                  <h3 className="font-serif font-bold text-sm tracking-tight text-cream-50">
                    {t('kitchen.incomingTickets', 'Incoming Tickets')}
                  </h3>
                </div>
                <span className="px-2 py-0.5 rounded-full text-xs font-mono font-bold bg-rose-950 text-rose-300 border border-rose-800/80">
                  {placedOrders.length}
                </span>
              </div>

              <div className="flex-1 overflow-y-auto p-2.5 space-y-3">
                {placedOrders.map((order) => {
                  const elapsed = getElapsedInfo(order.placedAt);
                  const elapsedFormatted =
                    elapsed.mins < 1
                      ? t('kitchen.justNow', 'Just now')
                      : t('kitchen.minsAgo', '{mins}m ago', { mins: elapsed.mins });
                  const isSyncing = Boolean(updatingOrders[order.id]);
                  return (
                    <div
                      key={order.id}
                      aria-busy={isSyncing}
                      className="p-4 bg-gradient-to-br from-[#1C130D] to-[#140D0A] rounded-2xl border-2 border-rose-500/70 shadow-xl space-y-3 animate-fade-in relative overflow-hidden"
                    >
                      {/* Top Order Identifier Strip */}
                      <div className="flex items-start justify-between gap-1">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-lg text-cream-50 tracking-wider">
                              #{order.orderNumber}
                            </span>
                            <span className="px-2 py-0.5 rounded-md bg-amber-400/15 border border-amber-400/40 text-amber-300 font-bold text-xs inline-flex items-center gap-1">
                              <MapPin className="w-3 h-3 text-amber-400 shrink-0" />
                              <span>{order.table?.name || t('kitchen.table', 'Table')}</span>
                              {order.table?.section && (
                                <span className="text-[10px] text-taupe-400 font-normal">
                                  ({order.table.section})
                                </span>
                              )}
                            </span>
                          </div>
                          <div className="text-xs font-semibold text-cream-100 flex items-center gap-1.5 mt-1">
                            <span className="text-taupe-400 text-[11px]">👤</span>
                            <span className="text-cream-50 font-bold">
                              {order.customerName || t('kitchen.dineInGuest', 'Dine-in Guest')}
                            </span>
                            {order.customerMobile && (
                              <span className="text-[10px] text-taupe-400 font-mono">
                                ({order.customerMobile})
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5">
                          {isSyncing && (
                            <span className="text-[10px] font-mono font-semibold text-amber-200 bg-amber-950/80 border border-amber-700/60 px-2 py-0.5 rounded-md inline-flex items-center gap-1">
                              <RefreshCw className="w-2.5 h-2.5 animate-spin motion-reduce:animate-none" />
                              {t('kitchen.syncing', 'Syncing...')}
                            </span>
                          )}
                          <span
                            className={`text-[11px] font-mono font-bold px-2 py-0.5 rounded-md flex items-center gap-1 ${elapsed.urgency === 'critical'
                                ? 'bg-rose-500 text-white animate-pulse'
                                : elapsed.urgency === 'warn'
                                  ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                                  : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                              }`}
                          >
                            <Timer className="w-3 h-3" />
                            {elapsedFormatted}
                          </span>
                        </div>
                      </div>

                      {/* Line Items List */}
                      <div className="divide-y divide-espresso-800/70 text-xs space-y-2 pt-1 border-t border-espresso-800/70">
                        {order.items.map((it: any) => (
                          <div key={it.id} className="pt-2 first:pt-0">
                            <div className="font-semibold text-cream-100 flex items-start justify-between gap-2">
                              <span className="text-[13px] leading-tight">
                                <span className="font-mono font-bold text-terracotta mr-1.5 text-sm">
                                  {it.quantity}×
                                </span>
                                {it.dishName}
                              </span>
                              <span className="font-mono text-taupe-400 text-xs shrink-0">
                                {formatCurrencyMinor(it.lineTotalMinor, order.currency)}
                              </span>
                            </div>

                            {it.variant && (
                              <div className="text-[11px] text-taupe-400 pl-5 mt-0.5 font-medium">
                                {t('kitchen.option', 'Option: {variant}', { variant: it.variant })}
                              </div>
                            )}

                            {it.modifiers && it.modifiers.length > 0 && (
                              <div className="text-[10px] text-amber-300/80 pl-5 mt-0.5">
                                + {it.modifiers.map((m: any) => m.optionName).join(', ')}
                              </div>
                            )}

                            {it.specialInstructions && (
                              <div className="text-[11px] text-amber-200 bg-amber-950/60 border border-amber-700/50 rounded-lg px-2 py-1 mt-1 font-medium italic">
                                "{it.specialInstructions}"
                              </div>
                            )}
                          </div>
                        ))}
                      </div>

                      {/* Diner Note */}
                      {order.specialInstructions && (
                        <div className="p-2.5 bg-amber-950/40 border border-amber-600/40 rounded-xl text-xs text-amber-200 flex items-start gap-1.5">
                          <FileText className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                          <span className="font-medium italic">
                            {t('kitchen.note', 'Note: {note}', { note: order.specialInstructions })}
                          </span>
                        </div>
                      )}

                      {/* Actions */}
                      <div className="pt-2.5 border-t border-espresso-800 flex items-center justify-between gap-2">
                        <span className="font-bold font-mono text-sm text-terracotta tracking-tight">
                          {formatCurrencyMinor(order.totalMinor, order.currency)}
                        </span>

                        <div className="flex items-center gap-1.5">
                          <button
                            disabled={isSyncing}
                            onClick={() => handleUpdateStatus(order.id, 'REJECTED', 'Kitchen unable to fulfill')}
                            className="px-2.5 py-1.5 rounded-xl bg-rose-950/80 hover:bg-rose-900 border border-rose-800 text-rose-300 text-xs font-semibold transition-colors disabled:opacity-50"
                          >
                            {t('kitchen.reject', 'Reject')}
                          </button>
                          <button
                            disabled={isSyncing}
                            onClick={() => handleUpdateStatus(order.id, 'ACCEPTED')}
                            className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-all shadow-md active:scale-95 flex items-center gap-1 disabled:opacity-50"
                          >
                            <Check className="w-3.5 h-3.5" /> {t('kitchen.accept', 'Accept')}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}

                {placedOrders.length === 0 && (
                  <div className="py-16 text-center text-xs text-taupe-500 flex flex-col items-center gap-2">
                    <CheckCircle2 className="w-6 h-6 text-espresso-700" />
                    <span>{t('kitchen.noIncoming', 'No incoming tickets at this moment')}</span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* COLUMN 2: ACCEPTED TICKETS */}
          {(activeStageFilter === 'ALL' || activeStageFilter === 'ACCEPTED') && (
            <div className="bg-[#120D0A] rounded-2xl border border-espresso-800/90 flex flex-col max-h-[calc(100vh-125px)] shadow-lg">
              <div className="p-3.5 border-b border-espresso-800/90 flex items-center justify-between bg-gradient-to-r from-[#18110D] to-[#130D09] rounded-t-2xl">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
                  <h3 className="font-serif font-bold text-sm tracking-tight text-cream-50">
                    {t('kitchen.queuedAcknowledged', 'Queued / Acknowledged')}
                  </h3>
                </div>
                <span className="px-2 py-0.5 rounded-full text-xs font-mono font-bold bg-amber-950 text-amber-300 border border-amber-800/80">
                  {acceptedOrders.length}
                </span>
              </div>

              <div className="flex-1 overflow-y-auto p-2.5 space-y-3">
                {acceptedOrders.map((order) => {
                  const elapsed = getElapsedInfo(order.placedAt);
                  const isSyncing = Boolean(updatingOrders[order.id]);
                  return (
                    <div
                      key={order.id}
                      aria-busy={isSyncing}
                      className="p-3.5 bg-[#17110D] rounded-xl border border-espresso-700/80 shadow space-y-2.5 animate-fade-in"
                    >
                      <div className="flex items-start justify-between gap-1">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-base text-cream-50">
                              #{order.orderNumber}
                            </span>
                            <span className="px-2 py-0.5 rounded-md bg-amber-400/15 border border-amber-400/40 text-amber-300 font-bold text-xs inline-flex items-center gap-1">
                              <MapPin className="w-3 h-3 text-amber-400 shrink-0" />
                              <span>{order.table?.name || t('kitchen.table', 'Table')}</span>
                              {order.table?.section && (
                                <span className="text-[10px] text-taupe-400 font-normal">
                                  ({order.table.section})
                                </span>
                              )}
                            </span>
                          </div>
                          <div className="text-xs text-cream-100 mt-1 flex items-center gap-1.5">
                            <span className="text-taupe-400 text-[11px]">👤</span>
                            <span className="font-semibold text-cream-100">
                              {order.customerName || t('kitchen.dineInGuest', 'Dine-in Guest')}
                            </span>
                            {order.customerMobile && (
                              <span className="text-[10px] text-taupe-400 font-mono">
                                ({order.customerMobile})
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5">
                          {isSyncing && (
                            <span className="text-[10px] font-mono font-semibold text-amber-200 bg-amber-950/80 border border-amber-700/60 px-1.5 py-0.5 rounded inline-flex items-center gap-1">
                              <RefreshCw className="w-2.5 h-2.5 animate-spin motion-reduce:animate-none" />
                              {t('kitchen.syncing', 'Syncing...')}
                            </span>
                          )}
                          <span className="text-[10px] font-mono text-taupe-400 bg-black/40 px-2 py-0.5 rounded">
                            {elapsed.text}
                          </span>
                        </div>
                      </div>

                      <div className="text-xs space-y-1 text-cream-200">
                        {order.items.map((it: any) => (
                          <div key={it.id} className="flex justify-between">
                            <span>
                              <b className="font-mono text-terracotta mr-1">{it.quantity}×</b> {it.dishName}
                            </span>
                          </div>
                        ))}
                      </div>

                      <div className="pt-2 border-t border-espresso-800 flex items-center justify-between">
                        <span className="font-mono text-xs text-taupe-300">
                          {formatCurrencyMinor(order.totalMinor, order.currency)}
                        </span>
                        <button
                          disabled={isSyncing}
                          onClick={() => handleUpdateStatus(order.id, 'PREPARING')}
                          className="px-3 py-1 rounded-xl bg-terracotta hover:bg-terracotta-600 text-white text-xs font-semibold shadow-sm transition-all flex items-center gap-1 disabled:opacity-60"
                        >
                          {isSyncing ? (
                            <RefreshCw className="w-3.5 h-3.5 animate-spin motion-reduce:animate-none" />
                          ) : (
                            <Flame className="w-3.5 h-3.5" />
                          )}
                          {isSyncing ? t('kitchen.syncing', 'Syncing...') : t('kitchen.startCooking', 'Start Cooking')}
                        </button>
                      </div>
                    </div>
                  );
                })}

                {acceptedOrders.length === 0 && (
                  <div className="py-16 text-center text-xs text-taupe-500">
                    {t('kitchen.noQueued', 'No queued tickets')}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* COLUMN 3: KITCHEN PREPARING */}
          {(activeStageFilter === 'ALL' || activeStageFilter === 'PREPARING') && (
            <div className="bg-[#120D0A] rounded-2xl border border-orange-900/30 flex flex-col max-h-[calc(100vh-125px)] shadow-lg ring-1 ring-orange-500/10">
              <div className="p-3.5 border-b border-espresso-800/90 flex items-center justify-between bg-gradient-to-r from-[#1B110D] to-[#140D09] rounded-t-2xl">
                <div className="flex items-center gap-2">
                  <Flame className="w-3.5 h-3.5 text-orange-400 animate-pulse" />
                  <h3 className="font-serif font-bold text-sm tracking-tight text-cream-50">
                    {t('kitchen.inPreparation', 'In Preparation')}
                  </h3>
                </div>
                <span className="px-2 py-0.5 rounded-full text-xs font-mono font-bold bg-orange-950 text-orange-300 border border-orange-800/80">
                  {preparingOrders.length}
                </span>
              </div>

              <div className="flex-1 overflow-y-auto p-2.5 space-y-3">
                {preparingOrders.map((order) => {
                  const elapsed = getElapsedInfo(order.placedAt);
                  const isSyncing = Boolean(updatingOrders[order.id]);
                  return (
                    <div
                      key={order.id}
                      aria-busy={isSyncing}
                      className="p-3.5 bg-[#17110D] rounded-xl border border-orange-700/50 shadow-md space-y-2.5 animate-fade-in"
                    >
                      <div className="flex items-start justify-between gap-1">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-base text-cream-50">
                              #{order.orderNumber}
                            </span>
                            <span className="px-2 py-0.5 rounded-md bg-amber-400/15 border border-amber-400/40 text-amber-300 font-bold text-xs inline-flex items-center gap-1">
                              <MapPin className="w-3 h-3 text-amber-400 shrink-0" />
                              <span>{order.table?.name || t('kitchen.table', 'Table')}</span>
                              {order.table?.section && (
                                <span className="text-[10px] text-taupe-400 font-normal">
                                  ({order.table.section})
                                </span>
                              )}
                            </span>
                          </div>
                          <div className="text-xs text-cream-100 mt-1 flex items-center gap-1.5">
                            <span className="text-taupe-400 text-[11px]">👤</span>
                            <span className="font-semibold text-cream-100">
                              {order.customerName || t('kitchen.dineInGuest', 'Dine-in Guest')}
                            </span>
                            {order.customerMobile && (
                              <span className="text-[10px] text-taupe-400 font-mono">
                                ({order.customerMobile})
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5">
                          {isSyncing && (
                            <span className="text-[10px] font-mono font-semibold text-orange-200 bg-orange-950/90 border border-orange-700/60 px-1.5 py-0.5 rounded inline-flex items-center gap-1">
                              <RefreshCw className="w-2.5 h-2.5 animate-spin motion-reduce:animate-none" />
                              {t('kitchen.syncing', 'Syncing...')}
                            </span>
                          )}
                          <span className="text-[10px] font-mono font-bold text-orange-300 bg-orange-950/80 border border-orange-800/50 px-2 py-0.5 rounded">
                            {t('kitchen.cookingElapsed', 'Cooking ({elapsed})', { elapsed: elapsed.text })}
                          </span>
                        </div>
                      </div>

                      <div className="text-xs space-y-1 text-cream-100">
                        {order.items.map((it: any) => (
                          <div key={it.id} className="flex justify-between">
                            <span>
                              <b className="font-mono text-orange-400 mr-1">{it.quantity}×</b> {it.dishName}
                            </span>
                          </div>
                        ))}
                      </div>

                      <div className="pt-2 border-t border-espresso-800 flex items-center justify-between">
                        <span className="font-mono text-xs text-taupe-300">
                          {formatCurrencyMinor(order.totalMinor, order.currency)}
                        </span>
                        <button
                          disabled={isSyncing}
                          onClick={() => handleUpdateStatus(order.id, 'READY')}
                          className="px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow-md transition-all flex items-center gap-1 active:scale-95 disabled:opacity-60"
                        >
                          {isSyncing ? (
                            <RefreshCw className="w-3.5 h-3.5 animate-spin motion-reduce:animate-none" />
                          ) : (
                            <Bell className="w-3.5 h-3.5" />
                          )}
                          {isSyncing ? t('kitchen.syncing', 'Syncing...') : t('kitchen.orderReadyBell', 'Order Ready 🔔')}
                        </button>
                      </div>
                    </div>
                  );
                })}

                {preparingOrders.length === 0 && (
                  <div className="py-16 text-center text-xs text-taupe-500">
                    {t('kitchen.stationFreeDesc', 'Kitchen station free')}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* COLUMN 4: READY FOR PICKUP / PASS */}
          {(activeStageFilter === 'ALL' || activeStageFilter === 'READY') && (
            <div className="bg-[#120D0A] rounded-2xl border border-blue-900/40 flex flex-col max-h-[calc(100vh-125px)] shadow-lg ring-1 ring-blue-500/10">
              <div className="p-3.5 border-b border-espresso-800/90 flex items-center justify-between bg-gradient-to-r from-[#10141A] to-[#120D0A] rounded-t-2xl">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-blue-400 animate-ping" />
                  <h3 className="font-serif font-bold text-sm tracking-tight text-cream-50">
                    {t('kitchen.passReady', 'Pass / Ready for Table')}
                  </h3>
                </div>
                <span className="px-2 py-0.5 rounded-full text-xs font-mono font-bold bg-blue-950 text-blue-300 border border-blue-800/80">
                  {readyOrders.length}
                </span>
              </div>

              <div className="flex-1 overflow-y-auto p-2.5 space-y-3">
                {readyOrders.map((order) => {
                  const isSyncing = Boolean(updatingOrders[order.id]);
                  return (
                    <div
                      key={order.id}
                      aria-busy={isSyncing}
                      className="p-3.5 bg-[#17110D] rounded-xl border-2 border-blue-500/70 shadow-lg space-y-2.5 animate-fade-in"
                    >
                      <div className="flex items-start justify-between gap-1">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-base text-cream-50">
                              #{order.orderNumber}
                            </span>
                            <span className="px-2 py-0.5 rounded-md bg-amber-400/15 border border-amber-400/40 text-amber-300 font-bold text-xs inline-flex items-center gap-1">
                              <MapPin className="w-3 h-3 text-amber-400 shrink-0" />
                              <span>{order.table?.name || t('kitchen.table', 'Table')}</span>
                              {order.table?.section && (
                                <span className="text-[10px] text-taupe-400 font-normal">
                                  ({order.table.section})
                                </span>
                              )}
                            </span>
                          </div>
                          <div className="text-xs text-cream-100 mt-1 flex items-center gap-1.5">
                            <span className="text-taupe-400 text-[11px]">👤</span>
                            <span className="font-semibold text-cream-100">
                              {order.customerName || t('kitchen.dineInGuest', 'Dine-in Guest')}
                            </span>
                            {order.customerMobile && (
                              <span className="text-[10px] text-taupe-400 font-mono">
                                ({order.customerMobile})
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5">
                          {isSyncing && (
                            <span className="text-[10px] font-mono font-semibold text-blue-200 bg-blue-950/90 border border-blue-700/60 px-1.5 py-0.5 rounded inline-flex items-center gap-1">
                              <RefreshCw className="w-2.5 h-2.5 animate-spin motion-reduce:animate-none" />
                              {t('kitchen.syncing', 'Syncing...')}
                            </span>
                          )}
                          <span className="text-[10px] font-mono font-bold text-blue-300 bg-blue-950 px-2 py-0.5 rounded border border-blue-800/60">
                            {t('kitchen.plated', 'Plated')}
                          </span>
                        </div>
                      </div>

                      <div className="text-xs space-y-1 text-cream-200">
                        {order.items.map((it: any) => (
                          <div key={it.id} className="flex justify-between">
                            <span>
                              <b className="font-mono text-blue-400 mr-1">{it.quantity}×</b> {it.dishName}
                            </span>
                          </div>
                        ))}
                      </div>

                      <div className="pt-2 border-t border-espresso-800 flex items-center justify-between">
                        <span className="font-mono text-xs text-taupe-300">
                          {formatCurrencyMinor(order.totalMinor, order.currency)}
                        </span>
                        <button
                          disabled={isSyncing}
                          onClick={() => handleUpdateStatus(order.id, 'SERVED')}
                          className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-md transition-all flex items-center gap-1 active:scale-95 disabled:opacity-60"
                        >
                          {isSyncing ? (
                            <RefreshCw className="w-3.5 h-3.5 animate-spin motion-reduce:animate-none" />
                          ) : (
                            <Check className="w-3.5 h-3.5" />
                          )}
                          {isSyncing ? t('kitchen.syncing', 'Syncing...') : t('kitchen.serveToTable', 'Serve to Table ✓')}
                        </button>
                      </div>
                    </div>
                  );
                })}

                {readyOrders.length === 0 && (
                  <div className="py-16 text-center text-xs text-taupe-500">
                    {t('kitchen.noDishesPass', 'No dishes on the pass')}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* COLUMN 5: SERVED & CLOSE-OUT */}
          {(activeStageFilter === 'ALL' || activeStageFilter === 'SERVED') && (
            <div className="bg-[#120D0A] rounded-2xl border border-espresso-800/90 flex flex-col max-h-[calc(100vh-125px)] shadow-lg">
              <div className="p-3.5 border-b border-espresso-800/90 flex items-center justify-between bg-gradient-to-r from-[#18110D] to-[#130D09] rounded-t-2xl">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
                  <h3 className="font-serif font-bold text-sm tracking-tight text-cream-50">
                    {t('kitchen.servedTable', 'Served Table')}
                  </h3>
                </div>
                <span className="px-2 py-0.5 rounded-full text-xs font-mono font-bold bg-emerald-950 text-emerald-300 border border-emerald-800/80">
                  {servedOrders.length}
                </span>
              </div>

              <div className="flex-1 overflow-y-auto p-2.5 space-y-3">
                {servedOrders.map((order) => {
                  const isSyncing = Boolean(updatingOrders[order.id]);
                  return (
                    <div
                      key={order.id}
                      aria-busy={isSyncing}
                      className="p-3.5 bg-[#17110D] rounded-xl border border-espresso-800 shadow space-y-2 opacity-95 hover:opacity-100 transition-opacity"
                    >
                      <div className="flex items-start justify-between gap-1">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-base text-cream-50">
                              #{order.orderNumber}
                            </span>
                            <span className="px-2 py-0.5 rounded-md bg-amber-400/15 border border-amber-400/40 text-amber-300 font-bold text-xs inline-flex items-center gap-1">
                              <MapPin className="w-3 h-3 text-amber-400 shrink-0" />
                              <span>{order.table?.name || t('kitchen.table', 'Table')}</span>
                              {order.table?.section && (
                                <span className="text-[10px] text-taupe-400 font-normal">
                                  ({order.table.section})
                                </span>
                              )}
                            </span>
                          </div>
                          <div className="text-xs text-cream-100 mt-1 flex items-center gap-1.5">
                            <span className="text-taupe-400 text-[11px]">👤</span>
                            <span className="font-semibold text-cream-100">
                              {order.customerName || t('kitchen.dineInGuest', 'Dine-in Guest')}
                            </span>
                            {order.customerMobile && (
                              <span className="text-[10px] text-taupe-400 font-mono">
                                ({order.customerMobile})
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5">
                          {isSyncing && (
                            <span className="text-[10px] font-mono font-semibold text-emerald-200 bg-emerald-950/80 border border-emerald-700/60 px-1.5 py-0.5 rounded inline-flex items-center gap-1">
                              <RefreshCw className="w-2.5 h-2.5 animate-spin motion-reduce:animate-none" />
                              {t('kitchen.syncing', 'Syncing...')}
                            </span>
                          )}
                          <span className="text-[10px] font-mono text-emerald-400 bg-emerald-950/60 px-2 py-0.5 rounded border border-emerald-800/40">
                            {t('kitchen.dining', 'Dining')}
                          </span>
                        </div>
                      </div>

                      <div className="pt-2 border-t border-espresso-800 flex items-center justify-between">
                        <span className="font-mono text-xs text-taupe-300">
                          {formatCurrencyMinor(order.totalMinor, order.currency)}
                        </span>
                        <button
                          disabled={isSyncing}
                          onClick={() => handleUpdateStatus(order.id, 'COMPLETED')}
                          className="px-3 py-1 rounded-xl bg-espresso-800 hover:bg-espresso-700 text-cream-200 text-xs font-semibold transition-colors inline-flex items-center gap-1 disabled:opacity-60"
                        >
                          {isSyncing && (
                            <RefreshCw className="w-3 h-3 animate-spin motion-reduce:animate-none" />
                          )}
                          {isSyncing ? t('kitchen.closing', 'Closing...') : t('kitchen.completeTicket', 'Complete Ticket')}
                        </button>
                      </div>
                    </div>
                  );
                })}

                {servedOrders.length === 0 && (
                  <div className="py-16 text-center text-xs text-taupe-500">
                    {t('kitchen.noActiveServed', 'No active tables served')}
                  </div>
                )}
              </div>
            </div>
          )}

        </div>
      </main>

      {/* First-login language selection modal */}
      <LanguagePreferenceModal />
    </div>
  );
}
