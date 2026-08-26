import { useEffect, useState } from "react";

export default function SlotCounts({ refreshTrigger }) {
  const [counts, setCounts] = useState([]);

  useEffect(() => {
    fetch("http://localhost:5000/api/parking/available-count")
      .then((res) => res.json())
      .then((data) => setCounts(data.slots || []))
      .catch((err) => console.error(err));
  }, [refreshTrigger]);

  return (
    <div style={{ display: "flex", gap: "20px", padding: "20px 0" }}>
      {counts.map((slot) => (
        <div
          key={slot.vehicle_type}
          style={{
            flex: 1,
            padding: "20px",
            borderRadius: "8px",
            color: "white",
            background: "#2563eb",
          }}
        >
          <div>{slot.vehicle_type}</div>
          <div style={{ fontSize: "28px", fontWeight: "bold" }}>
            {slot.available_slots}
          </div>
        </div>
      ))}
    </div>
  );
}