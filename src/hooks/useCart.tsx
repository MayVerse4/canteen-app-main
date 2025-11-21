import { useEffect, useState, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

interface CartState {
  cart: Record<string, number>;
  addons: Record<string, number>;
  cartId: string | null;
  couponCode: string;
  discountAmount: number;
  specialRequests: string;
}

export function useCart(canteenId: string | undefined) {
  const [state, setState] = useState<CartState>({
    cart: {},
    addons: {},
    cartId: null,
    couponCode: '',
    discountAmount: 0,
    specialRequests: ''
  });
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  // Initialize cart state
  const initializeCart = useCallback(async () => {
    if (!canteenId) return;
    
    const { data: { user } } = await supabase.auth.getUser();
    setIsAuthenticated(!!user);
    
    if (user) {
      // Authenticated user - fetch from database
      try {
        const res = await supabase.rpc('get_cart_details', { p_canteen_id: canteenId });
        const cartData = res.data as any;
        
        if (cartData?.cart) {
          const cartMap: Record<string, number> = {};
          const addonMap: Record<string, number> = {};
          
          (cartData.items || []).forEach((ci: any) => {
            cartMap[ci.menu_item_id] = ci.quantity;
          });
          
          (cartData.addons || []).forEach((ca: any) => {
            addonMap[ca.addon_id] = ca.quantity;
          });
          
          setState({
            cart: cartMap,
            addons: addonMap,
            cartId: cartData.cart.id,
            couponCode: cartData.cart.coupon_code || '',
            discountAmount: Number(cartData.cart.discount_amount || 0),
            specialRequests: cartData.cart.special_requests || ''
          });
          
          // Clear localStorage for authenticated users
          localStorage.removeItem(`cart-${canteenId}`);
          localStorage.removeItem(`addons-${canteenId}`);
        }
      } catch (error) {
        console.error('Failed to load cart from database:', error);
        toast({ title: 'Failed to load cart', variant: 'destructive' });
      }
    } else {
      // Unauthenticated user - use localStorage
      const storedCart = localStorage.getItem(`cart-${canteenId}`);
      const storedAddons = localStorage.getItem(`addons-${canteenId}`);
      
      setState({
        cart: storedCart ? JSON.parse(storedCart) : {},
        addons: storedAddons ? JSON.parse(storedAddons) : {},
        cartId: null,
        couponCode: '',
        discountAmount: 0,
        specialRequests: ''
      });
    }
    
    setLoading(false);
  }, [canteenId, toast]);

  // Set up optimized realtime subscriptions
  useEffect(() => {
    if (!state.cartId || !isAuthenticated) return;
    
    let debounceTimer: NodeJS.Timeout;
    
    const refreshCart = async () => {
      try {
        const res = await supabase.rpc('get_cart_details', { p_canteen_id: canteenId });
        const cartData = res.data as any;
        
        if (cartData?.cart) {
          const cartMap: Record<string, number> = {};
          const addonMap: Record<string, number> = {};
          
          (cartData.items || []).forEach((ci: any) => {
            cartMap[ci.menu_item_id] = ci.quantity;
          });
          
          (cartData.addons || []).forEach((ca: any) => {
            addonMap[ca.addon_id] = ca.quantity;
          });
          
          setState(prev => ({
            ...prev,
            cart: cartMap,
            addons: addonMap,
            couponCode: cartData.cart.coupon_code || '',
            discountAmount: Number(cartData.cart.discount_amount || 0),
            specialRequests: cartData.cart.special_requests || ''
          }));
        }
      } catch (error) {
        console.error('Failed to refresh cart:', error);
      }
    };

    const debouncedRefresh = () => {
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(refreshCart, 25); // Reduced debounce time
    };

    const channel = supabase
      .channel(`cart-realtime-${state.cartId}`)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'cart_items',
        filter: `cart_id=eq.${state.cartId}`
      }, debouncedRefresh)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'cart_addons',
        filter: `cart_id=eq.${state.cartId}`
      }, debouncedRefresh)
      .subscribe();

    return () => {
      clearTimeout(debounceTimer);
      supabase.removeChannel(channel);
    };
  }, [state.cartId, isAuthenticated, canteenId]);

  // Initialize on mount or canteen change
  useEffect(() => {
    initializeCart();
  }, [initializeCart]);

  // Update cart item quantity with optimistic updates
  const updateCartItem = useCallback(async (itemId: string, quantity: number) => {
    if (!canteenId) return;
    
    if (isAuthenticated) {
      // Optimistic update first
      setState(prev => {
        const newCart = { ...prev.cart };
        if (quantity <= 0) {
          delete newCart[itemId];
        } else {
          newCart[itemId] = quantity;
        }
        return { ...prev, cart: newCart };
      });

      // Then update database
      try {
        await supabase.rpc('upsert_cart_item', {
          p_canteen_id: canteenId,
          p_menu_item_id: itemId,
          p_quantity: quantity,
        });
      } catch (error) {
        console.error('Failed to update cart item:', error);
        // Revert optimistic update on error
        initializeCart();
        toast({ title: 'Failed to update cart', variant: 'destructive' });
      }
    } else {
      // Local storage for unauthenticated users
      setState(prev => {
        const newCart = { ...prev.cart };
        if (quantity <= 0) {
          delete newCart[itemId];
        } else {
          newCart[itemId] = quantity;
        }
        localStorage.setItem(`cart-${canteenId}`, JSON.stringify(newCart));
        return { ...prev, cart: newCart };
      });
    }
  }, [canteenId, isAuthenticated, toast, initializeCart]);

  // Update addon quantity with optimistic updates
  const updateAddon = useCallback(async (addonId: string, quantity: number) => {
    if (!canteenId) return;
    
    if (isAuthenticated) {
      // Optimistic update first
      setState(prev => {
        const newAddons = { ...prev.addons };
        if (quantity <= 0) {
          delete newAddons[addonId];
        } else {
          newAddons[addonId] = quantity;
        }
        return { ...prev, addons: newAddons };
      });

      // Then update database
      try {
        await supabase.rpc('upsert_cart_addon', {
          p_canteen_id: canteenId,
          p_addon_id: addonId,
          p_quantity: quantity,
        });
      } catch (error) {
        console.error('Failed to update addon:', error);
        // Revert optimistic update on error
        initializeCart();
        toast({ title: 'Failed to update addons', variant: 'destructive' });
      }
    } else {
      // Local storage for unauthenticated users
      setState(prev => {
        const newAddons = { ...prev.addons };
        if (quantity <= 0) {
          delete newAddons[addonId];
        } else {
          newAddons[addonId] = quantity;
        }
        localStorage.setItem(`addons-${canteenId}`, JSON.stringify(newAddons));
        return { ...prev, addons: newAddons };
      });
    }
  }, [canteenId, isAuthenticated, toast, initializeCart]);

  // Apply coupon with user intent tracking
  const applyCoupon = useCallback(async (couponCode: string, userIntent: 'apply' | 'clear' = 'apply') => {
    if (!canteenId || !isAuthenticated) return { success: false };
    
    try {
      const res = await supabase.rpc('set_cart_coupon', {
        p_canteen_id: canteenId,
        p_coupon_code: userIntent === 'clear' ? null : couponCode,
        p_items_total: 0, // Will be calculated server-side
        p_addons_total: 0,
        p_service_fee: 0,
        p_site_fee: 0,
      });
      
      const result = res.data as any;
      
      if (result?.success) {
        setState(prev => ({
          ...prev,
          couponCode: userIntent === 'clear' ? '' : couponCode,
          discountAmount: Number(result.discount_amount || 0)
        }));
        return { success: true, message: result.message };
      } else {
        return { success: false, error: result?.error };
      }
    } catch (error) {
      console.error('Failed to apply coupon:', error);
      return { success: false, error: 'Failed to apply coupon' };
    }
  }, [canteenId, isAuthenticated]);

  // Clear entire cart
  const clearCart = useCallback(() => {
    if (!canteenId) return;
    
    setState({
      cart: {},
      addons: {},
      cartId: null,
      couponCode: '',
      discountAmount: 0,
      specialRequests: ''
    });
    
    localStorage.removeItem(`cart-${canteenId}`);
    localStorage.removeItem(`addons-${canteenId}`);
  }, [canteenId]);

  return {
    ...state,
    isAuthenticated,
    loading,
    updateCartItem,
    updateAddon,
    applyCoupon,
    clearCart,
    totalItems: Object.values(state.cart).reduce((sum, qty) => sum + qty, 0) + 
               Object.values(state.addons).reduce((sum, qty) => sum + qty, 0)
  };
}