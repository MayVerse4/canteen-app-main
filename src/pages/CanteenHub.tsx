import { Link, useNavigate, useParams } from "react-router-dom";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { ArrowLeft } from "lucide-react";
import bookImg from "@/assets/hub-book-luxury.jpg";
import menuImg from "@/assets/hub-menu-food.jpg";
import voteImg from "@/assets/hub-vote-thumbs.jpg";

export default function CanteenHub() {
  const { canteenId } = useParams();
  const [name, setName] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    document.title = "Canteen Hub | Choose";
    (async () => {
      const { data } = await supabase.from('canteens').select('name').eq('id', canteenId).maybeSingle();
      setName(data?.name ?? "Canteen");
    })();
  }, [canteenId]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-background to-secondary/30">
      {/* Header */}
      <header className="bg-white/80 backdrop-blur-sm border-b sticky top-0 z-40">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center gap-4">
            <Button variant="ghost" onClick={() => navigate("/")} className="p-2">
              <ArrowLeft className="w-5 h-5" />
            </Button>
            <div>
              <h1 className="text-xl font-bold text-foreground">{name}</h1>
              <p className="text-sm text-muted-foreground">Choose your option</p>
            </div>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-4 sm:py-6">
        <div className="max-w-5xl mx-auto grid gap-4 sm:gap-6 grid-cols-1 sm:grid-cols-3 auto-rows-fr">
          <Card className="cursor-pointer group hover:shadow-lg transition-all duration-300 h-full flex flex-col" onClick={() => navigate(`/canteen/${canteenId}/book`)}>
            <CardHeader className="pb-3"><CardTitle className="text-lg sm:text-xl">Book a Table</CardTitle></CardHeader>
            <CardContent className="space-y-3 flex-1 flex flex-col">
              <img src={bookImg} alt="Reserve a table illustration" className="w-full h-32 sm:h-40 object-cover rounded-md group-hover:scale-105 transition-transform duration-300" loading="lazy" />
              <div className="text-sm text-muted-foreground flex-1">Reserve a table for your time slot.</div>
            </CardContent>
          </Card>
          <Card className="cursor-pointer group hover:shadow-lg transition-all duration-300 h-full flex flex-col" onClick={() => navigate(`/canteen/${canteenId}/menu`)}>
            <CardHeader className="pb-3"><CardTitle className="text-lg sm:text-xl">Browse Menu</CardTitle></CardHeader>
            <CardContent className="space-y-3 flex-1 flex flex-col">
              <img src={menuImg} alt="Cafeteria menu illustration" className="w-full h-32 sm:h-40 object-cover rounded-md group-hover:scale-105 transition-transform duration-300" loading="lazy" />
              <div className="text-sm text-muted-foreground flex-1">Order food from today's menu.</div>
            </CardContent>
          </Card>
          <Card className="cursor-pointer group hover:shadow-lg transition-all duration-300 h-full flex flex-col" onClick={() => navigate(`/canteen/${canteenId}/vote`)}>
            <CardHeader className="pb-3"><CardTitle className="text-lg sm:text-xl">Vote Your Food</CardTitle></CardHeader>
            <CardContent className="space-y-3 flex-1 flex flex-col">
              <img src={voteImg} alt="Vote for food illustration" className="w-full h-32 sm:h-40 object-cover rounded-md group-hover:scale-105 transition-transform duration-300" loading="lazy" />
              <div className="text-sm text-muted-foreground flex-1">Vote on items you'd like tomorrow.</div>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}
