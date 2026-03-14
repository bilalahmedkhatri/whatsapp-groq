# WhatsApp Cloud Run Groq Bot

A robust WhatsApp bot powered by `whatsapp-web.js`, integrated with MongoDB for remote session storage and Express for API-based messaging.

## Features

- **Remote Auth**: Sessions are stored in MongoDB, allowing for persistent logins across container restarts.
- **API Access**: Send messages via a REST endpoint.
- **Docker Support**: Optimized Dockerfile and Docker Compose for easy deployment.
- **Security**: Uses `helmet` for HTTP headers and `dotenv` for secure environment management.

---

## Prerequisites

- [Node.js](https://nodejs.org/) (v20 or higher)
- [MongoDB Atlas](https://www.mongodb.com/cloud/atlas/register) - Sign up for a free managed cluster
- [Docker](https://www.docker.com/) (Optional, for containerized execution)

---

## Installation

1. **Clone the repository:**
   ```bash
   git clone https://github.com/bilalahmedkhatri/whatsapp-groq.git
   cd whatsapp-groq
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

---

## Configuration

Create a `.env` file in the root directory (or use `.env.local` as configured in the code):

```env
MONGODB_URI=your_mongodb_connection_string
PORT=8080
PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium # Required for Linux/Docker
```

> [!IMPORTANT]
> Ensure your MongoDB connection string includes the necessary credentials and has IP-access allowed for your execution environment.

---

## Running Locally

1. **Test Database Connection:**
   ```bash
   node db.js
   ```

2. **Start the Bot:**
   ```bash
   npm start
   ```

3. **Scan QR Code:**
   When the terminal displays a QR code, scan it using your WhatsApp mobile app (Linked Devices).

4. **Test Sending a Message:**
   Use the `test_url.js` script or a tool like Postman:
   ```bash
   node test_url.js
   ```

---

## Running with Docker

1. **Build and Run:**
   ```bash
   docker-compose up --build
   ```

2. **View Logs:**
   To follow logs and see the QR code:
   ```bash
   docker logs -f whatsapp-bot-api
   ```

3. **Environment in Docker:**
   The `docker-compose.yml` file is configured to mount your local `.env` and source files for easy development. It also includes a volume for `.wwebjs_auth` to persist local session data alongside MongoDB.

---

## API Documentation

### Send Message
- **URL:** `/send-message`
- **Method:** `POST`
- **Body:**
  ```json
  {
    "number": "923XXXXXXXXX",
    "message": "Hello World"
  }
  ```

---

## Development & Maintenance

### File Structure
- `index.js`: Main entry point and bot logic.
- `db.js`: Database connection utility and health check.
- `Dockerfile` / `docker-compose.yml`: Containerization configuration.
- `test_url.js`: Helper script for API testing.

### Updating Dependencies
If you add new packages, remember to update the `package.json` inside the container or rebuild with:
```bash
docker-compose up --build
```

---

## Contributing 🤝

Contributions, issues, and feature requests are welcome! 
Feel free to check the [issues page](https://github.com/bilalahmedkhatri/whatsapp-groq/issues).

1. Fork the Project
2. Create your Feature Branch (`git checkout -b feature/AmazingFeature`)
3. Commit your Changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the Branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

## License 📄

Distributed under the MIT License. See `LICENSE` for more information.

---

## Authors

- **Bilal Ahmed Khatri** - *Initial work* - [bilalahmedkhatri](https://github.com/bilalahmedkhatri)
