export interface LatLng {
    readonly lat: number;
    readonly lng: number;
}

export interface GolfCourse {
    readonly distance_miles: number;
    readonly [key: string]: unknown;
}

export type { ResolvedWidgetConfig as GolfCourseFinderConfig } from "../bootstrap/config/Config.ts";

export const BASE_RADIUS_MI = [5, 10, 25, 50] as const;
