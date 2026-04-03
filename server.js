const express = require("express");
const http = require("http");
const cors = require("cors");
const { Server } = require("socket.io");

const app = express();
app.use(cors());

const server = http.createServer(app);

const io = new Server(server, {
  cors: { origin: "*" },
});

const rooms = {}; 
// rooms[roomId] = [socketId1, socketId2, ...]

io.on("connection", (socket) => {
  console.log("✅ User connected:", socket.id);

  socket.on("join", ({ roomId }) => {
    socket.join(roomId);

    if (!rooms[roomId]) rooms[roomId] = [];

    // กันซ้ำ
    if (!rooms[roomId].includes(socket.id)) {
      rooms[roomId].push(socket.id);
    }

    console.log(socket.id, "joined room", roomId);

    const otherUsers = rooms[roomId].filter((id) => id !== socket.id);

    // ส่งรายชื่อคนเก่าให้คนใหม่
    socket.emit("all-users", otherUsers);

    // แจ้งคนเก่าว่ามีคนใหม่เข้า
    socket.to(roomId).emit("user-joined", socket.id);
  });

  socket.on("offer", ({ target, sdp }) => {
    io.to(target).emit("offer", {
      from: socket.id,
      sdp,
    });
  });

  socket.on("answer", ({ target, sdp }) => {
    io.to(target).emit("answer", {
      from: socket.id,
      sdp,
    });
  });

  socket.on("ice-candidate", ({ target, candidate }) => {
    io.to(target).emit("ice-candidate", {
      from: socket.id,
      candidate,
    });
  });

  socket.on("leave", ({ roomId }) => {
    console.log("🚪 leave:", socket.id, roomId);

    socket.leave(roomId);

    if (rooms[roomId]) {
      rooms[roomId] = rooms[roomId].filter((id) => id !== socket.id);

      socket.to(roomId).emit("user-left", socket.id);

      if (rooms[roomId].length === 0) {
        delete rooms[roomId];
        console.log("🗑️ Room deleted:", roomId);
      }
    }
  });

  socket.on("disconnect", () => {
    console.log("❌ User disconnected:", socket.id);

    for (const roomId in rooms) {
      if (rooms[roomId].includes(socket.id)) {
        rooms[roomId] = rooms[roomId].filter((id) => id !== socket.id);

        socket.to(roomId).emit("user-left", socket.id);

        if (rooms[roomId].length === 0) {
          delete rooms[roomId];
          console.log("🗑️ Room deleted:", roomId);
        }
      }
    }
  });
});

server.listen(3000, () => {
  console.log("🚀 Server running on port 3000");
});