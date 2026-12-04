import * as Crypto from "expo-crypto";

import type { NoLateCustomAlarmNavigationTarget } from "./customAlarmNavigation";
import { createScheduleDetailRoute } from "./pushNavigation";
import { canonicalActionIdentity } from "./pushNotificationIdentity";
import { isNotificationEtaEventFresh } from "./notificationEventExpiry";

export type NoLateCustomAlarmCapabilityIdentity = Pick<
    NoLateCustomAlarmNavigationTarget,
    | "alarmId"
    | "isPreview"
    | "requestedAction"
    | "previewId"
    | "scheduleId"
    | "notificationIdentifier"
    | "nativeAlarmId"
    | "recipientMemberId"
    | "alarmGeneration"
    | "actionEventKey"
    | "occurrenceId"
> & {
    capabilityId?: string;
};

type StoredCapability = {
    target: NoLateCustomAlarmNavigationTarget & { capabilityId: string };
    fingerprint: string;
    expiresAt: number;
    claimed: boolean;
    guidanceTap: boolean;
};

const CAPABILITY_TTL_MS = 30 * 60 * 1_000;
const MAX_CAPABILITIES = 24;
const capabilities = new Map<string, StoredCapability>();
const remoteDepartureTaps = new Map<string, {
    eventKey: string; scheduleId: string; memberId: number; expiresAt: number; consumed: boolean;
}>();

/** Only a default OS push interaction can issue this one-use route parameter. */
export function remoteDepartureGuidanceTap(data: Record<string, unknown> | undefined, scheduleId: string) {
    const now = Date.now();
    if (data?.type !== "SCHEDULE_DEPARTURE_REMINDER" || !isNotificationEtaEventFresh(data, now)) return;
    const eventKey = canonicalActionIdentity(data);
    const memberId = Number(data.recipientMemberId);
    const departure = Date.parse(String(data.recommendedDepartureAt));
    if (!eventKey || !Number.isSafeInteger(memberId) || memberId <= 0 || !Number.isFinite(departure)) return;
    const decision = data.departureReminderDecision;
    const advance = decision === "ADVANCE_NOTICE";
    const due = ["DEPART_NOW", "SNOOZE", "AFTER_DEPARTURE_3", "AFTER_DEPARTURE_7", "BEFORE_SCHEDULE_3", "BEFORE_SCHEDULE_1"].includes(String(decision));
    if (!(advance && String(data.departNow) !== "true") && !(due && String(data.departNow) === "true" && departure <= now)) return;
    return registerMapTap(eventKey, scheduleId, memberId, Date.parse(String(data.etaEventExpiresAt)));
}

/** Called only after the native journal checks the signed-in recipient and a recorded tap. */
export function nativeDepartureMapTap(event: { eventId: string; occurredAt: string; scheduleId: string; recipientMemberId: number }) {
    const occurred = Date.parse(event.occurredAt);
    const now = Date.now();
    if (!Number.isFinite(occurred) || occurred > now || occurred + CAPABILITY_TTL_MS <= now) return;
    return registerMapTap("native:" + event.eventId, event.scheduleId, event.recipientMemberId, occurred + CAPABILITY_TTL_MS);
}

export function releaseUndeliveredNativeMapTap(id: string) {
    const tap = remoteDepartureTaps.get(id);
    if (tap && !tap.consumed && tap.eventKey.startsWith("native:")) remoteDepartureTaps.delete(id);
}

function registerMapTap(eventKey: string, scheduleId: string, memberId: number, expiresAt: number) {
    cleanupExpiredCapabilities();
    for (const tap of remoteDepartureTaps.values()) {
        if (tap.eventKey === eventKey && tap.scheduleId === scheduleId && tap.memberId === memberId) return { duplicate: true } as const;
    }
    const id = Crypto.randomUUID();
    if (remoteDepartureTaps.size >= MAX_CAPABILITIES) remoteDepartureTaps.delete(remoteDepartureTaps.keys().next().value!);
    remoteDepartureTaps.set(id, { eventKey, scheduleId, memberId, expiresAt, consumed: false });
    return { id } as const;
}

/**
 * Issues an in-process, unguessable capability only after native notification metadata was parsed.
 * Route query parameters alone can therefore display only the inert fallback screen.
 */
