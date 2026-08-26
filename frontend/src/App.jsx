import { useState } from "react";
import SlotCounts from "./pages/SlotCounts";
import ParkVehicle from "./pages/ParkVehicle";
import ExitVehicle from "./pages/ExitVehicle";
import Dashboard from "./pages/Dashboard";

function App() {
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  const handleRefresh = () => setRefreshTrigger((prev) => prev + 1);

  return (
    <div style={{ padding: "20px" }}>
      <h1>SmartPark Dashboard</h1>

      <SlotCounts refreshTrigger={refreshTrigger} />
      <ParkVehicle onSuccess={handleRefresh} />
      <ExitVehicle onSuccess={handleRefresh} />
      <Dashboard refreshTrigger={refreshTrigger} />
    </div>
  );
}

export default App;