console.log("SERVER FILE LOADED");

const express = require("express");
const cors = require("cors");
require("dotenv").config();

const pool = require("./src/config/db");
const connectMongo = require("./src/config/mongodb");
const ActivityLog = require("./src/models/ActivityLog");
const { redisClient, connectRedis } = require("./src/config/redis");

const app = express();
const PORT = process.env.PORT || 5000;

// Connect MongoDB
connectMongo();

// Connect Redis
connectRedis();

// =====================================================
// MIDDLEWARE
// =====================================================

app.use(cors());
app.use(express.json());

// =====================================================
// HOME ROUTE
// =====================================================

app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "SmartPark API is running",
  });
});

// =====================================================
// DATABASE TEST
// =====================================================

app.get("/api/db-test", async (req, res) => {
  try {
    const result = await pool.query("SELECT NOW() AS current_time");

    res.json({
      success: true,
      message: "Database connected successfully",
      time: result.rows[0].current_time,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

// =====================================================
// GET ALL PARKING SLOTS
// =====================================================

app.get("/api/parking/slots", async (req, res) => {
  try {
    const result = await pool.query("SELECT * FROM parking_slots ORDER BY id");

    res.json({
      success: true,
      count: result.rows.length,
      slots: result.rows,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

// =====================================================
// GET AVAILABLE SLOTS
// =====================================================

app.get("/api/parking/available", async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT *
      FROM parking_slots
      WHERE is_occupied = FALSE
      ORDER BY id
    `);

    res.json({
      success: true,
      count: result.rows.length,
      slots: result.rows,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

// =====================================================
// AVAILABLE SLOT COUNT (REDIS CACHED)
// =====================================================

app.get("/api/parking/available-count", async (req, res) => {
  try {
    const cacheKey = "available_slots_count";

    // Try cache first
    const cached = await redisClient.get(cacheKey);
    if (cached) {
      return res.json({
        success: true,
        slots: JSON.parse(cached),
        cached: true,
      });
    }

    const result = await pool.query(`
      SELECT
      vehicle_type,
      COUNT(*) AS total_slots,
      COUNT(*) FILTER (
        WHERE is_occupied = FALSE
      ) AS available_slots
      FROM parking_slots
      GROUP BY vehicle_type
      ORDER BY vehicle_type
    `);

    // Cache for 5 seconds
    await redisClient.set(cacheKey, JSON.stringify(result.rows), {
      EX: 5,
    });

    res.json({
      success: true,
      slots: result.rows,
      cached: false,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

// =====================================================
// TICKET GENERATOR
// =====================================================

function generateTicketId() {
  return "T" + Date.now();
}

// =====================================================
// PARK VEHICLE (CONCURRENCY SAFE)
// =====================================================

app.post("/api/parking/entry", async (req, res) => {
  const { vehicle_number, vehicle_type } = req.body;

  if (!vehicle_number || !vehicle_type) {
    return res.status(400).json({
      success: false,
      message: "vehicle_number and vehicle_type are required",
    });
  }

  const type = vehicle_type.toUpperCase();
  const ticketId = generateTicketId();

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const slotResult = await client.query(
      `
      SELECT *
      FROM parking_slots
      WHERE vehicle_type = $1
      AND is_occupied = FALSE
      ORDER BY id
      LIMIT 1
      FOR UPDATE SKIP LOCKED
      `,
      [type]
    );

    if (slotResult.rows.length === 0) {
      await client.query("ROLLBACK");

      return res.status(400).json({
        success: false,
        message: `No available ${type} parking slot`,
      });
    }

    const slot = slotResult.rows[0];
    const entryTime = new Date();

    await client.query(
      `
      UPDATE parking_slots
      SET is_occupied = TRUE
      WHERE id = $1
      `,
      [slot.id]
    );

    await client.query(
      `
      INSERT INTO parking_tickets
      (
        ticket_id,
        vehicle_number,
        vehicle_type,
        slot_id
      )
      VALUES ($1,$2,$3,$4)
      `,
      [ticketId, vehicle_number, type, slot.id]
    );

    await client.query("COMMIT");

    // Invalidate cached slot counts
    await redisClient.del("available_slots_count");

    // Save log to MongoDB
    await ActivityLog.create({
      action: "ENTRY",
      vehicle_number,
      vehicle_type: type,
      ticket_id: ticketId,
      entry_time: entryTime,
    });

    res.json({
      success: true,
      ticket_id: ticketId,
      slot: slot.slot_number,
      vehicle_number,
      vehicle_type: type,
      message: "Parking slot assigned successfully",
    });
  } catch (error) {
    await client.query("ROLLBACK");

    console.error(error);

    res.status(500).json({
      success: false,
      error: error.message,
    });
  } finally {
    client.release();
  }
});

// =====================================================
// EXIT VEHICLE (TRANSACTION SAFE)
// =====================================================

app.post("/api/parking/exit", async (req, res) => {
  const { vehicle_number, ticket_id } = req.body;

  if (!vehicle_number && !ticket_id) {
    return res.status(400).json({
      success: false,
      message: "vehicle_number or ticket_id is required",
    });
  }

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    let ticketResult;

    if (ticket_id) {
      ticketResult = await client.query(
        `
        SELECT *
        FROM parking_tickets
        WHERE ticket_id = $1
        AND status = 'ACTIVE'
        LIMIT 1
        FOR UPDATE
        `,
        [ticket_id]
      );
    } else {
      ticketResult = await client.query(
        `
        SELECT *
        FROM parking_tickets
        WHERE vehicle_number = $1
        AND status = 'ACTIVE'
        ORDER BY id DESC
        LIMIT 1
        FOR UPDATE
        `,
        [vehicle_number]
      );
    }

    if (ticketResult.rows.length === 0) {
      await client.query("ROLLBACK");

      return res.status(404).json({
        success: false,
        message: "Ticket not found or already exited",
      });
    }

    const ticket = ticketResult.rows[0];

    const exitTime = new Date();
    const entryTime = new Date(ticket.entry_time);

    const durationHours = (exitTime - entryTime) / (1000 * 60 * 60);

    let fare = 0;

    if (durationHours <= 3) {
      fare = 30;
    } else if (durationHours <= 6) {
      fare = 85;
    } else {
      fare = 120;
    }

    await client.query(
      `
      UPDATE parking_tickets
      SET
        exit_time = NOW(),
        fare = $1,
        status = 'COMPLETED'
      WHERE ticket_id = $2
      `,
      [fare, ticket.ticket_id]
    );

    await client.query(
      `
      UPDATE parking_slots
      SET is_occupied = FALSE
      WHERE id = $1
      `,
      [ticket.slot_id]
    );

    await client.query("COMMIT");

    // Invalidate cached slot counts
    await redisClient.del("available_slots_count");

    // Save Exit Log to MongoDB
    await ActivityLog.create({
      action: "EXIT",
      vehicle_number: ticket.vehicle_number,
      vehicle_type: ticket.vehicle_type,
      ticket_id: ticket.ticket_id,
      entry_time: ticket.entry_time,
      exit_time: exitTime,
      fare,
    });

    res.json({
      success: true,
      ticket_id: ticket.ticket_id,
      vehicle_number: ticket.vehicle_number,
      vehicle_type: ticket.vehicle_type,
      entry_time: ticket.entry_time,
      exit_time: exitTime,
      duration_hours: durationHours.toFixed(2),
      fare,
      message: "Vehicle exited successfully",
    });
  } catch (error) {
    await client.query("ROLLBACK");

    console.error(error);

    res.status(500).json({
      success: false,
      error: error.message,
    });
  } finally {
    client.release();
  }
});

// =====================================================
// GET ALL TICKETS
// =====================================================

app.get("/api/parking/tickets", async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT *
      FROM parking_tickets
      ORDER BY id DESC
    `);

    res.json({
      success: true,
      count: result.rows.length,
      tickets: result.rows,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

// =====================================================
// GET ACTIVITY LOGS (MongoDB)
// =====================================================

app.get("/api/logs", async (req, res) => {
  try {
    const logs = await ActivityLog.find().sort({ createdAt: -1 });

    res.json({
      success: true,
      count: logs.length,
      logs,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

// =====================================================
// START SERVER
// =====================================================

app.listen(PORT, () => {
  console.log(`SmartPark server running on http://localhost:${PORT}`);
});