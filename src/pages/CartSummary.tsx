import { useEffect, useMemo, useState } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { ArrowLeft, Plus, Minus, ShoppingCart, Utensils, Tag } from "lucide-react";
import AddonsSection from "@/components/AddonsSection";
import { useCart } from "@/hooks/useCart";

interface MenuItem { id: string; name: string; price: number; image_url?: string | null; is_veg: boolean; ingredients: string[] }
interface Addon { id: string; name: string; price: number; }

export default function CartSummary() {
  const { canteenId } = useParams();
  const [items, setItems] = useState<MenuItem[]>([]);
  const [addonsData, setAddonsData] = useState<Addon[]>([]);
  const [coupon, setCoupon] = useState("");
  const [special, setSpecial] = useState("");
  const [fees, setFees] = useState<{service: number; site: number}>({service: 2, site: 2});
  const [loadingItems, setLoadingItems] = useState(true);
  const [userRemovedCoupon, setUserRemovedCoupon] = useState(false);
  const navigate = useNavigate();
  const { toast } = useToast();
  
  // Use centralized cart management
  const { 
    cart, 
    addons: selectedAddons, 
    couponCode: appliedCoupon, 
    discountAmount: discount,
    updateCartItem, 
    updateAddon, 
    applyCoupon,
    clearCart,
    loading: cartLoading,
    isAuthenticated
  } = useCart(canteenId);

  // Redirect if not authenticated
  useEffect(() => {
    if (!cartLoading && !isAuthenticated) {
      navigate('/auth');
    }
  }, [cartLoading, isAuthenticated, navigate]);

  // Fetch menu items, addons and canteen settings
  useEffect(() => {
    if (!canteenId) return;
    let mounted = true;
    (async () => {
      setLoadingItems(true);
      
      const [itemsRes, addonsRes, settingsRes] = await Promise.all([
        supabase.from('menu_items').select('*').eq('canteen_id', canteenId),
        supabase.from('addons').select('*').eq('canteen_id', canteenId).eq('is_active', true),
        supabase.from('canteen_settings').select('order_service_fee, order_site_fee').eq('canteen_id', canteenId).maybeSingle()
      ]);
      
      if (!mounted) return;
      
      setItems((itemsRes.data as any) ?? []);
      setAddonsData((addonsRes.data as any) ?? []);
      
      if (settingsRes.data) {
        setFees({ 
          service: Number(settingsRes.data.order_service_fee ?? 2), 
          site: Number(settingsRes.data.order_site_fee ?? 2) 
        });
      }
      setLoadingItems(false);
    })();
    return () => { mounted = false; };
  }, [canteenId]);

  // Cart state is now managed by useCart hook

  // Calculate cart items with quantities
  const cartItems = useMemo(() => {
    return Object.entries(cart)
      .map(([id, qty]) => {
        const item = items.find(i => String(i.id) === String(id));
        return item ? { ...item, quantity: qty } : null;
      })
      .filter(Boolean) as (MenuItem & { quantity: number })[];
  }, [cart, items]);

  // Calculate subtotals
  const itemsSubtotal = useMemo(() =>
    cartItems.reduce((sum, item) => sum + (item.price * item.quantity), 0)
  , [cartItems]);

  const addonSubtotal = useMemo(() => {
    return Object.entries(selectedAddons).reduce((sum, [addonId, qty]) => {
      const addon = addonsData.find(a => a.id === addonId);
      return sum + (addon ? addon.price * qty : 0);
    }, 0);
  }, [selectedAddons, addonsData]);

  const totalBeforeDiscount = itemsSubtotal + addonSubtotal + fees.service + fees.site;
  const total = Math.max(0, totalBeforeDiscount - discount);

  // Only auto-revalidate coupons when cart changes AND user hasn't manually removed coupon
  useEffect(() => {
    if (!appliedCoupon || userRemovedCoupon) return;
    
    const revalidateCoupon = async () => {
      const result = await applyCoupon(appliedCoupon, 'apply');
      if (!result.success && result.error) {
        setUserRemovedCoupon(true); // Prevent further auto-revalidation
        toast({ 
          title: 'Coupon no longer valid', 
          description: result.error, 
          variant: 'destructive' 
        });
      }
    };
    
    // Debounce revalidation to prevent excessive calls
    const timeoutId = setTimeout(revalidateCoupon, 500);
    return () => clearTimeout(timeoutId);
  }, [appliedCoupon, itemsSubtotal, addonSubtotal, userRemovedCoupon, applyCoupon, toast]);

  const updateQuantity = (itemId: string, delta: number) => {
    const currentQty = cart[itemId] || 0;
    const newQty = Math.max(0, currentQty + delta);
    updateCartItem(itemId, newQty);
  };

  const handleAddonChange = (addonId: string, quantity: number) => {
    updateAddon(addonId, quantity);
  };

  async function handleApplyCoupon() {
    if (!coupon.trim()) { 
      // User is clearing the coupon
      const result = await applyCoupon('', 'clear');
      if (result.success) {
        setCoupon('');
        setUserRemovedCoupon(true);
        toast({ title: 'Coupon removed' });
      }
      return; 
    }
    
    if (totalBeforeDiscount <= 0) {
      toast({ title: 'Add items to cart first', variant: 'destructive' });
      return;
    }
    
    // Pass correct totals for coupon validation
    const result = await applyCoupon(coupon.trim(), 'apply');
    
    if (result.success) {
      setUserRemovedCoupon(false); // Reset the flag since user applied a new coupon
      toast({ 
        title: 'Coupon applied successfully!', 
        description: result.message 
      });
    } else {
      toast({ 
        title: 'Failed to apply coupon', 
        description: result.error, 
        variant: 'destructive' 
      });
    }
  }

  async function placeOrder() {
    if (cartItems.length === 0) return;
    const { data: auth } = await supabase.auth.getUser();
    const userId = auth.user?.id;
    if (!userId) { navigate('/auth'); return; }

    try {
      const { data, error } = await supabase.rpc('create_order_from_cart', {
        p_canteen_id: canteenId
      });

      if (error) throw error;
      const result = data as any;
      if (!result?.success) throw new Error(result?.error || 'Failed to create order');

      toast({ 
        title: 'Order placed successfully!', 
        description: 'Your order has been placed and token will be generated shortly' 
      });
      
      // Clear cart
      clearCart();
      
      navigate(`/canteen/${canteenId}/my-orders`);
    } catch (error: any) {
      console.error('Order placement error:', error);
      toast({ 
        title: 'Failed to place order', 
        description: error.message || 'Please try again.',
        variant: 'destructive' 
      });
    }
  }

  // Loading state
  const hasCartEntries = Object.keys(cart).length > 0;
  if (hasCartEntries && loadingItems) {
    return (
      <div className="min-h-screen">
        <div className="flex items-center justify-between px-4 py-3 border-b">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="sm" asChild>
              <Link to={`/canteen/${canteenId}/menu`}>
                <ArrowLeft className="w-4 h-4" />
              </Link>
            </Button>
            <div className="font-semibold">Cart Summary</div>
          </div>
        </div>
        <div className="flex flex-col items-center justify-center min-h-[50vh] text-center px-4">
          <div className="text-muted-foreground text-lg mb-4">Loading your cart…</div>
        </div>
      </div>
    );
  }

  // Empty cart state
  if (cartItems.length === 0) {
    return (
      <div className="min-h-screen">
        <div className="flex items-center justify-between px-4 py-3 border-b">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="sm" asChild>
              <Link to={`/canteen/${canteenId}/menu`}>
                <ArrowLeft className="w-4 h-4" />
              </Link>
            </Button>
            <div className="font-semibold">Cart Summary</div>
          </div>
        </div>
        <div className="flex flex-col items-center justify-center min-h-[50vh] text-center px-4">
          <div className="text-muted-foreground text-lg mb-4">Your cart is empty</div>
          <Button asChild>
            <Link to={`/canteen/${canteenId}/menu`}>Browse Menu</Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="flex items-center justify-between px-4 py-3 border-b">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" asChild>
            <Link to={`/canteen/${canteenId}/menu`}>
              <ArrowLeft className="w-4 h-4" />
            </Link>
          </Button>
          <div className="font-semibold">Cart Summary</div>
        </div>
      </div>

      <div className="max-w-2xl mx-auto p-3 space-y-4 pb-6">
        {/* 1. Your Order - Simplified */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base sm:text-lg">
              <ShoppingCart className="w-4 h-4 sm:w-5 sm:h-5" />
              Your Order
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 sm:space-y-4">
            {cartItems.map((item) => (
              <div key={item.id} className="flex items-center gap-3 sm:gap-4 py-2">
                {item.image_url && (
                  <img src={item.image_url} alt={item.name} className="w-12 h-12 sm:w-16 sm:h-16 object-cover rounded-lg" />
                )}
                <div className="flex-1 min-w-0">
                  <div className="font-medium text-sm sm:text-base truncate">{item.name}</div>
                </div>
                <div className="flex items-center gap-1">
                  <Button size="sm" variant="outline" className="h-7 w-7 p-0 shrink-0" onClick={() => updateQuantity(item.id, -1)}>
                    <Minus className="h-3 w-3" />
                  </Button>
                  <span className="font-medium text-sm min-w-[2rem] text-center">{item.quantity}</span>
                  <Button size="sm" className="h-7 w-7 p-0 shrink-0" onClick={() => updateQuantity(item.id, 1)}>
                    <Plus className="h-3 w-3" />
                  </Button>
                </div>
                <div className="text-right font-medium text-sm sm:text-base min-w-[3rem]">
                  ₹{(item.price * item.quantity).toFixed(2)}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* 2. Add-ons Section */}
        <Card>
          <CardHeader>
            <CardTitle className="text-sm sm:text-base">Add-ons</CardTitle>
          </CardHeader>
          <CardContent>
            <AddonsSection 
              canteenId={canteenId!}
              selectedAddons={selectedAddons}
              onAddonChange={handleAddonChange}
            />
          </CardContent>
        </Card>

        {/* 3. Special Requests */}
        <Card>
          <CardHeader>
            <CardTitle className="text-sm sm:text-base">Special Requests</CardTitle>
          </CardHeader>
          <CardContent>
            <Textarea
              placeholder="Any special instructions for your order..."
              value={special}
              onChange={(e) => setSpecial(e.target.value)}
              rows={3}
              className="text-sm resize-none"
            />
          </CardContent>
        </Card>

        {/* 4. Coupon Code */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm sm:text-base">
              <Tag className="w-4 h-4" />
              Coupon Code
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex gap-2">
              <Input
                placeholder="Enter coupon code"
                value={coupon}
                onChange={(e) => setCoupon(e.target.value)}
                className="flex-1 text-sm"
              />
              <Button onClick={handleApplyCoupon} variant="outline" size="sm" className="text-sm">
                {coupon.trim() ? 'Apply' : 'Clear'}
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* 5. Order Summary */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm sm:text-base">
              <Utensils className="w-4 h-4 sm:w-5 sm:h-5" />
              Order Summary
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex justify-between text-sm">
              <span>Items Subtotal</span>
              <span>₹{itemsSubtotal.toFixed(2)}</span>
            </div>
            {addonSubtotal > 0 && (
              <div className="flex justify-between text-sm">
                <span>Add-ons</span>
                <span>₹{addonSubtotal.toFixed(2)}</span>
              </div>
            )}
            <div className="flex justify-between text-sm">
              <span>Service Fee</span>
              <span>₹{fees.service.toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span>Site Fee</span>
              <span>₹{fees.site.toFixed(2)}</span>
            </div>
            {discount > 0 && (
              <div className="flex justify-between text-sm text-green-600">
                <span>Discount ({appliedCoupon})</span>
                <span>-₹{discount.toFixed(2)}</span>
              </div>
            )}
            <Separator />
            <div className="flex justify-between font-semibold text-base sm:text-lg">
              <span>Total</span>
              <span>₹{total.toFixed(2)}</span>
            </div>
          </CardContent>
        </Card>

        {/* 6. Place Order Button */}
        <Button 
          className="w-full h-11 sm:h-12 text-sm sm:text-base font-medium" 
          onClick={placeOrder}
          disabled={total <= 0}
        >
          <ShoppingCart className="w-4 h-4 sm:w-5 sm:h-5 mr-2" />
          Place Order • ₹{total.toFixed(2)}
        </Button>
      </div>
    </div>
  );
}