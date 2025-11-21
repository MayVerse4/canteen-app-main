import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import PaymentDuesCard from "@/components/PaymentDuesCard";

export default function Profile() {
  const [name, setName] = useState("");
  const { toast } = useToast();

  useEffect(() => {
    document.title = "Profile";
    (async () => {
      const { data: auth } = await supabase.auth.getUser();
      const userId = auth.user?.id; if (!userId) return;
      const { data } = await supabase.from('profiles').select('full_name').eq('user_id', userId).maybeSingle();
      setName(data?.full_name ?? "");
    })();
  }, []);

  async function save() {
    const { data: auth } = await supabase.auth.getUser();
    const userId = auth.user?.id; if (!userId) return;
    const { error } = await supabase.from('profiles').update({ full_name: name }).eq('user_id', userId);
    if (error) toast({ title: 'Failed to save', variant: 'destructive' }); else toast({ title: 'Saved' });
  }

  async function signOut() {
    await supabase.auth.signOut();
    window.location.href = '/auth';
  }

  return (
    <div className="max-w-md mx-auto p-6 space-y-6">
      <h1 className="text-2xl font-semibold">My Profile</h1>
      
      {/* Profile Information */}
      <div className="space-y-4">
        <div className="space-y-2">
          <Label>Full name</Label>
          <Input value={name} onChange={(e)=>setName(e.target.value)} placeholder="Your name" />
        </div>
        <div className="flex gap-2">
          <Button onClick={save}>Save</Button>
          <Button variant="outline" onClick={signOut}>Sign out</Button>
          <Button variant="destructive" onClick={()=>toast({ title: 'Delete account coming soon' })}>Delete account</Button>
        </div>
      </div>

      <Separator />

      {/* Payment Dues Section */}
      <PaymentDuesCard />
    </div>
  );
}
