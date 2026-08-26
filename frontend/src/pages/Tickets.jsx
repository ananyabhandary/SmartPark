import { useEffect, useState } from "react";

export default function Tickets() {
  const [tickets, setTickets] = useState([]);

  useEffect(() => {
    fetch("http://localhost:5000/api/parking/tickets")
      .then((res) => res.json())
      .then((data) => {
        console.log("API DATA:", data);
        setTickets(data.tickets);
      })
      .catch((err) => console.error(err));
  }, []);

  return (
    <div style={{ padding: "20px" }}>
      <h1>Parking History</h1>

      <table
        border="1"
        style={{
          width: "100%",
          borderCollapse: "collapse",
        }}
      >
        <thead>
          <tr>
            <th>Vehicle No</th>
            <th>Type</th>
            <th>Entry Time</th>
            <th>Exit Time</th>
            <th>Fare</th>
            <th>Status</th>
          </tr>
        </thead>

        <tbody>
          {tickets.map((ticket) => (
            <tr key={ticket.ticket_id}>
              <td>{ticket.vehicle_number}</td>

              <td>{ticket.vehicle_type}</td>

              <td>
                {new Date(ticket.entry_time).toLocaleString()}
              </td>

              <td>
                {ticket.exit_time
                  ? new Date(ticket.exit_time).toLocaleString()
                  : "-"}
              </td>

              <td>₹ {ticket.fare || 0}</td>

              <td>{ticket.status}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}