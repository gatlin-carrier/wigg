import { Link, useLocation } from "react-router-dom";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";

const NotFound = () => {
  const location = useLocation();

  useEffect(() => {
    console.error(
      "404 Error: User attempted to access non-existent route:",
      location.pathname
    );
  }, [location.pathname]);

  return (
    <div className="container mx-auto px-4 py-16 flex justify-center">
      <div className="text-center space-y-4 max-w-md">
        <p className="text-sm font-medium text-muted-foreground">404</p>
        <h2 className="text-2xl font-bold text-foreground">We couldn't find that page</h2>
        <p className="text-muted-foreground">
          The link may be old, or the page may have moved.
        </p>
        <div className="pt-2">
          <Button asChild>
            <Link to="/dashboard">Go to the dashboard</Link>
          </Button>
        </div>
      </div>
    </div>
  );
};

export default NotFound;
