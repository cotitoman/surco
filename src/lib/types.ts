export type Source = 'discogs' | 'musicbrainz' | 'comunidad' | 'chile' | 'ejemplo';

export interface Release {
  /** Prefijo por origen: d:123 (Discogs), m:uuid (MusicBrainz), c:uuid (comunidad), cl:… (Beatles Chile) */
  id: string;
  title: string;
  artist: string;
  year?: number;
  country?: string;
  label?: string;
  catno?: string;
  /** LP, EP, Single, 2×LP… */
  format?: string;
  genres: string[];
  styles: string[];
  cover?: string;
  barcode?: string;
  notes?: string;
  tracks?: string[];
  source: Source;
}

export type MoodId = 'alegre' | 'calma' | 'melancolia' | 'energia' | 'romance' | 'rebeldia' | 'nostalgia' | 'concentracion' | 'fiesta';

export interface LibraryItem {
  release: Release;
  moods: MoodId[];
  plays: number;
  lastPlayed?: string;
  addedAt: string;
  condition?: string;
  /** Notas privadas: nunca se muestran a otras personas. */
  notes?: string;
}

export interface Profile { id: string; username: string; bio?: string; city?: string; isPublic: boolean; isExample?: boolean; }

export interface Contribution {
  id: string;
  release: Release;
  status: 'pending' | 'approved' | 'rejected';
  by: string;
  mine: boolean;
  myVote?: boolean;
  approvals: number;
  createdAt: string;
}

export interface Suggestion {
  id: string;
  from: string;
  release: Release;
  message: string;
  status: 'new' | 'saved' | 'dismissed';
  createdAt: string;
}

export interface Recommendation { release: Release; reason: string; }
