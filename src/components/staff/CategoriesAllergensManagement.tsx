import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import CategoryManagement from "./CategoryManagement";
import AllergenManagement from "./AllergenManagement";

const CategoriesAllergensManagement = () => {
  return (
    <div className="space-y-6">
      <div className="grid lg:grid-cols-2 gap-6">
        <CategoryManagement />
        <AllergenManagement />
      </div>
    </div>
  );
};

export default CategoriesAllergensManagement;