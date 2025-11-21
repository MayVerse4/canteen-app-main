import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Clock, CheckCircle, Package, User, Hash, AlertCircle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";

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
  prepare_time_minutes?: number | null;
  prepare_started_at?: string | null;
  ready_at?: string | null;
  profiles?: {
    full_name: string;
    usn: string;
  };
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

interface OrdersManagementProps {
  canteenId: string;
}

const OrdersManagement = ({ canteenId }: OrdersManagementProps) => {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [prepareDialogOpen, setPrepareDialogOpen] = useState(false);
  const [prepareTime, setPrepareTime] = useState("10");
  const { toast } = useToast();

  useEffect(() => {
    loadOrders();
    
    // Subscribe to real-time order updates
    const channel = supabase
      .channel('orders-realtime')
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'orders',
        filter: `canteen_id=eq.${canteenId}`
      }, () => {
        loadOrders();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [canteenId]);

  const loadOrders = async () => {
    try {
      const { data, error } = await supabase
        .from('orders')
        .select(`
          id, created_at, status, total_amount, token_number, special_requests,
          items_subtotal, service_fee, site_fee, discount_amount,
          prepare_time_minutes, prepare_started_at, ready_at,
          profiles!inner (full_name, usn),
          order_items!inner (
            id, quantity, unit_price,
            menu_items!inner (name, is_veg)
          )
        `)
        .eq('canteen_id', canteenId)
        .in('status', ['pending', 'preparing', 'ready'])
        .order('created_at', { ascending: false })
        .limit(50);

      if (error) throw error;
      setOrders(data as any);
    } catch (error) {
      console.error('Error loading orders:', error);
      toast({
        title: "Error",
        description: "Failed to load orders",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  const handleStartPreparation = async () => {
    if (!selectedOrder) return;

    try {
      const { data, error } = await supabase
        .rpc('start_order_preparation', {
          p_order_id: selectedOrder.id,
          p_prepare_minutes: parseInt(prepareTime)
        });

      if (error) throw error;

      const result = data as any;
      if (result?.success) {
        toast({ title: "Preparation started", description: `Order will be ready in ${prepareTime} minutes` });
        setPrepareDialogOpen(false);
        setPrepareTime("10");
        setSelectedOrder(null);
        loadOrders();
      } else {
        throw new Error(result?.error || 'Failed to start preparation');
      }
    } catch (error: any) {
      console.error('Error starting preparation:', error);
      toast({
        title: "Error",
        description: error.message || "Failed to start preparation",
        variant: "destructive"
      });
    }
  };

  const handleMarkReady = async (orderId: string) => {
    try {
      const { data, error } = await supabase
        .rpc('mark_order_ready', { p_order_id: orderId });

      if (error) throw error;

      const result = data as any;
      if (result?.success) {
        toast({ title: "Order marked as ready!", description: "Customer will be notified" });
        loadOrders();
      } else {
        throw new Error(result?.error || 'Failed to mark order ready');
      }
    } catch (error: any) {
      console.error('Error marking order ready:', error);
      toast({
        title: "Error",
        description: error.message || "Failed to mark order ready",
        variant: "destructive"
      });
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'pending': return 'bg-yellow-100 text-yellow-800';
      case 'preparing': return 'bg-blue-100 text-blue-800';
      case 'ready': return 'bg-green-100 text-green-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const formatTimeElapsed = (startTime: string) => {
    const elapsed = Date.now() - new Date(startTime).getTime();
    const minutes = Math.floor(elapsed / 60000);
    return `${minutes}m ago`;
  };

  if (loading) {
    return (
      <Card>
        <CardContent className="p-6">
          <div className="text-center">Loading orders...</div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">

      {/* Orders List */}
      <div className="grid gap-4">
        {orders.length === 0 ? (
          <Card>
            <CardContent className="p-8 text-center text-muted-foreground">
              No active orders found
            </CardContent>
          </Card>
        ) : (
          orders.map((order) => (
            <Card key={order.id} className="overflow-hidden">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-2">
                      <Hash className="w-4 h-4 text-muted-foreground" />
                      <span className="font-bold text-lg">{order.token_number}</span>
                    </div>
                    <Badge className={getStatusColor(order.status)}>
                      {order.status.charAt(0).toUpperCase() + order.status.slice(1)}
                    </Badge>
                  </div>
                  <div className="text-right">
                    <div className="text-sm text-muted-foreground">
                      {new Date(order.created_at).toLocaleTimeString()}
                    </div>
                    {order.prepare_started_at && (
                      <div className="text-xs text-muted-foreground">
                        Started {formatTimeElapsed(order.prepare_started_at)}
                      </div>
                    )}
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Customer Info */}
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <User className="w-4 h-4" />
                  <span>{order.profiles?.full_name} ({order.profiles?.usn})</span>
                </div>

                {/* Order Items */}
                <div className="space-y-2">
                  <h4 className="font-medium text-sm">Order Items:</h4>
                  <div className="grid gap-2">
                    {order.order_items?.map((item) => (
                      <div key={item.id} className="flex items-center justify-between text-sm bg-secondary/30 p-2 rounded">
                        <div className="flex items-center gap-2">
                          <span className="font-medium">{item.quantity}x</span>
                          <span>{item.menu_items?.name}</span>
                          {item.menu_items?.is_veg ? (
                            <Badge variant="secondary" className="bg-green-100 text-green-800 text-xs">Veg</Badge>
                          ) : (
                            <Badge variant="secondary" className="bg-red-100 text-red-800 text-xs">Non-Veg</Badge>
                          )}
                        </div>
                        <span>₹{(item.quantity * item.unit_price).toFixed(2)}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Total */}
                <div className="flex justify-between items-center font-medium">
                  <span>Total Amount:</span>
                  <span>₹{order.total_amount.toFixed(2)}</span>
                </div>

                {/* Special Requests */}
                {order.special_requests && (
                  <div className="text-sm">
                    <span className="font-medium">Special Requests:</span>
                    <p className="text-muted-foreground mt-1">{order.special_requests}</p>
                  </div>
                )}

                {/* Action Buttons */}
                <div className="flex gap-2 pt-2">
                  {order.status === 'pending' && (
                    <Button
                      onClick={() => {
                        setSelectedOrder(order);
                        setPrepareDialogOpen(true);
                      }}
                      className="flex-1"
                    >
                      <Clock className="w-4 h-4 mr-2" />
                      Set Prepare Time
                    </Button>
                  )}
                  {order.status === 'preparing' && (
                    <Button
                      onClick={() => handleMarkReady(order.id)}
                      className="flex-1"
                    >
                      <CheckCircle className="w-4 h-4 mr-2" />
                      Mark Ready
                    </Button>
                  )}
                  {order.status === 'ready' && (
                    <div className="flex items-center gap-2 text-green-600 font-medium">
                      <Package className="w-4 h-4" />
                      Ready for Collection
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>

      {/* Prepare Time Dialog */}
      <Dialog open={prepareDialogOpen} onOpenChange={setPrepareDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Set Preparation Time</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label htmlFor="prepareTime">Estimated preparation time (minutes)</Label>
              <Input
                id="prepareTime"
                type="number"
                min="1"
                max="120"
                value={prepareTime}
                onChange={(e) => setPrepareTime(e.target.value)}
                placeholder="Enter minutes"
              />
            </div>
            <div className="flex gap-2">
              <Button onClick={handleStartPreparation} className="flex-1">
                Start Preparation
              </Button>
              <Button variant="outline" onClick={() => setPrepareDialogOpen(false)}>
                Cancel
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default OrdersManagement;