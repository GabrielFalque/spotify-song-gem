import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface SpotifyTrack {
  track: {
    name: string;
    artists: Array<{ name: string }>;
    album: {
      name: string;
      release_date: string;
    };
    duration_ms: number;
    external_urls: {
      spotify: string;
    };
  };
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { accessToken } = await req.json();

    if (!accessToken) {
      throw new Error("Access token is required");
    }

    const youtubeApiKey = Deno.env.get('YOUTUBE_API_KEY');
    if (!youtubeApiKey) {
      throw new Error("YouTube API key not configured");
    }

    console.log('Fetching liked songs from Spotify...');

    // Fetch all liked songs from Spotify
    let allTracks: SpotifyTrack[] = [];
    let nextUrl: string | null = 'https://api.spotify.com/v1/me/tracks?limit=50';

    while (nextUrl) {
      const response: Response = await fetch(nextUrl, {
        headers: {
          'Authorization': `Bearer ${accessToken}`,
        },
      });

      if (!response.ok) {
        const error = await response.text();
        console.error('Spotify API error:', error);
        throw new Error('Failed to fetch liked songs from Spotify');
      }

      const data: { items: SpotifyTrack[]; next: string | null } = await response.json();
      allTracks = allTracks.concat(data.items);
      nextUrl = data.next;
      
      console.log(`Fetched ${allTracks.length} songs so far...`);
    }

    console.log(`Total songs fetched: ${allTracks.length}`);
    
    // Select 10 random songs from all tracks
    const shuffled = [...allTracks].sort(() => Math.random() - 0.5);
    const selectedTracks = shuffled.slice(0, Math.min(10, allTracks.length));
    
    console.log(`Processing ${selectedTracks.length} randomly selected songs...`);
    console.log('Searching for YouTube videos...');

    // Build CSV
    const csvRows = ['Artist,Title,Album,Release Date,Duration (s),Spotify URL,YouTube URL'];

    for (let i = 0; i < selectedTracks.length; i++) {
      const item = selectedTracks[i];
      const track = item.track;
      const artist = track.artists.map(a => a.name).join(', ');
      const title = track.name;
      const album = track.album.name;
      const releaseDate = track.album.release_date;
      const durationSec = Math.round(track.duration_ms / 1000);
      const spotifyUrl = track.external_urls.spotify;

      // Search for YouTube video
      let youtubeUrl = 'Not found';
      try {
        const searchQuery = `${artist} ${title}`;
        const youtubeSearchUrl = `https://www.googleapis.com/youtube/v3/search?part=snippet&q=${encodeURIComponent(searchQuery)}&type=video&maxResults=1&key=${youtubeApiKey}`;
        
        const youtubeResponse = await fetch(youtubeSearchUrl);
        
        if (youtubeResponse.ok) {
          const youtubeData = await youtubeResponse.json();
          if (youtubeData.items && youtubeData.items.length > 0) {
            const videoId = youtubeData.items[0].id.videoId;
            youtubeUrl = `https://www.youtube.com/watch?v=${videoId}`;
          }
        }
      } catch (error) {
        console.error(`Failed to find YouTube video for ${artist} - ${title}:`, error);
      }

      // Escape CSV values
      const escapeCSV = (value: string) => {
        if (value.includes(',') || value.includes('"') || value.includes('\n')) {
          return `"${value.replace(/"/g, '""')}"`;
        }
        return value;
      };

      csvRows.push([
        escapeCSV(artist),
        escapeCSV(title),
        escapeCSV(album),
        releaseDate,
        durationSec.toString(),
        spotifyUrl,
        youtubeUrl,
      ].join(','));

      if ((i + 1) % 10 === 0) {
        console.log(`Processed ${i + 1}/${selectedTracks.length} songs...`);
      }
    }

    const csvContent = csvRows.join('\n');

    console.log('CSV generation completed successfully');

    return new Response(
      JSON.stringify({ 
        csv: csvContent,
        totalSongs: selectedTracks.length,
      }),
      { 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      }
    );
  } catch (error) {
    console.error('Error in generate-metadata:', error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
      { 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 400,
      }
    );
  }
});
