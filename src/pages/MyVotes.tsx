import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Calendar, Vote, CheckCircle } from "lucide-react";

interface UserVote {
  id: string;
  voting_item_id: string;
  item_name: string;
  vote_day: string;
  created_at: string;
  canteen_id: string;
  voting_items?: {
    name: string;
    price?: number;
    image_url?: string;
  };
  canteens?: {
    name: string;
  };
}

export default function MyVotes() {
  const [votes, setVotes] = useState<UserVote[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    document.title = "My Votes";
    loadUserVotes();
  }, []);

  const loadUserVotes = async () => {
    try {
      const { data: auth } = await supabase.auth.getUser();
      const userId = auth.user?.id;
      if (!userId) return;

      const { data } = await supabase
        .from('votes')
        .select(`
          id,
          voting_item_id,
          vote_day,
          created_at,
          canteen_id,
          voting_items (name, price, image_url),
          canteens (name)
        `)
        .eq('user_id', userId)
        .order('created_at', { ascending: false });

      setVotes((data as any) || []);
    } catch (error) {
      console.error('Error loading votes:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div>Loading your votes...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-background to-secondary/30 p-4">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Header */}
        <div className="text-center space-y-2">
          <h1 className="text-2xl sm:text-3xl font-bold text-foreground">My Votes</h1>
          <p className="text-muted-foreground">Your voting history across all canteens</p>
        </div>

        {/* Votes List */}
        <div className="grid gap-4">
          {votes.length === 0 ? (
            <Card>
              <CardContent className="p-8 text-center text-muted-foreground">
                <Vote className="w-12 h-12 mx-auto mb-4 opacity-50" />
                <div className="text-lg font-medium mb-2">No votes yet</div>
                <p className="text-sm">Start voting for your favorite food items!</p>
              </CardContent>
            </Card>
          ) : (
            votes.map((vote) => (
              <Card key={vote.id} className="overflow-hidden hover:shadow-md transition-shadow">
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="flex items-center gap-2">
                        <CheckCircle className="w-5 h-5 text-green-600" />
                        <CardTitle className="text-lg">{vote.voting_items?.name || 'Unknown Item'}</CardTitle>
                      </div>
                    </div>
                    <Badge variant="secondary" className="flex items-center gap-1">
                      <Calendar className="w-3 h-3" />
                      {new Date(vote.created_at).toLocaleDateString()}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  {/* Vote Image */}
                  {vote.voting_items?.image_url && (
                    <div className="flex justify-center">
                      <img 
                        src={vote.voting_items.image_url} 
                        alt={vote.voting_items.name} 
                        className="w-32 h-32 sm:w-40 sm:h-40 object-cover rounded-lg"
                      />
                    </div>
                  )}

                  {/* Vote Details */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                    <div>
                      <span className="font-medium text-muted-foreground">Canteen:</span>
                      <p className="font-medium">{vote.canteens?.name || 'Unknown Canteen'}</p>
                    </div>
                    <div>
                      <span className="font-medium text-muted-foreground">Vote Date:</span>
                      <p className="font-medium">{new Date(vote.vote_day).toLocaleDateString()}</p>
                    </div>
                    {vote.voting_items?.price && (
                      <div>
                        <span className="font-medium text-muted-foreground">Price:</span>
                        <p className="font-medium">₹{Number(vote.voting_items.price).toFixed(2)}</p>
                      </div>
                    )}
                    <div>
                      <span className="font-medium text-muted-foreground">Status:</span>
                      <p className="font-medium text-green-600">Voted</p>
                    </div>
                  </div>

                  {/* Vote Status */}
                  <div className="bg-green-50 dark:bg-green-950/20 p-3 rounded-lg border border-green-200 dark:border-green-800">
                    <div className="flex items-center gap-2 text-green-700 dark:text-green-300">
                      <CheckCircle className="w-4 h-4" />
                      <span className="text-sm font-medium">Vote successfully recorded</span>
                    </div>
                    <p className="text-xs text-green-600 dark:text-green-400 mt-1">
                      You voted for this item on {new Date(vote.vote_day).toLocaleDateString()}
                    </p>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      </div>
    </div>
  );
}