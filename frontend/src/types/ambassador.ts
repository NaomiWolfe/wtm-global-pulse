export interface GeoPoint {
  type: "Point";
  coordinates: [number, number];
}

export interface Ambassador {
  _id: string;
  name: string;
  photo_url?: string;
  bio: string;
  location: {
    city: string;
    country: string;
    coordinates: GeoPoint;
  };
  expertise: string[];
  social: {
    linkedin?: string;
    twitter?: string;
    github?: string;
  };
  last_synced: string;
  is_active: boolean;
}