export function issueNoLateCustomAlarmCapability(
    target: NoLateCustomAlarmNavigationTarget,
    guidanceTap = false,
): NoLateCustomAlarmNavigationTarget & { capabilityId: string } {
    cleanupExpiredCapabilities();
    const capabilityId = Crypto.randomUUID();
    const authorizedTarget = { ...target, capabilityId };
    capabilities.set(capabilityId, {
        target: authorizedTarget,
        fingerprint: capabilityFingerprint(authorizedTarget),
        expiresAt: Date.now() + CAPABILITY_TTL_MS,
        claimed: false,
        guidanceTap: guidanceTap && !target.isPreview && target.requestedAction === "open"
            && !!target.occurrenceId && target.nativeAlarmId === `${target.alarmId}:occurrence:${target.occurrenceId}`,
    });
    trimOldestCapabilities();
    return authorizedTarget;
}

export function departureGuidanceRoute(target: NoLateCustomAlarmNavigationTarget) {
    const capability = getMatchingCapability(target);
    if (!capability?.guidanceTap || !target.scheduleId) return undefined;
    const route = createScheduleDetailRoute(target.scheduleId);
    return { ...route, params: { ...route.params, departureAlarmTap: capability.target.capabilityId } };
}

/** An explicit tap on the alarm screen may open maps after the same account check as an OS tap. */
export function mapRouteFromAlarmScreen(identity: NoLateCustomAlarmCapabilityIdentity) {
    const capability = getMatchingCapability(identity);
    if (!capability || capability.claimed || capability.target.isPreview || !capability.target.scheduleId) return;
    capability.guidanceTap = true;
    return departureGuidanceRoute(capability.target);
}

/** Only the freshly loaded, owned schedule can consume the user's OS notification tap. */
export function consumeDepartureGuidanceTap(id: string, scheduleId: string, memberId: number): boolean {
    cleanupExpiredCapabilities();
    const remote = remoteDepartureTaps.get(id);
    if (remote) {
        if (remote.consumed || remote.scheduleId !== scheduleId || remote.memberId !== memberId) return false;
        remote.consumed = true;
        return true;
    }
    const capability = capabilities.get(id);
    if (!capability?.guidanceTap || capability.claimed || capability.target.scheduleId !== scheduleId
        || capability.target.recipientMemberId !== memberId) return false;
    capabilities.delete(id);
    return true;
}

export function hasNoLateCustomAlarmCapability(
    identity: NoLateCustomAlarmCapabilityIdentity,
): boolean {
    const capability = getMatchingCapability(identity);
    return capability !== undefined;
}

/** Atomically prevents two mounted alarm routes from performing the same mutation. */
export function claimNoLateCustomAlarmCapability(
    identity: NoLateCustomAlarmCapabilityIdentity,
): (NoLateCustomAlarmNavigationTarget & { capabilityId: string }) | undefined {
    const capability = getMatchingCapability(identity);
    if (!capability || capability.claimed) return undefined;
    capability.claimed = true;
    return capability.target;
}

export function releaseNoLateCustomAlarmCapability(capabilityId: string): void {
    const capability = capabilities.get(capabilityId);
    if (capability) capability.claimed = false;
}

export function consumeNoLateCustomAlarmCapability(capabilityId: string): void {
    capabilities.delete(capabilityId);
}

/** Test-only reset prevents one route test from authorizing another. */
export function resetNoLateCustomAlarmCapabilitiesForTests(): void {
    if (process.env.NODE_ENV === "test") {
        capabilities.clear();
        remoteDepartureTaps.clear();
    }
}

function getMatchingCapability(
    identity: NoLateCustomAlarmCapabilityIdentity,
): StoredCapability | undefined {
    cleanupExpiredCapabilities();
    if (!identity.capabilityId) return undefined;
    const capability = capabilities.get(identity.capabilityId);
    if (!capability) return undefined;
    return capability.fingerprint === capabilityFingerprint(identity)
        ? capability
        : undefined;
}

function capabilityFingerprint(identity: NoLateCustomAlarmCapabilityIdentity): string {
    return JSON.stringify([
        identity.alarmId,
        identity.isPreview,
        identity.requestedAction,
        identity.previewId ?? null,
        identity.scheduleId ?? null,
        identity.notificationIdentifier ?? null,
        identity.nativeAlarmId ?? null,
        identity.recipientMemberId ?? null,
        identity.alarmGeneration ?? null,
        identity.actionEventKey ?? null,
        identity.occurrenceId ?? null,
    ]);
}

function cleanupExpiredCapabilities(now = Date.now()): void {
    for (const [id, tap] of remoteDepartureTaps) {
        if (tap.expiresAt <= now) remoteDepartureTaps.delete(id);
    }
    for (const [capabilityId, capability] of capabilities) {
        if (capability.expiresAt <= now) capabilities.delete(capabilityId);
    }
}

function trimOldestCapabilities(): void {
    while (capabilities.size > MAX_CAPABILITIES) {
        const oldest = capabilities.keys().next().value as string | undefined;
        if (!oldest) return;
        capabilities.delete(oldest);
    }
}
