
import React, { useEffect, useRef } from 'react';
import type { OptimizedRoute } from '../../types';

// Declare Leaflet globally to avoid TypeScript errors since it's loaded from a CDN
declare const L: any;

interface RouteMapProps {
  route: OptimizedRoute;
}

const RouteMap: React.FC<RouteMapProps> = ({ route }) => {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<any>(null);

  useEffect(() => {
    if (mapContainerRef.current && !mapInstanceRef.current) { // Initialize map only once
      mapInstanceRef.current = L.map(mapContainerRef.current);
      
      L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>'
      }).addTo(mapInstanceRef.current);
    }

    const map = mapInstanceRef.current;
    if (map && route.routeGeometry) {
        // Clear previous layers before drawing new ones
        map.eachLayer((layer: any) => {
            if (layer instanceof L.Marker || layer instanceof L.GeoJSON) {
                map.removeLayer(layer);
            }
        });

        // Add the main route line
        const routeLayer = L.geoJSON(route.routeGeometry, {
            style: { color: '#3C4858', weight: 5, opacity: 0.8 }
        }).addTo(map);
      
        // Create custom start icon
        const startIcon = L.divIcon({
            html: `<svg xmlns="http://www.w3.org/2000/svg" class="h-8 w-8 text-brand-dark" viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M5.05 4.05a7 7 0 119.9 9.9L10 21l-4.95-6.95a7 7 0 010-9.9zM10 11a2 2 0 100-4 2 2 0 000 4z" clip-rule="evenodd" /></svg>`,
            className: 'bg-transparent border-0',
            iconSize: [32, 32],
            iconAnchor: [16, 32],
            popupAnchor: [0, -32],
        });

        // Add start marker
        const startCoords = route.routeGeometry.coordinates[0]; // [lon, lat]
        L.marker([startCoords[1], startCoords[0]], { icon: startIcon })
            .addTo(map)
            .bindPopup('<b>Start Location</b>');
      
        // Add numbered stop markers
        route.stops.forEach((stop, index) => {
            const stopIcon = L.divIcon({
                html: `<div class="bg-brand-dark text-white rounded-full w-6 h-6 flex items-center justify-center font-bold text-sm border-2 border-white shadow-md">${index + 1}</div>`,
                className: 'bg-transparent border-0',
                iconSize: [24, 24],
                iconAnchor: [12, 12],
                popupAnchor: [0, -12],
            });
            L.marker(stop.location, { icon: stopIcon })
                .addTo(map)
                .bindPopup(`<b>Stop ${index + 1}: ${stop.firstName} ${stop.lastName}</b><br>${stop.address}`);
        });

        // Fit map to route bounds
        map.fitBounds(routeLayer.getBounds().pad(0.1));
    }
    
    // Cleanup on unmount
    return () => {
        if (mapInstanceRef.current) {
            // mapInstanceRef.current.remove();
            // mapInstanceRef.current = null;
        }
    };

  }, [route]);

  return <div ref={mapContainerRef} className="w-full h-full" />;
};

export default RouteMap;
