import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { AlertCircle, CreditCard, History, DollarSign } from "lucide-react";

interface PaymentDue {
  id: string;
  canteen_id: string;
  item_name: string;
  penalty_amount: number;
  vote_day: string;
  status: string;
}

interface Transaction {
  id: string;
  transaction_type: string;
  amount: number;
  description: string;
  created_at: string;
}

interface PaymentDuesData {
  total_due: number;
  penalties: PaymentDue[];
  transactions: Transaction[];
}

export default function PaymentDuesCard() {
  const [duesData, setDuesData] = useState<PaymentDuesData>({ total_due: 0, penalties: [], transactions: [] });
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  useEffect(() => {
    fetchPaymentDues();
  }, []);

  const fetchPaymentDues = async () => {
    try {
      const { data, error } = await supabase.rpc('get_user_payment_dues');
      
      if (error) throw error;
      
      const parsedData = data as unknown as PaymentDuesData;
      setDuesData(parsedData);
    } catch (error) {
      console.error('Failed to fetch payment dues:', error);
      toast({ title: 'Failed to load payment dues', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  const handlePayment = async () => {
    // For now, show a placeholder message
    // In real implementation, this would integrate with UPI payment
    toast({ 
      title: 'Payment Integration Coming Soon', 
      description: 'UPI payment integration will be available soon. Please contact staff for manual payment.',
      variant: 'default'
    });
  };

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CreditCard className="w-5 h-5" />
            Payment Dues
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-muted-foreground">Loading payment information...</div>
        </CardContent>
      </Card>
    );
  }

  if (duesData.total_due === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CreditCard className="w-5 h-5" />
            Payment Dues
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-4">
            <div className="text-green-600 font-medium">✓ No pending dues</div>
            <div className="text-muted-foreground text-sm mt-1">You're all caught up!</div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {/* Total Due Summary */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <AlertCircle className="w-5 h-5 text-orange-500" />
            Payment Dues
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-lg font-medium">Total Amount Due:</span>
            <span className="text-2xl font-bold text-red-600">₹{duesData.total_due.toFixed(2)}</span>
          </div>
          
          <Button onClick={handlePayment} className="w-full" size="lg">
            <DollarSign className="w-4 h-4 mr-2" />
            Pay Now via UPI
          </Button>
          
          <div className="text-sm text-muted-foreground text-center">
            Payment due for not collecting voted food items
          </div>
        </CardContent>
      </Card>

      {/* Penalty Details */}
      {duesData.penalties.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Penalty Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {duesData.penalties.map((penalty) => (
              <div key={penalty.id} className="flex items-center justify-between py-2">
                <div className="flex-1">
                  <div className="font-medium">{penalty.item_name}</div>
                  <div className="text-sm text-muted-foreground">
                    Voted: {new Date(penalty.vote_day).toLocaleDateString()}
                    <Badge variant="destructive" className="ml-2">Not Collected</Badge>
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-medium text-red-600">₹{penalty.penalty_amount.toFixed(2)}</div>
                  <div className="text-xs text-muted-foreground">25% penalty</div>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Recent Transactions */}
      {duesData.transactions.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <History className="w-4 h-4" />
              Recent Activity
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {duesData.transactions.slice(0, 5).map((transaction, index) => (
              <div key={transaction.id}>
                <div className="flex items-center justify-between py-2">
                  <div className="flex-1">
                    <div className="text-sm font-medium capitalize">
                      {transaction.transaction_type.replace('_', ' ')}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {transaction.description}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {new Date(transaction.created_at).toLocaleDateString()}
                    </div>
                  </div>
                  <div className={`text-sm font-medium ${
                    transaction.transaction_type === 'penalty_added' ? 'text-red-600' : 'text-green-600'
                  }`}>
                    {transaction.transaction_type === 'penalty_added' ? '+' : '-'}₹{transaction.amount.toFixed(2)}
                  </div>
                </div>
                {index < duesData.transactions.length - 1 && <Separator />}
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}