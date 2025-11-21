import { Link, useParams } from "react-router-dom";
import { useEffect } from "react";
import TableBooking from "./TableBooking";
import { Button } from "@/components/ui/button";

export default function BookTable() {
  const { canteenId } = useParams();
  useEffect(() => { document.title = "Book Table | Canteen"; }, []);

  return (
    <div className="min-h-screen">
      <main>
        <TableBooking />
      </main>
    </div>
  );
}
