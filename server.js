const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const fs = require("fs");

const app = express();
const server = http.createServer(app);
const io = new Server(server);

const PORT = process.env.PORT || 3000;

// Wczytanie słów z pliku
const words = fs.readFileSync("words.txt", "utf-8")
  .split("\n")
  .map(w => w.trim())
  .filter(Boolean);

let players = []; // {id, name, role, word}
let gameWord = null;

app.use(express.static("public"));

io.on("connection", (socket) => {
  console.log("Nowy gracz:", socket.id);

  socket.on("joinGame", (name) => {
    if (!gameWord) {
      gameWord = words[Math.floor(Math.random() * words.length)];
    }

    players.push({ id: socket.id, name, role: "player", word: gameWord });
    assignImpostor();

    socket.emit("gameData", players.find(p => p.id === socket.id));
    io.emit("playerList", players.map(p => ({ name: p.name, id: p.id })));
  });

  socket.on("guessImpostor", (targetId) => {
    const impostor = players.find(p => p.role === "impostor");
    if (!impostor) return;
    if (targetId === impostor.id) {
      io.emit("gameOver", { winner: "Gracze", impostor: impostor.name, word: gameWord });
      resetGame();
    } else {
      io.to(socket.id).emit("wrongGuess");
    }
  });

  socket.on("impostorGuessWord", (guess) => {
    const impostor = players.find(p => p.role === "impostor");
    if (!impostor || socket.id !== impostor.id) return;

    if (guess.toLowerCase() === gameWord.toLowerCase()) {
      io.emit("gameOver", { winner: "Impostor", impostor: impostor.name, word: gameWord });
      resetGame();
    } else {
      socket.emit("wrongWord");
    }
  });

  socket.on("disconnect", () => {
    players = players.filter(p => p.id !== socket.id);
    io.emit("playerList", players.map(p => ({ name: p.name, id: p.id })));
  });
});

function assignImpostor() {
  if (!players.some(p => p.role === "impostor")) {
    const index = Math.floor(Math.random() * players.length);
    players[index].role = "impostor";
  }
}

function resetGame() {
  players = [];
  gameWord = null;
}

server.listen(PORT, () => {
  console.log(`Server działa na porcie ${PORT}`);
});