import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Plus, Edit, Trash2, BarChart3, Users, Settings, Tag } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { useNavigate } from "react-router-dom";
import CategoryManagement from "@/components/staff/CategoryManagement";
import AllergenManagement from "@/components/staff/AllergenManagement";
import AddonManagement from "@/components/staff/AddonManagement";
import VoterAttendanceTracker from "@/components/staff/VoterAttendanceTracker";

interface MenuItem {
  id: string;
  name: string;
  price: number;
  is_available: boolean;
  image_url?: string;
  category_id?: string;
  category_name?: string;
  category_icon?: string;
  category_color?: string;
  allergen_ids?: string[];
  allergen_info?: string;
}

interface Category {
  id: string;
  name: string;
  icon: string;
  color: string;
}

interface Allergen {
  id: string;
  name: string;
  icon: string;
  color: string;
}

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

interface VoteTracker {
  id: string;
  user_name: string;
  usn: string;
  voting_item_id: string;
  created_at: string;
}

interface Order {
  id: string;
  created_at: string;
  status: string;
  items_subtotal: number;
  service_fee: number;
  site_fee: number;
  discount_amount: number;
  total_amount: number;
  token_number: number | null;
  special_requests?: string | null;
  order_items?: {
    id: string;
    quantity: number;
    unit_price: number;
    menu_items?: {
      name: string;
      is_veg: boolean;
    };
  }[];
}

