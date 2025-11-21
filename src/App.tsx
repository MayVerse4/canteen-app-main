import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import Index from "./pages/Index";
import Auth from "./pages/Auth";
import CanteenSelection from "./pages/CanteenSelection";
import StaffDashboardMode from "./pages/StaffDashboardMode";
import NotFound from "./pages/NotFound";
// New pages
import CanteenHub from "./pages/CanteenHub";
import BookTable from "./pages/BookTable";
import MenuPage from "./pages/MenuPage";
import CartSummary from "./pages/CartSummary";
import VotingPage from "./pages/VotingPage";
import MyBookings from "./pages/MyBookings";
import MyOrders from "./pages/MyOrders";
import MyVotes from "./pages/MyVotes";
import Profile from "./pages/Profile";
import AppLayout from "@/components/layout/AppLayout";
const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <Routes>
          <Route path="/auth" element={<Auth />} />
          <Route element={<AppLayout />}>
            <Route path="/" element={<CanteenSelection />} />
        <Route path="/my-votes" element={<MyVotes />} />
        <Route path="/canteen/:canteenId" element={<CanteenHub />} />
            <Route path="/canteen/:canteenId/book" element={<BookTable />} />
            <Route path="/canteen/:canteenId/menu" element={<MenuPage />} />
            <Route path="/canteen/:canteenId/cart" element={<CartSummary />} />
            <Route path="/canteen/:canteenId/vote" element={<VotingPage />} />
            <Route path="/my-bookings" element={<MyBookings />} />
            <Route path="/my-orders" element={<MyOrders />} />
            <Route path="/profile" element={<Profile />} />
            <Route path="/staff/dashboard" element={<StaffDashboardMode />} />
            <Route path="/old-demo" element={<Index />} />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
