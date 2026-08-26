import { useEffect, useState } from "react";

export default function Dashboard({ refreshTrigger }) {
  const [logs, setLogs] = useState([]);

  useEffect(() => {
    fetch("http://localhost:5000/api/logs")
      .then((res) => res.json())
      .then((data) => setLogs(data.logs || []))
      .catch((err) => console.error(err));
  }, [refreshTrigger]);

  return (
    <div className="section" style={{ padding: "20px" }}>
      <h2>Activity Logs</h2>

      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead>
          <tr>
            <th>Action</th>
            <th>Vehicle Type</th>
            <th>Vehicle Number</th>
            <th>Ticket</th>
            <th>Entry Time</th>
            <th>Exit Time</th>
            <th>Amount</th>
          </tr>
        </thead>

        <tbody>
          {logs.length > 0 ? (
            logs.map((log) => (
              <tr key={log._id}>
                <td>{log.action || "-"}</td>
                <td>{log.vehicle_type || "-"}</td>
                <td>{log.vehicle_number || "-"}</td>
                <td>{log.ticket_id || "-"}</td>
                <td>
                  {log.entry_time
                    ? new Date(log.entry_time).toLocaleString()
                    : "-"}
                </td>
                <td>
                  {log.exit_time
                    ? new Date(log.exit_time).toLocaleString()
                    : "-"}
                </td>
                <td>
                  {log.fare !== undefined && log.fare !== null
                    ? `₹${log.fare}`
                    : "-"}
                </td>
              </tr>
            ))
          ) : (
            <tr>
              <td colSpan="7">No activity logs found</td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}