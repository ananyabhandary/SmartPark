import { useState } from "react";

export default function ParkVehicle({ onSuccess }) {
  const [vehicleNumber, setVehicleNumber] = useState("");
  const [vehicleType, setVehicleType] = useState("CAR");

  const parkVehicle = async () => {
    if (!vehicleNumber.trim()) {
      alert("Please enter a vehicle number");
      return;
    }

    try {
      const response = await fetch("http://localhost:5000/api/parking/entry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          vehicle_number: vehicleNumber,
          vehicle_type: vehicleType,
        }),
      });

      const data = await response.json();

      if (!data.success) {
        alert(data.message || "Could not park vehicle");
        return;
      }

      alert(`Parked! Ticket: ${data.ticket_id}`);
      setVehicleNumber("");
      onSuccess();
    } catch (err) {
      console.error(err);
      alert("Something went wrong while parking the vehicle");
    }
  };

  return (
    <div className="section" style={{ padding: "20px" }}>
      <h2>Park Vehicle</h2>

      <input
        type="text"
        placeholder="Vehicle Number"
        value={vehicleNumber}
        onChange={(e) => setVehicleNumber(e.target.value)}
        style={{ marginRight: "10px" }}
      />

      <select
        value={vehicleType}
        onChange={(e) => setVehicleType(e.target.value)}
        style={{ marginRight: "10px" }}
      >
        <option value="CAR">CAR</option>
        <option value="BIKE">BIKE</option>
        <option value="TRUCK">TRUCK</option>
      </select>

      <button onClick={parkVehicle}>Park Vehicle</button>
    </div>
  );
}