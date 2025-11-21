import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { CheckCircle, XCircle, Clock, Search, Users, DollarSign } from "lucide-react";

interface VoterAttendance {
  id: string;
  user_id: string;
  user_name: string;
  usn: string;
  voting_item_id: string;
  vote_day: string;
  status: 'pending' | 'served' | 'unserved';
  marked_at: string | null;
}

interface VotingItem {
  id: string;
  name: string;
  price: number;
  vote_count: number;
}

interface VoterAttendanceTrackerProps {
  canteenId: string;
}

export default function VoterAttendanceTracker({ canteenId }: VoterAttendanceTrackerProps) {
  const [votingItems, setVotingItems] = useState<VotingItem[]>([]);
  const [selectedItem, setSelectedItem] = useState<string>('');
  const [attendance, setAttendance] = useState<VoterAttendance[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  useEffect(() => {
    fetchVotingItems();
  }, [canteenId]);

  useEffect(() => {
    if (selectedItem) {
      fetchVoterAttendance();
    }
  }, [selectedItem]);

  const fetchVotingItems = async () => {
    try {
      // Get voting items that met the threshold for today
      const { data: votingResults, error } = await supabase.rpc('get_voting_results', {
        p_canteen_id: canteenId,
        p_session_date: new Date().toISOString().split('T')[0]
      });

      if (error) throw error;

      const preparedItems = (votingResults || [])
        .filter((item: any) => item.will_be_prepared)
        .map((item: any) => ({
          id: item.voting_item_id,
          name: item.item_name,
          price: item.item_price || 0,
          vote_count: item.vote_count
        }));

      setVotingItems(preparedItems);
      if (preparedItems.length > 0 && !selectedItem) {
        setSelectedItem(preparedItems[0].id);
      }
    } catch (error) {
      console.error('Failed to fetch voting items:', error);
      toast({ title: 'Failed to load voting items', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  const fetchVoterAttendance = async () => {
    if (!selectedItem) return;

    try {
      // Get voter attendance for the selected item
      const { data, error } = await supabase
        .from('voter_attendance')
        .select(`
          id,
          user_id,
          voting_item_id,
          vote_day,
          status,
          marked_at,
          profiles!voter_attendance_user_id_fkey (
            full_name,
            usn
          )
        `)
        .eq('canteen_id', canteenId)
        .eq('voting_item_id', selectedItem)
        .eq('vote_day', new Date().toISOString().split('T')[0]);

      if (error) throw error;

      const attendanceData = (data || []).map((record: any) => ({
        id: record.id,
        user_id: record.user_id,
        user_name: record.profiles?.full_name || 'Unknown User',
        usn: record.profiles?.usn || 'N/A',
        voting_item_id: record.voting_item_id,
        vote_day: record.vote_day,
        status: record.status,
        marked_at: record.marked_at
      }));

      setAttendance(attendanceData);
    } catch (error) {
      console.error('Failed to fetch voter attendance:', error);
      toast({ title: 'Failed to load attendance data', variant: 'destructive' });
    }
  };

  const markAsServed = async (attendanceId: string) => {
    try {
      const { data, error } = await supabase.rpc('mark_voter_served', {
        p_attendance_id: attendanceId
      });

      if (error) throw error;

      const result = data as any;
      if (result.success) {
        toast({ title: 'Marked as served successfully' });
        fetchVoterAttendance(); // Refresh data
      } else {
        toast({ title: 'Failed to mark as served', description: result.error, variant: 'destructive' });
      }
    } catch (error) {
      console.error('Failed to mark as served:', error);
      toast({ title: 'Failed to mark as served', variant: 'destructive' });
    }
  };

  const markAsUnserved = async (attendanceId: string) => {
    const selectedVotingItem = votingItems.find(item => item.id === selectedItem);
    if (!selectedVotingItem) return;

    try {
      const { data, error } = await supabase.rpc('generate_penalty_for_unserved', {
        p_attendance_id: attendanceId,
        p_item_price: selectedVotingItem.price
      });

      if (error) throw error;

      const result = data as any;
      if (result.success) {
        toast({ 
          title: 'Penalty applied successfully', 
          description: `₹${result.amount} penalty added for not collecting food`
        });
        fetchVoterAttendance(); // Refresh data
      } else {
        toast({ title: 'Failed to apply penalty', description: result.error, variant: 'destructive' });
      }
    } catch (error) {
      console.error('Failed to apply penalty:', error);
      toast({ title: 'Failed to apply penalty', variant: 'destructive' });
    }
  };

  const filteredAttendance = attendance.filter(voter =>
    voter.user_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    voter.usn.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const pendingCount = attendance.filter(a => a.status === 'pending').length;
  const servedCount = attendance.filter(a => a.status === 'served').length;
  const unservedCount = attendance.filter(a => a.status === 'unserved').length;

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Voter Attendance Tracker</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-muted-foreground">Loading voting data...</div>
        </CardContent>
      </Card>
    );
  }

  if (votingItems.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Voter Attendance Tracker</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8">
            <div className="text-muted-foreground">No voting items to track today</div>
            <div className="text-sm text-muted-foreground mt-2">
              Items that reach the vote threshold will appear here
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {/* Item Selection */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="w-5 h-5" />
            Voter Attendance Tracker
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <label className="text-sm font-medium mb-2 block">Select Food Item:</label>
            <select
              value={selectedItem}
              onChange={(e) => setSelectedItem(e.target.value)}
              className="w-full p-2 border rounded-md"
            >
              {votingItems.map(item => (
                <option key={item.id} value={item.id}>
                  {item.name} ({item.vote_count} votes, ₹{item.price})
                </option>
              ))}
            </select>
          </div>

          {/* Statistics */}
          <div className="grid grid-cols-4 gap-4">
            <div className="text-center">
              <div className="text-2xl font-bold">{attendance.length}</div>
              <div className="text-sm text-muted-foreground">Total Voters</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-yellow-600">{pendingCount}</div>
              <div className="text-sm text-muted-foreground">Pending</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-green-600">{servedCount}</div>
              <div className="text-sm text-muted-foreground">Served</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-red-600">{unservedCount}</div>
              <div className="text-sm text-muted-foreground">Unserved</div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Voter List */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Voter List</CardTitle>
          <div className="flex items-center gap-2">
            <Search className="w-4 h-4" />
            <Input
              placeholder="Search by name or USN..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="flex-1"
            />
          </div>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {filteredAttendance.map((voter) => (
              <div key={voter.id} className="flex items-center justify-between p-3 border rounded-lg">
                <div className="flex-1">
                  <div className="font-medium">{voter.user_name}</div>
                  <div className="text-sm text-muted-foreground">USN: {voter.usn}</div>
                  {voter.marked_at && (
                    <div className="text-xs text-muted-foreground">
                      Marked: {new Date(voter.marked_at).toLocaleString()}
                    </div>
                  )}
                </div>
                
                <div className="flex items-center gap-2">
                  {voter.status === 'pending' && (
                    <>
                      <Badge variant="secondary">
                        <Clock className="w-3 h-3 mr-1" />
                        Pending
                      </Badge>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => markAsServed(voter.id)}
                        className="text-green-600 border-green-600 hover:bg-green-50"
                      >
                        <CheckCircle className="w-4 h-4 mr-1" />
                        Served
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => markAsUnserved(voter.id)}
                        className="text-red-600 border-red-600 hover:bg-red-50"
                      >
                        <XCircle className="w-4 h-4 mr-1" />
                        No Show
                      </Button>
                    </>
                  )}
                  
                  {voter.status === 'served' && (
                    <Badge variant="default" className="bg-green-100 text-green-800">
                      <CheckCircle className="w-3 h-3 mr-1" />
                      Served
                    </Badge>
                  )}
                  
                  {voter.status === 'unserved' && (
                    <Badge variant="destructive">
                      <DollarSign className="w-3 h-3 mr-1" />
                      Penalty Applied
                    </Badge>
                  )}
                </div>
              </div>
            ))}
            
            {filteredAttendance.length === 0 && (
              <div className="text-center py-8 text-muted-foreground">
                No voters found matching your search
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}