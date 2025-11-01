import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";

const Callback = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const handleCallback = async () => {
      const code = searchParams.get("code");
      const errorParam = searchParams.get("error");

      if (errorParam) {
        setError("Connexion annulée ou refusée");
        setTimeout(() => navigate("/"), 3000);
        return;
      }

      if (!code) {
        setError("Code d'autorisation manquant");
        setTimeout(() => navigate("/"), 3000);
        return;
      }

      try {
        const { data, error } = await supabase.functions.invoke("spotify-auth", {
          body: { code, redirectUri: "https://app.spotitoyoutube.com/callback" },
        });

        if (error) throw error;

        sessionStorage.setItem("spotify_access_token", data.accessToken);
        
        toast({
          title: "Succès",
          description: "Connecté à Spotify avec succès",
        });

        navigate("/");
      } catch (err) {
        console.error("Error during callback:", err);
        setError("Erreur lors de la connexion");
        setTimeout(() => navigate("/"), 3000);
      }
    };

    handleCallback();
  }, [searchParams, navigate, toast]);

  return (
    <div className="min-h-screen bg-background flex items-center justify-center">
      <div className="text-center space-y-4">
        {error ? (
          <div>
            <p className="text-destructive text-lg font-semibold">{error}</p>
            <p className="text-muted-foreground">Redirection...</p>
          </div>
        ) : (
          <>
            <Loader2 className="h-12 w-12 animate-spin mx-auto text-primary" />
            <p className="text-lg">Connexion à Spotify en cours...</p>
          </>
        )}
      </div>
    </div>
  );
};

export default Callback;
