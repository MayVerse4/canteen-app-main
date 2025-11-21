-- Enable replica identity full for the bookings table to ensure complete row data during updates
ALTER TABLE public.bookings REPLICA IDENTITY FULL;