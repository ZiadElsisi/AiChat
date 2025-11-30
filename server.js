const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_FILE = path.join(__dirname, 'data', 'messages.json');

app.use(cors());
app.use(bodyParser.json());
app.use(express.static('.')); // Serve static files from current directory

// Ensure data directory exists
if (!fs.existsSync(path.join(__dirname, 'data'))) {
    fs.mkdirSync(path.join(__dirname, 'data'));
}

// Ensure messages.json exists
if (!fs.existsSync(DATA_FILE)) {
    fs.writeFileSync(DATA_FILE, JSON.stringify([]));
}

// GET messages
app.get('/api/messages', (req, res) => {
    fs.readFile(DATA_FILE, 'utf8', (err, data) => {
        if (err) {
            return res.status(500).json({ error: 'Failed to read messages' });
        }
        res.json(JSON.parse(data || '[]'));
    });
});

// POST message
app.post('/api/messages', (req, res) => {
    const newMessage = req.body;

    fs.readFile(DATA_FILE, 'utf8', (err, data) => {
        if (err) {
            return res.status(500).json({ error: 'Failed to read messages' });
        }

        const messages = JSON.parse(data || '[]');
        messages.push(newMessage);

        fs.writeFile(DATA_FILE, JSON.stringify(messages, null, 2), (err) => {
            if (err) {
                return res.status(500).json({ error: 'Failed to save message' });
            }
            res.json({ success: true, message: 'Message saved' });
        });
    });
});

// DELETE messages (Clear Chat)
app.delete('/api/messages', (req, res) => {
    fs.writeFile(DATA_FILE, JSON.stringify([]), (err) => {
        if (err) {
            return res.status(500).json({ error: 'Failed to clear messages' });
        }
        res.json({ success: true, message: 'Chat cleared' });
    });
});

app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});
