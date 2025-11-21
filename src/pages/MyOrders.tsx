import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";

interface OrderItem { 
  id: string; 
  quantity: number; 
  unit_price: number; 
  menu_item: { name: string; is_veg: boolean } 
}

interface Order { 
  id: string; 
  created_at: string; 
  status: string; 
  total_amount: number; 
  token_number: number | null; 
  cancel_until: string;
  special_requests?: string;
  order_items: OrderItem[];
}

export default function MyOrders() {
  const [orders, setOrders] = useState<Order[]>([]);

  useEffect(() => {
    document.title = "My Orders";
    (async () => {
      const { data: auth } = await supabase.auth.getUser();
      const userId = auth.user?.id;
      if (!userId) return;
      const { data } = await supabase
        .from('orders')
        .select(`
          id, created_at, status, total_amount, token_number, cancel_until, special_requests,
          order_items (
            id, quantity, unit_price,
            menu_items (name, is_veg)
          )
        `)
        .eq('user_id', userId)
        .order('created_at', { ascending: false });
      setOrders((data as any) ?? []);
    })();
  }, []);

  async function cancelOrder(id: string) {
    const { error } = await supabase.from('orders').update({ status: 'cancelled' }).eq('id', id);
    if (!error) {
      setOrders(o => o.map(x => x.id === id ? { ...x, status: 'cancelled' } : x));
    }
  }

  const canCancel = (o: Order) => new Date() <= new Date(o.cancel_until) && o.status === 'pending';

  return (
    <div className="max-w-4xl mx-auto p-4">
      <h1 className="text-2xl font-semibold mb-6">My Orders</h1>
      <div className="space-y-4">
        {orders.map(o => (
          <Card key={o.id}>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div>
                    <CardTitle className="text-lg">Token #{o.token_number ?? '-'}</CardTitle>
                    <div className="text-sm text-muted-foreground">
                      {new Date(o.created_at).toLocaleString()}
                    </div>
                  </div>
                  <Badge variant={
                    o.status === 'ready' ? 'default' : 
                    o.status === 'cancelled' ? 'destructive' : 
                    'secondary'
                  }>
                    {o.status.charAt(0).toUpperCase() + o.status.slice(1)}
                  </Badge>
                </div>
                <div className="text-right">
                  <div className="text-2xl font-bold">₹{Number(o.total_amount).toFixed(2)}</div>
                  {canCancel(o) && (
                    <Button variant="outline" size="sm" className="mt-1" onClick={() => cancelOrder(o.id)}>
                      Cancel
                    </Button>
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
                          <Badge variant={item.menu_item?.is_veg ? 'secondary' : 'destructive'} className="text-xs">
                            {item.menu_item?.is_veg ? 'V' : 'NV'}
                          </Badge>
                          <span className="font-medium">{item.menu_item?.name || 'Unknown Item'}</span>
                        </div>
                        <div className="text-sm">
                          <span className="text-muted-foreground">Qty:</span> <span className="font-medium">{item.quantity}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
                {o.special_requests && (
                  <>
                    <Separator />
                    <div>
                      <div className="font-medium text-sm text-muted-foreground mb-1">Special Requests:</div>
                      <div className="text-sm bg-blue-50 dark:bg-blue-950/20 p-2 rounded">{o.special_requests}</div>
                    </div>
                  </>
                )}
              </div>
            </CardContent>
          </Card>
        ))}
        {orders.length === 0 && (
          <Card>
            <CardContent className="py-8 text-center">
              <div className="text-muted-foreground">No orders yet.</div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
