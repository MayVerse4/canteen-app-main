import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import MenuManagement from "./MenuManagement";
import CategoriesAllergensManagement from "./CategoriesAllergensManagement";
import VotingSystemManagement from "./VotingSystemManagement";

interface StaffManagementProps {
  canteenId: string;
  canteenName: string;
  onBack: () => void;
}

const StaffManagement = ({ canteenId, canteenName, onBack }: StaffManagementProps) => {
  return (
    <div className="min-h-screen bg-gradient-to-br from-background to-secondary/30 p-4">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-center gap-4">
          <Button variant="ghost" onClick={onBack} className="p-2">
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <div>
            <h1 className="text-3xl font-bold text-foreground">Management Dashboard</h1>
            <p className="text-muted-foreground">{canteenName}</p>
          </div>
        </div>

        <Tabs defaultValue="menu" className="w-full">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="menu">Menu</TabsTrigger>
            <TabsTrigger value="categories">Categories & Allergens</TabsTrigger>
            <TabsTrigger value="voting">Voting System</TabsTrigger>
          </TabsList>
          
          <TabsContent value="menu" className="space-y-6">
            <MenuManagement canteenId={canteenId} />
          </TabsContent>
          
          <TabsContent value="categories" className="space-y-6">
            <CategoriesAllergensManagement />
          </TabsContent>
          
          <TabsContent value="voting" className="space-y-6">
            <VotingSystemManagement canteenId={canteenId} />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
};

export default StaffManagement;