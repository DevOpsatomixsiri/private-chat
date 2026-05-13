const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const session = require('express-session');
const bcrypt = require('bcryptjs');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

// ⚠️ IMPORTANT: Yahan apne 2 users ke credentials daalein
// Password hash karne ke liye: bcrypt.hashSync("yourpassword", 10)
const USERS = {
  "user1": {
    password: bcrypt.hashSync("password123", 10), // Change this
    displayName: "Aap"
  },
  "user2": {
    password: bcrypt.hashSync("password456", 10), // Change this
    displayName: "Dost"
  }
};

// In-memory message store (cloud pe rahega jab tak server chal raha hai)
// For permanent storage, use MongoDB Atlas (free)
let messages = [];

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(session({
  secret: 'your-secret-key-change-this',
  resave: false,
  saveUninitialized: false,
  cookie: { maxAge: 24 * 60 * 60 * 1000 } // 24 hours
}));

app.use(express.static('public'));

// Login route
app.post('/login', (req, res) => {
  const { username, password } = req.body;
  const user = USERS[username];
  
  if (user && bcrypt.compareSync(password, user.password)) {
    req.session.username = username;
    req.session.displayName = user.displayName;
    res.json({ success: true, username, displayName: user.displayName });
  } else {
    res.json({ success: false, message: "Galat username ya password!" });
  }
});

// Check auth
app.get('/check-auth', (req, res) => {
  if (req.session.username) {
    res.json({ 
      authenticated: true, 
      username: req.session.username,
      displayName: req.session.displayName 
    });
  } else {
    res.json({ authenticated: false });
  }
});

// Logout
app.post('/logout', (req, res) => {
  req.session.destroy();
  res.json({ success: true });
});

// Socket.io for real-time messaging
io.on('connection', (socket) => {
  console.log('User connected');
  
  // Send all previous messages
  socket.emit('load-messages', messages);
  
  socket.on('send-message', (data) => {
    const message = {
      id: Date.now(),
      username: data.username,
      displayName: data.displayName,
      text: data.text,
      timestamp: new Date().toISOString()
    };
    messages.push(message);
    
    // Keep only last 500 messages in memory
    if (messages.length > 500) messages.shift();
    
    io.emit('new-message', message); // Broadcast to both users
  });
  
  socket.on('typing', (data) => {
    socket.broadcast.emit('user-typing', data);
  });
  
  socket.on('disconnect', () => {
    console.log('User disconnected');
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(Server running on port ${PORT});
});