import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Music, Download, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";

const Index = () => {
  const [isGenerating, setIsGenerating] = useState(false);
  const [csvData, setCsvData] = useState<string | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const { toast } = useToast();

  useEffect(() => {
    // Check if we have a token in session storage (from callback)
    const token = sessionStorage.getItem("spotify_access_token");
    if (token) {
      setAccessToken(token);
    }
  }, []);

  const handleSpotifyLogin = async () => {
    try {
      // Get Spotify Client ID from Edge Function
      const { data, error } = await supabase.functions.invoke("get-spotify-client-id");
      
      if (error || !data?.clientId) {
        throw new Error("Failed to get Spotify configuration");
      }

      const redirectUri = "https://app.spotitoyoutube.com/callback";
      const scopes = "user-library-read";
      
      const authUrl = `https://accounts.spotify.com/authorize?client_id=${data.clientId}&response_type=code&redirect_uri=${encodeURIComponent(redirectUri)}&scope=${encodeURIComponent(scopes)}`;
      
      window.location.href = authUrl;
    } catch (err) {
      console.error("Error during Spotify login:", err);
      toast({
        title: "Erreur",
        description: "Impossible de se connecter à Spotify",
        variant: "destructive",
      });
    }
  };

  const handleGenerateMetadata = async () => {
    if (!accessToken) {
      toast({
        title: "Erreur",
        description: "Veuillez vous connecter à Spotify d'abord",
        variant: "destructive",
      });
      return;
    }

    setIsGenerating(true);
    
    try {
      const { data, error } = await supabase.functions.invoke("generate-metadata", {
        body: { accessToken },
      });

      if (error) throw error;

      setCsvData(data.csv);
      toast({
        title: "Succès",
        description: `${data.totalSongs} chansons traitées avec succès`,
      });
    } catch (error) {
      console.error("Error generating metadata:", error);
      toast({
        title: "Erreur",
        description: "Impossible de générer les métadonnées",
        variant: "destructive",
      });
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDownloadCsv = () => {
    if (!csvData) return;

    const blob = new Blob([csvData], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);
    
    link.setAttribute("href", url);
    link.setAttribute("download", `spotify-metadata-${Date.now()}.csv`);
    link.style.visibility = "hidden";
    
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleLogout = () => {
    sessionStorage.removeItem("spotify_access_token");
    setAccessToken(null);
    setCsvData(null);
    toast({
      title: "Déconnexion",
      description: "Vous avez été déconnecté de Spotify",
    });
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="flex justify-center mb-4">
            <Music className="h-16 w-16 text-primary" />
          </div>
          <CardTitle className="text-2xl">Spotify to YouTube</CardTitle>
          <CardDescription>
            Exportez vos chansons Spotify likées avec les liens YouTube
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {!accessToken ? (
            <Button 
              onClick={handleSpotifyLogin} 
              className="w-full"
              size="lg"
            >
              Se connecter avec Spotify
            </Button>
          ) : (
            <>
              <div className="space-y-2">
                <Button
                  onClick={handleGenerateMetadata}
                  disabled={isGenerating}
                  className="w-full"
                  size="lg"
                >
                  {isGenerating ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Génération en cours...
                    </>
                  ) : (
                    "Generate Metadata"
                  )}
                </Button>

                {csvData && (
                  <Button
                    onClick={handleDownloadCsv}
                    variant="secondary"
                    className="w-full"
                    size="lg"
                  >
                    <Download className="mr-2 h-4 w-4" />
                    Get Metadata
                  </Button>
                )}
              </div>

              <Button
                onClick={handleLogout}
                variant="outline"
                className="w-full"
              >
                Se déconnecter
              </Button>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default Index;
