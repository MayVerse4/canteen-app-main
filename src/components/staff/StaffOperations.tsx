import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import VoterAttendanceTracker from "./VoterAttendanceTracker";
import OrdersManagement from "./OrdersManagement";

interface StaffOperationsProps {
  canteenId: string;
  canteenName: string;
  onBack: () => void;
}

const StaffOperations = ({ canteenId, canteenName, onBack }: StaffOperationsProps) => {
  return (
    <div className="min-h-screen bg-gradient-to-br from-background to-secondary/30 p-4">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-center gap-4">
          <Button variant="ghost" onClick={onBack} className="p-2">
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <div>
            <h1 className="text-3xl font-bold text-foreground">Operations Dashboard</h1>
            <p className="text-muted-foreground">{canteenName}</p>
          </div>
        </div>

        <Tabs defaultValue="attendance" className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="attendance">Voter Attendance</TabsTrigger>
            <TabsTrigger value="orders">Orders</TabsTrigger>
          </TabsList>
          
          <TabsContent value="attendance" className="space-y-6">
            <VoterAttendanceTracker canteenId={canteenId} />
          </TabsContent>
          
          <TabsContent value="orders" className="space-y-6">
            <OrdersManagement canteenId={canteenId} />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
};

export default StaffOperations;