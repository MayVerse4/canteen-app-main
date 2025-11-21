import { useEffect, useState } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Users, CheckCircle, Trophy, Calendar, ArrowLeft, AlertTriangle } from "lucide-react";

interface VotingItem { id: string; name: string; price?: number | null; image_url?: string | null }
interface VoteCount { voting_item_id: string; item_name: string; vote_count: number }
interface VotingSession { status: string; vote_threshold: number; result_message?: string; concluded_at?: string }
interface VotingResult { item_name: string; vote_count: number; will_be_prepared: boolean; vote_threshold: number }
interface UserProfile { user_id: string; full_name: string; usn: string }

export default function VotingPage() {
  const { canteenId } = useParams();
  const [items, setItems] = useState<VotingItem[]>([]);
  const [voteCounts, setVoteCounts] = useState<VoteCount[]>([]);
  const [votingResults, setVotingResults] = useState<VotingResult[]>([]);
  const [userVote, setUserVote] = useState<string | null>(null); // which item the user voted for (from DB)
  const [votingSession, setVotingSession] = useState<VotingSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [customMessage, setCustomMessage] = useState<string>("");
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [showConfirmDialog, setShowConfirmDialog] = useState(false);
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const { toast } = useToast();
  const navigate = useNavigate();

  useEffect(() => {
    document.title = "Vote Your Food | Canteen";
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canteenId]);

  async function loadData() {
    setLoading(true);
    try {
      const today = new Date().toISOString().split("T")[0];

      // Reset local selection before fetching fresh state (fixes stale "already voted" UI)
      setUserVote(null);

      // Load custom message
      const { data: settingsData } = await supabase
        .from("canteen_settings")
        .select("voting_message")
        .eq("canteen_id", canteenId)
        .maybeSingle();

      setCustomMessage(
        settingsData?.voting_message ||
          "Items with enough votes will be prepared tomorrow"
      );

      // Session status
      const { data: sessionData } = await supabase
        .from("voting_sessions")
        .select("*")
        .eq("canteen_id", canteenId)
        .eq("session_date", today)
        .maybeSingle();

      const sessionStatus = sessionData || { status: "active", vote_threshold: 30 };
      setVotingSession(sessionStatus);

      // Auth & profile
      const { data: auth } = await supabase.auth.getUser();
      if (auth.user?.id) {
        const { data: profileData } = await supabase
          .from("profiles")
          .select("user_id, full_name, usn")
          .eq("user_id", auth.user.id)
          .maybeSingle();
        setUserProfile(profileData || null);

        // Determine user's vote **from the votes table** (source of truth)
        const { data: userVoteRow } = await supabase
          .from("votes")
          .select("voting_item_id")
          .eq("user_id", auth.user.id)
          .eq("canteen_id", canteenId)
          .eq("vote_day", today)
          .maybeSingle();

        setUserVote(userVoteRow?.voting_item_id ?? null);
      }

      if (sessionStatus.status === "concluded") {
        // Results
        const { data: resultsData } = await supabase.rpc("get_voting_results", {
          p_canteen_id: canteenId,
          p_session_date: today,
        });
        setVotingResults(resultsData ?? []);
      } else {
        // Active voting items & counts
        const { data: itemsData } = await supabase
          .from("voting_items")
          .select("*")
          .eq("canteen_id", canteenId)
          .eq("is_active", true)
          .order("name");
        setItems(itemsData ?? []);

        const { data: countsData } = await supabase.rpc("get_vote_counts", {
          p_canteen_id: canteenId,
          p_vote_day: today,
        });
        setVoteCounts(countsData ?? []);
      }
    } finally {
      setLoading(false);
    }
  }

  function handleVoteClick(itemId: string) {
    // After one vote, no more changes
    if (userVote) {
      toast({
        title: "Already voted",
        description: "You can vote only once today.",
        variant: "destructive",
      });
      return;
    }
    setSelectedItemId(itemId);
    setShowConfirmDialog(true);
  }

  async function confirmVote() {
    if (!selectedItemId || !userProfile) return;

    const { data: auth } = await supabase.auth.getUser();
    const userId = auth.user?.id;
    if (!userId) {
      toast({ title: "Please login", variant: "destructive" });
      return;
    }
    if (userVote) {
      // Guard: should never happen because UI disables, but keep it safe
      toast({ title: "Already voted", variant: "destructive" });
      setShowConfirmDialog(false);
      setSelectedItemId(null);
      return;
    }

    const today = new Date().toISOString().split("T")[0];

    try {
      // Create new vote (one per user per day)
      const { error: voteError } = await supabase.from("votes").insert({
        user_id: userId,
        canteen_id: canteenId,
        voting_item_id: selectedItemId,
        vote_day: today,
      });
      if (voteError) throw voteError;

      // Optional tracking (kept for analytics compatibility; no "lock" feature)
      await supabase.from("vote_tracking").upsert({
        user_id: userId,
        canteen_id: canteenId,
        voting_item_id: selectedItemId,
        user_name: userProfile.full_name,
        usn: userProfile.usn,
        vote_day: today,
        is_locked: true, // treat as locked by default (UI already prevents changes)
        locked_at: new Date().toISOString(),
      });

      setUserVote(selectedItemId);
      setShowConfirmDialog(false);
      setSelectedItemId(null);
      toast({ title: "Vote recorded!" });
      loadData();
    } catch (error) {
      console.error("Vote error:", error);
      toast({
        title: "Vote failed",
        description: "Please try again",
        variant: "destructive",
      });
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div>Loading voting options...</div>
      </div>
    );
  }

  if (votingSession?.status === "concluded") {
    // Voting results page (unchanged)
    return (
      <div className="min-h-screen">
        <div className="flex items-center justify-between px-4 py-3 border-b">
          <div className="font-semibold">Voting Results</div>
          <Button variant="ghost" asChild>
            <Link to={`/canteen/${canteenId}`}>Back</Link>
          </Button>
        </div>

        {/* Results Header */}
        <div className="bg-primary/5 border-b px-4 py-3">
          <div className="max-w-5xl mx-auto">
            <div className="flex items-center gap-2 text-sm text-muted-foreground mb-2">
              <Trophy className="w-4 h-4" />
              Voting concluded
            </div>
            <div className="text-sm font-medium">
              {votingSession.result_message ||
                `Items with ${votingSession.vote_threshold}+ votes will be prepared tomorrow`}
            </div>
          </div>
        </div>

        <main className="max-w-5xl mx-auto p-4 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Calendar className="w-5 h-5" />
                Final Results - {new Date().toLocaleDateString()}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {votingResults.map((result, index) => (
                  <div
                    key={index}
                    className="flex items-center justify-between p-3 bg-secondary/30 rounded-lg"
                  >
                    <div>
                      <div className="font-medium">{result.item_name}</div>
                      <div className="text-sm text-muted-foreground">
                        {result.vote_count} votes
                      </div>
                    </div>
                  </div>
                ))}

                {/* Items that will be prepared */}
                <div className="mt-4 p-3 bg-green-50 rounded-lg border-l-4 border-green-500">
                  <h4 className="font-medium text-green-800 mb-2">
                    Items to be prepared:
                  </h4>
                  <div className="space-y-1">
                    {votingResults
                      .filter((result) => result.will_be_prepared)
                      .map((result, index) => (
                        <div key={index} className="text-sm text-green-700">
                          • {result.item_name} ({result.vote_count} votes)
                        </div>
                      ))}
                    {votingResults.filter((r) => r.will_be_prepared).length ===
                      0 && (
                      <div className="text-sm text-green-700">
                        No items reached the threshold
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </main>
      </div>
    );
  }

  const maxVotes = Math.max(...voteCounts.map((v) => v.vote_count), 1);

  return (
    <div className="min-h-screen bg-gradient-to-br from-background to-secondary/30">
      <header className="bg-white/80 backdrop-blur-sm border-b sticky top-0 z-40">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center gap-4">
            <Button variant="ghost" onClick={() => navigate(`/canteen/${canteenId}`)} className="p-2">
              <ArrowLeft className="w-5 h-5" />
            </Button>
            <div>
              <h1 className="text-xl font-bold text-foreground">Vote Your Food</h1>
              <p className="text-sm text-muted-foreground">Vote for tomorrow's menu</p>
            </div>
          </div>
        </div>
      </header>

      {/* Voting Schedule Information */}
      <div className="bg-blue-50 dark:bg-blue-950/20 border-l-4 border-blue-400 p-4 mx-4 mt-4">
        <div className="flex items-start gap-3">
          <Calendar className="h-5 w-5 text-blue-500 mt-0.5 flex-shrink-0" />
          <div>
            <h4 className="font-medium text-blue-800 dark:text-blue-200 mb-1">Voting Schedule</h4>
            <p className="text-sm text-blue-700 dark:text-blue-300">
              Voting opens daily at 8:30 AM. Items reaching {votingSession.vote_threshold}+ votes will be prepared next day.
            </p>
            <p className="text-xs text-blue-600 dark:text-blue-400 mt-1">
              Food collection window: 8:00 AM - 5:00 PM next day
            </p>
          </div>
        </div>
      </div>
      {votingSession && votingSession.status === 'active' && (
        <div className="bg-orange-50 border-l-4 border-orange-400 p-4 mx-4 mt-4">
          <div className="flex">
            <div className="flex-shrink-0">
              <AlertTriangle className="h-5 w-5 text-orange-400" />
            </div>
            <div className="ml-3">
              <p className="text-sm text-orange-700">
                <strong>Important:</strong> By voting for an item, you commit to collecting it tomorrow. 
                If you don't collect your voted item, you will be charged a 25% penalty fee.
              </p>
              <p className="text-xs text-orange-600 mt-1">
                Voting closes at 5:00 PM. Items with {votingSession.vote_threshold}+ votes will be prepared.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Voting Message */}
      <div className="bg-primary/5 border-b px-4 py-3">
        <div className="max-w-5xl mx-auto">
          <div className="text-sm text-muted-foreground">📢 {customMessage}</div>
          {userVote && (
            <div className="text-sm text-green-600 mt-1 flex items-center gap-1">
              <CheckCircle className="w-4 h-4" />
              You’ve voted.
            </div>
          )}
        </div>
      </div>

      <main className="max-w-5xl mx-auto p-4 grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {items.length === 0 && (
          <div className="col-span-full text-center py-12 text-muted-foreground">
            No voting items available at the moment.
          </div>
        )}

        {items.map((item) => {
          const voteData = voteCounts.find((v) => v.voting_item_id === item.id);
          const voteCount = voteData?.vote_count || 0;
          const isSelected = userVote === item.id;
          const popularityPercentage = (voteCount / maxVotes) * 100;

          // When user has voted, dim all other cards
          const dimOthers = !!userVote && !isSelected;

          return (
            <Card
              key={item.id}
              className={`transition-all duration-200 ${
                isSelected ? "ring-2 ring-primary shadow-lg" : "hover:shadow-md"
              } ${dimOthers ? "opacity-60 pointer-events-none" : ""}`}
            >
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base">{item.name}</CardTitle>
                  {isSelected && <CheckCircle className="w-5 h-5 text-primary" />}
                </div>
              </CardHeader>

              <CardContent className="space-y-3">
                {item.image_url && (
                  <img
                    src={item.image_url}
                    alt={`${item.name} image`}
                    className="w-full h-40 object-cover rounded"
                    loading="lazy"
                  />
                )}

                <div className="flex items-center justify-between">
                  <div className="text-sm text-muted-foreground">
                    {item.price ? `₹${Number(item.price).toFixed(2)}` : "Price TBD"}
                  </div>
                  <Badge variant="secondary" className="flex items-center gap-1">
                    <Users className="w-3 h-3" />
                    {voteCount} votes
                  </Badge>
                </div>

                {/* Popularity Bar (kept) */}
                <div className="w-full bg-secondary rounded-full h-2">
                  <div
                    className="bg-primary h-2 rounded-full transition-all duration-300"
                    style={{ width: `${Math.max(5, popularityPercentage)}%` }}
                  />
                </div>

                <Button
                  className="w-full"
                  variant={isSelected ? "default" : "outline"}
                  onClick={() => handleVoteClick(item.id)}
                  disabled={!!userVote} // once voted, all buttons disabled
                >
                  {userVote ? (isSelected ? "Voted" : "Disabled") : "Vote for this"}
                </Button>
              </CardContent>
            </Card>
          );
        })}
      </main>

      {/* Vote Confirmation Dialog */}
      {showConfirmDialog && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-background rounded-lg p-6 max-w-md w-full mx-4 shadow-xl">
            <h3 className="text-lg font-semibold mb-4">Confirm Your Vote</h3>
            <p className="text-muted-foreground mb-6">
              Are you sure you want to vote for{" "}
              <span className="font-medium text-foreground">
                {items.find((i) => i.id === selectedItemId)?.name}
              </span>
              ?
            </p>
            <div className="flex gap-3 justify-end">
              <Button
                variant="outline"
                onClick={() => {
                  setShowConfirmDialog(false);
                  setSelectedItemId(null);
                }}
              >
                Cancel
              </Button>
              <Button onClick={confirmVote}>Confirm Vote</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
