
import type { Submission, OptimizedRoute, RouteStop } from '../types';
import { calculatePickupPrice } from './pricingService';

interface GeocodeResponse {
    lat: string;
    lon: string;
}

// Interfaces for OSRM Route API response
interface OsrmRoute {
    distance: number; // meters
    duration: number; // seconds
    geometry: any; // GeoJSON object
}

interface OsrmRouteWaypoint {
    location: [number, number]; // lon, lat
    name: string;
}

interface OsrmRouteResponse {
    code: string;
    routes: OsrmRoute[];
    waypoints: OsrmRouteWaypoint[];
}


const HANDLING_TIME_PER_STOP_MINUTES = 20;


const geocodeAddress = async (address: string): Promise<[number, number] | null> => {
    try {
        const response = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(address)}&limit=1`);
        if (!response.ok) return null;
        const data: GeocodeResponse[] = await response.json();
        if (data.length > 0) {
            return [parseFloat(data[0].lat), parseFloat(data[0].lon)];
        }
        return null;
    } catch (error) {
        console.error(`Geocoding failed for address: ${address}`, error);
        return null;
    }
};

// Helper function to calculate squared Euclidean distance (faster than Haversine for comparison)
const squaredDistance = (coord1: [number, number], coord2: [number, number]) => {
    const dy = coord1[0] - coord2[0];
    const dx = coord1[1] - coord2[1];
    return dx * dx + dy * dy;
};

export const planRoute = async (draft: Submission[], startLocation: { lat: number, lon: number }): Promise<OptimizedRoute> => {
    const geocodePromises = draft.map(sub => geocodeAddress(sub.address));
    const coordinates = await Promise.all(geocodePromises);

    const validStops = draft.filter((_, index) => coordinates[index] !== null);
    const validCoordinates = coordinates.filter(coord => coord !== null) as [number, number][];

    if (validStops.length < 1) {
        throw new Error("Could not find valid locations for any stops. Please check the addresses.");
    }

    // --- Greedy "Closest First" Algorithm ---
    const orderedStopsData: { submission: Submission; location: [number, number] }[] = [];
    let remainingStops = validStops.map((sub, i) => ({ submission: sub, location: validCoordinates[i] }));
    let currentLocation: [number, number] = [startLocation.lat, startLocation.lon];

    while (remainingStops.length > 0) {
        let closestStopIndex = -1;
        let minDistance = Infinity;

        remainingStops.forEach((stop, index) => {
            const distance = squaredDistance(currentLocation, stop.location);
            if (distance < minDistance) {
                minDistance = distance;
                closestStopIndex = index;
            }
        });

        const closestStop = remainingStops[closestStopIndex];
        orderedStopsData.push(closestStop);
        currentLocation = closestStop.location;
        remainingStops.splice(closestStopIndex, 1);
    }
    // --- End of Algorithm ---

    const finalCoordinates = [
        [startLocation.lat, startLocation.lon],
        ...orderedStopsData.map(s => s.location),
        [startLocation.lat, startLocation.lon] // Return to start location
    ];

    const osrmCoordinates = finalCoordinates.map(coord => `${coord[1]},${coord[0]}`).join(';');
    const osrmUrl = `https://router.project-osrm.org/route/v1/driving/${osrmCoordinates}?overview=full&geometries=geojson`;

    const routeResponse = await fetch(osrmUrl);
    if (!routeResponse.ok) {
        throw new Error("Failed to calculate the route from the routing service.");
    }
    const routeData: OsrmRouteResponse = await routeResponse.json();

    if (routeData.code !== 'Ok' || !routeData.routes || routeData.routes.length === 0) {
        throw new Error("Routing service could not generate a valid trip.");
    }

    const route = routeData.routes[0];
    
    const orderedStops: RouteStop[] = orderedStopsData.map((stopData) => {
        const submission = stopData.submission;
        
        let freeItemCount = 0;
        let chargeableItemCount = 0;

        submission.items.forEach(item => {
            const condition = item.classification.condition_hint;
            if (condition === 'Fair (visible wear)' || condition === 'Poor (damaged)' || condition === 'Unknown') {
                chargeableItemCount++;
            } else {
                freeItemCount++;
            }
        });

        return {
            id: submission.id,
            firstName: submission.firstName,
            lastName: submission.lastName,
            address: submission.address,
            phone: submission.phone,
            itemCount: submission.items.length,
            freeItemCount,
            chargeableItemCount,
            location: stopData.location,
            items: submission.items,
            assignedPickupSlot: submission.assignedPickupSlot,
        };
    });

    let totalRevenue = 0;
    validStops.forEach(submission => {
        if (submission.manualPrice !== undefined && submission.manualPrice !== null) {
            totalRevenue += submission.manualPrice;
        } else {
            const priceBreakdown = calculatePickupPrice(submission);
            if (priceBreakdown) {
                totalRevenue += priceBreakdown.total;
            }
        }
    });

    const travelTimeMinutes = route.duration / 60;
    const serviceTimeMinutes = validStops.length * HANDLING_TIME_PER_STOP_MINUTES;
    const totalDurationMinutes = travelTimeMinutes + serviceTimeMinutes;
    const totalDistanceMiles = route.distance * 0.000621371;

    return {
        stops: orderedStops,
        totalDurationMinutes,
        travelTimeMinutes,
        serviceTimeMinutes,
        totalDistanceMiles,
        totalRevenue,
        routeGeometry: route.geometry,
    };
};