const StaffDashboard = () => {
  const [canteenId, setCanteenId] = useState<string>("");
  const [canteenName, setCanteenName] = useState<string>("");
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [allergens, setAllergens] = useState<Allergen[]>([]);
  const [votingItems, setVotingItems] = useState<VotingItem[]>([]);
  const [voteCounts, setVoteCounts] = useState<VoteCount[]>([]);
  const [voteTrackers, setVoteTrackers] = useState<VoteTracker[]>([]);
  const [loading, setLoading] = useState(true);
  const [newItem, setNewItem] = useState({ 
    name: "", 
    price: "", 
    ingredients: "", 
    is_veg: true, 
    imageFile: null as File | null,
    category_id: "",
    allergen_ids: [] as string[],
    allergen_info: ""
  });
  const [newVotingItem, setNewVotingItem] = useState({ name: "", price: "" });
  const [customMessage, setCustomMessage] = useState("Items with enough votes will be prepared tomorrow");
  const [orders, setOrders] = useState<Order[]>([]);
  
  const { toast } = useToast();
  const navigate = useNavigate();

  useEffect(() => {
    const init = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        toast({ title: 'Access Denied', description: 'Please log in as staff first', variant: 'destructive' });
        navigate('/auth');
        return;
      }
      
      // Check staff_profiles table for staff authentication
      const { data: staffProfile } = await supabase
        .from('staff_profiles')
        .select('canteen_id')
        .eq('user_id', session.user.id)
        .single();

      if (!staffProfile || !staffProfile.canteen_id) {
        toast({ title: 'Access Denied', description: 'You are not registered as staff', variant: 'destructive' });
        navigate('/auth');
        return;
      }

      setCanteenId(staffProfile.canteen_id);
      const { data: canteen } = await supabase.from('canteens').select('name').eq('id', staffProfile.canteen_id).single();
      setCanteenName(canteen?.name || '');
      loadStaffData(staffProfile.canteen_id);
    };
    init();
  }, []);

  const loadStaffData = async (canteenId: string) => {
    try {
      // Load menu items
      const { data: menu } = await supabase
        .from('menu_items')
        .select('*')
        .eq('canteen_id', canteenId)
        .order('name');

      if (menu) {
        setMenuItems(menu);
      }

      // Load categories
      const { data: categoriesData } = await supabase
        .from("food_categories")
        .select("id, name, icon, color")
        .eq("is_active", true)
        .order("name");
      setCategories(categoriesData || []);

      // Load allergens
      const { data: allergensData } = await supabase
        .from("allergens")
        .select("id, name, icon, color")
        .eq("is_active", true)
        .order("name");
      setAllergens(allergensData || []);

      // Load voting items
      const { data: voting } = await supabase
        .from('voting_items')
        .select('*')
        .eq('canteen_id', canteenId)
        .order('name');

      if (voting) {
        setVotingItems(voting);
      }

      // Load vote counts for today
      const today = new Date().toISOString().split('T')[0];
      const { data: votes } = await supabase
        .rpc('get_vote_counts', {
          p_canteen_id: canteenId,
          p_vote_day: today
        });

      if (votes) {
        setVoteCounts(votes);
      }

      // Load vote tracking data for staff visibility
      const { data: trackingData } = await supabase
        .from('vote_tracking')
        .select('id, user_name, usn, voting_item_id, created_at')
        .eq('canteen_id', canteenId)
        .eq('vote_day', today)
        .order('created_at', { ascending: false });

      if (trackingData) {
        setVoteTrackers(trackingData);
      }

      // Load or create canteen settings for custom messaging
      const { data: settingsData } = await supabase
        .from('canteen_settings')
        .select('voting_message')
        .eq('canteen_id', canteenId)
        .maybeSingle();

      if (settingsData?.voting_message) {
        setCustomMessage(settingsData.voting_message);
      }

      // Load orders for this canteen
      const { data: ordersData } = await supabase
        .from('orders')
        .select(`
          id, created_at, status, total_amount, token_number, special_requests,
          items_subtotal, service_fee, site_fee, discount_amount,
          order_items!inner (
            id, quantity, unit_price,
            menu_items!inner (name, is_veg)
          )
        `)
        .eq('canteen_id', canteenId)
        .order('created_at', { ascending: false })
        .limit(50);

      if (ordersData) setOrders(ordersData as any);

    } catch (error) {
      console.error('Error loading staff data:', error);
      toast({
        title: "Error",
        description: "Failed to load dashboard data",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  const handleAddMenuItem = async () => {
    if (!newItem.name.trim() || !newItem.price) return;

    let imageUrl: string | undefined = undefined;
    try {
      if (newItem.imageFile) {
        const file = newItem.imageFile;
        const path = `${canteenId}/${crypto.randomUUID()}-${file.name}`;
        const { error: uploadErr } = await supabase.storage
          .from('menu-images')
          .upload(path, file, { upsert: false });
        if (uploadErr) throw uploadErr;
        const { data: pub } = supabase.storage.from('menu-images').getPublicUrl(path);
        imageUrl = pub.publicUrl;
      }

      const ingredientsArr = newItem.ingredients
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      const { error } = await supabase
        .from('menu_items')
        .insert({
          canteen_id: canteenId,
          name: newItem.name.trim(),
          price: parseFloat(newItem.price),
          is_available: true,
          is_veg: newItem.is_veg,
          ingredients: ingredientsArr,
          image_url: imageUrl
        });

      if (error) {
        throw error;
      }

      toast({
        title: "Success",
        description: "Menu item added successfully"
      });
      setNewItem({ 
        name: "", 
        price: "", 
        ingredients: "", 
        is_veg: true, 
        imageFile: null,
        category_id: "",
        allergen_ids: [],
        allergen_info: ""
      });
      loadStaffData(canteenId);
    } catch (err) {
      console.error(err);
      toast({
        title: "Error",
        description: "Failed to add menu item",
        variant: "destructive"
      });
    }
  };

  const handleAddVotingItem = async () => {
    if (!newVotingItem.name.trim()) return;

    const { error } = await supabase
      .from('voting_items')
      .insert({
        canteen_id: canteenId,
        name: newVotingItem.name.trim(),
        price: newVotingItem.price ? parseFloat(newVotingItem.price) : null,
        is_active: true
      });

    if (error) {
      toast({
        title: "Error",
        description: "Failed to add voting item",
        variant: "destructive"
      });
    } else {
      toast({
        title: "Success",
        description: "Voting item added successfully"
      });
      setNewVotingItem({ name: "", price: "" });
      loadStaffData(canteenId);
    }
  };

  const handleDeleteMenuItem = async (itemId: string) => {
    const { error } = await supabase
      .from('menu_items')
      .delete()
      .eq('id', itemId);

    if (error) {
      toast({
        title: "Error",
        description: "Failed to delete menu item",
        variant: "destructive"
      });
    } else {
      toast({ title: "Menu item deleted" });
      loadStaffData(canteenId);
    }
  };

  const handleDeleteVotingItem = async (itemId: string) => {
    const { error } = await supabase
      .from('voting_items')
      .delete()
      .eq('id', itemId);

    if (error) {
      toast({
        title: "Error",
        description: "Failed to delete voting item",
        variant: "destructive"
      });
    } else {
      toast({ title: "Voting item deleted" });
      loadStaffData(canteenId);
    }
  };

  const handleToggleMenuAvailability = async (itemId: string, currentStatus: boolean) => {
    const { error } = await supabase
      .from('menu_items')
      .update({ is_available: !currentStatus })
      .eq('id', itemId);

    if (error) {
      toast({
        title: "Error",
        description: "Failed to update menu item",
        variant: "destructive"
      });
    } else {
      loadStaffData(canteenId);
    }
  };

  const updateCustomMessage = async () => {
    if (!customMessage.trim()) return;

    const { error } = await supabase
      .from('canteen_settings')
      .upsert({
        canteen_id: canteenId,
        voting_message: customMessage.trim()
      });

    if (error) {
      toast({
        title: "Error", 
        description: "Failed to update message",
        variant: "destructive"
      });
    } else {
      toast({
        title: "Success",
        description: "Custom message updated successfully"
      });
    }
  };



  if (loading) {
    return <div className="min-h-screen bg-gradient-to-br from-background to-secondary/30 flex items-center justify-center">
      <div>Loading dashboard...</div>
    </div>;
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-background to-secondary/30 p-4">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div>
          <h1 className="text-3xl font-bold text-foreground">Staff Dashboard</h1>
          <p className="text-muted-foreground">{canteenName}</p>
        </div>

        <Tabs defaultValue="menu" className="w-full">
          <TabsList className="grid w-full grid-cols-6">
            <TabsTrigger value="menu">Menu Management</TabsTrigger>
            <TabsTrigger value="categories">Categories</TabsTrigger>
            <TabsTrigger value="allergens">Allergens</TabsTrigger>
            <TabsTrigger value="voting">Voting System</TabsTrigger>
            <TabsTrigger value="attendance">Voter Attendance</TabsTrigger>
            <TabsTrigger value="orders">Orders</TabsTrigger>
          </TabsList>
          
          <TabsContent value="menu" className="space-y-6">
            {/* Add New Menu Item */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Plus className="w-5 h-5" />
                  Add New Menu Item
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  <div className="space-y-2">
                    <Label>Item Name</Label>
                    <Input
                      value={newItem.name}
                      onChange={(e) => setNewItem(prev => ({ ...prev, name: e.target.value }))}
                      placeholder="Enter item name"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Price (₹)</Label>
                    <Input
                      type="number"
                      value={newItem.price}
                      onChange={(e) => setNewItem(prev => ({ ...prev, price: e.target.value }))}
                      placeholder="0.00"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Category</Label>
                    <Select
                      value={newItem.category_id}
                      onValueChange={(value) => setNewItem(prev => ({ ...prev, category_id: value }))}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select category" />
                      </SelectTrigger>
                      <SelectContent>
                        {categories.map((category) => (
                          <SelectItem key={category.id} value={category.id}>
                            <span className="mr-2">{category.icon}</span>
                            {category.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label className="flex items-center justify-between">
                      Veg? If yes, turn on
                      <Switch 
                        checked={newItem.is_veg} 
                        onCheckedChange={(v) => setNewItem(prev => ({ ...prev, is_veg: v }))} 
                      />
                    </Label>
                  </div>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Ingredients (comma-separated)</Label>
                    <Input
                      value={newItem.ingredients}
                      onChange={(e) => setNewItem(prev => ({ ...prev, ingredients: e.target.value }))}
                      placeholder="e.g., rice, tomato, spices"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Image</Label>
                    <Input
                      type="file"
                      accept="image/*"
                      onChange={(e) => setNewItem(prev => ({ ...prev, imageFile: e.target.files?.[0] ?? null }))}
                    />
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label>Allergens</Label>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                      {allergens.map((allergen) => (
                        <div key={allergen.id} className="flex items-center space-x-2">
                          <Checkbox
                            id={allergen.id}
                            checked={newItem.allergen_ids.includes(allergen.id)}
                            onCheckedChange={(checked) => {
                              if (checked) {
                                setNewItem(prev => ({
                                  ...prev,
                                  allergen_ids: [...prev.allergen_ids, allergen.id]
                                }));
                              } else {
                                setNewItem(prev => ({
                                  ...prev,
                                  allergen_ids: prev.allergen_ids.filter(id => id !== allergen.id)
                                }));
                              }
                            }}
                          />
                          <label htmlFor={allergen.id} className="text-sm flex items-center cursor-pointer">
                            <span className="mr-1">{allergen.icon}</span>
                            {allergen.name}
                          </label>
                        </div>
                      ))}
                    </div>
                  </div>
                  
                  {newItem.allergen_ids.length > 0 && (
                    <div className="space-y-2">
                      <Label>Allergen Information (Optional)</Label>
                      <Textarea
                        value={newItem.allergen_info}
                        onChange={(e) => setNewItem(prev => ({ ...prev, allergen_info: e.target.value }))}
                        placeholder="Additional allergen information or warnings..."
                        rows={2}
                      />
                    </div>
                  )}
                </div>

                <Button onClick={handleAddMenuItem} className="w-full">
                  Add Item
                </Button>
              </CardContent>
            </Card>

            {/* Menu Items List */}
            <Card>
              <CardHeader>
                <CardTitle>Current Menu Items</CardTitle>
                <CardDescription>Manage your canteen's menu items</CardDescription>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead>Category</TableHead>
                      <TableHead>Price</TableHead>
                      <TableHead>Allergens</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {menuItems.map((item) => (
                      <TableRow key={item.id}>
                        <TableCell className="font-medium">{item.name}</TableCell>
                        <TableCell>
                          {item.category_name ? (
                            <Badge variant="outline" style={{ borderColor: item.category_color }}>
                              <span className="mr-1">{item.category_icon}</span>
                              {item.category_name}
                            </Badge>
                          ) : (
                            <span className="text-muted-foreground text-sm">No category</span>
                          )}
                        </TableCell>
                        <TableCell>₹{item.price}</TableCell>
                        <TableCell>
                          {item.allergen_ids && item.allergen_ids.length > 0 ? (
                            <Badge variant="secondary">
                              {item.allergen_ids.length} allergen{item.allergen_ids.length > 1 ? 's' : ''}
                            </Badge>
                          ) : (
                            <span className="text-muted-foreground text-sm">None</span>
                          )}
                        </TableCell>
                        <TableCell>
                          <Badge variant={item.is_available ? "default" : "secondary"}>
                            {item.is_available ? "Available" : "Unavailable"}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <div className="flex space-x-2">
                            <Button 
                              size="sm" 
                              variant="outline"
                              onClick={() => handleDeleteMenuItem(item.id)}
                            >
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="categories" className="space-y-6">
            <CategoryManagement />
          </TabsContent>

          <TabsContent value="allergens" className="space-y-6">
            <AllergenManagement />
          </TabsContent>

          <TabsContent value="voting" className="space-y-6">
            {/* Add New Voting Item */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Plus className="w-5 h-5" />
                  Add New Voting Item
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="space-y-2">
                    <Label>Item Name</Label>
                    <Input
                      value={newVotingItem.name}
                      onChange={(e) => setNewVotingItem(prev => ({ ...prev, name: e.target.value }))}
                      placeholder="Enter item name for voting"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Price (₹) - Optional</Label>
                    <Input
                      type="number"
                      value={newVotingItem.price}
                      onChange={(e) => setNewVotingItem(prev => ({ ...prev, price: e.target.value }))}
                      placeholder="0.00"
                    />
                  </div>
                  <div className="flex items-end">
                    <Button onClick={handleAddVotingItem} className="w-full">
                      Add to Voting
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Custom Message Settings */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Settings className="w-5 h-5" />
                  Voting Message
                </CardTitle>
                <CardDescription>Set custom message for voters</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 gap-4">
                  <div className="space-y-2">
                    <Label>Custom Message for Voters</Label>
                    <Input
                      value={customMessage}
                      onChange={(e) => setCustomMessage(e.target.value)}
                      placeholder="Items with enough votes will be prepared tomorrow"
                    />
                  </div>
                  <Button onClick={updateCustomMessage} className="w-full">
                    Update Message
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Vote Results with Popularity Bars */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <BarChart3 className="w-5 h-5" />
                  Today's Vote Results
                </CardTitle>
                <CardDescription>See what students are voting for with popularity indicators</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {voteCounts.length === 0 ? (
                    <div className="text-center py-8 text-muted-foreground">
                      No votes yet today
                    </div>
                  ) : (
                    voteCounts.map((vote) => {
                      const maxVotes = Math.max(...voteCounts.map(v => v.vote_count), 1);
                      const popularityPercentage = (vote.vote_count / maxVotes) * 100;
                      
                      return (
                        <div key={vote.voting_item_id} className="space-y-2">
                          <div className="flex items-center justify-between">
                            <div className="font-medium">{vote.item_name}</div>
                            <Badge variant="secondary" className="flex items-center gap-1">
                              <Users className="w-3 h-3" />
                              {vote.vote_count} votes
                            </Badge>
                          </div>
                          <div className="w-full bg-secondary rounded-full h-2">
                            <div 
                              className="bg-primary h-2 rounded-full transition-all duration-300" 
                              style={{ width: `${Math.max(5, popularityPercentage)}%` }}
                            />
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Voter Details Section */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Users className="w-5 h-5" />
                  Voter Details
                </CardTitle>
                <CardDescription>See who voted for which food items</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {votingItems.map((item) => {
                    const itemVoters = voteTrackers.filter(tracker => tracker.voting_item_id === item.id);
                    if (itemVoters.length === 0) return null;
                    
                    return (
                      <Card key={item.id} className="border border-border/50">
                        <CardHeader className="pb-2">
                          <CardTitle className="text-base flex items-center justify-between">
                            <span>{item.name}</span>
                            <Badge variant="outline">{itemVoters.length} voters</Badge>
                          </CardTitle>
                        </CardHeader>
                        <CardContent className="pt-0">
                          <div className="grid gap-2">
                            {itemVoters.map((voter) => (
                              <div key={voter.id} className="flex items-center justify-between p-2 bg-muted/30 rounded">
                                <div className="text-sm">
                                  <div className="font-medium">{voter.user_name}</div>
                                  <div className="text-muted-foreground text-xs">USN: {voter.usn}</div>
                                </div>
                                <div className="text-xs text-muted-foreground">
                                  {new Date(voter.created_at).toLocaleTimeString()}
                                </div>
                              </div>
                            ))}
                          </div>
                        </CardContent>
                      </Card>
                    );
                  })}
                  {voteTrackers.length === 0 && (
                    <div className="text-center py-8 text-muted-foreground">
                      No votes recorded yet today
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Voting Items Management */}
            <Card>
              <CardHeader>
                <CardTitle>Voting Items</CardTitle>
                <CardDescription>Manage items available for voting</CardDescription>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead>Price</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {votingItems.map((item) => (
                      <TableRow key={item.id}>
                        <TableCell className="font-medium">{item.name}</TableCell>
                        <TableCell>{item.price ? `₹${item.price}` : "TBD"}</TableCell>
                        <TableCell>
                          <Badge variant={item.is_active ? "default" : "secondary"}>
                            {item.is_active ? "Active" : "Inactive"}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <div className="flex space-x-2">
                            <Button 
                              size="sm" 
                              variant="outline"
                              onClick={() => handleDeleteVotingItem(item.id)}
                            >
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="attendance" className="space-y-6">
            <VoterAttendanceTracker canteenId={canteenId} />
          </TabsContent>

          <TabsContent value="orders" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Incoming Orders</CardTitle>
                <CardDescription>Manage live orders for your canteen</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {orders.map((o) => (
                    <Card key={o.id}>
                      <CardHeader>
                        <div className="flex items-center justify-between">
                          <div>
                            <CardTitle className="text-lg">Token #{o.token_number ?? '-'}</CardTitle>
                            <div className="text-sm text-muted-foreground">
                              {new Date(o.created_at).toLocaleString()}
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <Badge variant={o.status === 'ready' ? 'default' : 'secondary'}>
                              {o.status.charAt(0).toUpperCase() + o.status.slice(1)}
                            </Badge>
                            {o.status !== 'ready' && o.status !== 'cancelled' && (
                              <Button size="sm" onClick={async () => {
                                const { error } = await supabase
                                  .from('orders')
                                  .update({ status: 'ready', ready_at: new Date().toISOString() })
                                  .eq('id', o.id);
                                if (error) {
                                  toast({ title: 'Error', description: 'Failed to mark ready', variant: 'destructive' });
                                } else {
                                  toast({ title: 'Notified', description: 'Order marked as ready' });
                                  loadStaffData(canteenId);
                                }
                              }}>Mark Ready</Button>
                            )}
                          </div>
                        </div>
                      </CardHeader>
                      <CardContent>
                        <div className="space-y-3">
                          <div>
                            <div className="font-medium text-sm text-muted-foreground mb-2">Items Ordered:</div>
                            <div className="space-y-2">
                              {o.order_items?.map((item, idx) => (
                                <div key={idx} className="flex items-center justify-between py-2 px-3 bg-muted/30 rounded-lg">
                                  <div className="flex items-center gap-2">
                                    <Badge variant={item.menu_items?.is_veg ? 'secondary' : 'destructive'} className="text-xs">
                                      {item.menu_items?.is_veg ? 'V' : 'NV'}
                                    </Badge>
                                    <span className="font-medium">{item.menu_items?.name || 'Unknown Item'}</span>
                                  </div>
                                  <div className="text-sm">
                                    <span className="text-muted-foreground">Qty:</span> <span className="font-medium">{item.quantity}</span>
                                  </div>
                                </div>
                              )) || (
                                <div className="text-sm text-muted-foreground">No items found</div>
                              )}
                            </div>
                          </div>
                          {o.special_requests && (
                            <div>
                              <div className="font-medium text-sm text-muted-foreground mb-1">Special Requests:</div>
                              <div className="text-sm bg-blue-50 dark:bg-blue-950/20 p-2 rounded">{o.special_requests}</div>
                            </div>
                          )}
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                  {orders.length === 0 && (
                    <Card>
                      <CardContent className="py-8 text-center text-muted-foreground">
                        No orders yet.
                      </CardContent>
                    </Card>
                  )}
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
};

export default StaffDashboard;