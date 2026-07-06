export type PinColor = 'blue' | 'pink' | 'cyan' | 'green' | 'mixed';

export interface TaskLocation {
  id: string;
  address: string;       // auto-generated short description
  color: PinColor;
  count: number;
  lat?: number;
  lng?: number;
  geocoded: boolean;
  pixelX?: number;       // pixel position received from Claude
  pixelY?: number;
}

export interface OptimizedRoute {
  orderedLocations: TaskLocation[];
  waypointOrder: number[];
  totalDistanceMeters: number;
  totalDurationSeconds: number;
  polylinePoints: Array<{ lat: number; lng: number }>;
  legs: RouteLeg[];
}

export interface RouteLeg {
  from: TaskLocation;
  to: TaskLocation;
  distanceMeters: number;
  durationSeconds: number;
}

// New pixel-based Claude response format
export interface ClaudePixelResponse {
  image_width: number;
  image_height: number;
  landmarks: Array<{
    name: string;
    x: number;
    y: number;
    lat?: number;   // filled in after geocoding
    lng?: number;
  }>;
  pins: Array<{
    x: number;
    y: number;
    color: string;
    count: number;
  }>;
}

export type RootStackParamList = {
  Home: undefined;
  Analyzing: { imageUri: string };
  Locations: { locations: TaskLocation[] };
  Route: { route: OptimizedRoute; startLocation: { lat: number; lng: number } };
};
