"use client";

import {
    Ban,
    Check,
    Home,
    Package,
    Store,
    Truck,
    Undo2,
    Warehouse,
    X,
} from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { useEffect, useId, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { EASE_OUT } from "./motion";

/* -------------------------------------------------------------------------- */
/*  Types                                                                     */
/* -------------------------------------------------------------------------- */

/** Mirrors the Prisma ParcelStatus enum. */
export type ParcelStatus =
    | "CREATED"
    | "PICKUP_ASSIGNED"
    | "PICKED_UP"
    | "AT_HUB"
    | "IN_TRANSIT"
    | "OUT_FOR_DELIVERY"
    | "DELIVERED"
    | "DELIVERY_FAILED"
    | "RETURNED_TO_MERCHANT"
    | "CANCELLED";

type ScenarioKey = "A" | "B" | "C";
type Vehicle = "bike" | "truck";
type BadgeKind = "package" | "check" | "return" | "ban";
/** Where the parcel is: a node index (0-3) or "v" when it rides the vehicle. */
type Slot = number | "v";

type Leg = {
    /** start time (ms) */
    a: number;
    /** duration (ms) */
    d: number;
    /** road segment index */
    s: number;
    /** start / end position on the segment (0-1) */
    f0: number;
    f1: number;
    v: Vehicle;
    /** parcel is on board (draws the trail) */
    c: boolean;
};

type Scenario = {
    cyc: number;
    steps: ParcelStatus[];
    legs: Leg[];
    ev: [number, ParcelStatus][];
    kf: [number, Slot][];
};

type Ui = {
    code: ParcelStatus;
    max: number;
    vehicle: Vehicle;
    carry: boolean;
    badge: BadgeKind;
};

export type ParcelJourneyProps = {
    /** "cycle" plays all three stories in a loop. */
    scenario?: "cycle" | "delivered" | "failed" | "cancelled";
    trackingId?: string;
    className?: string;
};

/* -------------------------------------------------------------------------- */
/*  Scene data                                                                */
/* -------------------------------------------------------------------------- */

const W = 680;
const H = 360;

// Merchant -> Dhaka hub -> Chattogram hub -> Customer
const SEGMENTS = [
    "M70 265 C 130 265 150 165 235 165",
    "M235 165 C 330 165 360 245 455 245",
    "M455 245 C 540 245 550 105 615 105",
];

const NODES: [number, number][] = [
    [70, 265],
    [235, 165],
    [455, 245],
    [615, 105],
];

// `anchor` keeps the outer labels inside the card (first: left, last: right).
const NODE_META = [
    {
        icon: Store,
        full: "Mirpur merchant",
        short: "Merchant",
        anchor: "left-0",
    },
    {
        icon: Warehouse,
        full: "Dhaka hub",
        short: "Dhaka hub",
        anchor: "left-1/2 -translate-x-1/2",
    },
    {
        icon: Warehouse,
        full: "Chattogram hub",
        short: "Ctg hub",
        anchor: "left-1/2 -translate-x-1/2",
    },
    {
        icon: Home,
        full: "Customer, Agrabad",
        short: "Customer",
        anchor: "right-0",
    },
];

const LABEL: Record<ParcelStatus, string> = {
    CREATED: "Created",
    PICKUP_ASSIGNED: "Pickup assigned",
    PICKED_UP: "Picked up",
    AT_HUB: "At hub",
    IN_TRANSIT: "In transit",
    OUT_FOR_DELIVERY: "Out for delivery",
    DELIVERED: "Delivered",
    DELIVERY_FAILED: "Delivery failed",
    RETURNED_TO_MERCHANT: "Returned to merchant",
    CANCELLED: "Cancelled",
};

const DESC: Record<ParcelStatus, string> = {
    CREATED: "Order created by merchant",
    PICKUP_ASSIGNED: "Rider assigned for pickup",
    PICKED_UP: "Parcel picked up from merchant",
    AT_HUB: "Arrived at hub",
    IN_TRANSIT: "On the way to Chattogram",
    OUT_FOR_DELIVERY: "Rider is out for delivery",
    DELIVERED: "Delivered to customer",
    DELIVERY_FAILED: "Customer unreachable",
    RETURNED_TO_MERCHANT: "Parcel returned to merchant",
    CANCELLED: "Cancelled before pickup",
};

/** Background colour class for statuses that are not the default orange. */
const TONE: Partial<Record<ParcelStatus, string>> = {
    DELIVERED: "bg-emerald-500",
    DELIVERY_FAILED: "bg-rose-500",
    CANCELLED: "bg-rose-500",
    RETURNED_TO_MERCHANT: "bg-amber-400",
};

const BADGE: Record<BadgeKind, { cls: string; icon: typeof Package }> = {
    package: { cls: "bg-white text-brand-ink", icon: Package },
    check: { cls: "bg-emerald-500 text-white", icon: Check },
    return: { cls: "bg-amber-400 text-brand-ink", icon: Undo2 },
    ban: { cls: "bg-rose-500 text-white", icon: Ban },
};

const leg = (
    a: number,
    d: number,
    s: number,
    f0: number,
    f1: number,
    v: Vehicle,
    c: boolean,
): Leg => ({ a, d, s, f0, f1, v, c });

const BASE_STEPS: ParcelStatus[] = [
    "CREATED",
    "PICKUP_ASSIGNED",
    "PICKED_UP",
    "AT_HUB",
    "IN_TRANSIT",
    "OUT_FOR_DELIVERY",
];

const FORWARD_LEGS: Leg[] = [
    leg(1500, 1800, 0, 1, 0, "bike", false), // rider heads to the merchant
    leg(3900, 1800, 0, 0, 1, "bike", true), // merchant -> Dhaka hub
    leg(6500, 2800, 1, 0, 1, "truck", true), // Dhaka hub -> Chattogram hub
    leg(10300, 2000, 2, 0, 1, "bike", true), // hub -> customer
];

const MAIN_EVENTS: [number, ParcelStatus][] = [
    [0, "CREATED"],
    [1500, "PICKUP_ASSIGNED"],
    [3700, "PICKED_UP"],
    [5700, "AT_HUB"],
    [6300, "IN_TRANSIT"],
    [9300, "AT_HUB"],
    [10100, "OUT_FOR_DELIVERY"],
];

const MAIN_SLOTS: [number, Slot][] = [
    [0, 0],
    [3700, "v"],
    [5700, 1],
    [6300, "v"],
    [9300, 2],
    [10100, "v"],
];

const SCENARIOS: Record<ScenarioKey, Scenario> = {
    // Happy path
    A: {
        cyc: 15500,
        steps: [...BASE_STEPS, "DELIVERED"],
        legs: FORWARD_LEGS,
        ev: [...MAIN_EVENTS, [12300, "DELIVERED"]],
        kf: [...MAIN_SLOTS, [12300, 3]],
    },
    // Delivery fails, parcel goes back to the merchant
    B: {
        cyc: 22500,
        steps: [...BASE_STEPS, "DELIVERY_FAILED", "RETURNED_TO_MERCHANT"],
        legs: [
            ...FORWARD_LEGS,
            leg(13800, 1400, 2, 1, 0, "bike", true),
            leg(15600, 2000, 1, 1, 0, "truck", true),
            leg(18000, 1600, 0, 1, 0, "bike", true),
        ],
        ev: [
            ...MAIN_EVENTS,
            [12300, "DELIVERY_FAILED"],
            [19600, "RETURNED_TO_MERCHANT"],
        ],
        kf: [...MAIN_SLOTS, [19600, 0]],
    },
    // Merchant cancels before pickup
    C: {
        cyc: 8500,
        steps: ["CREATED", "PICKUP_ASSIGNED", "CANCELLED"],
        legs: [
            leg(1500, 1500, 0, 1, 0.5, "bike", false),
            leg(4000, 1300, 0, 0.5, 1, "bike", false),
        ],
        ev: [
            [0, "CREATED"],
            [1500, "PICKUP_ASSIGNED"],
            [3300, "CANCELLED"],
        ],
        kf: [[0, 0]],
    },
};

const CYCLE_ORDER: ScenarioKey[] = ["A", "B", "C"];
const FIXED: Record<
    Exclude<ParcelJourneyProps["scenario"], "cycle" | undefined>,
    ScenarioKey
> = { delivered: "A", failed: "B", cancelled: "C" };

/* -------------------------------------------------------------------------- */
/*  Helpers                                                                   */
/* -------------------------------------------------------------------------- */

const clamp = (x: number) => Math.max(0, Math.min(1, x));
const easeInOut = (x: number) =>
    x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2;
const backOut = (x: number) => 1 + 2.7 * (x - 1) ** 3 + 1.7 * (x - 1) ** 2;

const place = (el: HTMLElement, x: number, y: number) => {
    el.style.left = `${(x / W) * 100}%`;
    el.style.top = `${(y / H) * 100}%`;
};

function dotClass(
    tone: string | undefined,
    state: "done" | "current" | "pending",
) {
    if (state === "pending") return "border-white/30 bg-brand";
    if (tone) return cn(tone, "border-transparent");
    return state === "done"
        ? "border-white bg-white"
        : "border-brand-orange bg-brand-orange";
}

function MotorbikeIcon({ className }: { className?: string }) {
    return (
        <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={2.25}
            strokeLinecap="round"
            strokeLinejoin="round"
            className={className}
            aria-hidden="true"
        >
            <circle cx="5" cy="17" r="2.5" />
            <circle cx="19" cy="17" r="2.5" />
            <path d="M7.5 17h9" />
            <path d="M19 17l-2.2-9H14" />
            <path d="M5 17c0-3 1.4-5 4-5h5" />
        </svg>
    );
}

/* -------------------------------------------------------------------------- */
/*  Component                                                                 */
/* -------------------------------------------------------------------------- */

/**
 * Hero illustration: a parcel travels merchant -> hubs -> customer and the
 * status chip + stepper follow the ParcelStatus values. Purely illustrative.
 */
export default function ParcelJourney({
    scenario = "cycle",
    trackingId = "PF-20260925-7A3F1C",
    className,
}: ParcelJourneyProps) {
    const shouldReduceMotion = useReducedMotion();
    const patternId = useId().replace(/:/g, "");

    const rootRef = useRef<HTMLDivElement>(null);
    const layerRef = useRef<HTMLDivElement>(null);
    const roadRefs = useRef<(SVGPathElement | null)[]>([]);
    const forwardTrailRefs = useRef<(SVGPathElement | null)[]>([]);
    const returnTrailRefs = useRef<(SVGPathElement | null)[]>([]);
    const nodeRefs = useRef<(HTMLDivElement | null)[]>([]);
    const vehicleRef = useRef<HTMLDivElement>(null);
    const vehicleIconRef = useRef<HTMLSpanElement>(null);
    const badgeRef = useRef<HTMLDivElement>(null);
    const markerRef = useRef<HTMLDivElement>(null);

    const uiRef = useRef<Ui>({
        code: "CREATED",
        max: 0,
        vehicle: "bike",
        carry: false,
        badge: "package",
    });
    const [ui, setUi] = useState<Ui>(uiRef.current);
    const [activeKey, setActiveKey] = useState<ScenarioKey>(
        scenario === "cycle" ? "A" : FIXED[scenario],
    );

    useEffect(() => {
        const roads = roadRefs.current as SVGPathElement[];
        const forwardTrails = forwardTrailRefs.current as SVGPathElement[];
        const returnTrails = returnTrailRefs.current as SVGPathElement[];
        const layer = layerRef.current;
        const vehicle = vehicleRef.current;
        const vehicleIcon = vehicleIconRef.current;
        const badge = badgeRef.current;
        const marker = markerRef.current;
        const root = rootRef.current;
        if (
            !(layer && vehicle && vehicleIcon && badge && marker && root) ||
            roads.length < SEGMENTS.length ||
            roads.some((r) => !r)
        ) {
            return;
        }

        const lengths = roads.map((r) => r.getTotalLength());
        for (const [i, p] of forwardTrails.entries()) {
            p.style.strokeDasharray = String(lengths[i]);
        }
        const ptAt = (s: number, f: number) =>
            roads[s].getPointAtLength(f * lengths[s]);

        const fixedKey = scenario === "cycle" ? null : FIXED[scenario];
        let key: ScenarioKey = fixedKey ?? "A";
        let S = SCENARIOS[key];
        const visited = [false, false, false, false];

        const commit = (next: Ui) => {
            const c = uiRef.current;
            if (
                c.code === next.code &&
                c.max === next.max &&
                c.vehicle === next.vehicle &&
                c.carry === next.carry &&
                c.badge === next.badge
            ) {
                return;
            }
            uiRef.current = next;
            setUi(next);
        };

        const load = (k: ScenarioKey) => {
            key = k;
            S = SCENARIOS[k];
            visited.fill(false);
            setActiveKey(k);
        };

        const flipFor = (l: Leg, f: number) => {
            const dir = Math.sign(l.f1 - l.f0);
            return ptAt(l.s, clamp(f + 0.03 * dir)).x < ptAt(l.s, f).x;
        };

        const render = (t: number) => {
            // Fade in at the start, out at the end of every story.
            layer.style.opacity = String(
                Math.min(clamp(t / 300), 1 - clamp((t - (S.cyc - 600)) / 600)),
            );

            // Trails: orange while the parcel moves forward, red when it returns.
            const fwd = [0, 0, 0];
            const ret = [0, 0, 0];
            for (const l of S.legs) {
                if (t < l.a || !l.c) continue;
                const f =
                    l.f0 + (l.f1 - l.f0) * easeInOut(clamp((t - l.a) / l.d));
                if (l.f1 > l.f0) fwd[l.s] = Math.max(fwd[l.s], f);
                else ret[l.s] = Math.max(ret[l.s], 1 - f);
            }
            for (let i = 0; i < SEGMENTS.length; i++) {
                forwardTrails[i].style.strokeDashoffset = String(
                    lengths[i] * (1 - fwd[i]),
                );
                const d = ret[i] * lengths[i];
                returnTrails[i].style.strokeDasharray = `${d} ${lengths[i]}`;
                returnTrails[i].style.strokeDashoffset = String(
                    -(lengths[i] - d),
                );
            }

            // Vehicle position, icon and direction.
            let idx = -1;
            S.legs.forEach((l, i) => {
                if (t >= l.a) idx = i;
            });
            let x: number;
            let y: number;
            let v: Vehicle;
            let flip: boolean;
            let moving = false;
            if (idx < 0) {
                const l = S.legs[0];
                ({ x, y } = ptAt(l.s, l.f0));
                v = l.v;
                flip = flipFor(l, l.f0);
            } else {
                const l = S.legs[idx];
                const next = S.legs[idx + 1];
                const f =
                    l.f0 + (l.f1 - l.f0) * easeInOut(clamp((t - l.a) / l.d));
                ({ x, y } = ptAt(l.s, f));
                moving = t < l.a + l.d;
                if (moving) {
                    v = l.v;
                    flip = flipFor(l, f);
                } else if (next) {
                    v = next.v;
                    flip = flipFor(next, next.f0);
                } else {
                    v = l.v;
                    flip = flipFor(
                        l,
                        clamp(l.f1 - 0.03 * Math.sign(l.f1 - l.f0)),
                    );
                }
            }
            const bob = moving ? Math.sin(t / 80) * 1.5 : 0;
            place(vehicle, x, y + bob);
            vehicle.style.transform = `translate(-50%, -50%) scale(${backOut(clamp((t - 400) / 400))})`;
            vehicleIcon.style.transform = flip ? "scaleX(-1)" : "";

            // Current status + where the parcel is.
            let ev = S.ev[0];
            let max = -1;
            for (const e of S.ev) {
                if (t >= e[0]) {
                    ev = e;
                    max = Math.max(max, S.steps.indexOf(e[1]));
                }
            }
            const code = ev[1];
            let slot = S.kf[0];
            for (const k of S.kf) if (t >= k[0]) slot = k;

            let badgeKind: BadgeKind = "package";
            if (slot[1] === "v") {
                badge.style.display = "none";
            } else {
                const node = NODES[slot[1]];
                if (code === "DELIVERED" && slot[1] === 3) badgeKind = "check";
                else if (code === "RETURNED_TO_MERCHANT" && slot[1] === 0)
                    badgeKind = "return";
                else if (code === "CANCELLED") badgeKind = "ban";
                const age = t - Math.max(slot[0], ev[0]);
                const s =
                    backOut(clamp((t - 150) / 400)) *
                    (1 + 0.25 * Math.sin(clamp(age / 350) * Math.PI));
                badge.style.display = "";
                place(badge, node[0], node[1]);
                badge.style.transform = `translate(calc(-50% + var(--off)), calc(-50% - var(--off))) scale(${s})`;
            }

            if (code === "DELIVERY_FAILED") {
                marker.style.display = "";
                place(marker, NODES[3][0], NODES[3][1]);
                marker.style.transform = `translate(calc(-50% + var(--off)), calc(-50% - var(--off))) scale(${backOut(clamp((t - ev[0]) / 350))})`;
            } else {
                marker.style.display = "none";
            }

            // Node highlights.
            NODES.forEach(([nx, ny], i) => {
                const near = Math.hypot(x - nx, y - ny) < 12;
                if (near) visited[i] = true;
                const el = nodeRefs.current[i];
                if (el) {
                    el.dataset.vis = visited[i] ? "1" : "0";
                    el.dataset.cur = near ? "1" : "0";
                }
            });

            commit({
                code,
                max,
                vehicle: v,
                carry: slot[1] === "v",
                badge: badgeKind,
            });
        };

        // Reduced motion: show the final state of the story and stop.
        if (shouldReduceMotion) {
            load(key);
            render(S.cyc - 2000);
            return;
        }

        let raf = 0;
        let prev = 0;
        let t = 0;

        const tick = (now: number) => {
            if (!prev) prev = now;
            t += Math.min(now - prev, 100);
            prev = now;
            if (t >= S.cyc) {
                t = 0;
                load(
                    fixedKey ?? CYCLE_ORDER[(CYCLE_ORDER.indexOf(key) + 1) % 3],
                );
            }
            render(t);
            raf = requestAnimationFrame(tick);
        };
        const start = () => {
            if (raf) return;
            prev = 0;
            raf = requestAnimationFrame(tick);
        };
        const stop = () => {
            cancelAnimationFrame(raf);
            raf = 0;
        };

        load(key);
        render(0);
        // Only animate while the hero is on screen.
        const io = new IntersectionObserver(
            ([entry]) => (entry.isIntersecting ? start() : stop()),
            { threshold: 0.1 },
        );
        io.observe(root);

        return () => {
            io.disconnect();
            stop();
        };
    }, [scenario, shouldReduceMotion]);

    const steps = SCENARIOS[activeKey].steps;
    const B = BADGE[ui.badge];

    return (
        <motion.div
            ref={rootRef}
            role="img"
            aria-label="Animated illustration of a parcel travelling from the merchant through two hubs to the customer"
            className={cn(
                "relative w-full overflow-hidden rounded-[1.75rem] bg-brand/75 shadow-[0_30px_60px_-20px_rgba(2,6,23,0.55)] ring-1 ring-white/10 backdrop-blur-md [--off:17px] sm:[--off:23px]",
                className,
            )}
            initial={{ opacity: 0, y: 40, rotate: 2 }}
            animate={{ opacity: 1, y: 0, rotate: 0 }}
            transition={{ duration: 0.8, ease: EASE_OUT, delay: 0.25 }}
        >
            {/* Dot grid */}
            <svg className="absolute inset-0 size-full" aria-hidden="true">
                <defs>
                    <pattern
                        id={patternId}
                        width="28"
                        height="28"
                        patternUnits="userSpaceOnUse"
                    >
                        <circle
                            cx="2"
                            cy="2"
                            r="1.2"
                            className="fill-white/10"
                        />
                    </pattern>
                </defs>
                <rect width="100%" height="100%" fill={`url(#${patternId})`} />
            </svg>

            <div ref={layerRef} className="relative" style={{ opacity: 0 }}>
                {/* Live status */}
                <div className="flex items-start justify-between gap-3 px-4 pt-3.5 sm:px-5 sm:pt-4">
                    <div className="min-w-0">
                        <p className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 font-mono text-xs text-white">
                            <span
                                className={cn(
                                    "size-2 shrink-0 rounded-full",
                                    TONE[ui.code] ?? "bg-brand-orange",
                                )}
                            />
                            {ui.code}
                        </p>
                        <motion.p
                            key={ui.code}
                            initial={{ opacity: 0, y: 4 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.25, ease: EASE_OUT }}
                            className="mt-1.5 ml-1 text-xs text-brand-muted"
                        >
                            {DESC[ui.code]}
                        </motion.p>
                    </div>
                    <p className="mt-1.5 hidden shrink-0 font-mono text-[11px] text-white/55 sm:block">
                        {trackingId}
                    </p>
                </div>

                {/* Map: the roads, locations and the moving rider / truck */}
                <div className="relative aspect-680/360 w-full">
                    <svg
                        viewBox={`0 0 ${W} ${H}`}
                        className="absolute inset-0 size-full"
                        aria-hidden="true"
                    >
                        {SEGMENTS.map((d, i) => (
                            <path
                                key={`road-${d}`}
                                ref={(el) => {
                                    roadRefs.current[i] = el;
                                }}
                                d={d}
                                fill="none"
                                strokeWidth={16}
                                strokeLinecap="round"
                                className="stroke-brand-card"
                            />
                        ))}
                        {SEGMENTS.map((d) => (
                            <path
                                key={`center-${d}`}
                                d={d}
                                fill="none"
                                strokeWidth={2}
                                strokeDasharray="4 8"
                                className="stroke-white/20"
                            />
                        ))}
                        {SEGMENTS.map((d, i) => (
                            <path
                                key={`fw-${d}`}
                                ref={(el) => {
                                    forwardTrailRefs.current[i] = el;
                                }}
                                d={d}
                                fill="none"
                                strokeWidth={4}
                                className="stroke-brand-orange"
                            />
                        ))}
                        {SEGMENTS.map((d, i) => (
                            <path
                                key={`ret-${d}`}
                                ref={(el) => {
                                    returnTrailRefs.current[i] = el;
                                }}
                                d={d}
                                fill="none"
                                strokeWidth={4}
                                className="stroke-rose-500"
                            />
                        ))}
                    </svg>

                    {NODE_META.map((n, i) => {
                        const Icon = n.icon;
                        return (
                            <div
                                key={n.full}
                                ref={(el) => {
                                    nodeRefs.current[i] = el;
                                }}
                                data-vis="0"
                                data-cur="0"
                                className="group absolute z-10 -translate-x-1/2 -translate-y-1/2"
                                style={{
                                    left: `${(NODES[i][0] / W) * 100}%`,
                                    top: `${(NODES[i][1] / H) * 100}%`,
                                }}
                            >
                                <span className="absolute inset-0 hidden rounded-full bg-brand-orange motion-safe:animate-pulse-ring group-data-[cur=1]:block" />
                                <div className="relative grid size-9 place-items-center rounded-full border-[1.5px] border-white/20 bg-brand-card text-white transition-colors group-data-[vis=1]:border-brand-orange sm:size-11">
                                    <Icon
                                        className="size-4 sm:size-5"
                                        strokeWidth={2}
                                    />
                                </div>
                                <span
                                    className={cn(
                                        "absolute top-full mt-1.5 font-heading text-[11px] font-medium whitespace-nowrap text-white/70",
                                        n.anchor,
                                    )}
                                >
                                    <span className="sm:hidden">{n.short}</span>
                                    <span className="hidden sm:inline">
                                        {n.full}
                                    </span>
                                </span>
                            </div>
                        );
                    })}

                    {/* Parcel resting at a location (check / return / ban variants) */}
                    <div
                        ref={badgeRef}
                        className={cn(
                            "absolute z-30 grid size-6 place-items-center rounded-full",
                            B.cls,
                        )}
                    >
                        <B.icon className="size-3.5" strokeWidth={2.75} />
                    </div>

                    {/* Delivery failed marker */}
                    <div
                        ref={markerRef}
                        className="absolute z-30 grid size-6 place-items-center rounded-full bg-rose-500 text-white"
                    >
                        <X className="size-3.5" strokeWidth={3} />
                    </div>

                    {/* Rider / truck */}
                    <div
                        ref={vehicleRef}
                        className="absolute z-20 grid size-8 place-items-center rounded-xl bg-brand-orange text-brand-ink sm:size-9"
                    >
                        <span
                            ref={vehicleIconRef}
                            className="grid place-items-center"
                        >
                            {ui.vehicle === "truck" ? (
                                <Truck
                                    className="size-4 sm:size-5"
                                    strokeWidth={2.25}
                                />
                            ) : (
                                <MotorbikeIcon className="size-4 sm:size-5" />
                            )}
                        </span>
                        {ui.carry && (
                            <span className="absolute -top-1.5 -right-1.5 grid size-4.5 place-items-center rounded-full bg-white text-brand-ink">
                                <Package className="size-3" strokeWidth={2.5} />
                            </span>
                        )}
                    </div>
                </div>

                {/* Stepper, driven by the same status */}
                <ol
                    className="flex px-3 pt-2 pb-4 sm:px-4"
                    aria-label="Parcel status"
                >
                    {steps.map((code, i) => {
                        const done = i <= ui.max;
                        const current = i === ui.max;
                        const tone = TONE[code];
                        return (
                            <li
                                key={code}
                                className={cn(
                                    "relative flex-1 px-0.5 pt-5 text-center font-heading text-[11px] leading-tight text-white/45",
                                    done && "text-white",
                                    current && "font-bold",
                                )}
                            >
                                {i > 0 && (
                                    <span
                                        aria-hidden
                                        className={cn(
                                            "absolute top-1.25 right-1/2 h-0.5 w-full",
                                            done ? "bg-white" : "bg-white/15",
                                        )}
                                    />
                                )}
                                <span
                                    aria-hidden
                                    className={cn(
                                        "absolute top-0 left-1/2 z-10 -ml-1.5 size-3 rounded-full border-2 transition-colors",
                                        dotClass(
                                            tone,
                                            current
                                                ? "current"
                                                : done
                                                  ? "done"
                                                  : "pending",
                                        ),
                                    )}
                                >
                                    {current && (
                                        <span
                                            className={cn(
                                                "absolute -inset-0.5 rounded-full motion-safe:animate-pulse-ring",
                                                tone ?? "bg-brand-orange",
                                            )}
                                        />
                                    )}
                                </span>
                                <span
                                    className={cn(!current && "max-sm:sr-only")}
                                >
                                    {LABEL[code]}
                                </span>
                            </li>
                        );
                    })}
                </ol>
            </div>
        </motion.div>
    );
}
