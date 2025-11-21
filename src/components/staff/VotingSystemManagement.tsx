import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Plus, Edit, Trash2, Settings, Eye, EyeOff, AlertCircle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import AddVotingItemDialog from "./dialogs/AddVotingItemDialog";
import EditVotingItemDialog from "./dialogs/EditVotingItemDialog";
import ThresholdSettingsDialog from "./dialogs/ThresholdSettingsDialog";

interface VotingItem {
  id: string;
  name: string;
  price?: number;
  is_active: boolean;
  image_url?: string;
}

interface VoteCount {
  voting_item_id: string;
  item_name: string;
  vote_count: number;
}

interface VotingSystemManagementProps {
  canteenId: string;
}

const VotingSystemManagement = ({ canteenId }: VotingSystemManagementProps) => {
  const [votingItems, setVotingItems] = useState<VotingItem[]>([]);
  const [voteCounts, setVoteCounts] = useState<VoteCount[]>([]);
  const [loading, setLoading] = useState(true);
  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [thresholdDialogOpen, setThresholdDialogOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState<VotingItem | null>(null);
  const [customMessage, setCustomMessage] = useState("Items with enough votes will be prepared tomorrow");
  const [currentThreshold, setCurrentThreshold] = useState(30);
  const { toast } = useToast();

  useEffect(() => {
    loadVotingData();
  }, [canteenId]);

  const loadVotingData = async () => {
    try {
      // Load voting items
      const { data: itemsData } = await supabase
        .from('voting_items')
        .select('*')
        .eq('canteen_id', canteenId)
        .order('name');

      if (itemsData) {
        setVotingItems(itemsData);
      }

      // Load vote counts for today
      const today = new Date().toISOString().split('T')[0];
      const { data: countsData } = await supabase
        .rpc('get_vote_counts', {
          p_canteen_id: canteenId,
          p_vote_day: today
        });

      if (countsData) {
        setVoteCounts(countsData);
      }

      // Load settings
      const { data: settingsData } = await supabase
        .from('canteen_settings')
        .select('voting_message, dynamic_vote_threshold, vote_threshold')
        .eq('canteen_id', canteenId)
        .maybeSingle();

      if (settingsData) {
        setCustomMessage(settingsData.voting_message || "Items with enough votes will be prepared tomorrow");
        setCurrentThreshold(settingsData.dynamic_vote_threshold || settingsData.vote_threshold || 30);
      }
    } catch (error) {
      console.error('Error loading voting data:', error);
      toast({
        title: "Error",
        description: "Failed to load voting data",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  const handleToggleItem = async (itemId: string, currentStatus: boolean) => {
    try {
      const { error } = await supabase
        .from('voting_items')
        .update({ is_active: !currentStatus })
        .eq('id', itemId);

      if (error) throw error;

      toast({
        title: "Success",
        description: `Voting item ${!currentStatus ? 'activated' : 'deactivated'} successfully`
      });
      loadVotingData();
    } catch (error) {
      console.error('Error toggling voting item:', error);
      toast({
        title: "Error",
        description: "Failed to update voting item",
        variant: "destructive"
      });
    }
  };

  const handleDeleteItem = async (itemId: string) => {
    if (!window.confirm('Are you sure you want to delete this voting item?')) {
      return;
    }

    try {
      const { error } = await supabase
        .from('voting_items')
        .delete()
        .eq('id', itemId);

      if (error) throw error;

      toast({ title: "Voting item deleted successfully" });
      loadVotingData();
    } catch (error) {
      console.error('Error deleting voting item:', error);
      toast({
        title: "Error",
        description: "Failed to delete voting item",
        variant: "destructive"
      });
    }
  };

  const handleEditItem = (item: VotingItem) => {
    setSelectedItem(item);
    setEditDialogOpen(true);
  };

  const getVoteCount = (itemId: string) => {
    const voteData = voteCounts.find(v => v.voting_item_id === itemId);
    return voteData?.vote_count || 0;
  };

  if (loading) {
    return (
      <Card>
        <CardContent className="p-6">
          <div className="text-center">Loading voting system...</div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Voting Disclaimer */}
      <Card className="border-orange-200 bg-orange-50">
        <CardContent className="p-4">
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-orange-600 mt-0.5" />
            <div>
              <h4 className="font-medium text-orange-800 mb-1">Voting Schedule</h4>
              <p className="text-sm text-orange-700">
                Voting opens daily at 8:30 AM and closes at 5:00 PM IST. 
                Items reaching the threshold will be prepared the next day.
              </p>
              <p className="text-xs text-orange-600 mt-1">
                Current threshold: <strong>{currentThreshold} votes</strong>
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Settings */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Voting Settings</CardTitle>
          <Button variant="outline" onClick={() => setThresholdDialogOpen(true)}>
            <Settings className="w-4 h-4 mr-2" />
            Configure
          </Button>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            <div>
              <h4 className="font-medium mb-1">Custom Message</h4>
              <p className="text-sm text-muted-foreground">{customMessage}</p>
            </div>
            <div>
              <h4 className="font-medium mb-1">Vote Threshold</h4>
              <p className="text-sm text-muted-foreground">Items need {currentThreshold}+ votes to be prepared</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Today's Vote Results */}
      <Card>
        <CardHeader>
          <CardTitle>Today's Vote Results</CardTitle>
        </CardHeader>
        <CardContent>
          {voteCounts.length === 0 ? (
            <div className="text-center py-4 text-muted-foreground">
              No votes recorded today
            </div>
          ) : (
            <div className="space-y-3">
              {voteCounts.map((vote) => {
                const willPrepare = vote.vote_count >= currentThreshold;
                return (
                  <div key={vote.voting_item_id} className="flex items-center justify-between p-3 bg-secondary/30 rounded-lg">
                    <div>
                      <div className="font-medium">{vote.item_name}</div>
                      <div className="text-sm text-muted-foreground">{vote.vote_count} votes</div>
                    </div>
                    <Badge variant={willPrepare ? "default" : "secondary"}>
                      {willPrepare ? "Will Prepare" : "Below Threshold"}
                    </Badge>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Voting Items */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Voting Items</CardTitle>
          <Button onClick={() => setAddDialogOpen(true)}>
            <Plus className="w-4 h-4 mr-2" />
            Add New Item
          </Button>
        </CardHeader>
        <CardContent>
          {votingItems.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              No voting items found. Add your first item to get started.
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Item</TableHead>
                  <TableHead>Price</TableHead>
                  <TableHead>Today's Votes</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {votingItems.map((item) => {
                  const voteCount = getVoteCount(item.id);
                  return (
                    <TableRow key={item.id}>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          {item.image_url && (
                            <img
                              src={item.image_url}
                              alt={item.name}
                              className="w-10 h-10 object-cover rounded"
                            />
                          )}
                          <span className="font-medium">{item.name}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        {item.price ? `₹${item.price.toFixed(2)}` : 'Price TBD'}
                      </TableCell>
                      <TableCell>
                        <Badge variant={voteCount >= currentThreshold ? "default" : "secondary"}>
                          {voteCount} votes
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant={item.is_active ? "default" : "secondary"}>
                          {item.is_active ? "Active" : "Inactive"}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleToggleItem(item.id, item.is_active)}
                          >
                            {item.is_active ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleEditItem(item)}
                          >
                            <Edit className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleDeleteItem(item.id)}
                            className="text-red-600 hover:text-red-700"
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Dialogs */}
      <AddVotingItemDialog
        open={addDialogOpen}
        onOpenChange={setAddDialogOpen}
        canteenId={canteenId}
        onSuccess={loadVotingData}
      />

      {selectedItem && (
        <EditVotingItemDialog
          open={editDialogOpen}
          onOpenChange={setEditDialogOpen}
          item={selectedItem}
          onSuccess={loadVotingData}
        />
      )}

      <ThresholdSettingsDialog
        open={thresholdDialogOpen}
        onOpenChange={setThresholdDialogOpen}
        canteenId={canteenId}
        currentThreshold={currentThreshold}
        currentMessage={customMessage}
        onSuccess={loadVotingData}
      />
    </div>
  );
};

export default VotingSystemManagement;