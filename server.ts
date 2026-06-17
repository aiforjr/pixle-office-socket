import { createServer } from "http";
import { Server as SocketIOServer, Socket } from "socket.io";

const port = parseInt(process.env.PORT ?? "3001", 10);

type PresencePayload = {
  name: string;
  c: number;
  r: number;
  facing: string;
  sitting: boolean;
};

type PositionPayload = {
  name: string;
  c: number;
  r: number;
  x: number;
  y: number;
  facing: string;
  sitting: boolean;
  moving: boolean;
  status?: string;
};

const presence = new Map<string, PresencePayload>();

const httpServer = createServer((_req, res) => {
  res.writeHead(200);
  res.end("ok");
});

const io = new SocketIOServer(httpServer, {
  cors: { origin: "*" },
  transports: ["websocket", "polling"],
  pingInterval: 10000,
  pingTimeout: 5000,
});

io.on("connection", (socket: Socket) => {
  let myName: string | null = null;

  socket.on("join", (payload: PresencePayload) => {
    myName = payload.name;
    presence.set(myName, payload);
    socket.join("pixle-office");
    socket.emit("sync", Object.fromEntries(presence));
    socket.to("pixle-office").emit("join", { key: myName, pres: payload });
  });

  socket.on("pos", (payload: PositionPayload) => {
    if (myName) {
      const existing = presence.get(myName);
      if (existing) {
        existing.c = payload.c;
        existing.r = payload.r;
        existing.facing = payload.facing;
        existing.sitting = payload.sitting;
      }
    }
    socket.to("pixle-office").emit("pos", payload);
  });

  socket.on("update-presence", (payload: PresencePayload) => {
    if (myName) presence.set(myName, payload);
  });

  socket.on("wave", (payload: { from: string }) => {
    socket.to("pixle-office").emit("wave", payload);
  });

  socket.on("chime", (payload: { from: string }) => {
    socket.to("pixle-office").emit("chime", payload);
  });

  socket.on("meet-invite", (payload: { from: string; room: string }) => {
    socket.to("pixle-office").emit("meet-invite", payload);
  });

  socket.on("disconnect", () => {
    if (!myName) return;
    presence.delete(myName);
    io.to("pixle-office").emit("leave", { key: myName, name: myName });
  });
});

httpServer.listen(port, () => {
  console.log(`> Socket server ready on port ${port}`);
});
