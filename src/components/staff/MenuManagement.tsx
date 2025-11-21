import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Plus, Edit, Trash2, Eye, EyeOff } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import AddMenuItemDialog from "./dialogs/AddMenuItemDialog";
import EditMenuItemDialog from "./dialogs/EditMenuItemDialog";
import ViewMenuItemDialog from "./dialogs/ViewMenuItemDialog";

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
  is_veg: boolean;
  ingredients: string[];
}

interface MenuManagementProps {
  canteenId: string;
}

const MenuManagement = ({ canteenId }: MenuManagementProps) => {
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [viewDialogOpen, setViewDialogOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState<MenuItem | null>(null);
  const { toast } = useToast();

  useEffect(() => {
    loadMenuItems();
  }, [canteenId]);

  const loadMenuItems = async () => {
    try {
      const { data, error } = await supabase
        .rpc('get_menu_items_with_details', { p_canteen_id: canteenId });

      if (error) throw error;
      setMenuItems(data || []);
    } catch (error) {
      console.error('Error loading menu items:', error);
      toast({
        title: "Error",
        description: "Failed to load menu items",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  const handleToggleAvailability = async (itemId: string, currentStatus: boolean) => {
    try {
      const { error } = await supabase
        .from('menu_items')
        .update({ is_available: !currentStatus })
        .eq('id', itemId);

      if (error) throw error;

      toast({
        title: "Success",
        description: `Item ${!currentStatus ? 'enabled' : 'disabled'} successfully`
      });
      loadMenuItems();
    } catch (error) {
      console.error('Error toggling availability:', error);
      toast({
        title: "Error",
        description: "Failed to update item availability",
        variant: "destructive"
      });
    }
  };

  const handleDeleteItem = async (itemId: string) => {
    if (!window.confirm('Are you sure you want to delete this menu item?')) {
      return;
    }

    try {
      const { error } = await supabase
        .from('menu_items')
        .delete()
        .eq('id', itemId);

      if (error) throw error;

      toast({ title: "Menu item deleted successfully" });
      loadMenuItems();
    } catch (error) {
      console.error('Error deleting menu item:', error);
      toast({
        title: "Error",
        description: "Failed to delete menu item",
        variant: "destructive"
      });
    }
  };

  const handleViewItem = (item: MenuItem) => {
    setSelectedItem(item);
    setViewDialogOpen(true);
  };

  const handleEditItem = (item: MenuItem) => {
    setSelectedItem(item);
    setEditDialogOpen(true);
  };

  if (loading) {
    return (
      <Card>
        <CardContent className="p-6">
          <div className="text-center">Loading menu items...</div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Menu Items</CardTitle>
          <Button onClick={() => setAddDialogOpen(true)}>
            <Plus className="w-4 h-4 mr-2" />
            Add New Item
          </Button>
        </CardHeader>
        <CardContent>
          {menuItems.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              No menu items found. Add your first item to get started.
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Item</TableHead>
                  <TableHead>Price</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {menuItems.map((item) => (
                  <TableRow key={item.id} className="cursor-pointer" onClick={() => handleViewItem(item)}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        {item.image_url && (
                          <img
                            src={item.image_url}
                            alt={item.name}
                            className="w-12 h-12 object-cover rounded"
                          />
                        )}
                        <div>
                          <div className="font-medium flex items-center gap-2">
                            {item.name}
                            {item.is_veg ? (
                              <Badge variant="secondary" className="bg-green-100 text-green-800">Veg</Badge>
                            ) : (
                              <Badge variant="secondary" className="bg-red-100 text-red-800">Non-Veg</Badge>
                            )}
                          </div>
                          {item.category_name && (
                            <div className="text-sm text-muted-foreground">
                              {item.category_icon} {item.category_name}
                            </div>
                          )}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>₹{item.price.toFixed(2)}</TableCell>
                    <TableCell>
                      <Badge variant={item.is_available ? "default" : "secondary"}>
                        {item.is_available ? "Available" : "Unavailable"}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-2" onClick={(e) => e.stopPropagation()}>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleToggleAvailability(item.id, item.is_available)}
                        >
                          {item.is_available ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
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
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Dialogs */}
      <AddMenuItemDialog
        open={addDialogOpen}
        onOpenChange={setAddDialogOpen}
        canteenId={canteenId}
        onSuccess={loadMenuItems}
      />

      {selectedItem && (
        <>
          <EditMenuItemDialog
            open={editDialogOpen}
            onOpenChange={setEditDialogOpen}
            item={selectedItem}
            onSuccess={loadMenuItems}
          />
          
          <ViewMenuItemDialog
            open={viewDialogOpen}
            onOpenChange={setViewDialogOpen}
            item={selectedItem}
            onEdit={handleEditItem}
          />
        </>
      )}
    </div>
  );
};

export default MenuManagement;