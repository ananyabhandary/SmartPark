import { useState } from "react";

export default function ExitVehicle({ onSuccess }) {
  const [vehicleNumber, setVehicleNumber] = useState("");

  const exitVehicle = async () => {
    if (!vehicleNumber.trim()) {
      alert("Please enter a vehicle number");
      return;
    }

    try {
      const response = await fetch("http://localhost:5000/api/parking/exit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ vehicle_number: vehicleNumber }),
      });

      const data = await response.json();

      if (!data.success) {
        alert(data.message || "Could not exit vehicle");
        return;
      }

      alert(`Exited! Fare: ₹${data.fare}`);
      setVehicleNumber("");
      onSuccess();
    } catch (err) {
      console.error(err);
      alert("Something went wrong while exiting the vehicle");
    }
  };

  return (
    <div className="section" style={{ padding: "20px" }}>
      <h2>Exit Vehicle</h2>

      <input
        type="text"
        placeholder="Enter Vehicle Number"
        value={vehicleNumber}
        onChange={(e) => setVehicleNumber(e.target.value)}
        style={{ marginRight: "10px" }}
      />

      <button onClick={exitVehicle}>Exit Vehicle</button>
    </div>
  );
}